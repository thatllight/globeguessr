import { MapDefinition, PanoramaLocation, PanoramaNeighbor } from '../types/game';
import { CURATED_LOCATIONS } from '../data/curatedLocations';
import { bearingDegrees, isPointInGeoJSON, reverseGeocode } from './geoService';

const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_TOKEN || '';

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
 * Query Mapillary (if token configured) or free Panoramax API for street-level imagery inside a bbox.
 */
async function fetchLivePanoramasInBbox(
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
  source: 'mapillary' | 'panoramax';
}>> {
  // 1. Direct Mapillary if VITE_MAPILLARY_TOKEN is set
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

  // 2. Direct Panoramax (100% free, zero API key required)
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 4500);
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
    // Fall through to real Google Street View
  }

  return [];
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

function samplePointInBounds(
  bounds: [number, number, number, number],
  geojson?: GeoJSON.GeoJsonObject | null
): { lat: number; lng: number } {
  const [south, west, north, east] = bounds;
  // Bias slightly toward center (where urban road/Street View coverage is densest)
  for (let i = 0; i < 30; i++) {
    const lat = south + (0.2 + Math.random() * 0.6) * (north - south);
    const lng = west + (0.2 + Math.random() * 0.6) * (east - west);
    if (isPointInGeoJSON(lat, lng, geojson)) {
      return { lat, lng };
    }
  }
  return { lat: (south + north) / 2, lng: (west + east) / 2 };
}

/**
 * Generate a real street-level PanoramaLocation for any MapDefinition.
 * Uses real interactive 360° Google Street View (keyless embed), Mapillary, or Panoramax.
 * Never returns synthetic / AI-generated buildings.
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

    // Use real 360° Google Street View directly at the custom pin coordinates
    return {
      ...pick,
      isPano: true,
      source: 'streetview',
    };
  }

  // 2. City Map (Nominatim bounds + GeoJSON polygon)
  if (map.type === 'city' && map.bounds) {
    const [south, west, north, east] = map.bounds;

    // Try Mapillary / Panoramax inside the city polygon first for open-source street photos
    const live = await fetchLivePanoramasInBbox(west, south, east, north, 12);
    const filtered = live.filter(
      (c) => !usedIds.has(c.id) && isPointInGeoJSON(c.lat, c.lng, map.geojson)
    );
    if (filtered.length > 0) {
      const candidate = filtered[Math.floor(Math.random() * filtered.length)];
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

    // Real 360° Google Street View inside the Nominatim city polygon
    const pt = samplePointInBounds(map.bounds, map.geojson);
    const rev = await reverseGeocode(pt.lat, pt.lng);
    return {
      id: `sv-city-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lat: pt.lat,
      lng: pt.lng,
      imageUrl: '',
      compassAngle: Math.floor(Math.random() * 360),
      isPano: true,
      source: 'streetview',
      title: rev.city ? `${rev.city}, ${rev.country || ''}`.trim() : map.name,
      country: rev.country || map.subtitle || '',
      countryCode: rev.countryCode || map.countryCode || '',
      state: rev.state || '',
      city: rev.city || map.name,
    };
  }

  // 3. Country Map — real 360° Google Street View at curated country coordinates
  if (map.type === 'country' && map.countryCode) {
    const countryCurated = CURATED_LOCATIONS.filter(
      (l) => l.countryCode.toUpperCase() === map.countryCode?.toUpperCase()
    );
    if (countryCurated.length > 0) {
      const unused = countryCurated.filter((l) => !usedIds.has(l.id));
      const pool = unused.length ? unused : countryCurated;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return {
        ...pick,
        isPano: true,
        source: 'streetview',
      };
    }
  }

  // 4. World Maps (diverse / world / famous / rural) — real 360° Google Street View
  let pool = CURATED_LOCATIONS;
  if (map.id === 'famous') {
    pool = CURATED_LOCATIONS.filter((l) => l.category?.includes('famous'));
  } else if (map.id === 'rural') {
    pool = CURATED_LOCATIONS.filter((l) => l.category?.includes('rural'));
  }

  const unused = pool.filter((l) => !usedIds.has(l.id));
  const finalPool = unused.length ? unused : pool;
  const pick = finalPool[Math.floor(Math.random() * finalPool.length)] || CURATED_LOCATIONS[0];

  return {
    ...pick,
    isPano: true,
    source: 'streetview',
  };
}
