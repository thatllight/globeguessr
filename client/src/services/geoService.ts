import { MapDefinition, MedalTier } from '../types/game';
import { findCountryByCode, guessCountryByCoordsFallback } from '../data/countryGeo';

const EARTH_RADIUS_KM = 6371.0088;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function boundsScaleKm(bounds?: [number, number, number, number]): number {
  if (!bounds || bounds.length !== 4) return 14916.862;
  const [south, west, north, east] = bounds;
  const diag = haversineKm(south, west, north, east);
  return Math.max(diag, 2);
}

/**
 * Returns the map bounding box to auto-zoom the guess map onto when playing
 * a single city or single country map; returns undefined for world/custom maps.
 */
export function getMapFocusBounds(
  map?: Pick<MapDefinition, 'type' | 'bounds' | 'countryCode'> | null
): [number, number, number, number] | undefined {
  if (!map || (map.type !== 'city' && map.type !== 'country')) return undefined;
  const isValid = (b?: [number, number, number, number]): b is [number, number, number, number] =>
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
    b[0] < b[2] &&
    b[1] < b[3];

  if (isValid(map.bounds)) return map.bounds;
  if (map.type === 'country' && map.countryCode) {
    const country = findCountryByCode(map.countryCode);
    if (isValid(country?.bounds)) return country.bounds;
  }
  return undefined;
}

export function calculateScore(distanceKm: number, mapScaleKm = 14916.862): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 0;
  const perfectThresholdKm = Math.min(0.15, Math.max(0.02, mapScaleKm * 0.00005));
  if (distanceKm <= perfectThresholdKm) return 5000;
  const scale = Math.max(mapScaleKm, 1.5);
  const raw = 5000 * Math.exp((-10 * distanceKm) / scale);
  return Math.max(0, Math.min(5000, Math.round(raw)));
}

export function formatDistance(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return '—';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  if (km < 100) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km).toLocaleString('de-DE')} km`;
}

export function computeMedal(score: number): MedalTier {
  if (score >= 25000) return 'platinum';
  if (score >= 22500) return 'gold';
  if (score >= 15000) return 'silver';
  if (score >= 5000) return 'bronze';
  return 'none';
}

export function bearingDegrees(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export interface CitySearchResult {
  placeId: number;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  bounds: [number, number, number, number] | null;
  country: string;
  countryCode: string;
  state: string;
  geojson: GeoJSON.GeoJsonObject | null;
}

/**
 * Search any city or region worldwide via backend Nominatim proxy (with direct Nominatim fallback).
 */
export async function searchCity(query: string): Promise<CitySearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  try {
    const res = await fetch(`/api/geo/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.results)) return data.results;
    }
  } catch {
    // Fallback to direct Nominatim if backend isn't running
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        q
      )}&format=json&polygon_geojson=1&addressdetails=1&limit=6`
    );
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items.map((item: any) => {
      const bb = item.boundingbox || [];
      return {
        placeId: item.place_id,
        name: item.name || item.display_name?.split(',')[0] || q,
        displayName: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        bounds:
          bb.length === 4
            ? [parseFloat(bb[0]), parseFloat(bb[2]), parseFloat(bb[1]), parseFloat(bb[3])]
            : null,
        country: item.address?.country || '',
        countryCode: (item.address?.country_code || '').toUpperCase(),
        state: item.address?.state || item.address?.region || '',
        geojson: item.geojson || null,
      };
    });
  } catch {
    return [];
  }
}

export interface ReverseGeocodeResult {
  country: string;
  countryCode: string;
  state: string;
  city: string;
  displayName: string;
}

/**
 * Reverse geocode a coordinate to country/state/city for Streak modes.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
  try {
    const res = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.result?.countryCode) return data.result;
    }
  } catch {
    // Fallback below
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1&zoom=10`
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      if (addr.country_code) {
        return {
          country: addr.country || '',
          countryCode: String(addr.country_code).toUpperCase(),
          state: addr.state || addr.region || addr.county || '',
          city: addr.city || addr.town || addr.village || addr.municipality || '',
          displayName: data?.display_name || '',
        };
      }
    }
  } catch {
    // Local fallback
  }

  const fb = guessCountryByCoordsFallback(lat, lng);
  return {
    country: fb?.name || 'Unknown',
    countryCode: fb?.code || '',
    state: '',
    city: '',
    displayName: fb?.name || 'Unknown',
  };
}

/**
 * Ray-casting point-in-polygon check for GeoJSON Polygon / MultiPolygon.
 */
export function isPointInGeoJSON(lat: number, lng: number, geojson?: GeoJSON.GeoJsonObject | null): boolean {
  if (!geojson) return true;
  const pt: [number, number] = [lng, lat];

  const pointInRing = (p: [number, number], ring: number[][]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  if (geojson.type === 'Polygon') {
    const coords = (geojson as GeoJSON.Polygon).coordinates;
    return coords.length > 0 && pointInRing(pt, coords[0]);
  }
  if (geojson.type === 'MultiPolygon') {
    const polys = (geojson as GeoJSON.MultiPolygon).coordinates;
    return polys.some((poly) => poly.length > 0 && pointInRing(pt, poly[0]));
  }
  return true;
}
