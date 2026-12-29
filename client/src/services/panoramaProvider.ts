import { MapDefinition, PanoramaLocation, PanoramaNeighbor } from '../types/game';
import { CURATED_LOCATIONS } from '../data/curatedLocations';
import { WORLD_ROAD_SEEDS, RoadSeedRegion } from '../data/worldRoadSeeds';
import { WORLD_CAPITAL_SEEDS } from '../data/capitalSeeds';
import { bearingDegrees, isPointInGeoJSON, reverseGeocode } from './geoService';

const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_TOKEN || '';

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

/**
 * Validates that an image URL actually loads and has non-zero dimensions.
 */
export function validateImageUrl(url: string, timeoutMs = 4000): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    img.onload = () => done(img.naturalWidth > 64 && img.naturalHeight > 64);
    img.onerror = () => done(false);
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

/**
 * Queries OpenStreetMap Overpass API for a genuinely RANDOM real drivable road
 * (primary, secondary, tertiary, or residential) inside [south, west, north, east].
 * Dropping players onto real drivable streets ensures Google Street View loads
 * car-captured road imagery WITH interactive movement arrows (not static photospheres!).
 */
async function fetchRandomDrivableRoad(
  south: number,
  west: number,
  north: number,
  east: number,
  geojson?: GeoJSON.GeoJsonObject | null
): Promise<{ lat: number; lng: number; roadName?: string } | null> {
  const query = `[out:json][timeout:5];way["highway"~"^(primary|secondary|tertiary|residential)$"](${south.toFixed(
    5
  )},${west.toFixed(5)},${north.toFixed(5)},${east.toFixed(5)});out center 40;`;

  for (const endpoint of OVERPASS_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      const valid = elements.filter(
        (el: any) =>
          el?.center?.lat != null &&
          el?.center?.lon != null &&
          isPointInGeoJSON(el.center.lat, el.center.lon, geojson)
      );
      if (valid.length > 0) {
        const picked = valid[Math.floor(Math.random() * valid.length)];
        return {
          lat: Number(picked.center.lat),
          lng: Number(picked.center.lon),
          roadName: picked.tags?.name || '',
        };
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Pick a random sub-window inside a larger bounding box so repeated rounds
 * explore completely different neighborhoods of a city or country.
 */
function pickRandomSubBox(
  bounds: [number, number, number, number],
  geojson?: GeoJSON.GeoJsonObject | null,
  maxWindowDeg = 0.035
): [number, number, number, number] {
  const [south, west, north, east] = bounds;
  const latSpan = north - south;
  const lngSpan = east - west;
  const winLat = Math.min(maxWindowDeg, Math.max(0.012, latSpan * 0.28));
  const winLng = Math.min(maxWindowDeg, Math.max(0.012, lngSpan * 0.28));

  for (let i = 0; i < 20; i++) {
    const cLat = south + (0.12 + Math.random() * 0.76) * latSpan;
    const cLng = west + (0.12 + Math.random() * 0.76) * lngSpan;
    if (isPointInGeoJSON(cLat, cLng, geojson)) {
      return [
        Math.max(south, cLat - winLat / 2),
        Math.max(west, cLng - winLng / 2),
        Math.min(north, cLat + winLat / 2),
        Math.min(east, cLng + winLng / 2),
      ];
    }
  }
  const midLat = (south + north) / 2;
  const midLng = (west + east) / 2;
  return [
    Math.max(south, midLat - winLat / 2),
    Math.max(west, midLng - winLng / 2),
    Math.min(north, midLat + winLat / 2),
    Math.min(east, midLng + winLng / 2),
  ];
}

/**
 * Query Mapillary (if token configured) for street-level imagery inside a bbox.
 */
async function fetchMapillaryInBbox(
  west: number,
  south: number,
  east: number,
  north: number,
  limit = 10
): Promise<Array<{
  id: string;
  lat: number;
  lng: number;
  imageUrl: string;
  compassAngle: number;
  isPano: boolean;
  source: 'mapillary';
}>> {
  if (!MAPILLARY_TOKEN) return [];
  try {
    const fields = 'id,thumb_2048_url,thumb_1024_url,computed_geometry,compass_angle,is_pano';
    const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(
      MAPILLARY_TOKEN
    )}&fields=${fields}&bbox=${west},${south},${east},${north}&limit=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.data || [])
      .map((item: any) => {
        const c = item?.computed_geometry?.coordinates;
        const img = item?.thumb_2048_url || item?.thumb_1024_url;
        if (!c || !img) return null;
        return {
          id: `mapillary-${item.id}`,
          lat: c[1],
          lng: c[0],
          imageUrl: img,
          compassAngle: Number(item.compass_angle) || 0,
          isPano: Boolean(item.is_pano),
          source: 'mapillary' as const,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function buildNeighbors(
  current: { id: string; lat: number; lng: number },
  pool: Array<{ id: string; lat: number; lng: number; imageUrl: string; compassAngle: number; isPano: boolean }>
): PanoramaNeighbor[] {
  return pool
    .filter((item) => item.id !== current.id)
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      lat: item.lat,
      lng: item.lng,
      imageUrl: item.imageUrl,
      compassAngle: item.compassAngle,
      isPano: item.isPano,
      bearing: Math.round(bearingDegrees(current.lat, current.lng, item.lat, item.lng)),
    }));
}

/**
 * Sample a genuinely random drivable road inside a RoadSeedRegion using Overpass,
 * falling back to a small random road-grid offset within the town/suburb.
 */
async function resolveSeedRegionToRandomRoad(seed: RoadSeedRegion): Promise<PanoramaLocation> {
  const r = seed.radiusDeg;
  const subSouth = seed.lat - r;
  const subNorth = seed.lat + r;
  const subWest = seed.lng - r;
  const subEast = seed.lng + r;

  const road = await fetchRandomDrivableRoad(subSouth, subWest, subNorth, subEast);
  const lat = road ? road.lat : seed.lat + (Math.random() - 0.5) * r * 0.7;
  const lng = road ? road.lng : seed.lng + (Math.random() - 0.5) * r * 0.7;
  const title = road?.roadName
    ? `${road.roadName}, ${seed.city}`
    : `${seed.city}, ${seed.state}`;

  return {
    id: `road-${seed.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    lat,
    lng,
    imageUrl: '',
    compassAngle: Math.floor(Math.random() * 360),
    isPano: true,
    source: 'streetview',
    title,
    country: seed.country,
    countryCode: seed.countryCode,
    state: seed.state,
    city: seed.city,
  };
}

/**
 * Generate a genuinely random, real drivable Street View location for any MapDefinition
 * (World, Diverse World, Famous Places, Rural World, Country, City, or Custom Map).
 */
export async function fetchValidatedRoundLocation(
  map: MapDefinition,
  usedIds: Set<string>
): Promise<PanoramaLocation> {
  // 1. Custom Map
  if (map.type === 'custom' && map.customLocations && map.customLocations.length > 0) {
    const unused = map.customLocations.filter((l) => !usedIds.has(l.id));
    const pool = unused.length ? unused : map.customLocations;
    const pick = pool[Math.floor(Math.random() * pool.length)];

    if (pick.imageUrl && (await validateImageUrl(pick.imageUrl))) {
      return pick;
    }

    return {
      ...pick,
      isPano: true,
      source: 'streetview',
    };
  }

  // 2. City Map (36+ ready-to-play Cities OR any Nominatim-searched city)
  if (map.type === 'city' && map.bounds) {
    const [qS, qW, qN, qE] = pickRandomSubBox(map.bounds, map.geojson, 0.032);

    // Optional Mapillary if user configured a token
    if (MAPILLARY_TOKEN) {
      const live = await fetchMapillaryInBbox(qW, qS, qE, qN, 10);
      const fresh = live.filter((c) => !usedIds.has(c.id) && isPointInGeoJSON(c.lat, c.lng, map.geojson));
      if (fresh.length > 0) {
        const candidate = fresh[Math.floor(Math.random() * fresh.length)];
        if (await validateImageUrl(candidate.imageUrl)) {
          const rev = await reverseGeocode(candidate.lat, candidate.lng);
          return {
            ...candidate,
            title: rev.city ? `${rev.city} — Straßenpanorama` : map.name,
            country: rev.country || map.subtitle || '',
            countryCode: rev.countryCode || map.countryCode || '',
            state: rev.state || '',
            city: rev.city || map.name,
            neighbors: buildNeighbors(candidate, live),
          };
        }
      }
    }

    // Pick a genuinely random drivable street via Overpass inside this neighborhood sub-box
    const road =
      (await fetchRandomDrivableRoad(qS, qW, qN, qE, map.geojson)) ||
      (await fetchRandomDrivableRoad(
        map.bounds[0],
        map.bounds[1],
        map.bounds[2],
        map.bounds[3],
        map.geojson
      ));

    const lat = road ? road.lat : (qS + qN) / 2 + (Math.random() - 0.5) * 0.015;
    const lng = road ? road.lng : (qW + qE) / 2 + (Math.random() - 0.5) * 0.015;
    const rev = await reverseGeocode(lat, lng);

    return {
      id: `sv-city-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lat,
      lng,
      imageUrl: '',
      compassAngle: Math.floor(Math.random() * 360),
      isPano: true,
      source: 'streetview',
      title: road?.roadName ? `${road.roadName}, ${rev.city || map.name}` : `${rev.city || map.name}`,
      country: rev.country || map.subtitle || '',
      countryCode: rev.countryCode || map.countryCode || '',
      state: rev.state || '',
      city: rev.city || map.name,
    };
  }

  // 3. Famous Places (only this map uses famous landmarks!)
  if (map.id === 'famous') {
    const famousPool = CURATED_LOCATIONS.filter((l) => l.category?.includes('famous'));
    const unused = famousPool.filter((l) => !usedIds.has(l.id));
    const pool = unused.length ? unused : famousPool;
    const pick = pool[Math.floor(Math.random() * pool.length)] || CURATED_LOCATIONS[0];
    return {
      ...pick,
      isPano: true,
      source: 'streetview',
    };
  }

  // 4. Country Map — random non-obvious street in that country
  if (map.type === 'country' && map.countryCode) {
    const code = map.countryCode.toUpperCase();
    const countrySeeds = WORLD_ROAD_SEEDS.filter((s) => s.countryCode === code);
    if (countrySeeds.length > 0) {
      const unusedSeeds = countrySeeds.filter((s) => !usedIds.has(s.id));
      const seedPool = unusedSeeds.length ? unusedSeeds : countrySeeds;
      const pickedSeed = seedPool[Math.floor(Math.random() * seedPool.length)];
      usedIds.add(pickedSeed.id);
      return resolveSeedRegionToRandomRoad(pickedSeed);
    }
    // Fallback to bounds random road if country not in seed bank
    if (map.bounds) {
      const [qS, qW, qN, qE] = pickRandomSubBox(map.bounds, null, 0.08);
      const road = await fetchRandomDrivableRoad(qS, qW, qN, qE);
      const lat = road ? road.lat : (qS + qN) / 2;
      const lng = road ? road.lng : (qW + qE) / 2;
      const rev = await reverseGeocode(lat, lng);
      return {
        id: `sv-country-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lat,
        lng,
        imageUrl: '',
        compassAngle: Math.floor(Math.random() * 360),
        isPano: true,
        source: 'streetview',
        title: road?.roadName ? `${road.roadName}, ${rev.city || map.name}` : rev.city || map.name,
        country: rev.country || map.name,
        countryCode: code,
        state: rev.state || '',
        city: rev.city || '',
      };
    }
  }

  // 5. World / A Diverse World / Rural World / Hauptstädte — genuinely random drivable roads worldwide!
  let seedPool = WORLD_ROAD_SEEDS;
  if (map.id === 'capitals') {
    seedPool = WORLD_CAPITAL_SEEDS;
  } else if (map.id === 'rural') {
    seedPool = WORLD_ROAD_SEEDS.filter((s) => s.rural);
  }
  const unusedSeeds = seedPool.filter((s) => !usedIds.has(s.id));
  const candidates = unusedSeeds.length ? unusedSeeds : seedPool;
  const pickedSeed = candidates[Math.floor(Math.random() * candidates.length)];
  usedIds.add(pickedSeed.id);
  return resolveSeedRegionToRandomRoad(pickedSeed);
}
