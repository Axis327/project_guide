import { useEffect, useState } from "react";
import type { FloorKey, NavGraphData, VenueBundle } from "../types/venue";
import { parseNavLayer } from "../utils/navGraph";

// no VITE_API_URL = files in public/
const API_URL: string | undefined = import.meta.env.VITE_API_URL?.replace(/\/+$/, "") || undefined;
const DEFAULT_VENUE_ID = "oakville-place";
const LOCAL_SVG_FILES: Record<FloorKey, string> = {
  L1: "oakville-place-l1.svg",
  L2: "oakville-place-l2.svg",
};

type VenueSource = "api" | "local";

interface LoadedVenue {
  bundle: VenueBundle;
  svgs: Record<FloorKey, string>;
}

async function fetchOk(url: string): Promise<Response> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res;
}

function svgFileFor(bundle: VenueBundle, floor: FloorKey): string {
  return bundle.floors.find((f) => f.short_name === floor)?.svg_file ?? LOCAL_SVG_FILES[floor];
}

async function loadVenue(bundleUrl: string, svgUrl: (file: string) => string): Promise<LoadedVenue> {
  const bundle = (await (await fetchOk(bundleUrl)).json()) as VenueBundle;
  const [l1, l2] = await Promise.all(
    (["L1", "L2"] as const).map(async (floor) => (await fetchOk(svgUrl(svgFileFor(bundle, floor)))).text()),
  );
  return { bundle, svgs: { L1: l1, L2: l2 } };
}

function loadFromApi(apiUrl: string, venueId: string): Promise<LoadedVenue> {
  const base = `${apiUrl}/venues/${encodeURIComponent(venueId)}`;
  return loadVenue(`${base}/bundle`, (file) => `${base}/svg/${encodeURIComponent(file)}`);
}

function loadFromLocal(): Promise<LoadedVenue> {
  return loadVenue("/venue-bundle.json", (file) => `/${file}`);
}

export function useVenueData(venueId: string = DEFAULT_VENUE_ID) {
  const [bundle, setBundle] = useState<VenueBundle | null>(null);
  const [navGraph, setNavGraph] = useState<NavGraphData | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<Record<FloorKey, string>>({
    L1: "",
    L2: "",
  });
  const [source, setSource] = useState<VenueSource | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<{ data: LoadedVenue; from: VenueSource }> {
      if (API_URL) {
        try {
          return { data: await loadFromApi(API_URL, venueId), from: "api" };
        } catch (err) {
          console.warn("api failed, using local data", err);
        }
      }
      return { data: await loadFromLocal(), from: "local" };
    }

    load()
      .then(({ data, from }) => {
        if (cancelled) return;
        setBundle(data.bundle);
        setNavGraph({ L1: parseNavLayer(data.svgs.L1, "L1"), L2: parseNavLayer(data.svgs.L2, "L2") });
        setSvgMarkup(data.svgs);
        setSource(from);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error(err);
        setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [venueId]);

  return { bundle, navGraph, svgMarkup, source, error };
}
