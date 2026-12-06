import type {
  Connection,
  FloorKey,
  NavGraphData,
  Place,
  Point,
  Route,
  RouteStep,
  VenueBundle,
} from "../types/venue";
import { floorLabel } from "./places";

// rough "how much walking is a floor change worth" in svg px.
// TODO: use bundle weights + an accessible-only (elevator) toggle
const FLOOR_CHANGE_COST: Record<Connection["type"], number> = {
  escalator: 60,
  stairs: 90,
  elevator: 120,
};

const LANDMARK_RADIUS = 130;

interface GNode {
  floor: FloorKey;
  point: Point;
  conn?: Connection;
}

interface Graph {
  nodes: Map<string, GNode>;
  adj: Map<string, { to: string; cost: number }[]>;
  // walkable corridor edges per floor, what places snap onto
  corridors: Map<FloorKey, [string, string][]>;
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

function addEdge(g: Graph, a: string, b: string, cost?: number) {
  const c = cost ?? dist(g.nodes.get(a)!.point, g.nodes.get(b)!.point);
  if (!g.adj.has(a)) g.adj.set(a, []);
  if (!g.adj.has(b)) g.adj.set(b, []);
  g.adj.get(a)!.push({ to: b, cost: c });
  g.adj.get(b)!.push({ to: a, cost: c });
}

function removeEdge(g: Graph, a: string, b: string) {
  g.adj.set(a, (g.adj.get(a) ?? []).filter((e) => e.to !== b));
  g.adj.set(b, (g.adj.get(b) ?? []).filter((e) => e.to !== a));
}

function closestOnSegment(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return a;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

const connKey = (floor: FloorKey, svgId: string) => `${floor}:${svgId}`;

// drops a new node onto the closest corridor edge and splits that edge in two,
// so later snaps onto the same stretch of corridor still connect properly
function snapInto(g: Graph, floor: FloorKey, p: Point, key: string) {
  const corridors = g.corridors.get(floor) ?? [];
  let best: { point: Point; idx: number; d: number } | null = null;
  for (let idx = 0; idx < corridors.length; idx++) {
    const [a, b] = corridors[idx];
    const pt = closestOnSegment(p, g.nodes.get(a)!.point, g.nodes.get(b)!.point);
    const d = dist(p, pt);
    if (!best || d < best.d) best = { point: pt, idx, d };
  }
  if (!best) throw new Error(`no corridor edges on ${floor}`);

  const { point, idx } = best;
  const [a, b] = corridors[idx];
  g.nodes.set(key, { floor, point });
  removeEdge(g, a, b);
  addEdge(g, a, key);
  addEdge(g, key, b);
  corridors.splice(idx, 1, [a, key], [key, b]);
}

function buildGraph(nav: NavGraphData, bundle: VenueBundle): Graph {
  const g: Graph = { nodes: new Map(), adj: new Map(), corridors: new Map() };

  for (const floor of Object.keys(nav) as FloorKey[]) {
    for (const [id, point] of Object.entries(nav[floor].nodes)) {
      g.nodes.set(id, { floor, point });
    }
    for (const [a, b] of nav[floor].edges) addEdge(g, a, b);
    g.corridors.set(floor, [...nav[floor].edges]);
  }

  // each connector gets a node per floor hooked onto the nearest corridor,
  // then the copies are joined to each other with the floor change cost
  for (const c of bundle.connections) {
    const keys: string[] = [];
    for (const ep of c.endpoints) {
      if (!nav[ep.floor]) continue;
      const key = connKey(ep.floor, c.svg_id);
      snapInto(g, ep.floor, c.position, `${key}~snap`);
      g.nodes.set(key, { floor: ep.floor, point: c.position, conn: c });
      addEdge(g, key, `${key}~snap`);
      keys.push(key);
    }
    for (let i = 1; i < keys.length; i++) {
      addEdge(g, keys[i - 1], keys[i], FLOOR_CHANGE_COST[c.type]);
    }
  }

  return g;
}

// hooks a place into the graph and returns the node key to route from/to.
// stores route to the corridor point in front of them (no line drawn through walls),
// entrances get an extra hop so the line actually reaches the door
function attach(g: Graph, nav: NavGraphData, place: Place, key: string) {
  if (place.kind === "connector") return connKey(place.floor, place.svgId!);

  const door = (place.svgId && nav[place.floor].doors[place.svgId]) || place.point;
  snapInto(g, place.floor, door, key);
  if (place.kind === "unit") return key;

  g.nodes.set(`${key}~pos`, { floor: place.floor, point: place.point });
  addEdge(g, key, `${key}~pos`);
  return `${key}~pos`;
}

// plain dijkstra. graph is ~50 nodes so a linear scan for the min is fine,
// no need for a heap
function dijkstra(g: Graph, start: string, end: string): string[] | null {
  const best = new Map<string, number>([[start, 0]]);
  const prev = new Map<string, string>();
  const done = new Set<string>();

  while (true) {
    let current: string | null = null;
    let currentCost = Infinity;
    for (const [k, c] of best) {
      if (!done.has(k) && c < currentCost) {
        current = k;
        currentCost = c;
      }
    }
    if (current === null) return null;
    if (current === end) break;
    done.add(current);

    for (const { to, cost } of g.adj.get(current) ?? []) {
      const next = currentCost + cost;
      if (next < (best.get(to) ?? Infinity)) {
        best.set(to, next);
        prev.set(to, current);
      }
    }
  }

  const path = [end];
  while (path[0] !== start) path.unshift(prev.get(path[0])!);
  return path;
}

// merge nearly-straight bends and drop tiny hops (snap points, connector stubs)
// so we don't get "turn right, turn right, go straight" spam
const MIN_HOP = 30;

function dropStraights(pts: Point[]) {
  const out = pts.filter((p, i) => i === 0 || dist(pts[i - 1], p) > 0);
  for (let i = out.length - 2; i > 0; i--) {
    if (Math.abs(turnAngle(out[i - 1], out[i], out[i + 1])) < 20) out.splice(i, 1);
  }
  return out;
}

function simplify(points: Point[]): Point[] {
  // straights first, otherwise split points from other snapped places survive the hop filter
  const pts = dropStraights(points);
  if (pts.length < 2) return pts;

  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    if (dist(out[out.length - 1], pts[i]) >= MIN_HOP) out.push(pts[i]);
  }
  const last = pts[pts.length - 1];
  if (out.length > 1 && dist(out[out.length - 1], last) < MIN_HOP) out.pop();
  out.push(last);

  return dropStraights(out);
}

// degrees, + = right turn (svg y points down)
function turnAngle(a: Point, b: Point, c: Point) {
  const d1 = { x: b.x - a.x, y: b.y - a.y };
  const d2 = { x: c.x - b.x, y: c.y - b.y };
  const cross = d1.x * d2.y - d1.y * d2.x;
  const dot = d1.x * d2.x + d1.y * d2.y;
  return (Math.atan2(cross, dot) * 180) / Math.PI;
}

function turnText(angle: number) {
  const side = angle > 0 ? "right" : "left";
  const abs = Math.abs(angle);
  if (abs < 30) return "Go straight";
  if (abs < 60) return `Keep to your ${side}`;
  if (abs < 150) return `Turn ${side}`;
  return "Turn around";
}

export function computeRoute(
  from: Place,
  to: Place,
  nav: NavGraphData,
  bundle: VenueBundle,
  places: Place[]
): Route | null {
  if (from.id === to.id) return null;

  const g = buildGraph(nav, bundle);
  const path = dijkstra(g, attach(g, nav, from, "__start"), attach(g, nav, to, "__end"));
  if (!path) return null;

  // split the path into one run per floor
  const runs: { floor: FloorKey; points: Point[]; exitConn?: Connection }[] = [];
  for (let i = 0; i < path.length; i++) {
    const node = g.nodes.get(path[i])!;
    const last = runs[runs.length - 1];
    if (!last || last.floor !== node.floor) {
      if (last) last.exitConn = g.nodes.get(path[i - 1])!.conn;
      runs.push({ floor: node.floor, points: [node.point] });
    } else {
      last.points.push(node.point);
    }
  }

  const landmarkNear = (floor: FloorKey, p: Point) => {
    let name: string | null = null;
    let bestD = LANDMARK_RADIUS;
    for (const pl of places) {
      if (pl.kind !== "unit" || pl.floor !== floor || pl.id === from.id || pl.id === to.id) continue;
      const d = dist(pl.point, p);
      if (d < bestD) {
        bestD = d;
        name = pl.name;
      }
    }
    return name;
  };

  const steps: RouteStep[] = [];
  const lines = runs.map((r) => ({ floor: r.floor, points: simplify(r.points) }));

  let prevLandmark: string | null = null;

  lines.forEach((line, runIdx) => {
    const pts = line.points;
    const conn = runs[runIdx].exitConn;

    for (let i = 0; i < pts.length - 1; i++) {
      const isLast = i === pts.length - 2;
      let lm = conn && isLast ? `the ${conn.name}` : landmarkNear(line.floor, pts[i + 1]);
      // saying "toward X" twice in a row is just noise
      if (lm === prevLandmark) lm = null;
      else prevLandmark = lm;
      const toward = lm ? ` toward ${lm}` : "";
      let text: string;
      if (i === 0 && runIdx === 0) text = `Leave ${from.name} and walk${toward || " ahead"}`;
      else if (i === 0) text = `Get off on ${floorLabel(line.floor)} and walk${toward || " ahead"}`;
      else text = `${turnText(turnAngle(pts[i - 1], pts[i], pts[i + 1]))}${toward ? ` and head${toward}` : ""}`;
      steps.push({ floor: line.floor, text, points: [pts[i], pts[i + 1]] });
    }

    if (conn) {
      const next = lines[runIdx + 1].floor;
      const dir = next === "L2" ? "up" : "down";
      steps.push({
        floor: line.floor,
        text: `Take the ${conn.name} ${dir} to ${floorLabel(next)}`,
        points: [conn.position],
      });
    }
  });

  // arrival, with which side the place is on relative to the last segment
  const lastLine = lines[lines.length - 1].points;
  const end = lastLine[lastLine.length - 1];
  let side = "";
  if (lastLine.length >= 2) {
    const before = lastLine[lastLine.length - 2];
    const angle = turnAngle(before, end, to.point);
    if (Math.abs(angle) > 20 && Math.abs(angle) < 160) side = angle > 0 ? " on your right" : " on your left";
  }
  steps.push({ floor: to.floor, text: `Arrive at ${to.name}${side}`, points: [end] });

  return { from, to, lines, steps };
}
