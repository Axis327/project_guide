import { useMemo } from "react";
import type { RefObject } from "react";
import { LABEL_BASE_SCALE } from "../constants/map";
import type {
  CameraState,
  Floor,
  FloorDirection,
  FloorKey,
  LayerVisibility,
  VenueBundle,
} from "../types/venue";
import { computeVisibleLabels, worldToScreen } from "../utils/mapMath";

interface MapOverlaysProps {
  bundle: VenueBundle | null;
  currentFloor: Floor | null;
  activeFloor: FloorKey;
  floorDir: FloorDirection | null;
  camera: CameraState;
  viewportRef: RefObject<HTMLDivElement | null>;
  layers: LayerVisibility;
  selectedId: string | null;
  hereId?: string | null; // entrance the qr code was scanned at
}

export function MapOverlays({
  bundle,
  currentFloor,
  activeFloor,
  floorDir,
  camera,
  viewportRef,
  layers,
  selectedId,
  hereId,
}: MapOverlaysProps) {
  const relativeZoom = camera.scale / LABEL_BASE_SCALE;

  const visibleLabels = useMemo(() => {
    if (!currentFloor || !viewportRef.current) return [];
    return computeVisibleLabels(
      currentFloor.units,
      camera,
      viewportRef.current.clientWidth,
      viewportRef.current.clientHeight,
      relativeZoom,
      layers.washrooms,
      selectedId
    );
  }, [currentFloor, camera, viewportRef, relativeZoom, layers.washrooms, selectedId]);

  if (!currentFloor || !bundle) return null;

  return (
    <div
      key={activeFloor}
      className={`label-overlay ${floorDir ? `enter-${floorDir}` : ""}`}
    >
      {visibleLabels.map((lbl) => (
        <div
          key={lbl.id}
          className={`map-label ${lbl.selected ? "selected" : ""}`}
          style={{
            transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -50%)`,
          }}
        >
          {lbl.name}
        </div>
      ))}

      {currentFloor.entrances.map((ent) => {
        const isHere = ent.anchor_id === hereId;
        // the "you are here" tag stays visible even with the entrances layer off
        if (!layers.entrances && !isHere) return null;
        const pos = worldToScreen(ent.position.x, ent.position.y, camera);
        return (
          <div
            key={ent.anchor_id}
            className={`map-tag entrance ${isHere ? "here" : ""}`}
            style={{
              transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
            }}
          >
            {isHere ? "YOU ARE HERE" : "IN"}
          </div>
        );
      })}

      {layers.connectors &&
        bundle.connections
          .filter((c) => c.endpoints.some((ep) => ep.floor === activeFloor))
          .map((conn) => {
            const pos = worldToScreen(conn.position.x, conn.position.y, camera);
            return (
              <div
                key={conn.svg_id}
                className="map-tag connector"
                style={{
                  transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
                }}
              >
                {conn.type === "elevator" ? "ELEV" : conn.type === "escalator" ? "ESC" : "STAIR"}
              </div>
            );
          })}
    </div>
  );
}