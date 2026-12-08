# apps/api

Small Spring Boot backend (Java 21, Maven) for the map app in `apps/map`. It serves the venue JSON and floor SVGs, and redirects QR code scans to the map.

## Endpoints

| Endpoint | What it does |
|---|---|
| `GET /api/venues/{venueId}/bundle` | Returns `venue-bundle.json` |
| `GET /api/venues/{venueId}/svg/{file}` | Returns a floor SVG (e.g. `oakville-place-l1.svg`) |
| `GET /q/{anchorId}` | 302 redirect to the map with the start point set (e.g. `/q/qr-l1-north`) |

Unknown venues, files and entrances return 404.

Data lives in `src/main/resources/venues/<venueId>/`. The SVGs are served byte-for-byte, because the routing reads the hidden `nav-graph` layer inside them.

## Run it

1. Open `apps/api` in Eclipse (File > Import > Maven > Existing Maven Projects), or run `mvn spring-boot:run` in this folder.
2. Start `ApiApplication` (port 8080).
3. Check `http://localhost:8080/api/venues/oakville-place/bundle` shows JSON.

## Run it with the map app

1. In `apps/map`, create a file named `.env` containing `VITE_API_URL=/api`.
2. Run `npm install` and `npm run dev` in `apps/map` (port 5173). Vite forwards `/api` to port 8080, so no CORS setup is needed.
3. Open the Network tab in the browser: requests should go to `/api/venues/...`.

## QR codes

Each printed QR code contains `http://<backend>/q/<anchorId>`:

- `qr-l1-north`, `qr-l1-south` (floor L1)
- `qr-l2-north`, `qr-l2-east` (floor L2)

Example: `http://localhost:8080/q/qr-l1-north` redirects to `http://localhost:5173/?venue=oakville-place&floor=L1&from=qr-l1-north`.

The map address comes from `app.map-url` in `src/main/resources/application.properties`. For testing from a phone, set it to `http://<your-laptop-ip>:5173` and use the same IP in the QR code (e.g. `http://192.168.1.25:8080/q/qr-l1-north`). Restart the backend after changing it. The phone must be on the same Wi-Fi.
