import { MapDefinition, PanoramaLocation, PanoramaNeighbor } from '../types/game';
import { CURATED_LOCATIONS } from '../data/curatedLocations';
import { WORLD_ROAD_SEEDS, RoadSeedRegion } from '../data/worldRoadSeeds';
import { WORLD_CAPITAL_SEEDS } from '../data/capitalSeeds';
import { bearingDegrees, haversineKm, isPointInGeoJSON, reverseGeocode } from './geoService';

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
 * Extract previously used coordinates stored in usedIds as "pt:lat,lng".
 */
function getUsedPoints(usedIds: Set<string>): Array<{ lat: number; lng: number }> {
  const pts: Array<{ lat: number; lng: number }> = [];
  usedIds.forEach((id) => {
    if (id.startsWith('pt:')) {
      const [latStr, lngStr] = id.slice(3).split(',');
      const lat = Number(latStr);
      const lng = Number(lngStr);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pts.push({ lat, lng });
      }
    }
  });
  return pts;
}

function recordUsedPoint(usedIds: Set<string>, lat: number, lng: number, wayId?: number | string): void {
  usedIds.add(`pt:${lat.toFixed(4)},${lng.toFixed(4)}`);
  if (wayId != null) {
    usedIds.add(`way:${wayId}`);
  }
}

/**
 * Queries OpenStreetMap Overpass API for a genuinely RANDOM real drivable road
 * (primary, secondary, tertiary, residential, or unclassified) inside [south, west, north, east].
 * Uses a higher element limit (200) inside a tight sub-box + way-ID & spatial anti-clustering
 * so Overpass never repeatedly returns the same oldest central OSM ways.
 */
async function fetchRandomDrivableRoad(
  south: number,
  west: number,
  north: number,
  east: number,
  geojson?: GeoJSON.GeoJsonObject | null,
  usedIds?: Set<string>,
  minDistKm = 0
): Promise<{ lat: number; lng: number; roadName?: string; wayId?: number } | null> {
  const query = `[out:json][timeout:6];way["highway"~"^(primary|secondary|tertiary|residential|unclassified)$"](${south.toFixed(
    5
  )},${west.toFixed(5)},${north.toFixed(5)},${east.toFixed(5)});out center 200;`;

  const prevPts = usedIds ? getUsedPoints(usedIds) : [];

  for (const endpoint of OVERPASS_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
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
          (!usedIds || !usedIds.has(`way:${el.id}`)) &&
          isPointInGeoJSON(el.center.lat, el.center.lon, geojson)
      );
      if (valid.length > 0) {
        // Prefer roads sufficiently far from previously spawned spots in this match
        const farEnough =
          minDistKm > 0 && prevPts.length > 0
            ? valid.filter((el: any) =>
                prevPts.every(
                  (p) => haversineKm(p.lat, p.lng, Number(el.center.lat), Number(el.center.lon)) >= minDistKm
                )
              )
            : valid;
        const pool = farEnough.length > 0 ? farEnough : valid;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        return {
          lat: Number(picked.center.lat),
          lng: Number(picked.center.lon),
          roadName: picked.tags?.name || '',
          wayId: picked.id,
        };
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Divide a city/country bounding box into a 5x5 grid of districts and pick an UNVISITED
 * district cell, returning a tight sub-box (~1-1.5 km) inside it.
 * Guarantees each round spawns in a completely different part of the city.
 */
function pickDiversifiedSubBoxes(
  mapId: string,
  bounds: [number, number, number, number],
  geojson: GeoJSON.GeoJsonObject | null | undefined,
  usedIds: Set<string>,
  count = 4,
  maxWindowDeg = 0.014
): Array<{ box: [number, number, number, number]; cellKey: string }> {
  const [south, west, north, east] = bounds;
  const latSpan = Math.max(0.004, north - south);
  const lngSpan = Math.max(0.004, east - west);

  const gridSize = 5;
  const cellLat = latSpan / gridSize;
  const cellLng = lngSpan / gridSize;

  const allCells: Array<{ r: number; c: number; cellKey: string }> = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      allCells.push({ r, c, cellKey: `cell:${mapId}:${r}:${c}` });
    }
  }

  // Shuffle cells (Fisher-Yates)
  for (let i = allCells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
  }

  const unvisited = allCells.filter((cell) => !usedIds.has(cell.cellKey));
  const ordered = unvisited.length >= count ? unvisited : [...unvisited, ...allCells.filter((c) => usedIds.has(c.cellKey))];

  const winLat = Math.min(maxWindowDeg, Math.max(0.006, cellLat * 0.85));
  const winLng = Math.min(maxWindowDeg, Math.max(0.006, cellLng * 0.85));

  const results: Array<{ box: [number, number, number, number]; cellKey: string }> = [];

  for (const cell of ordered) {
    if (results.length >= count) break;
    const cSouth = south + cell.r * cellLat;
    const cWest = west + cell.c * cellLng;

    // Sample a random point inside this grid cell that falls inside geojson (if provided)
    let chosenLat: number | null = null;
    let chosenLng: number | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      const candLat = cSouth + (0.15 + Math.random() * 0.7) * cellLat;
      const candLng = cWest + (0.15 + Math.random() * 0.7) * cellLng;
      if (isPointInGeoJSON(candLat, candLng, geojson)) {
        chosenLat = candLat;
        chosenLng = candLng;
        break;
      }
    }

    if (chosenLat != null && chosenLng != null) {
      results.push({
        cellKey: cell.cellKey,
        box: [
          Math.max(south, chosenLat - winLat / 2),
          Math.max(west, chosenLng - winLng / 2),
          Math.min(north, chosenLat + winLat / 2),
          Math.min(east, chosenLng + winLng / 2),
        ],
      });
    }
  }

  if (results.length === 0) {
    const midLat = (south + north) / 2;
    const midLng = (west + east) / 2;
    results.push({
      cellKey: `cell:${mapId}:fallback`,
      box: [
        Math.max(south, midLat - winLat / 2),
        Math.max(west, midLng - winLng / 2),
        Math.min(north, midLat + winLat / 2),
        Math.min(east, midLng + winLng / 2),
      ],
    });
  }

  return results;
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
 * picking a random tight sub-box inside the seed's radius so Overpass does not
 * repeatedly return the same oldest OSM ways in the city center.
 */
