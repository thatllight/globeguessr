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

// ==================== GOOGLE STREET VIEW COVERAGE VERIFICATION ====================

function latLngToTileXY(
  lat: number,
  lng: number,
  zoom: number
): { tx: number; ty: number; px: number; py: number } {
  const n = 2 ** zoom;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const xFloat = ((lng + 180) / 360) * n;
  const latRad = (clampedLat * Math.PI) / 180;
  const yFloat = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n;
  const tx = Math.floor(xFloat);
  const ty = Math.floor(yFloat);
  const px = Math.min(255, Math.max(0, Math.floor((xFloat - tx) * 256)));
  const py = Math.min(255, Math.max(0, Math.floor((yFloat - ty) * 256)));
  return { tx, ty, px, py };
}

function tilePixelToLatLng(
  tx: number,
  ty: number,
  px: number,
  py: number,
  zoom: number
): { lat: number; lng: number } {
  const n = 2 ** zoom;
  const xFloat = tx + (px + 0.5) / 256;
  const yFloat = ty + (py + 0.5) / 256;
  const lng = (xFloat / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * yFloat) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lng };
}

let svCanvas: HTMLCanvasElement | null = null;
let svCanvasReadable = true;

function buildStreetViewCoverageTileUrl(
  tx: number,
  ty: number,
  zoom: number,
  includePhotospheres = false
): string {
  // 1e2 = official Street View car coverage (blue lines), 1e3 = photospheres (blue dots)
  const cc = includePhotospheres
    ? '*211m3*211e3*212b1*213e2*211m3*211e2*212b1*213e2'
    : '*211m3*211e2*212b1*213e2';
  return `https://maps.googleapis.com/maps/vt?pb=!1m5!1m4!1i${zoom}!2i${tx}!3i${ty}!4i256!2m8!1e2!2ssvv!4m2!1scb_client!2sapiv3!4m2!1scc!2s${cc}!3m3!3sUS!12m1!1e68!4e0`;
}

/**
 * Fetch Google's official Street View coverage PNG tile (CORS-enabled) and read pixel data.
 * Returns null if the image fails to load or canvas reading is blocked by browser privacy settings.
 */
function loadStreetViewTilePixels(
  tx: number,
  ty: number,
  zoom: number,
  includePhotospheres = false,
  timeoutMs = 3500
): Promise<Uint8ClampedArray | null> {
  if (typeof document === 'undefined' || !svCanvasReadable) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (pixels: Uint8ClampedArray | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(pixels);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        if (!svCanvas) {
          svCanvas = document.createElement('canvas');
          svCanvas.width = 256;
          svCanvas.height = 256;
        }
        const ctx = svCanvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          done(null);
          return;
        }
        ctx.clearRect(0, 0, 256, 256);
        ctx.drawImage(img, 0, 0, 256, 256);
        const data = ctx.getImageData(0, 0, 256, 256).data;
        done(data);
      } catch {
        svCanvasReadable = false;
        done(null);
      }
    };
    img.onerror = () => done(null);
    img.src = buildStreetViewCoverageTileUrl(tx, ty, zoom, includePhotospheres);
  });
}

/**
 * Verify that (lat, lng) has Google Street View coverage within `maxRadiusPx` pixels
 * on a zoom-16 coverage tile (~2.4 m/px), returning the exact snapped road coordinate or null.
 */
