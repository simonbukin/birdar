import { NextRequest, NextResponse } from "next/server";
import { getCached, setCache } from "@/lib/cache";
import type {
  EBirdObservation,
  BirdSighting,
  BirdSightingsGeoJSON,
  BirdSightingFeature,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const EBIRD_BASE = "https://api.ebird.org/v2/data/obs/geo/recent";
const EBIRD_NOTABLE = "https://api.ebird.org/v2/data/obs/geo/recent/notable";
const CACHE_TTL = 5 * 60 * 1000;

async function fetchEBird(url: string, lat: string, lng: string): Promise<EBirdObservation[]> {
  const params = new URLSearchParams({
    lat,
    lng,
    dist: "25",
    back: "14",
  });

  if (url === EBIRD_BASE) {
    params.set("maxResults", "100");
  }

  const res = await fetch(`${url}?${params}`, {
    headers: { "X-eBirdApiToken": process.env.EBIRD_API_KEY! },
  });

  if (!res.ok) {
    throw new Error(`eBird API error: ${res.status} ${res.statusText}`);
  }

  return res.json() as Promise<EBirdObservation[]>;
}

function toGeoJSON(
  common: EBirdObservation[],
  notable: EBirdObservation[]
): BirdSightingsGeoJSON {
  const notableIds = new Set(notable.map((o) => o.subId));

  const features: BirdSightingFeature[] = [];
  const seen = new Set<string>();

  for (const obs of notable) {
    const key = `${obs.speciesCode}-${obs.subId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    features.push(toFeature(obs, "notable"));
  }

  for (const obs of common) {
    const key = `${obs.speciesCode}-${obs.subId}`;
    if (seen.has(key) || notableIds.has(obs.subId)) continue;
    seen.add(key);
    features.push(toFeature(obs, "common"));
  }

  return { type: "FeatureCollection", features };
}

function computeOpacity(ageHours: number): number {
  if (ageHours < 6) return 1.0;
  if (ageHours < 24) return 0.75;
  if (ageHours < 48) return 0.5;
  return 0.25;
}

function toFeature(
  obs: EBirdObservation,
  rarity: BirdSighting["rarity"]
): BirdSightingFeature {
  const obsDt = new Date(obs.obsDt);
  const ageHours = Math.max(0, (Date.now() - obsDt.getTime()) / (1000 * 60 * 60));
  const opacity = computeOpacity(ageHours);

  return {
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [obs.lng, obs.lat],
    },
    properties: {
      speciesCode: obs.speciesCode,
      comName: obs.comName,
      sciName: obs.sciName,
      locName: obs.locName,
      obsDt: obs.obsDt,
      howMany: obs.howMany ?? 1,
      lat: obs.lat,
      lng: obs.lng,
      rarity,
      ageHours: Math.round(ageHours * 10) / 10,
      opacity,
    },
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  if (!lat || !lng) {
    return NextResponse.json(
      { error: "lat and lng query params required" },
      { status: 400 }
    );
  }

  const roundedLat = parseFloat(lat).toFixed(2);
  const roundedLng = parseFloat(lng).toFixed(2);
  const cacheKey = `birds:nearby:${roundedLat}:${roundedLng}`;

  const cached = getCached<BirdSightingsGeoJSON>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const [common, notable] = await Promise.all([
      fetchEBird(EBIRD_BASE, lat, lng),
      fetchEBird(EBIRD_NOTABLE, lat, lng),
    ]);

    const geojson = toGeoJSON(common, notable);
    setCache(cacheKey, geojson, CACHE_TTL);
    return NextResponse.json(geojson);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
