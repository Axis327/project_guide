# Map Viewer

Web-based indoor map viewer for ProjectGuide

https://github.com/user-attachments/assets/d8f08559-d66f-4577-ae0e-420b389cabb8

## What it does currently
- Ingests venue metadata (`venue-bundle.json`) and per-floor SVG floorplans
  - Uses test data handcrafted from Oakville Place (Oakville, ON) map data
- Renders interactive SVG layers with tap-to-select polygon highlighting
- Projects labels onto screen overlay with viewport culling
- Basic drag panning, zoom controls, floor switching, layer toggling
- Directory search + tap-a-store info panel
- Directions (Dijkstra) across floors, overview + step-by-step mode that rotates the map to your heading

## Directions / walking network
Each floor svg has a hidden `<g class="nav-graph">` layer with `<polyline>`s along the corridor centerlines.
Lines that share an exact point are joined there. Stores, entrances and connectors snap to the closest line,
so a new map only needs this layer drawn. If a store snaps to the wrong corridor, add `data-door="x,y"` to its polygon.
Add `?debugnav` to the url to see the network.

Deep link params: `?focus=zone-hm` (open a place), `?from=qr-l1-north` (start point, what the QR codes would carry).

## Run locally

```
npm install
npm run dev
```
