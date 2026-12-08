# project_guide

Indoor maps, directory search and route guidance.

## Structure

- `apps/map`: React + Vite map viewer (search, floors, directions)
- `apps/api`: Spring Boot backend, serves venue data and handles QR code redirects
- `apps/admin`: not started

## Running

**Backend** (port 8080): open `apps/api` in Eclipse as a Maven project and run `ApiApplication`, or run `mvn spring-boot:run` in `apps/api`.

**Map** (port 5173):

```
cd apps/map
npm install
npm run dev
```

Open http://localhost:5173. To load data from the backend, put `VITE_API_URL=/api` in `apps/map/.env`. Without it (or with the backend off) the map uses the copy in `apps/map/public`.

## QR codes

A QR code points at `http://<pc-address>:8080/q/<entrance>`, e.g. `/q/qr-l1-south`. The backend redirects to the map with that entrance as "you are here".

More detail: [apps/map/README.md](apps/map/README.md), [apps/api/README.md](apps/api/README.md).
