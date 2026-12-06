import type { MouseEvent, PointerEvent, ReactNode, RefObject, WheelEvent } from "react";
import type { CameraState, FloorKey } from "../types/venue";

interface MapViewportProps {
  viewportRef: RefObject<HTMLDivElement | null>;
  camera: CameraState;
  activeFloor: FloorKey;
  floorOrigin: string;
  svgMarkup: Record<FloorKey, string>;
  highlights: { floor: FloorKey; id: string; fill: string; stroke: string }[];
  showWashrooms: boolean;
  showNavDebug?: boolean;
  stageOverlay?: ReactNode;
  onMapClick: (e: MouseEvent<HTMLDivElement>) => void;
  handlers: {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => void;
    onWheel: (e: WheelEvent<HTMLDivElement>) => void;
  };
  children?: ReactNode;
}

export function MapViewport({
  viewportRef,
  camera,
  activeFloor,
  floorOrigin,
  svgMarkup,
  highlights,
  showWashrooms,
  showNavDebug,
  stageOverlay,
  onMapClick,
  handlers,
  children,
}: MapViewportProps) {
  return (
    <>
      {/* highlight selected / route start zones + dim washrooms when toggled off */}
      <style>{`
        ${highlights
          .map(
            (h) => `#axis-floorplan-${h.floor.toLowerCase()} #${h.id} {
                 fill: ${h.fill} !important;
                 stroke: ${h.stroke} !important;
                 stroke-width: 3px !important;
               }`
          )
          .join("\n")}
        ${!showWashrooms ? `.zone-washroom { opacity: 0.15; }` : ""}
        ${showNavDebug ? `.nav-graph { display: inline !important; }` : ""}
      `}</style>

      <div
        ref={viewportRef}
        className="map-viewport"
        {...handlers}
        onClick={onMapClick}
      >
        <div
          className="map-stage"
          style={{
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) rotate(${camera.rotation}deg) scale(${camera.scale})`,
          }}
        >
          <div
            className={`svg-floor-layer ${activeFloor === "L1" ? "visible" : "below"}`}
            style={{ transformOrigin: floorOrigin }}
            dangerouslySetInnerHTML={{ __html: svgMarkup.L1 }}
          />
          <div
            className={`svg-floor-layer ${activeFloor === "L2" ? "visible" : "above"}`}
            style={{ transformOrigin: floorOrigin }}
            dangerouslySetInnerHTML={{ __html: svgMarkup.L2 }}
          />
          {stageOverlay}
        </div>

        {children}
      </div>
    </>
  );
}