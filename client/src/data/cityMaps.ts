import { MapDefinition } from '../types/game';

/**
 * 36 ready-to-play City Maps with tight urban bounding boxes where
 * Google Street View car coverage & OSM drivable roads are dense.
 */
export const CITY_MAPS: MapDefinition[] = [
  // Deutschland
  { id: 'city-bremen', name: 'Bremen', subtitle: 'Deutschland • Hansestadt', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [53.038, 8.715, 53.135, 8.925], badge: 'DE' },
  { id: 'city-berlin', name: 'Berlin', subtitle: 'Deutschland • Hauptstadt', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [52.435, 13.245, 52.585, 13.535], badge: 'DE' },
  { id: 'city-hamburg', name: 'Hamburg', subtitle: 'Deutschland • Elbmetropole', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [53.495, 9.865, 53.625, 10.125], badge: 'DE' },
  { id: 'city-muenchen', name: 'München', subtitle: 'Deutschland • Bayern', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [48.085, 11.465, 48.205, 11.675], badge: 'DE' },
  { id: 'city-koeln', name: 'Köln', subtitle: 'Deutschland • NRW', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [50.885, 6.865, 50.995, 7.055], badge: 'DE' },
  { id: 'city-frankfurt', name: 'Frankfurt am Main', subtitle: 'Deutschland • Hessen', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [50.075, 8.585, 50.165, 8.755], badge: 'DE' },
  { id: 'city-stuttgart', name: 'Stuttgart', subtitle: 'Deutschland • Baden-Württemberg', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [48.725, 9.105, 48.835, 9.265], badge: 'DE' },
  { id: 'city-leipzig', name: 'Leipzig', subtitle: 'Deutschland • Sachsen', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [51.285, 12.295, 51.395, 12.465], badge: 'DE' },
  { id: 'city-dresden', name: 'Dresden', subtitle: 'Deutschland • Sachsen', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [51.015, 13.665, 51.095, 13.825], badge: 'DE' },
  { id: 'city-duesseldorf', name: 'Düsseldorf', subtitle: 'Deutschland • NRW', type: 'city', countryCode: 'DE', flag: '🇩🇪', bounds: [51.175, 6.725, 51.275, 6.855], badge: 'DE' },

  // Europa
  { id: 'city-paris', name: 'Paris', subtitle: 'Frankreich • Île-de-France', type: 'city', countryCode: 'FR', flag: '🇫🇷', bounds: [48.818, 2.255, 48.902, 2.415], badge: 'EU' },
  { id: 'city-london', name: 'London', subtitle: 'Vereinigtes Königreich • England', type: 'city', countryCode: 'GB', flag: '🇬🇧', bounds: [51.445, -0.225, 51.575, 0.045], badge: 'EU' },
  { id: 'city-rom', name: 'Rom', subtitle: 'Italien • Latium', type: 'city', countryCode: 'IT', flag: '🇮🇹', bounds: [41.835, 12.415, 41.955, 12.575], badge: 'EU' },
  { id: 'city-mailand', name: 'Mailand', subtitle: 'Italien • Lombardei', type: 'city', countryCode: 'IT', flag: '🇮🇹', bounds: [45.415, 9.115, 45.515, 9.255], badge: 'EU' },
  { id: 'city-barcelona', name: 'Barcelona', subtitle: 'Spanien • Katalonien', type: 'city', countryCode: 'ES', flag: '🇪🇸', bounds: [41.355, 2.105, 41.445, 2.225], badge: 'EU' },
  { id: 'city-madrid', name: 'Madrid', subtitle: 'Spanien • Hauptstadt', type: 'city', countryCode: 'ES', flag: '🇪🇸', bounds: [40.365, -3.765, 40.485, -3.615], badge: 'EU' },
  { id: 'city-amsterdam', name: 'Amsterdam', subtitle: 'Niederlande • Nordholland', type: 'city', countryCode: 'NL', flag: '🇳🇱', bounds: [52.325, 4.825, 52.405, 4.975], badge: 'EU' },
  { id: 'city-wien', name: 'Wien', subtitle: 'Österreich • Hauptstadt', type: 'city', countryCode: 'AT', flag: '🇦🇹', bounds: [48.145, 16.275, 48.265, 16.475], badge: 'EU' },
  { id: 'city-zuerich', name: 'Zürich', subtitle: 'Schweiz • Deutschschweiz', type: 'city', countryCode: 'CH', flag: '🇨🇭', bounds: [47.345, 8.485, 47.425, 8.595], badge: 'EU' },
  { id: 'city-prag', name: 'Prag', subtitle: 'Tschechien • Böhmen', type: 'city', countryCode: 'CZ', flag: '🇨🇿', bounds: [50.025, 14.335, 50.125, 14.525], badge: 'EU' },
  { id: 'city-stockholm', name: 'Stockholm', subtitle: 'Schweden • Hauptstadt', type: 'city', countryCode: 'SE', flag: '🇸🇪', bounds: [59.285, 17.955, 59.375, 18.155], badge: 'EU' },
  { id: 'city-oslo', name: 'Oslo', subtitle: 'Norwegen • Hauptstadt', type: 'city', countryCode: 'NO', flag: '🇳🇴', bounds: [59.875, 10.655, 59.955, 10.845], badge: 'EU' },
  { id: 'city-warschau', name: 'Warschau', subtitle: 'Polen • Masowien', type: 'city', countryCode: 'PL', flag: '🇵🇱', bounds: [52.165, 20.925, 52.295, 21.115], badge: 'EU' },
  { id: 'city-lissabon', name: 'Lissabon', subtitle: 'Portugal • Hauptstadt', type: 'city', countryCode: 'PT', flag: '🇵🇹', bounds: [38.705, -9.215, 38.785, -9.095], badge: 'EU' },
  { id: 'city-istanbul', name: 'Istanbul', subtitle: 'Türkei • Bosporus', type: 'city', countryCode: 'TR', flag: '🇹🇷', bounds: [40.965, 28.865, 41.095, 29.115], badge: 'EU/AS' },

  // Weltweit
  { id: 'city-tokyo', name: 'Tokio', subtitle: 'Japan • Kanto', type: 'city', countryCode: 'JP', flag: '🇯🇵', bounds: [35.605, 139.615, 35.765, 139.835], badge: 'AS' },
  { id: 'city-osaka', name: 'Osaka', subtitle: 'Japan • Kansai', type: 'city', countryCode: 'JP', flag: '🇯🇵', bounds: [34.615, 135.435, 34.745, 135.575], badge: 'AS' },
  { id: 'city-seoul', name: 'Seoul', subtitle: 'Südkorea • Hauptstadt', type: 'city', countryCode: 'KR', flag: '🇰🇷', bounds: [37.475, 126.865, 37.625, 127.115], badge: 'AS' },
  { id: 'city-singapur', name: 'Singapur', subtitle: 'Singapur • Stadtstaat', type: 'city', countryCode: 'SG', flag: '🇸🇬', bounds: [1.275, 103.725, 1.415, 103.955], badge: 'AS' },
  { id: 'city-nyc', name: 'New York', subtitle: 'USA • New York', type: 'city', countryCode: 'US', flag: '🇺🇸', bounds: [40.645, -74.025, 40.845, -73.845], badge: 'NA' },
  { id: 'city-la', name: 'Los Angeles', subtitle: 'USA • Kalifornien', type: 'city', countryCode: 'US', flag: '🇺🇸', bounds: [33.945, -118.465, 34.145, -118.165], badge: 'NA' },
  { id: 'city-chicago', name: 'Chicago', subtitle: 'USA • Illinois', type: 'city', countryCode: 'US', flag: '🇺🇸', bounds: [41.785, -87.745, 41.975, -87.605], badge: 'NA' },
  { id: 'city-toronto', name: 'Toronto', subtitle: 'Kanada • Ontario', type: 'city', countryCode: 'CA', flag: '🇨🇦', bounds: [43.625, -79.485, 43.765, -79.285], badge: 'NA' },
  { id: 'city-rio', name: 'Rio de Janeiro', subtitle: 'Brasilien • Südost', type: 'city', countryCode: 'BR', flag: '🇧🇷', bounds: [-23.015, -43.365, -22.855, -43.165], badge: 'SA' },
  { id: 'city-buenos-aires', name: 'Buenos Aires', subtitle: 'Argentinien • Hauptstadt', type: 'city', countryCode: 'AR', flag: '🇦🇷', bounds: [-34.675, -58.505, -34.555, -58.365], badge: 'SA' },
  { id: 'city-sydney', name: 'Sydney', subtitle: 'Australien • NSW', type: 'city', countryCode: 'AU', flag: '🇦🇺', bounds: [-33.945, 151.095, -33.785, 151.285], badge: 'OC' },
];
