export interface CountryInfo {
  code: string;
  name: string;
  nameDe: string;
  flag: string;
  lat: number;
  lng: number;
  /** [south, west, north, east] */
  bounds: [number, number, number, number];
  region: string;
}

export const COUNTRIES: CountryInfo[] = [
  { code: 'DE', name: 'Germany', nameDe: 'Deutschland', flag: '🇩🇪', lat: 51.16, lng: 10.45, bounds: [47.27, 5.87, 55.06, 15.04], region: 'Europa' },
  { code: 'FR', name: 'France', nameDe: 'Frankreich', flag: '🇫🇷', lat: 46.6, lng: 2.21, bounds: [41.36, -5.14, 51.09, 9.56], region: 'Europa' },
  { code: 'GB', name: 'United Kingdom', nameDe: 'Vereinigtes Königreich', flag: '🇬🇧', lat: 54.0, lng: -2.5, bounds: [49.9, -8.65, 60.85, 1.77], region: 'Europa' },
  { code: 'IT', name: 'Italy', nameDe: 'Italien', flag: '🇮🇹', lat: 42.83, lng: 12.83, bounds: [36.65, 6.62, 47.09, 18.52], region: 'Europa' },
  { code: 'ES', name: 'Spain', nameDe: 'Spanien', flag: '🇪🇸', lat: 40.46, lng: -3.75, bounds: [36.0, -9.3, 43.79, 4.33], region: 'Europa' },
  { code: 'NL', name: 'Netherlands', nameDe: 'Niederlande', flag: '🇳🇱', lat: 52.13, lng: 5.29, bounds: [50.75, 3.36, 53.55, 7.23], region: 'Europa' },
  { code: 'CH', name: 'Switzerland', nameDe: 'Schweiz', flag: '🇨🇭', lat: 46.82, lng: 8.23, bounds: [45.82, 5.96, 47.81, 10.49], region: 'Europa' },
  { code: 'AT', name: 'Austria', nameDe: 'Österreich', flag: '🇦🇹', lat: 47.52, lng: 14.55, bounds: [46.37, 9.53, 49.02, 17.16], region: 'Europa' },
  { code: 'NO', name: 'Norway', nameDe: 'Norwegen', flag: '🇳🇴', lat: 64.5, lng: 11.5, bounds: [57.96, 4.5, 71.18, 31.17], region: 'Europa' },
  { code: 'SE', name: 'Sweden', nameDe: 'Schweden', flag: '🇸🇪', lat: 62.0, lng: 15.0, bounds: [55.34, 10.96, 69.06, 24.17], region: 'Europa' },
  { code: 'IS', name: 'Iceland', nameDe: 'Island', flag: '🇮🇸', lat: 64.96, lng: -19.02, bounds: [63.39, -24.54, 66.57, -13.5], region: 'Europa' },
  { code: 'PL', name: 'Poland', nameDe: 'Polen', flag: '🇵🇱', lat: 51.92, lng: 19.15, bounds: [49.0, 14.12, 54.84, 24.15], region: 'Europa' },
  { code: 'PT', name: 'Portugal', nameDe: 'Portugal', flag: '🇵🇹', lat: 39.4, lng: -8.22, bounds: [36.96, -9.5, 42.15, -6.19], region: 'Europa' },
  { code: 'GR', name: 'Greece', nameDe: 'Griechenland', flag: '🇬🇷', lat: 39.07, lng: 21.82, bounds: [34.8, 19.37, 41.75, 29.65], region: 'Europa' },
  { code: 'CZ', name: 'Czechia', nameDe: 'Tschechien', flag: '🇨🇿', lat: 49.82, lng: 15.47, bounds: [48.55, 12.09, 51.06, 18.86], region: 'Europa' },
  { code: 'IE', name: 'Ireland', nameDe: 'Irland', flag: '🇮🇪', lat: 53.41, lng: -8.24, bounds: [51.42, -10.48, 55.38, -6.0], region: 'Europa' },
  { code: 'TR', name: 'Turkey', nameDe: 'Türkei', flag: '🇹🇷', lat: 38.96, lng: 35.24, bounds: [35.81, 25.66, 42.11, 44.82], region: 'Europa / Asien' },
  { code: 'US', name: 'United States', nameDe: 'USA', flag: '🇺🇸', lat: 39.83, lng: -98.58, bounds: [24.52, -124.76, 49.38, -66.95], region: 'Nordamerika' },
  { code: 'CA', name: 'Canada', nameDe: 'Kanada', flag: '🇨🇦', lat: 56.13, lng: -106.35, bounds: [41.68, -141.0, 70.0, -52.62], region: 'Nordamerika' },
  { code: 'MX', name: 'Mexico', nameDe: 'Mexiko', flag: '🇲🇽', lat: 23.63, lng: -102.55, bounds: [14.53, -118.4, 32.72, -86.71], region: 'Nordamerika' },
  { code: 'BR', name: 'Brazil', nameDe: 'Brasilien', flag: '🇧🇷', lat: -14.24, lng: -51.93, bounds: [-33.75, -73.99, 5.27, -34.79], region: 'Südamerika' },
  { code: 'AR', name: 'Argentina', nameDe: 'Argentinien', flag: '🇦🇷', lat: -38.42, lng: -63.62, bounds: [-55.06, -73.58, -21.78, -53.64], region: 'Südamerika' },
  { code: 'CL', name: 'Chile', nameDe: 'Chile', flag: '🇨🇱', lat: -35.68, lng: -71.54, bounds: [-55.98, -75.64, -17.5, -66.42], region: 'Südamerika' },
  { code: 'PE', name: 'Peru', nameDe: 'Peru', flag: '🇵🇪', lat: -9.19, lng: -75.02, bounds: [-18.35, -81.33, -0.04, -68.65], region: 'Südamerika' },
  { code: 'JP', name: 'Japan', nameDe: 'Japan', flag: '🇯🇵', lat: 36.2, lng: 138.25, bounds: [24.25, 122.93, 45.52, 145.82], region: 'Asien' },
  { code: 'KR', name: 'South Korea', nameDe: 'Südkorea', flag: '🇰🇷', lat: 35.91, lng: 127.77, bounds: [33.11, 124.61, 38.61, 130.93], region: 'Asien' },
  { code: 'TH', name: 'Thailand', nameDe: 'Thailand', flag: '🇹🇭', lat: 15.87, lng: 100.99, bounds: [5.61, 97.34, 20.46, 105.64], region: 'Asien' },
  { code: 'IN', name: 'India', nameDe: 'Indien', flag: '🇮🇳', lat: 20.59, lng: 78.96, bounds: [6.75, 68.16, 35.5, 97.4], region: 'Asien' },
  { code: 'SG', name: 'Singapore', nameDe: 'Singapur', flag: '🇸🇬', lat: 1.35, lng: 103.82, bounds: [1.16, 103.6, 1.47, 104.04], region: 'Asien' },
  { code: 'AE', name: 'United Arab Emirates', nameDe: 'Vereinigte Arabische Emirate', flag: '🇦🇪', lat: 23.42, lng: 53.85, bounds: [22.63, 51.58, 26.08, 56.38], region: 'Asien' },
  { code: 'AU', name: 'Australia', nameDe: 'Australien', flag: '🇦🇺', lat: -25.27, lng: 133.78, bounds: [-43.63, 113.34, -10.67, 153.57], region: 'Ozeanien' },
  { code: 'NZ', name: 'New Zealand', nameDe: 'Neuseeland', flag: '🇳🇿', lat: -40.9, lng: 174.89, bounds: [-47.29, 166.43, -34.39, 178.55], region: 'Ozeanien' },
  { code: 'ZA', name: 'South Africa', nameDe: 'Südafrika', flag: '🇿🇦', lat: -30.56, lng: 22.94, bounds: [-34.84, 16.45, -22.13, 32.89], region: 'Afrika' },
  { code: 'EG', name: 'Egypt', nameDe: 'Ägypten', flag: '🇪🇬', lat: 26.82, lng: 30.8, bounds: [22.0, 24.7, 31.67, 36.9], region: 'Afrika' },
  { code: 'MA', name: 'Morocco', nameDe: 'Marokko', flag: '🇲🇦', lat: 31.79, lng: -7.09, bounds: [27.67, -13.17, 35.92, -0.99], region: 'Afrika' },
  { code: 'KE', name: 'Kenya', nameDe: 'Kenia', flag: '🇰🇪', lat: -0.02, lng: 37.91, bounds: [-4.68, 33.91, 5.02, 41.91], region: 'Afrika' },
];

export function findCountryByCode(code?: string | null): CountryInfo | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return COUNTRIES.find((c) => c.code === upper);
}

/**
 * Fast local bounding-box fallback when Nominatim reverse geocode is unavailable.
 */
export function guessCountryByCoordsFallback(lat: number, lng: number): CountryInfo | null {
  let best: CountryInfo | null = null;
  let bestArea = Infinity;
  for (const c of COUNTRIES) {
    const [s, w, n, e] = c.bounds;
    if (lat >= s && lat <= n && lng >= w && lng <= e) {
      const area = (n - s) * (e - w);
      if (area < bestArea) {
        bestArea = area;
        best = c;
      }
    }
  }
  return best;
}
