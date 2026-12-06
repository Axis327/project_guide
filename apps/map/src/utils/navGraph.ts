import type { FloorKey, NavGraphFloor, Point } from "../types/venue";

// reads the walkable network out of a floor svg.
// map authors just draw <polyline>/<line>s along corridor centerlines inside a
// <g class="nav-graph">. lines that share an exact point are connected there.
// stores can optionally set data-door="x,y" if their label anchor would snap to the wrong corridor
export function parseNavLayer(svgText: string, floor: FloorKey): NavGraphFloor {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const nodes: Record<string, Point> = {};
  const edges: [string, string][] = [];

  const nodeAt = ([x, y]: number[]) => {
    const id = `${floor}:${Math.round(x)},${Math.round(y)}`;
    nodes[id] = { x: Math.round(x), y: Math.round(y) };
    return id;
  };

  doc.querySelectorAll(".nav-graph polyline, .nav-graph line").forEach((el) => {
    const pts =
      el.tagName === "line"
        ? [
            [Number(el.getAttribute("x1")), Number(el.getAttribute("y1"))],
            [Number(el.getAttribute("x2")), Number(el.getAttribute("y2"))],
          ]
        : (el.getAttribute("points") ?? "")
            .trim()
            .split(/\s+/)
            .map((pair) => pair.split(",").map(Number));

    for (let i = 1; i < pts.length; i++) {
      edges.push([nodeAt(pts[i - 1]), nodeAt(pts[i])]);
    }
  });

  const doors: Record<string, Point> = {};
  doc.querySelectorAll("[data-door]").forEach((el) => {
    const [x, y] = el.getAttribute("data-door")!.split(",").map(Number);
    doors[el.id] = { x, y };
  });

  if (!edges.length) console.warn(`no nav-graph layer found in ${floor} svg, directions won't work`);

  return { nodes, edges, doors };
}