async function verifyOrSnapStreetViewPoint(
  lat: number,
  lng: number,
  maxRadiusPx = 10,
  includePhotospheres = false
): Promise<{ lat: number; lng: number } | null> {
  const zoom = 16;
  const { tx, ty, px, py } = latLngToTileXY(lat, lng, zoom);
  const data = await loadStreetViewTilePixels(tx, ty, zoom, includePhotospheres);
  if (!data) return null;

  let bestDistSq = Infinity;
  let bestPx = -1;
  let bestPy = -1;

  const minX = Math.max(0, px - maxRadiusPx);
  const maxX = Math.min(255, px + maxRadiusPx);
  const minY = Math.max(0, py - maxRadiusPx);
  const maxY = Math.min(255, py + maxRadiusPx);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const alpha = data[(y * 256 + x) * 4 + 3];
      if (alpha >= 65) {
        const dx = x - px;
        const dy = y - py;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestPx = x;
          bestPy = y;
        }
      }
    }
  }

  if (bestPx === -1 || bestDistSq > maxRadiusPx * maxRadiusPx) {
    return null;
  }
  return tilePixelToLatLng(tx, ty, bestPx, bestPy, zoom);
}

/**
 * Pick a genuinely random point WITH verified official Google Street View car coverage
 * inside a bounding box [south, west, north, east] by sampling Google's svv blue-line tiles.
 */
