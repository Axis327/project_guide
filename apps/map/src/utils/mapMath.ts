import { LABEL_STAGGER_OFFSETS } from "../constants/map";
import type { CameraState, PlacedLabel, Point, Unit } from "../types/venue";

export function normalizeAngle(deg: number): number {
  return (((deg % 360) + 540) % 360) - 180;
}

export function worldToScreen(wx: number, wy: number, camera: CameraState): Point {
  const rad = (camera.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: camera.x + (wx * cos - wy * sin) * camera.scale,
    y: camera.y + (wx * sin + wy * cos) * camera.scale,
  };
}

export function screenToWorld(sx: number, sy: number, camera: CameraState): Point {
  const rad = (camera.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = (sx - camera.x) / camera.scale;
  const dy = (sy - camera.y) / camera.scale;
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}

export function computeVisibleLabels(
  units: Unit[],
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  relativeZoom: number,
  showWashrooms: boolean,
  selectedId: string | null
): PlacedLabel[] {
  const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];

  const candidates = units
    .filter(
      (u) =>
        (showWashrooms || !u.category.toLowerCase().includes("washroom")) &&
        (relativeZoom >= u.min_zoom || selectedId === u.svg_id)
    )
    .sort((a, b) => {
      if (a.svg_id === selectedId) return -1;
      if (b.svg_id === selectedId) return 1;
      return a.min_zoom - b.min_zoom;
    });

  const result: PlacedLabel[] = [];

  for (const u of candidates) {
    const { x: baseX, y: baseY } = worldToScreen(
      u.label_anchor.x,
      u.label_anchor.y,
      camera
    );

    if (baseX < -80 || baseX > viewportW + 80 || baseY < -30 || baseY > viewportH + 30) {
      continue;
    }

    const w = Math.min(u.name.length * 6.5 + 14, 140);
    const h = 22;

    let chosenX = baseX;
    let chosenY = baseY;
    let chosenBox = {
      x1: baseX - w / 2,
      y1: baseY - h / 2,
      x2: baseX + w / 2,
      y2: baseY + h / 2,
    };

    for (const [ox, oy] of LABEL_STAGGER_OFFSETS) {
      const tx = baseX + ox;
      const ty = baseY + oy;
      const box = {
        x1: tx - w / 2,
        y1: ty - h / 2,
        x2: tx + w / 2,
        y2: ty + h / 2,
      };
      const overlaps = placed.some(
        (p) => box.x1 < p.x2 && box.x2 > p.x1 && box.y1 < p.y2 && box.y2 > p.y1
      );
      if (!overlaps) {
        chosenX = tx;
        chosenY = ty;
        chosenBox = box;
        break;
      }
    }

    placed.push(chosenBox);
    result.push({
      id: u.svg_id,
      name: u.name,
      x: chosenX,
      y: chosenY,
      selected: u.svg_id === selectedId,
    });
  }

  return result;
}