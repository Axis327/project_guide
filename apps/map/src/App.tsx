import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { FloorToast } from "./components/FloorToast";
import { MapControls } from "./components/MapControls";
import { MapOverlays } from "./components/MapOverlays";
import { MapViewport } from "./components/MapViewport";
import { PlacePanel } from "./components/PlacePanel";
import type { PanelMode } from "./components/PlacePanel";
import { PlaceSearch } from "./components/PlaceSearch";
import { RouteLayer } from "./components/RouteLayer";
import { useFloorNavigation } from "./hooks/useFloorNavigation";
import { useFullscreen } from "./hooks/useFullScreen";
import { useMapCamera } from "./hooks/useMapCamera";
import { useVenueData } from "./hooks/useVenueData";
import type { FloorKey, LayerVisibility, Place, Point, Route } from "./types/venue";
import { buildPlaces, connectorPlaceId } from "./utils/places";
import { computeRoute } from "./utils/routing";
import "./App.css";

// keep in sync with .place-panel in App.css
const WIDE_QUERY = "(min-width: 768px)";
const PANEL_SPACE = 350;
const NAV_SHEET_H = 170;
const TOP_CONTROLS_H = 90;

export default function App() {
  const viewportRef = useRef<HTMLDivElement>(null);

  // qr deep-link params: ?venue=oakville-place&floor=L1&focus=zone-hm&from=qr-l1-north
  // ?debugnav shows the walking network drawn in the svgs
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialFloor: FloorKey = params.get("floor") === "L1" ? "L1" : "L2";

  const { bundle, navGraph, svgMarkup } = useVenueData(params.get("venue") ?? undefined);
  const { camera, movedRef, showResetRotation, zoomBy, resetRotation, flyTo, handlers } =
    useMapCamera(viewportRef, bundle);

  const [selectedId, setSelectedId] = useState<string | null>(params.get("focus"));
  const [mode, setMode] = useState<PanelMode>("info");
  const [startId, setStartId] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [layers, setLayers] = useState<LayerVisibility>({
    washrooms: true,
    entrances: true,
    connectors: true,
  });

  const { activeFloor, floorDir, floorOrigin, floorToast, switchFloor } =
    useFloorNavigation(initialFloor, viewportRef, camera);

  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const currentFloor = useMemo(() => {
    if (!bundle) return null;
    return bundle.floors.find((f) => f.short_name === activeFloor) ?? null;
  }, [bundle, activeFloor]);

  const places = useMemo(() => (bundle ? buildPlaces(bundle) : []), [bundle]);
  const selectedPlace = places.find((p) => p.id === selectedId) ?? null;
  const startPlace = places.find((p) => p.id === startId) ?? null;

  const route = useMemo(() => {
    if (!selectedPlace || !startPlace || !navGraph || !bundle) return null;
    return computeRoute(startPlace, selectedPlace, navGraph, bundle, places);
  }, [selectedPlace, startPlace, navGraph, bundle, places]);

  const routeActive = route && (mode === "overview" || mode === "nav");

  // where on screen to put things so the panel doesn't cover them
  const getView = (forMode: PanelMode) => {
    const el = viewportRef.current!;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (window.matchMedia(WIDE_QUERY).matches) {
      return { center: { x: PANEL_SPACE + (w - PANEL_SPACE) / 2, y: h / 2 }, w: w - PANEL_SPACE, h };
    }
    // bottom sheet on phones (a lot shorter during turn-by-turn) + search/toggles on top
    const bottom = forMode === "nav" ? h - NAV_SHEET_H : h * 0.55;
    const visibleH = bottom - TOP_CONTROLS_H;
    return { center: { x: w / 2, y: TOP_CONTROLS_H + visibleH / 2 }, w, h: visibleH };
  };

  const goToPlace = (place: Place) => {
    if (place.floor !== activeFloor) switchFloor(place.floor);
    setSelectedId(place.id);
    setMode("info");
    flyTo(place.point, getView("info").center, Math.max(camera.scale, 0.9));
  };

  const fitPoints = (pts: Point[], forMode: PanelMode, rotation: number) => {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const bw = Math.max(...xs) - Math.min(...xs);
    const bh = Math.max(...ys) - Math.min(...ys);
    const view = getView(forMode);
    const scale = Math.min(view.w / (bw + 160), view.h / (bh + 160), 1.6);
    const mid = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 };
    flyTo(mid, view.center, scale, rotation);
  };

  // overview: whole route (both floors) in view, on the start floor, north-up, no rotation
  const showOverview = (r: Route) => {
    if (r.from.floor !== activeFloor) switchFloor(r.from.floor);
    fitPoints(r.lines.flatMap((l) => l.points), "overview", 0);
  };

  // turn-by-turn: rotate so the current step points up the screen
  const showStep = (r: Route, idx: number) => {
    const step = r.steps[idx];
    if (step.floor !== activeFloor) switchFloor(step.floor);
    if (step.points.length < 2) {
      flyTo(step.points[0], getView("nav").center, Math.max(camera.scale, 1.2));
      return;
    }
    const [a, b] = step.points;
    const heading = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    fitPoints(step.points, "nav", -90 - heading);
  };

  // deep link focus: wait for data, then jump to it. the timeout lets the
  // initial fit-to-screen in useMapCamera land first, otherwise we animate from a stale camera
  const didInitialFocus = useRef(false);
  useEffect(() => {
    if (didInitialFocus.current || !selectedPlace || !viewportRef.current) return;
    didInitialFocus.current = true;
    const place = selectedPlace;
    window.setTimeout(() => goToPlace(place), 50);
    // only runs once on load, goToPlace being a fresh fn each render doesn't matter
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlace]);

  const closePanel = () => {
    setSelectedId(null);
    setMode("info");
  };

  // came in through a qr code -> we know where they are, but only for that first lookup.
  // after that always ask again, a stale start point is just confusing
  const qrStartUsed = useRef(false);
  const handleDirections = () => {
    const qrStart = places.find((p) => p.id === params.get("from"));
    if (!qrStartUsed.current && qrStart && selectedPlace && navGraph && bundle) {
      qrStartUsed.current = true;
      if (qrStart.id !== selectedPlace.id) {
        handlePickStart(qrStart);
        return;
      }
    }
    setStartId(null);
    setMode("pickStart");
  };

  const handlePickStart = (p: Place) => {
    setStartId(p.id);
    setMode("overview");
    if (!selectedPlace || !navGraph || !bundle) return;
    const r = computeRoute(p, selectedPlace, navGraph, bundle, places);
    if (r) showOverview(r);
  };

  const startNav = () => {
    if (!route) return;
    setMode("nav");
    setStepIdx(0);
    showStep(route, 0);
  };

  const changeStep = (delta: number) => {
    if (!route) return;
    const next = Math.min(Math.max(stepIdx + delta, 0), route.steps.length - 1);
    setStepIdx(next);
    showStep(route, next);
  };

  const exitNav = () => {
    setMode("overview");
    if (route) showOverview(route);
  };

  const handleSelectFloor = (floor: FloorKey) => {
    // keep the route around when flipping floors to look at it
    if (!routeActive) closePanel();
    switchFloor(floor);
  };

  const toggleLayer = (key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleMapClick = (e: MouseEvent<HTMLDivElement>) => {
    if (movedRef.current || !currentFloor || mode === "nav") return;
    const target = e.target as Element;
    const clickedId = target.id || target.parentElement?.id;

    if (!clickedId) {
      if (mode !== "overview") closePanel();
      return;
    }

    const isUnit = currentFloor.units.some((u) => u.svg_id === clickedId);
    const isConn = bundle?.connections.some((c) => c.svg_id === clickedId);
    const placeId = isUnit ? clickedId : isConn ? connectorPlaceId(clickedId, activeFloor) : null;

    if (placeId && placeId !== selectedId) {
      setSelectedId(placeId);
      setMode("info");
    } else if (mode !== "overview") {
      closePanel();
    }
  };

  const highlights = selectedPlace?.svgId
    ? [{ floor: selectedPlace.floor, id: selectedPlace.svgId, fill: "#93c5fd", stroke: "#1d4ed8" }]
    : [];

  const labelSelectedId =
    selectedPlace && selectedPlace.floor === activeFloor ? selectedPlace.svgId : null;

  return (
    <div className="app-shell">
      <MapControls
        activeFloor={activeFloor}
        layers={layers}
        isFullscreen={isFullscreen}
        showResetRotation={showResetRotation}
        onToggleLayer={toggleLayer}
        onSelectFloor={handleSelectFloor}
        onZoomIn={() => zoomBy(1.25)}
        onZoomOut={() => zoomBy(0.8)}
        onToggleFullscreen={toggleFullscreen}
        onResetRotation={resetRotation}
        search={
          mode !== "nav" && (
            <PlaceSearch
              places={places}
              kinds={["unit"]}
              placeholder="Search stores, food..."
              onPick={goToPlace}
              className="main-search"
            />
          )
        }
      />

      <FloorToast toast={floorToast} />

      <MapViewport
        viewportRef={viewportRef}
        camera={camera}
        activeFloor={activeFloor}
        floorOrigin={floorOrigin}
        svgMarkup={svgMarkup}
        highlights={highlights}
        showWashrooms={layers.washrooms}
        showNavDebug={params.has("debugnav")}
        onMapClick={handleMapClick}
        handlers={handlers}
        stageOverlay={
          routeActive && (
            <RouteLayer
              route={route}
              floor={activeFloor}
              stepIdx={mode === "nav" ? stepIdx : null}
            />
          )
        }
      >
        <MapOverlays
          bundle={bundle}
          currentFloor={currentFloor}
          activeFloor={activeFloor}
          floorDir={floorDir}
          camera={camera}
          viewportRef={viewportRef}
          layers={layers}
          selectedId={labelSelectedId}
          hereId={params.get("from")}
        />
      </MapViewport>

      {selectedPlace && (
        <PlacePanel
          place={selectedPlace}
          mode={mode}
          places={places}
          route={route}
          stepIdx={stepIdx}
          onClose={closePanel}
          onDirections={handleDirections}
          onPickStart={handlePickStart}
          onStartNav={startNav}
          onStep={changeStep}
          onExitNav={exitNav}
        />
      )}
    </div>
  );
}
