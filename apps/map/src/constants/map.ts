import type { FloorKey } from "../types/venue";

export const VIEWBOX_W = 2000;
export const VIEWBOX_H = 1125;

export const FLOORS: FloorKey[] = ["L1", "L2"];

export const MIN_SCALE = 0.15;
export const MAX_SCALE = 2.5;

// lower = labels appear earlier, higher = later
export const LABEL_BASE_SCALE = 0.55;

export const ROTATION_RESET_THRESHOLD = 15;
export const RESET_ANGLE_DURATION_MS = 220;
export const FLOOR_TOAST_DURATION_MS = 2250;

export const LABEL_STAGGER_OFFSETS: [number, number][] = [
  [0, 0],
  [0, -24],
  [0, 24],
  [0, -48],
  [0, 48],
  [-55, -24],
  [55, -24],
  [-55, 24],
  [55, 24],
];