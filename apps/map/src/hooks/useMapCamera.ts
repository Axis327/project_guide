import { useEffect, useRef, useState } from "react";
import type { PointerEvent, RefObject, WheelEvent } from "react";
import {
  MAX_SCALE,
  MIN_SCALE,
  RESET_ANGLE_DURATION_MS,
  ROTATION_RESET_THRESHOLD,
  VIEWBOX_H,
  VIEWBOX_W,
} from "../constants/map";
import type { CameraState, Point } from "../types/venue";
import { normalizeAngle, screenToWorld } from "../utils/mapMath";

interface PinchSnapshot {
  dist: number;
  angle: number;
  midX: number;
  midY: number;
}

export function useMapCamera(
  viewportRef: RefObject<HTMLDivElement | null>,
  fitTrigger: unknown
) {
  const [camera, setCamera] = useState<CameraState>({
    x: 0,
    y: 0,
    scale: 0.4,
    rotation: 0,
  });

  const pointersRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<PinchSnapshot | null>(null);
  const movedRef = useRef(false);
  const resetAnimRef = useRef<number | null>(null);
  // latest camera for animations kicked off from stale closures (search, directions)
  const cameraRef = useRef(camera);
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  // center and fit the floorplan when data loads
  useEffect(() => {
    if (!viewportRef.current) return;
    const { clientWidth, clientHeight } = viewportRef.current;
    const fitScale =
      Math.min(clientWidth / VIEWBOX_W, clientHeight / VIEWBOX_H) * 0.95;

    setCamera({
      scale: fitScale,
      x: (clientWidth - VIEWBOX_W * fitScale) / 2,
      y: (clientHeight - VIEWBOX_H * fitScale) / 2,
      rotation: 0,
    });
  }, [fitTrigger, viewportRef]);

  // stop browsers from hijacking pinch/scroll gestures
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const prevent = (e: Event) => e.preventDefault();

    el.addEventListener("touchmove", prevent, { passive: false });
    el.addEventListener("gesturestart", prevent, { passive: false });
    el.addEventListener("wheel", prevent, { passive: false });

    return () => {
      el.removeEventListener("touchmove", prevent);
      el.removeEventListener("gesturestart", prevent);
      el.removeEventListener("wheel", prevent);
      if (resetAnimRef.current) cancelAnimationFrame(resetAnimRef.current);
    };
  }, [viewportRef]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (resetAnimRef.current) {
      cancelAnimationFrame(resetAnimRef.current);
      resetAnimRef.current = null;
    }

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedRef.current = false;

    if (pointersRef.current.size === 2 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchRef.current = {
        dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
        angle: Math.atan2(p2.y - p1.y, p2.x - p1.x),
        midX: (p1.x + p2.x) / 2 - rect.left,
        midY: (p1.y + p2.y) / 2 - rect.top,
      };
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.hypot(dx, dy) > 3) movedRef.current = true;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      setCamera((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
      return;
    }

    if (pointersRef.current.size === 2 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const midX = (p1.x + p2.x) / 2 - rect.left;
      const midY = (p1.y + p2.y) / 2 - rect.top;

      const last = pinchRef.current;
      if (last && last.dist > 0) {
        const factor = dist / last.dist;
        let dAngle = angle - last.angle;
        if (dAngle > Math.PI) dAngle -= 2 * Math.PI;
        if (dAngle < -Math.PI) dAngle += 2 * Math.PI;

        const cosD = Math.cos(dAngle);
        const sinD = Math.sin(dAngle);

        setCamera((c) => {
          const nextScale = Math.min(Math.max(c.scale * factor, MIN_SCALE), MAX_SCALE);
          const ratio = nextScale / c.scale;
          const vx = last.midX - c.x;
          const vy = last.midY - c.y;
          return {
            scale: nextScale,
            rotation: c.rotation + (dAngle * 180) / Math.PI,
            x: midX - (vx * cosD - vy * sinD) * ratio,
            y: midY - (vx * sinD + vy * cosD) * ratio,
          };
        });
      }

      pinchRef.current = { dist, angle, midX, midY };
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
  };

  const zoomBy = (factor: number) => {
    if (!viewportRef.current) return;
    const cx = viewportRef.current.clientWidth / 2;
    const cy = viewportRef.current.clientHeight / 2;

    setCamera((prev) => {
      const nextScale = Math.min(Math.max(prev.scale * factor, MIN_SCALE), MAX_SCALE);
      const ratio = nextScale / prev.scale;
      return {
        ...prev,
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    zoomBy(e.deltaY < 0 ? 1.15 : 0.85);
  };

  const resetRotation = () => {
    if (!viewportRef.current) return;
    if (resetAnimRef.current) cancelAnimationFrame(resetAnimRef.current);

    const cx = viewportRef.current.clientWidth / 2;
    const cy = viewportRef.current.clientHeight / 2;
    const start = camera;
    const startRot = normalizeAngle(start.rotation);
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min((now - startTime) / RESET_ANGLE_DURATION_MS, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const currentRot = startRot * (1 - ease);
      const dRad = ((currentRot - start.rotation) * Math.PI) / 180;
      const cosD = Math.cos(dRad);
      const sinD = Math.sin(dRad);
      const vx = cx - start.x;
      const vy = cy - start.y;

      setCamera({
        ...start,
        rotation: t === 1 ? 0 : currentRot,
        x: cx - (vx * cosD - vy * sinD),
        y: cy - (vx * sinD + vy * cosD),
      });

      if (t < 1) {
        resetAnimRef.current = requestAnimationFrame(step);
      } else {
        resetAnimRef.current = null;
      }
    };

    resetAnimRef.current = requestAnimationFrame(step);
  };

  // animate so world point `target` ends up at screen point `screenPt`.
  // interpolating the world point (not camera x/y) keeps it from swinging around when rotating
  const flyTo = (
    target: Point,
    screenPt: Point,
    scale: number,
    rotation?: number, // undefined = keep current angle
    duration = 500
  ) => {
    if (resetAnimRef.current) cancelAnimationFrame(resetAnimRef.current);

    const start = cameraRef.current;
    const startWorld = screenToWorld(screenPt.x, screenPt.y, start);
    const nextScale = Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE);
    const dRot = rotation === undefined ? 0 : normalizeAngle(rotation - start.rotation);
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const wx = startWorld.x + (target.x - startWorld.x) * ease;
      const wy = startWorld.y + (target.y - startWorld.y) * ease;
      const s = start.scale + (nextScale - start.scale) * ease;
      const rot = start.rotation + dRot * ease;
      const rad = (rot * Math.PI) / 180;

      setCamera({
        scale: s,
        rotation: rot,
        x: screenPt.x - (wx * Math.cos(rad) - wy * Math.sin(rad)) * s,
        y: screenPt.y - (wx * Math.sin(rad) + wy * Math.cos(rad)) * s,
      });

      resetAnimRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };

    resetAnimRef.current = requestAnimationFrame(step);
  };

  const showResetRotation =
    Math.abs(normalizeAngle(camera.rotation)) > ROTATION_RESET_THRESHOLD;

  return {
    camera,
    movedRef,
    showResetRotation,
    zoomBy,
    resetRotation,
    flyTo,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onPointerLeave: onPointerUp,
      onWheel,
    },
  };
}