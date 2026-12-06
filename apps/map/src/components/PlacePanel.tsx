import type { Place, Route } from "../types/venue";
import { floorLabel } from "../utils/places";
import { PlaceSearch } from "./PlaceSearch";

export type PanelMode = "info" | "pickStart" | "overview" | "nav";

interface PlacePanelProps {
  place: Place;
  mode: PanelMode;
  places: Place[];
  route: Route | null;
  stepIdx: number;
  onClose: () => void;
  onDirections: () => void;
  onPickStart: (p: Place) => void;
  onStartNav: () => void;
  onStep: (delta: number) => void;
  onExitNav: () => void;
}

const LAYER_LABELS: Record<string, string> = {
  Anchor: "Anchor store",
  Polygon: "Store",
  Kiosk: "Kiosk",
  Washroom: "Washroom",
};

export function PlacePanel({
  place,
  mode,
  places,
  route,
  stepIdx,
  onClose,
  onDirections,
  onPickStart,
  onStartNav,
  onStep,
  onExitNav,
}: PlacePanelProps) {
  const conn = place.connection;

  return (
    <div className={`place-panel mode-${mode}`}>
      <button className="panel-close" onClick={onClose}>
        ✕
      </button>

      {mode === "info" && (
        <>
          <b>{place.name}</b>
          {place.category && <p>Category: {place.category}</p>}
          <p>Floor: {floorLabel(place.floor)}</p>
          {place.layer && <p>Type: {LAYER_LABELS[place.layer] ?? place.layer}</p>}
          {conn && (
            <>
              <p>Type: {conn.type}</p>
              <p>Floors: {conn.endpoints.map((e) => e.floor).join(", ")}</p>
              <p>Accessible: {conn.is_accessible ? "yes" : "no"}</p>
            </>
          )}
          <button onClick={onDirections}>Directions</button>
        </>
      )}

      {mode === "pickStart" && (
        <>
          <b>Directions to {place.name}</b>
          <p>Where are you right now?</p>
          <PlaceSearch
            places={places}
            kinds={["unit", "entrance"]}
            excludeId={place.id}
            placeholder="Nearest store or entrance..."
            onPick={onPickStart}
            autoFocus
          />
          {/* TODO: hook up camera + qr decoding. qr codes would just carry an anchor id like ?from=qr-l1-north */}
          <button disabled>Scan QR code (coming soon)</button>
        </>
      )}

      {mode === "overview" && route && (
        <>
          <b>{route.from.name} → {route.to.name}</b>
          {/* TODO: walking time estimate, need real-world scale of the svgs first */}
          <ol>
            {route.steps.map((s, i) => (
              <li key={i}>{s.text}</li>
            ))}
          </ol>
          <button onClick={onStartNav}>Start</button>
          <button onClick={onDirections}>Change start</button>
        </>
      )}

      {mode === "overview" && !route && (
        <>
          <b>{place.name}</b>
          <p>Couldn't find a route there.</p>
          <button onClick={onDirections}>Try another start</button>
        </>
      )}

      {mode === "nav" && route && (
        <>
          <p>
            Step {stepIdx + 1} of {route.steps.length} ({floorLabel(route.steps[stepIdx].floor)})
          </p>
          <b>{route.steps[stepIdx].text}</b>
          <div>
            <button disabled={stepIdx === 0} onClick={() => onStep(-1)}>
              Prev
            </button>
            {stepIdx < route.steps.length - 1 ? (
              <button onClick={() => onStep(1)}>Next</button>
            ) : (
              <button onClick={onClose}>Done</button>
            )}
            <button onClick={onExitNav}>Exit</button>
          </div>
        </>
      )}
    </div>
  );
}