async function resolveSeedRegionToRandomRoad(
  seed: RoadSeedRegion,
  usedIds?: Set<string>
): Promise<PanoramaLocation> {
  const r = seed.radiusDeg;
  const win = Math.min(0.014, Math.max(0.007, r * 0.75));
  let road: { lat: number; lng: number; roadName?: string; wayId?: number } | null = null;
  let fallbackLat = seed.lat + (Math.random() - 0.5) * r * 1.4;
  let fallbackLng = seed.lng + (Math.random() - 0.5) * r * 1.4;

  for (let attempt = 0; attempt < 2 && !road; attempt++) {
    const cLat = seed.lat + (Math.random() - 0.5) * r * 1.5;
    const cLng = seed.lng + (Math.random() - 0.5) * r * 1.5;
    fallbackLat = cLat;
    fallbackLng = cLng;
    road = await fetchRandomDrivableRoad(
      cLat - win / 2,
      cLng - win / 2,
      cLat + win / 2,
      cLng + win / 2,
      null,
      usedIds,
      0.6
    );
  }

  const lat = road ? road.lat : fallbackLat;
  const lng = road ? road.lng : fallbackLng;
  if (usedIds) {
    recordUsedPoint(usedIds, lat, lng, road?.wayId);
  }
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
 * (World, Diverse World, Famous Places, Rural World, Hauptstädte, Country, City, or Custom Map).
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
    const [bS, bW, bN, bE] = map.bounds;
    const cityDiagKm = haversineKm(bS, bW, bN, bE);
    const minDistKm = Math.min(2.2, Math.max(0.6, cityDiagKm * 0.16));

    // Pick up to 4 unvisited district cells across a 5x5 city grid
    const subBoxes = pickDiversifiedSubBoxes(map.id, map.bounds, map.geojson, usedIds, 4, 0.014);
    const primary = subBoxes[0];

    // Optional Mapillary if user configured a token
    if (MAPILLARY_TOKEN) {
      const [qS, qW, qN, qE] = primary.box;
      const live = await fetchMapillaryInBbox(qW, qS, qE, qN, 10);
      const fresh = live.filter((c) => !usedIds.has(c.id) && isPointInGeoJSON(c.lat, c.lng, map.geojson));
      if (fresh.length > 0) {
        const candidate = fresh[Math.floor(Math.random() * fresh.length)];
        if (await validateImageUrl(candidate.imageUrl)) {
          usedIds.add(primary.cellKey);
          recordUsedPoint(usedIds, candidate.lat, candidate.lng);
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

    // Try unvisited district sub-boxes via Overpass (never fall back to full city bbox!)
    let road: { lat: number; lng: number; roadName?: string; wayId?: number } | null = null;
    let chosenCell = primary;

    for (const candidate of subBoxes) {
      const [qS, qW, qN, qE] = candidate.box;
      const found = await fetchRandomDrivableRoad(qS, qW, qN, qE, map.geojson, usedIds, minDistKm);
      if (found) {
        road = found;
        chosenCell = candidate;
        break;
      }
    }

    usedIds.add(chosenCell.cellKey);
    const [cS, cW, cN, cE] = chosenCell.box;
    const lat = road ? road.lat : cS + Math.random() * (cN - cS);
    const lng = road ? road.lng : cW + Math.random() * (cE - cW);
    recordUsedPoint(usedIds, lat, lng, road?.wayId);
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
      return resolveSeedRegionToRandomRoad(pickedSeed, usedIds);
    }
    // Fallback to bounds random road if country not in seed bank
    if (map.bounds) {
      const subBoxes = pickDiversifiedSubBoxes(map.id, map.bounds, null, usedIds, 2, 0.04);
      let road: { lat: number; lng: number; roadName?: string; wayId?: number } | null = null;
      let chosenCell = subBoxes[0];
      for (const candidate of subBoxes) {
        const [qS, qW, qN, qE] = candidate.box;
        const found = await fetchRandomDrivableRoad(qS, qW, qN, qE, null, usedIds, 2.0);
        if (found) {
          road = found;
          chosenCell = candidate;
          break;
        }
      }
      usedIds.add(chosenCell.cellKey);
      const [cS, cW, cN, cE] = chosenCell.box;
      const lat = road ? road.lat : (cS + cN) / 2;
      const lng = road ? road.lng : (cW + cE) / 2;
      recordUsedPoint(usedIds, lat, lng, road?.wayId);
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
  return resolveSeedRegionToRandomRoad(pickedSeed, usedIds);
}
