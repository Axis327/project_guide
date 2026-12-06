import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { FLOOR_TOAST_DURATION_MS, VIEWBOX_H, VIEWBOX_W } from "../constants/map";
import type {
  CameraState,
  FloorDirection,
  FloorKey,
  FloorToastState,
} from "../types/venue";
import { screenToWorld } from "../utils/mapMath";

export function useFloorNavigation(
  initialFloor: FloorKey,
  viewportRef: RefObject<HTMLDivElement | null>,
  camera: CameraState,
  onFloorChange?: () => void
) {
  const [activeFloor, setActiveFloor] = useState<FloorKey>(initialFloor);
  const [floorDir, setFloorDir] = useState<FloorDirection | null>(null);
  const [floorOrigin, setFloorOrigin] = useState(
    `${VIEWBOX_W / 2}px ${VIEWBOX_H / 2}px`
  );
  const [floorToast, setFloorToast] = useState<FloorToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const switchFloor = (next: FloorKey) => {
    if (next === activeFloor) return;
    const dir: FloorDirection = next === "L2" ? "up" : "down";

    // anchor depth-zoom to whatever is currently centered on screen
    if (viewportRef.current) {
      const cx = viewportRef.current.clientWidth / 2;
      const cy = viewportRef.current.clientHeight / 2;
      const { x, y } = screenToWorld(cx, cy, camera);
      setFloorOrigin(`${x}px ${y}px`);
    }

    setFloorDir(dir);
    setActiveFloor(next);
    onFloorChange?.();

    setFloorToast({
      text: dir === "up" ? "↑ Level 2" : "↓ Level 1",
      dir,
      id: Date.now(),
    });

    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => setFloorToast(null),
      FLOOR_TOAST_DURATION_MS
    );
  };

  return { activeFloor, floorDir, floorOrigin, floorToast, switchFloor };
}