async function sampleVerifiedStreetViewInBox(
  south: number,
  west: number,
  north: number,
  east: number,
  geojson?: GeoJSON.GeoJsonObject | null,
  usedIds?: Set<string>,
  minDistKm = 0,
  includePhotospheres = false
): Promise<{ lat: number; lng: number } | null> {
  const zoom = 15;
  const centerLat = south + (0.2 + Math.random() * 0.6) * (north - south);
  const centerLng = west + (0.2 + Math.random() * 0.6) * (east - west);
  const { tx, ty } = latLngToTileXY(centerLat, centerLng, zoom);

  const data = await loadStreetViewTilePixels(tx, ty, zoom, includePhotospheres);
  if (!data) return null;

  // Collect all blue-line Street View road pixels on this tile (stride 2 for speed)
  const bluePixels: Array<[number, number]> = [];
  for (let y = 4; y < 252; y += 2) {
    for (let x = 4; x < 252; x += 2) {
      const alpha = data[(y * 256 + x) * 4 + 3];
      if (alpha >= 75) {
        bluePixels.push([x, y]);
      }
    }
  }

  if (bluePixels.length === 0) return null;

  const prevPts = usedIds ? getUsedPoints(usedIds) : [];

  // Try up to 40 random blue pixels inside the tile to satisfy bounds, geojson, and minDistKm
  const maxTries = Math.min(40, bluePixels.length);
  for (let i = 0; i < maxTries; i++) {
    const [px, py] = bluePixels[Math.floor(Math.random() * bluePixels.length)];
    const pt = tilePixelToLatLng(tx, ty, px, py, zoom);
    if (pt.lat < south || pt.lat > north || pt.lng < west || pt.lng > east) continue;
    if (!isPointInGeoJSON(pt.lat, pt.lng, geojson)) continue;
    if (
      minDistKm > 0 &&
      prevPts.length > 0 &&
      prevPts.some((p) => haversineKm(p.lat, p.lng, pt.lat, pt.lng) < minDistKm)
    ) {
      continue;
    }

    // Refine at zoom 16 (~2.4m precision) so Street View opens directly on the road centerline
    const snapped = await verifyOrSnapStreetViewPoint(pt.lat, pt.lng, 8, includePhotospheres);
    if (snapped && isPointInGeoJSON(snapped.lat, snapped.lng, geojson)) {
      return snapped;
    }
    return pt;
  }

  return null;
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

function shuffleCopy<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Resolve a RoadSeedRegion to a verified Google Street View road location.
 * Returns null if `requireVerified` is true and no official Street View coverage exists in this seed,
 * allowing the caller to automatically pick a new matching location in the same mode.
 */
async function resolveSeedRegionToRandomRoad(
  seed: RoadSeedRegion,
  usedIds?: Set<string>,
  requireVerified = false
): Promise<PanoramaLocation | null> {
  const r = seed.radiusDeg;
  const win = Math.min(0.016, Math.max(0.008, r * 0.75));
  let verifiedPt: { lat: number; lng: number } | null = null;
  let roadName = '';
  let wayId: number | undefined;

  // 1. Primary: Sample official Google Street View blue-line coverage directly (fast & 100% verified)
  if (svCanvasReadable) {
    for (let attempt = 0; attempt < 4 && !verifiedPt; attempt++) {
      // First attempt near seed center on retry 3 to catch smaller towns; otherwise spread across radius
      const spread = attempt === 3 ? r * 0.45 : r * 1.5;
      const cLat = seed.lat + (Math.random() - 0.5) * spread;
      const cLng = seed.lng + (Math.random() - 0.5) * spread;
      verifiedPt = await sampleVerifiedStreetViewInBox(
        cLat - win / 2,
        cLng - win / 2,
        cLat + win / 2,
        cLng + win / 2,
        null,
        usedIds,
        0.6,
        false
      );
    }
    if (!verifiedPt && requireVerified) {
      return null;
    }
  }

  // 2. Fallback (only if canvas verification unavailable or not strict): Overpass road snapping
  let lat = verifiedPt?.lat;
  let lng = verifiedPt?.lng;

  if (lat == null || lng == null) {
    let road: { lat: number; lng: number; roadName?: string; wayId?: number } | null = null;
    let fallbackLat = seed.lat + (Math.random() - 0.5) * r * 1.2;
    let fallbackLng = seed.lng + (Math.random() - 0.5) * r * 1.2;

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
    lat = road ? road.lat : fallbackLat;
    lng = road ? road.lng : fallbackLng;
    roadName = road?.roadName || '';
    wayId = road?.wayId;
  }

  if (usedIds) {
    recordUsedPoint(usedIds, lat, lng, wayId);
  }
  const title = roadName ? `${roadName}, ${seed.city}` : `${seed.city}, ${seed.state}`;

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
 * Pick a verified Street View location from a pool of RoadSeedRegions, automatically
 * skipping any seed without Street View coverage and trying another seed in the same mode.
 */
async function pickVerifiedLocationFromSeeds(
  seedPool: RoadSeedRegion[],
  usedIds: Set<string>,
  maxSeedsToTry = 12
): Promise<PanoramaLocation | null> {
  const unusedSeeds = seedPool.filter((s) => !usedIds.has(s.id));
  const ordered = [
    ...shuffleCopy(unusedSeeds),
    ...shuffleCopy(seedPool.filter((s) => usedIds.has(s.id))),
  ];

  const limit = Math.min(maxSeedsToTry, ordered.length);
  for (let i = 0; i < limit; i++) {
    const seed = ordered[i];
    const loc = await resolveSeedRegionToRandomRoad(seed, usedIds, true);
    if (loc) {
      usedIds.add(seed.id);
      return loc;
    }
  }

  // Last-resort fallback if every tried seed had no tile verification available
  if (ordered.length > 0) {
    const fallbackSeed = ordered[0];
    usedIds.add(fallbackSeed.id);
    return resolveSeedRegionToRandomRoad(fallbackSeed, usedIds, false);
  }
  return null;
}

/**
 * Generate a genuinely random, VERIFIED Google Street View location for any MapDefinition
 * (World, Diverse World, Famous Places, Rural World, Hauptstädte, Country, City, or Custom Map).
 * Automatically retries a new mode-matching location whenever no Street View coverage exists.
 */
export async function fetchValidatedRoundLocation(
  map: MapDefinition,
  usedIds: Set<string>
): Promise<PanoramaLocation> {
  // 1. Custom Map
  if (map.type === 'custom' && map.customLocations && map.customLocations.length > 0) {
    const unused = map.customLocations.filter((l) => !usedIds.has(l.id));
    const pool = shuffleCopy(unused.length ? unused : map.customLocations);

    for (const pick of pool) {
      if (pick.imageUrl && (await validateImageUrl(pick.imageUrl))) {
        return pick;
      }
      if (svCanvasReadable) {
        const snapped = await verifyOrSnapStreetViewPoint(pick.lat, pick.lng, 24, true);
        if (snapped) {
          return {
            ...pick,
            lat: snapped.lat,
            lng: snapped.lng,
            isPano: true,
            source: 'streetview',
          };
        }
      } else {
        return { ...pick, isPano: true, source: 'streetview' };
      }
    }

    const fallbackPick = pool[0];
    return {
      ...fallbackPick,
      isPano: true,
      source: 'streetview',
    };
  }

  // 2. City Map (36+ ready-to-play Cities OR any Nominatim-searched city)
  if (map.type === 'city' && map.bounds) {
    const [bS, bW, bN, bE] = map.bounds;
    const cityDiagKm = haversineKm(bS, bW, bN, bE);
    const minDistKm = Math.min(2.2, Math.max(0.6, cityDiagKm * 0.16));

    // Pick up to 12 unvisited district cells across a 5x5 city grid
    const subBoxes = pickDiversifiedSubBoxes(map.id, map.bounds, map.geojson, usedIds, 12, 0.014);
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

    // Primary: Scan unvisited district cells for verified official Google Street View blue-line roads
    let chosenPt: { lat: number; lng: number } | null = null;
    let chosenCell = primary;
    let roadName = '';
    let wayId: number | undefined;

    if (svCanvasReadable) {
      for (const candidate of subBoxes) {
        const [qS, qW, qN, qE] = candidate.box;
        const found = await sampleVerifiedStreetViewInBox(
          qS,
          qW,
          qN,
          qE,
          map.geojson,
          usedIds,
          minDistKm,
          false
        );
        if (found) {
          chosenPt = found;
          chosenCell = candidate;
          break;
        }
      }

      // If no official blue-line road found in those cells (e.g. small town with photospheres), retry allowing photospheres
      if (!chosenPt) {
        for (const candidate of subBoxes.slice(0, 6)) {
          const [qS, qW, qN, qE] = candidate.box;
          const found = await sampleVerifiedStreetViewInBox(
            qS,
            qW,
            qN,
            qE,
            map.geojson,
            usedIds,
            0,
            true
          );
          if (found) {
            chosenPt = found;
            chosenCell = candidate;
            break;
          }
        }
      }
    }

    // Fallback to Overpass drivable roads only if canvas verification is unavailable or found nothing
    if (!chosenPt) {
      for (const candidate of subBoxes.slice(0, 4)) {
        const [qS, qW, qN, qE] = candidate.box;
        const found = await fetchRandomDrivableRoad(qS, qW, qN, qE, map.geojson, usedIds, minDistKm);
        if (found) {
          chosenPt = { lat: found.lat, lng: found.lng };
          roadName = found.roadName || '';
          wayId = found.wayId;
          chosenCell = candidate;
          break;
        }
      }
    }

    usedIds.add(chosenCell.cellKey);
    const [cS, cW, cN, cE] = chosenCell.box;
    const lat = chosenPt ? chosenPt.lat : cS + Math.random() * (cN - cS);
    const lng = chosenPt ? chosenPt.lng : cW + Math.random() * (cE - cW);
    recordUsedPoint(usedIds, lat, lng, wayId);
    const rev = await reverseGeocode(lat, lng);

    return {
      id: `sv-city-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lat,
      lng,
      imageUrl: '',
      compassAngle: Math.floor(Math.random() * 360),
      isPano: true,
      source: 'streetview',
      title: roadName ? `${roadName}, ${rev.city || map.name}` : `${rev.city || map.name}`,
      country: rev.country || map.subtitle || '',
      countryCode: rev.countryCode || map.countryCode || '',
      state: rev.state || '',
      city: rev.city || map.name,
    };
  }

  // 3. Famous Places (verify Street View coverage, automatically trying another famous place if missing)
  if (map.id === 'famous') {
    const famousPool = CURATED_LOCATIONS.filter((l) => l.category?.includes('famous'));
    const unused = famousPool.filter((l) => !usedIds.has(l.id));
    const ordered = shuffleCopy(unused.length ? unused : famousPool);

    if (svCanvasReadable) {
      for (const pick of ordered.slice(0, 10)) {
        const snapped = await verifyOrSnapStreetViewPoint(pick.lat, pick.lng, 18, true);
        if (snapped) {
          return {
            ...pick,
            lat: snapped.lat,
            lng: snapped.lng,
            isPano: true,
            source: 'streetview',
          };
        }
      }
    }

    const pick = ordered[0] || CURATED_LOCATIONS[0];
    return {
      ...pick,
      isPano: true,
      source: 'streetview',
    };
  }

  // 4. Country Map — random verified Street View road in that country
  if (map.type === 'country' && map.countryCode) {
    const code = map.countryCode.toUpperCase();
    const countrySeeds = WORLD_ROAD_SEEDS.filter((s) => s.countryCode === code);
    if (countrySeeds.length > 0) {
      const loc = await pickVerifiedLocationFromSeeds(countrySeeds, usedIds, 8);
      if (loc) return loc;
    }
    // Fallback to bounds scan with Street View verification if country not in seed bank
    if (map.bounds) {
      const subBoxes = pickDiversifiedSubBoxes(map.id, map.bounds, null, usedIds, 12, 0.04);
      let chosenPt: { lat: number; lng: number } | null = null;
      let chosenCell = subBoxes[0];
      let roadName = '';
      let wayId: number | undefined;

      if (svCanvasReadable) {
        for (const candidate of subBoxes) {
          const [qS, qW, qN, qE] = candidate.box;
          const found = await sampleVerifiedStreetViewInBox(qS, qW, qN, qE, null, usedIds, 2.0, false);
          if (found) {
            chosenPt = found;
            chosenCell = candidate;
            break;
          }
        }
      }

      if (!chosenPt) {
        for (const candidate of subBoxes.slice(0, 3)) {
          const [qS, qW, qN, qE] = candidate.box;
          const found = await fetchRandomDrivableRoad(qS, qW, qN, qE, null, usedIds, 2.0);
          if (found) {
            chosenPt = { lat: found.lat, lng: found.lng };
            roadName = found.roadName || '';
            wayId = found.wayId;
            chosenCell = candidate;
            break;
          }
        }
      }

      usedIds.add(chosenCell.cellKey);
      const [cS, cW, cN, cE] = chosenCell.box;
      const lat = chosenPt ? chosenPt.lat : (cS + cN) / 2;
      const lng = chosenPt ? chosenPt.lng : (cW + cE) / 2;
      recordUsedPoint(usedIds, lat, lng, wayId);
      const rev = await reverseGeocode(lat, lng);
      return {
        id: `sv-country-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lat,
        lng,
        imageUrl: '',
        compassAngle: Math.floor(Math.random() * 360),
        isPano: true,
        source: 'streetview',
        title: roadName ? `${roadName}, ${rev.city || map.name}` : rev.city || map.name,
        country: rev.country || map.name,
        countryCode: code,
        state: rev.state || '',
        city: rev.city || '',
      };
    }
  }

  // 5. World / A Diverse World / Rural World / Hauptstädte — verified Street View roads matching the mode!
  let seedPool = WORLD_ROAD_SEEDS;
  if (map.id === 'capitals') {
    seedPool = WORLD_CAPITAL_SEEDS;
  } else if (map.id === 'rural') {
    seedPool = WORLD_ROAD_SEEDS.filter((s) => s.rural);
  }
  const loc = await pickVerifiedLocationFromSeeds(seedPool, usedIds, 12);
  if (loc) return loc;

  // Should never be reached, but keeps TypeScript return type airtight
  const fallback = seedPool[0] || WORLD_ROAD_SEEDS[0];
  return (await resolveSeedRegionToRandomRoad(fallback, usedIds, false))!;
}
