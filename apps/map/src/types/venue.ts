export interface Point {
  x: number;
  y: number;
}

export interface Unit {
  svg_id: string;
  name: string;
  layer: string;
  category: string;
  min_zoom: number;
  label_anchor: Point;
}

export interface Entrance {
  anchor_id: string;
  name: string;
  position: Point;
}

export type FloorKey = "L1" | "L2";
export type FloorDirection = "up" | "down";

export interface Floor {
  short_name: FloorKey;
  name: string;
  level_number: number;
  svg_file?: string;
  units: Unit[];
  entrances: Entrance[];
}

export interface Connection {
  svg_id: string;
  name: string;
  type: "elevator" | "stairs" | "escalator";
  is_accessible: boolean;
  position: Point;
  endpoints: { floor: FloorKey }[];
}

export interface Category {
  name: string;
  color: string;
}

export interface VenueBundle {
  categories: Category[];
  floors: Floor[];
  connections: Connection[];
}

// parsed from the .nav-graph layer of each floor svg
export interface NavGraphFloor {
  nodes: Record<string, Point>;
  edges: [string, string][];
  doors: Record<string, Point>;
}

export type NavGraphData = Record<FloorKey, NavGraphFloor>;

// anything you can search for / route to / start from
export interface Place {
  id: string;
  kind: "unit" | "entrance" | "connector";
  svgId: string | null; // for highlighting, entrances have no polygon
  name: string;
  floor: FloorKey;
  point: Point;
  category?: string;
  layer?: string;
  connection?: Connection;
}

export interface RouteStep {
  floor: FloorKey;
  text: string;
  points: Point[];
}

export interface Route {
  from: Place;
  to: Place;
  // full polyline per floor, used for drawing
  lines: { floor: FloorKey; points: Point[] }[];
  steps: RouteStep[];
}

export interface CameraState {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface LayerVisibility {
  washrooms: boolean;
  entrances: boolean;
  connectors: boolean;
}

export interface FloorToastState {
  text: string;
  dir: FloorDirection;
  id: number;
}

export interface PlacedLabel {
  id: string;
  name: string;
  x: number;
  y: number;
  selected: boolean;
}