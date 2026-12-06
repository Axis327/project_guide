import type { ReactNode } from "react";
import { FLOORS } from "../constants/map";
import type { FloorKey, LayerVisibility } from "../types/venue";

interface MapControlsProps {
  activeFloor: FloorKey;
  layers: LayerVisibility;
  isFullscreen: boolean;
  showResetRotation: boolean;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onSelectFloor: (floor: FloorKey) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleFullscreen: () => void;
  onResetRotation: () => void;
  search?: ReactNode;
}

export function MapControls({
  activeFloor,
  layers,
  isFullscreen,
  showResetRotation,
  onToggleLayer,
  onSelectFloor,
  onZoomIn,
  onZoomOut,
  onToggleFullscreen,
  onResetRotation,
  search,
}: MapControlsProps) {
  return (
    <>
      <div className="top-left-controls">
        {search}
        <div className="layer-toggles">
          <button
            className={layers.washrooms ? "active" : ""}
            onClick={() => onToggleLayer("washrooms")}
          >
            Bathrooms
          </button>
          <button
            className={layers.entrances ? "active" : ""}
            onClick={() => onToggleLayer("entrances")}
          >
            Entrances
          </button>
          <button
            className={layers.connectors ? "active" : ""}
            onClick={() => onToggleLayer("connectors")}
          >
            Elevators/Stairs
          </button>
        </div>
      </div>

      <div className="top-right-controls">
        {FLOORS.map((fl) => (
          <button
            key={fl}
            className={activeFloor === fl ? "active" : ""}
            onClick={() => onSelectFloor(fl)}
          >
            {fl}
          </button>
        ))}
      </div>

      <div className="bottom-left-controls">
        <button onClick={onZoomIn}>+</button>
        <button onClick={onZoomOut}>−</button>
        <button onClick={onToggleFullscreen}>
          {isFullscreen ? "Exit FS" : "Fullscreen (test)"}
        </button>
      </div>

      {showResetRotation && (
        <div className="bottom-right-controls">
          <button onClick={onResetRotation}>Reset Angle</button>
        </div>
      )}
    </>
  );
}