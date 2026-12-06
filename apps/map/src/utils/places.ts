import type { FloorKey, Place, VenueBundle } from "../types/venue";

// connectors exist on both floors with the same svg id, so their place id includes the floor
export const connectorPlaceId = (svgId: string, floor: FloorKey) => `${svgId}@${floor}`;

export function buildPlaces(bundle: VenueBundle): Place[] {
  const places: Place[] = [];

  for (const floor of bundle.floors) {
    for (const u of floor.units) {
      places.push({
        id: u.svg_id,
        kind: "unit",
        svgId: u.svg_id,
        name: u.name,
        floor: floor.short_name,
        point: u.label_anchor,
        category: u.category,
        layer: u.layer,
      });
    }
    for (const e of floor.entrances) {
      places.push({
        id: e.anchor_id,
        kind: "entrance",
        svgId: null,
        name: e.name,
        floor: floor.short_name,
        point: e.position,
      });
    }
  }

  for (const c of bundle.connections) {
    for (const ep of c.endpoints) {
      places.push({
        id: connectorPlaceId(c.svg_id, ep.floor),
        kind: "connector",
        svgId: c.svg_id,
        name: c.name,
        floor: ep.floor,
        point: c.position,
        connection: c,
      });
    }
  }

  return places;
}

export function searchPlaces(places: Place[], query: string, kinds: Place["kind"][]) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return places
    .filter((p) => kinds.includes(p.kind))
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q)
    )
    .sort((a, b) => {
      // names that start with the query first, then alphabetical
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.localeCompare(b.name);
    })
    .slice(0, 8);
}

export const floorLabel = (floor: FloorKey) => (floor === "L1" ? "Level 1" : "Level 2");
