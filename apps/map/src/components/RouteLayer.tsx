import { VIEWBOX_H, VIEWBOX_W } from "../constants/map";
import type { FloorKey, Point, Route } from "../types/venue";

interface RouteLayerProps {
  route: Route;
  floor: FloorKey;
  stepIdx: number | null; // null = overview, no step highlighted
}

const toPoints = (pts: Point[]) => pts.map((p) => `${p.x},${p.y}`).join(" ");

// lives inside .map-stage so it's in svg/world coords and pans/zooms for free.
// floors share the same coordinate space so other-floor legs can be drawn faintly on top
export function RouteLayer({ route, floor, stepIdx }: RouteLayerProps) {
  const step = stepIdx !== null ? route.steps[stepIdx] : null;
  const last = route.lines[route.lines.length - 1];
  const endPt = last.points[last.points.length - 1];

  return (
    <svg className="route-layer" viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}>
      {route.lines
        .filter((l) => l.floor !== floor)
        .map((l, i) => (
          <polyline key={`o${i}`} className="route-line other-floor" points={toPoints(l.points)} />
        ))}

      {route.lines
        .filter((l) => l.floor === floor)
        .map((l, i) => (
          <polyline key={i} className={`route-line ${step ? "dim" : ""}`} points={toPoints(l.points)} />
        ))}

      {step && step.floor === floor && step.points.length > 1 && (
        <polyline className="route-line" points={toPoints(step.points)} />
      )}

      {/* start of the route, or where you are in turn-by-turn */}
      {(() => {
        const p = step ? step.points[0] : route.lines[0].points[0];
        const f = step ? step.floor : route.lines[0].floor;
        return f === floor && <circle className="route-dot" cx={p.x} cy={p.y} r={8} />;
      })()}

      {last.floor === floor && <circle className="route-dot end" cx={endPt.x} cy={endPt.y} r={10} />}
    </svg>
  );
}
