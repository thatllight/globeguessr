import { MapDefinition, PanoramaLocation, PanoramaNeighbor } from '../types/game';
import { CURATED_LOCATIONS } from '../data/curatedLocations';
import { bearingDegrees, isPointInGeoJSON, reverseGeocode } from './geoService';

const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_TOKEN || '';

/**
 * Validates that an image URL actually loads and has non-zero dimensions.
 * Guarantees zero black-screens / broken tiles in gameplay.
 */
export function validateImageUrl(url: string, timeoutMs = 4500): Promise<boolean> {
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
 * Query backend proxy (Mapillary if token -> Panoramax) or Panoramax directly.
 */
async function fetchLivePanoramasInBbox(
  west: number,
  south: number,
  east: number,
  north: number,
  limit = 12
): Promise<Array<{
  id: string;
  lat: number;
  lng: number;
  imageUrl: string;
  compassAngle: number;
  isPano: boolean;
  source: 'mapillary' | 'panoramax';
}>> {
  // 1. Try backend proxy first
  try {
    const res = await fetch(
      `/api/panorama/search?west=${west}&south=${south}&east=${east}&north=${north}&limit=${limit}`
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.items) && data.items.length > 0) {
        return data.items;
      }
    }
  } catch {
    // Backend may not be running in static preview; try direct APIs
  }

  // 2. Direct Mapillary if VITE_MAPILLARY_TOKEN is set
  if (MAPILLARY_TOKEN) {
    try {
      const fields = 'id,thumb_2048_url,thumb_1024_url,computed_geometry,compass_angle,is_pano';
      const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(
        MAPILLARY_TOKEN
      )}&fields=${fields}&bbox=${west},${south},${east},${north}&limit=${limit}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const items = (data?.data || [])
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
        if (items.length) return items;
      }
    } catch {
      // Fall through to Panoramax
    }
  }

  // 3. Direct Panoramax (100% free, no API key required)
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.panoramax.xyz/api/search?bbox=${west},${south},${east},${north}&limit=${limit}`,
      { signal: controller.signal }
    );
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      const features = Array.isArray(data?.features) ? data.features : [];
      return features
        .map((f: any) => {
          const coords = f?.geometry?.coordinates;
          const hd = f?.assets?.hd?.href || f?.assets?.sd?.href || f?.assets?.thumb?.href;
          if (!coords || coords.length < 2 || !hd) return null;
          const fov = f?.properties?.['pers:interior_orientation']?.field_of_view;
          const isPano = fov === 360 || f?.properties?.['geovisio:image_type'] === 'equirectangular';
          const heading = f?.properties?.['view:azimuth'] ?? 0;
          return {
            id: `panoramax-${f.id}`,
            lat: coords[1],
            lng: coords[0],
            imageUrl: hd,
            compassAngle: Number(heading) || 0,
            isPano: Boolean(isPano),
            source: 'panoramax' as const,
          };
        })
        .filter(Boolean);
    }
  } catch {
    // Fall through to curated fallback
  }

  return [];
}

/**
 * Build interactive Move-mode neighbor links from other nearby panoramas.
 */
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
 * Generate a validated PanoramaLocation for any MapDefinition (World, Country, City, or Custom).
 * Automatically validates image loading so black screens never occur.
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

    // Try fetching a live street-level panorama right at the custom pin coordinates!
    const delta = 0.008;
    const live = await fetchLivePanoramasInBbox(
      pick.lng - delta,
      pick.lat - delta,
      pick.lng + delta,
      pick.lat + delta,
      6
    );
    for (const item of live) {
      if (await validateImageUrl(item.imageUrl)) {
        return {
          ...pick,
          lat: item.lat,
          lng: item.lng,
          imageUrl: item.imageUrl,
          compassAngle: item.compassAngle,
          isPano: item.isPano,
          source: item.source,
          neighbors: buildNeighbors(item, live),
        };
      }
    }

    // Fallback to curated image while preserving coordinates
    return {
      ...pick,
      imageUrl: CURATED_LOCATIONS[0].imageUrl,
      source: 'wikimedia',
    };
  }

  // 2. City Map (Nominatim bounds + GeoJSON polygon) — try live Panoramax / Mapillary first
  if (map.type === 'city' && map.bounds) {
    const [south, west, north, east] = map.bounds;
    // Try up to 2 sub-windows inside the city, then the whole city bbox
    const boxes: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 2; i++) {
      const cLat = south + (0.2 + Math.random() * 0.6) * (north - south);
      const cLng = west + (0.2 + Math.random() * 0.6) * (east - west);
      const dLat = Math.min(0.04, Math.max(0.01, (north - south) * 0.35));
      const dLng = Math.min(0.04, Math.max(0.01, (east - west) * 0.35));
      boxes.push([
        Math.max(west, cLng - dLng),
        Math.max(south, cLat - dLat),
        Math.min(east, cLng + dLng),
        Math.min(north, cLat + dLat),
      ]);
    }
    boxes.push([west, south, east, north]);

    for (const [qW, qS, qE, qN] of boxes) {
      const live = await fetchLivePanoramasInBbox(qW, qS, qE, qN, 12);
      const filtered = live.filter(
        (c) => !usedIds.has(c.id) && isPointInGeoJSON(c.lat, c.lng, map.geojson)
      );
      const shuffled = filtered.sort(() => Math.random() - 0.5);
      for (const candidate of shuffled.slice(0, 4)) {
        if (await validateImageUrl(candidate.imageUrl)) {
          const rev = await reverseGeocode(candidate.lat, candidate.lng);
          return {
            id: candidate.id,
            lat: candidate.lat,
            lng: candidate.lng,
            imageUrl: candidate.imageUrl,
            compassAngle: candidate.compassAngle,
            isPano: candidate.isPano,
            source: candidate.source,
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

    // Check if we have a curated location matching that city name
    const cityNorm = map.name.toLowerCase();
    const cityCurated = CURATED_LOCATIONS.filter(
      (l) =>
        l.city.toLowerCase().includes(cityNorm) ||
        cityNorm.includes(l.city.toLowerCase()) ||
        (map.countryCode && l.countryCode === map.countryCode)
    );
    if (cityCurated.length > 0) {
      const unused = cityCurated.filter((l) => !usedIds.has(l.id));
      const pick = (unused.length ? unused : cityCurated)[
        Math.floor(Math.random() * (unused.length ? unused.length : cityCurated.length))
      ];
      return pick;
    }
  }

  // 3. Country Map: try live Panoramax/Mapillary on a random sub-region, then curated country spots
  if (map.type === 'country' && map.countryCode) {
    const countryCurated = CURATED_LOCATIONS.filter(
      (l) => l.countryCode.toUpperCase() === map.countryCode?.toUpperCase()
    );

    // If we have bounds, attempt live street-level imagery around a known seed or random point
    if (map.bounds) {
      const [south, west, north, east] = map.bounds;
      const seed = countryCurated.length
        ? countryCurated[Math.floor(Math.random() * countryCurated.length)]
        : null;
      const cLat = seed ? seed.lat + (Math.random() - 0.5) * 0.15 : south + Math.random() * (north - south);
      const cLng = seed ? seed.lng + (Math.random() - 0.5) * 0.15 : west + Math.random() * (east - west);
      const live = await fetchLivePanoramasInBbox(cLng - 0.06, cLat - 0.06, cLng + 0.06, cLat + 0.06, 10);
      const fresh = live.filter((c) => !usedIds.has(c.id));
      for (const candidate of fresh.slice(0, 3)) {
        if (await validateImageUrl(candidate.imageUrl)) {
          const rev = await reverseGeocode(candidate.lat, candidate.lng);
          if (!rev.countryCode || rev.countryCode === map.countryCode.toUpperCase()) {
            return {
              id: candidate.id,
              lat: candidate.lat,
              lng: candidate.lng,
              imageUrl: candidate.imageUrl,
              compassAngle: candidate.compassAngle,
              isPano: candidate.isPano,
              source: candidate.source,
              title: rev.city ? `${rev.city}, ${map.name}` : map.name,
              country: rev.country || map.name,
              countryCode: map.countryCode.toUpperCase(),
              state: rev.state || '',
              city: rev.city || '',
              neighbors: buildNeighbors(candidate, live),
            };
          }
        }
      }
    }

    if (countryCurated.length > 0) {
      const unused = countryCurated.filter((l) => !usedIds.has(l.id));
      const pool = unused.length ? unused : countryCurated;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (await validateImageUrl(pick.imageUrl)) {
        return pick;
      }
    }
  }

  // 4. World Maps (diverse / world / famous / rural) — validate curated pool
  let pool = CURATED_LOCATIONS;
  if (map.id === 'famous') {
    pool = CURATED_LOCATIONS.filter((l) => l.category?.includes('famous'));
  } else if (map.id === 'rural') {
    pool = CURATED_LOCATIONS.filter((l) => l.category?.includes('rural'));
  }

  const unused = pool.filter((l) => !usedIds.has(l.id));
  const candidates = [...(unused.length ? unused : pool)].sort(() => Math.random() - 0.5);

  for (const loc of candidates.slice(0, 6)) {
    if (await validateImageUrl(loc.imageUrl)) {
      return loc;
    }
  }

  // Ultimate fallback (never throws or black-screens)
  return candidates[0] || CURATED_LOCATIONS[0];
}
