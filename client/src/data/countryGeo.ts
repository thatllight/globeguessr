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

/**
 * Complete catalog of 100+ countries & territories with Google Street View coverage.
 */
export const COUNTRIES: CountryInfo[] = [
  // ==================== EUROPA ====================
  { code: 'DE', name: 'Germany', nameDe: 'Deutschland', flag: '🇩🇪', lat: 51.16, lng: 10.45, bounds: [47.27, 5.87, 55.06, 15.04], region: 'Europa' },
  { code: 'AT', name: 'Austria', nameDe: 'Österreich', flag: '🇦🇹', lat: 47.52, lng: 14.55, bounds: [46.37, 9.53, 49.02, 17.16], region: 'Europa' },
  { code: 'CH', name: 'Switzerland', nameDe: 'Schweiz', flag: '🇨🇭', lat: 46.82, lng: 8.23, bounds: [45.82, 5.96, 47.81, 10.49], region: 'Europa' },
  { code: 'FR', name: 'France', nameDe: 'Frankreich', flag: '🇫🇷', lat: 46.6, lng: 2.21, bounds: [41.36, -5.14, 51.09, 9.56], region: 'Europa' },
  { code: 'GB', name: 'United Kingdom', nameDe: 'Vereinigtes Königreich', flag: '🇬🇧', lat: 54.0, lng: -2.5, bounds: [49.9, -8.65, 60.85, 1.77], region: 'Europa' },
  { code: 'IE', name: 'Ireland', nameDe: 'Irland', flag: '🇮🇪', lat: 53.41, lng: -8.24, bounds: [51.42, -10.48, 55.38, -6.0], region: 'Europa' },
  { code: 'NL', name: 'Netherlands', nameDe: 'Niederlande', flag: '🇳🇱', lat: 52.13, lng: 5.29, bounds: [50.75, 3.36, 53.55, 7.23], region: 'Europa' },
  { code: 'BE', name: 'Belgium', nameDe: 'Belgien', flag: '🇧🇪', lat: 50.5, lng: 4.47, bounds: [49.5, 2.55, 51.5, 6.41], region: 'Europa' },
  { code: 'LU', name: 'Luxembourg', nameDe: 'Luxemburg', flag: '🇱🇺', lat: 49.81, lng: 6.13, bounds: [49.45, 5.73, 50.18, 6.53], region: 'Europa' },
  { code: 'IT', name: 'Italy', nameDe: 'Italien', flag: '🇮🇹', lat: 42.83, lng: 12.83, bounds: [36.65, 6.62, 47.09, 18.52], region: 'Europa' },
  { code: 'ES', name: 'Spain', nameDe: 'Spanien', flag: '🇪🇸', lat: 40.46, lng: -3.75, bounds: [36.0, -9.3, 43.79, 4.33], region: 'Europa' },
  { code: 'PT', name: 'Portugal', nameDe: 'Portugal', flag: '🇵🇹', lat: 39.4, lng: -8.22, bounds: [36.96, -9.5, 42.15, -6.19], region: 'Europa' },
  { code: 'DK', name: 'Denmark', nameDe: 'Dänemark', flag: '🇩🇰', lat: 56.26, lng: 9.5, bounds: [54.56, 8.07, 57.75, 15.19], region: 'Europa' },
  { code: 'NO', name: 'Norway', nameDe: 'Norwegen', flag: '🇳🇴', lat: 64.5, lng: 11.5, bounds: [57.96, 4.5, 71.18, 31.17], region: 'Europa' },
  { code: 'SE', name: 'Sweden', nameDe: 'Schweden', flag: '🇸🇪', lat: 62.0, lng: 15.0, bounds: [55.34, 10.96, 69.06, 24.17], region: 'Europa' },
  { code: 'FI', name: 'Finland', nameDe: 'Finnland', flag: '🇫🇮', lat: 61.92, lng: 25.75, bounds: [59.81, 20.55, 70.09, 31.59], region: 'Europa' },
  { code: 'IS', name: 'Iceland', nameDe: 'Island', flag: '🇮🇸', lat: 64.96, lng: -19.02, bounds: [63.39, -24.54, 66.57, -13.5], region: 'Europa' },
  { code: 'FO', name: 'Faroe Islands', nameDe: 'Färöer', flag: '🇫🇴', lat: 62.01, lng: -6.77, bounds: [61.39, -7.69, 62.39, -6.26], region: 'Europa' },
  { code: 'PL', name: 'Poland', nameDe: 'Polen', flag: '🇵🇱', lat: 51.92, lng: 19.15, bounds: [49.0, 14.12, 54.84, 24.15], region: 'Europa' },
  { code: 'CZ', name: 'Czechia', nameDe: 'Tschechien', flag: '🇨🇿', lat: 49.82, lng: 15.47, bounds: [48.55, 12.09, 51.06, 18.86], region: 'Europa' },
  { code: 'SK', name: 'Slovakia', nameDe: 'Slowakei', flag: '🇸🇰', lat: 48.67, lng: 19.7, bounds: [47.73, 16.83, 49.61, 22.57], region: 'Europa' },
  { code: 'HU', name: 'Hungary', nameDe: 'Ungarn', flag: '🇭🇺', lat: 47.16, lng: 19.5, bounds: [45.74, 16.11, 48.59, 22.9], region: 'Europa' },
  { code: 'RO', name: 'Romania', nameDe: 'Rumänien', flag: '🇷🇴', lat: 45.94, lng: 24.97, bounds: [43.62, 20.26, 48.27, 29.72], region: 'Europa' },
  { code: 'BG', name: 'Bulgaria', nameDe: 'Bulgarien', flag: '🇧🇬', lat: 42.73, lng: 25.49, bounds: [41.24, 22.36, 44.22, 28.61], region: 'Europa' },
  { code: 'GR', name: 'Greece', nameDe: 'Griechenland', flag: '🇬🇷', lat: 39.07, lng: 21.82, bounds: [34.8, 19.37, 41.75, 29.65], region: 'Europa' },
  { code: 'HR', name: 'Croatia', nameDe: 'Kroatien', flag: '🇭🇷', lat: 45.1, lng: 15.2, bounds: [42.39, 13.49, 46.55, 19.45], region: 'Europa' },
  { code: 'SI', name: 'Slovenia', nameDe: 'Slowenien', flag: '🇸🇮', lat: 46.15, lng: 14.99, bounds: [45.42, 13.38, 46.88, 16.61], region: 'Europa' },
  { code: 'RS', name: 'Serbia', nameDe: 'Serbien', flag: '🇷🇸', lat: 44.02, lng: 21.01, bounds: [42.23, 18.85, 46.19, 23.01], region: 'Europa' },
  { code: 'BA', name: 'Bosnia and Herzegovina', nameDe: 'Bosnien & Herzegowina', flag: '🇧🇦', lat: 43.92, lng: 17.68, bounds: [42.56, 15.72, 45.28, 19.62], region: 'Europa' },
  { code: 'ME', name: 'Montenegro', nameDe: 'Montenegro', flag: '🇲🇪', lat: 42.71, lng: 19.37, bounds: [41.85, 18.43, 43.56, 20.36], region: 'Europa' },
  { code: 'MK', name: 'North Macedonia', nameDe: 'Nordmazedonien', flag: '🇲🇰', lat: 41.61, lng: 21.75, bounds: [40.85, 20.45, 42.37, 23.03], region: 'Europa' },
  { code: 'AL', name: 'Albania', nameDe: 'Albanien', flag: '🇦🇱', lat: 41.15, lng: 20.17, bounds: [39.64, 19.26, 42.66, 21.06], region: 'Europa' },
  { code: 'EE', name: 'Estonia', nameDe: 'Estland', flag: '🇪🇪', lat: 58.6, lng: 25.01, bounds: [57.51, 21.76, 59.68, 28.21], region: 'Europa' },
  { code: 'LV', name: 'Latvia', nameDe: 'Lettland', flag: '🇱🇻', lat: 56.88, lng: 24.6, bounds: [55.67, 20.97, 58.09, 28.24], region: 'Europa' },
  { code: 'LT', name: 'Lithuania', nameDe: 'Litauen', flag: '🇱🇹', lat: 55.17, lng: 23.88, bounds: [53.9, 20.95, 56.45, 26.84], region: 'Europa' },
  { code: 'UA', name: 'Ukraine', nameDe: 'Ukraine', flag: '🇺🇦', lat: 48.38, lng: 31.17, bounds: [44.39, 22.14, 52.38, 40.23], region: 'Europa' },
  { code: 'RU', name: 'Russia', nameDe: 'Russland', flag: '🇷🇺', lat: 55.75, lng: 49.12, bounds: [43.0, 28.0, 66.0, 140.0], region: 'Europa / Asien' },
  { code: 'TR', name: 'Turkey', nameDe: 'Türkei', flag: '🇹🇷', lat: 38.96, lng: 35.24, bounds: [35.81, 25.66, 42.11, 44.82], region: 'Europa / Asien' },
  { code: 'MT', name: 'Malta', nameDe: 'Malta', flag: '🇲🇹', lat: 35.94, lng: 14.38, bounds: [35.8, 14.18, 36.08, 14.58], region: 'Europa' },
  { code: 'CY', name: 'Cyprus', nameDe: 'Zypern', flag: '🇨🇾', lat: 35.13, lng: 33.43, bounds: [34.63, 32.27, 35.7, 34.59], region: 'Europa' },
  { code: 'AD', name: 'Andorra', nameDe: 'Andorra', flag: '🇦🇩', lat: 42.51, lng: 1.52, bounds: [42.43, 1.41, 42.66, 1.79], region: 'Europa' },
  { code: 'MC', name: 'Monaco', nameDe: 'Monaco', flag: '🇲🇨', lat: 43.74, lng: 7.42, bounds: [43.72, 7.41, 43.75, 7.44], region: 'Europa' },
  { code: 'SM', name: 'San Marino', nameDe: 'San Marino', flag: '🇸🇲', lat: 43.94, lng: 12.46, bounds: [43.89, 12.4, 43.99, 12.52], region: 'Europa' },
  { code: 'GI', name: 'Gibraltar', nameDe: 'Gibraltar', flag: '🇬🇮', lat: 36.14, lng: -5.35, bounds: [36.11, -5.37, 36.16, -5.34], region: 'Europa' },

  // ==================== NORD- & MITTELAMERIKA ====================
  { code: 'US', name: 'United States', nameDe: 'USA', flag: '🇺🇸', lat: 39.83, lng: -98.58, bounds: [24.52, -124.76, 49.38, -66.95], region: 'Nordamerika' },
  { code: 'CA', name: 'Canada', nameDe: 'Kanada', flag: '🇨🇦', lat: 56.13, lng: -106.35, bounds: [41.68, -141.0, 70.0, -52.62], region: 'Nordamerika' },
  { code: 'MX', name: 'Mexico', nameDe: 'Mexiko', flag: '🇲🇽', lat: 23.63, lng: -102.55, bounds: [14.53, -118.4, 32.72, -86.71], region: 'Nordamerika' },
  { code: 'GL', name: 'Greenland', nameDe: 'Grönland', flag: '🇬🇱', lat: 64.18, lng: -51.72, bounds: [60.0, -55.0, 70.0, -40.0], region: 'Nordamerika' },
  { code: 'GT', name: 'Guatemala', nameDe: 'Guatemala', flag: '🇬🇹', lat: 15.78, lng: -90.23, bounds: [13.74, -92.23, 17.82, -88.22], region: 'Nordamerika' },
  { code: 'CR', name: 'Costa Rica', nameDe: 'Costa Rica', flag: '🇨🇷', lat: 9.75, lng: -83.75, bounds: [8.03, -85.95, 11.22, -82.55], region: 'Nordamerika' },
  { code: 'PA', name: 'Panama', nameDe: 'Panama', flag: '🇵🇦', lat: 8.54, lng: -80.78, bounds: [7.2, -83.05, 9.65, -77.17], region: 'Nordamerika' },
  { code: 'DO', name: 'Dominican Republic', nameDe: 'Dominikanische Republik', flag: '🇩🇴', lat: 18.74, lng: -70.16, bounds: [17.47, -72.01, 19.93, -68.32], region: 'Nordamerika' },
  { code: 'PR', name: 'Puerto Rico', nameDe: 'Puerto Rico', flag: '🇵🇷', lat: 18.22, lng: -66.59, bounds: [17.88, -67.27, 18.52, -65.58], region: 'Nordamerika' },
  { code: 'CW', name: 'Curaçao', nameDe: 'Curaçao', flag: '🇨🇼', lat: 12.17, lng: -68.99, bounds: [12.03, -69.16, 12.39, -68.73], region: 'Nordamerika' },
  { code: 'BM', name: 'Bermuda', nameDe: 'Bermuda', flag: '🇧🇲', lat: 32.3, lng: -64.78, bounds: [32.25, -64.89, 32.39, -64.65], region: 'Nordamerika' },
  { code: 'VI', name: 'US Virgin Islands', nameDe: 'US-Jungferninseln', flag: '🇻🇮', lat: 18.34, lng: -64.93, bounds: [17.67, -65.09, 18.41, -64.56], region: 'Nordamerika' },

  // ==================== SÜDAMERIKA ====================
  { code: 'BR', name: 'Brazil', nameDe: 'Brasilien', flag: '🇧🇷', lat: -14.24, lng: -51.93, bounds: [-33.75, -73.99, 5.27, -34.79], region: 'Südamerika' },
  { code: 'AR', name: 'Argentina', nameDe: 'Argentinien', flag: '🇦🇷', lat: -38.42, lng: -63.62, bounds: [-55.06, -73.58, -21.78, -53.64], region: 'Südamerika' },
  { code: 'CL', name: 'Chile', nameDe: 'Chile', flag: '🇨🇱', lat: -35.68, lng: -71.54, bounds: [-55.98, -75.64, -17.5, -66.42], region: 'Südamerika' },
  { code: 'CO', name: 'Colombia', nameDe: 'Kolumbien', flag: '🇨🇴', lat: 4.57, lng: -74.3, bounds: [-4.23, -79.0, 12.46, -66.87], region: 'Südamerika' },
  { code: 'PE', name: 'Peru', nameDe: 'Peru', flag: '🇵🇪', lat: -9.19, lng: -75.02, bounds: [-18.35, -81.33, -0.04, -68.65], region: 'Südamerika' },
  { code: 'EC', name: 'Ecuador', nameDe: 'Ecuador', flag: '🇪🇨', lat: -1.83, lng: -78.18, bounds: [-5.01, -81.08, 1.44, -75.19], region: 'Südamerika' },
  { code: 'BO', name: 'Bolivia', nameDe: 'Bolivien', flag: '🇧🇴', lat: -16.29, lng: -63.59, bounds: [-22.9, -69.64, -9.68, -57.45], region: 'Südamerika' },
  { code: 'UY', name: 'Uruguay', nameDe: 'Uruguay', flag: '🇺🇾', lat: -32.52, lng: -55.77, bounds: [-34.97, -58.44, -30.09, -53.07], region: 'Südamerika' },
  { code: 'PY', name: 'Paraguay', nameDe: 'Paraguay', flag: '🇵🇾', lat: -23.44, lng: -58.44, bounds: [-27.61, -62.65, -19.29, -54.26], region: 'Südamerika' },

  // ==================== ASIEN ====================
  { code: 'JP', name: 'Japan', nameDe: 'Japan', flag: '🇯🇵', lat: 36.2, lng: 138.25, bounds: [24.25, 122.93, 45.52, 145.82], region: 'Asien' },
  { code: 'KR', name: 'South Korea', nameDe: 'Südkorea', flag: '🇰🇷', lat: 35.91, lng: 127.77, bounds: [33.11, 124.61, 38.61, 130.93], region: 'Asien' },
  { code: 'TW', name: 'Taiwan', nameDe: 'Taiwan', flag: '🇹🇼', lat: 23.7, lng: 120.96, bounds: [21.9, 120.03, 25.3, 122.01], region: 'Asien' },
  { code: 'HK', name: 'Hong Kong', nameDe: 'Hongkong', flag: '🇭🇰', lat: 22.32, lng: 114.17, bounds: [22.15, 113.84, 22.56, 114.44], region: 'Asien' },
  { code: 'SG', name: 'Singapore', nameDe: 'Singapur', flag: '🇸🇬', lat: 1.35, lng: 103.82, bounds: [1.16, 103.6, 1.47, 104.04], region: 'Asien' },
  { code: 'TH', name: 'Thailand', nameDe: 'Thailand', flag: '🇹🇭', lat: 15.87, lng: 100.99, bounds: [5.61, 97.34, 20.46, 105.64], region: 'Asien' },
  { code: 'MY', name: 'Malaysia', nameDe: 'Malaysia', flag: '🇲🇾', lat: 4.21, lng: 101.98, bounds: [0.85, 99.64, 7.36, 119.27], region: 'Asien' },
  { code: 'ID', name: 'Indonesia', nameDe: 'Indonesien', flag: '🇮🇩', lat: -2.5, lng: 113.9, bounds: [-11.0, 95.0, 5.9, 141.0], region: 'Asien' },
  { code: 'PH', name: 'Philippines', nameDe: 'Philippinen', flag: '🇵🇭', lat: 12.88, lng: 121.77, bounds: [4.64, 116.93, 21.12, 126.6], region: 'Asien' },
  { code: 'VN', name: 'Vietnam', nameDe: 'Vietnam', flag: '🇻🇳', lat: 14.06, lng: 108.28, bounds: [8.56, 102.14, 23.39, 109.46], region: 'Asien' },
  { code: 'KH', name: 'Cambodia', nameDe: 'Kambodscha', flag: '🇰🇭', lat: 12.57, lng: 104.99, bounds: [10.41, 102.34, 14.69, 107.63], region: 'Asien' },
  { code: 'LA', name: 'Laos', nameDe: 'Laos', flag: '🇱🇦', lat: 19.86, lng: 102.5, bounds: [13.91, 100.08, 22.51, 107.64], region: 'Asien' },
  { code: 'IN', name: 'India', nameDe: 'Indien', flag: '🇮🇳', lat: 20.59, lng: 78.96, bounds: [6.75, 68.16, 35.5, 97.4], region: 'Asien' },
  { code: 'LK', name: 'Sri Lanka', nameDe: 'Sri Lanka', flag: '🇱🇰', lat: 7.87, lng: 80.77, bounds: [5.92, 79.65, 9.84, 81.88], region: 'Asien' },
  { code: 'BD', name: 'Bangladesh', nameDe: 'Bangladesch', flag: '🇧🇩', lat: 23.68, lng: 90.36, bounds: [20.74, 88.01, 26.63, 92.67], region: 'Asien' },
  { code: 'BT', name: 'Bhutan', nameDe: 'Bhutan', flag: '🇧🇹', lat: 27.51, lng: 90.43, bounds: [26.7, 88.75, 28.32, 92.13], region: 'Asien' },
  { code: 'MN', name: 'Mongolia', nameDe: 'Mongolei', flag: '🇲🇳', lat: 46.86, lng: 103.85, bounds: [41.58, 87.73, 52.15, 119.93], region: 'Asien' },
  { code: 'KZ', name: 'Kazakhstan', nameDe: 'Kasachstan', flag: '🇰🇿', lat: 48.02, lng: 66.92, bounds: [40.57, 46.49, 55.44, 87.31], region: 'Asien' },
  { code: 'KG', name: 'Kyrgyzstan', nameDe: 'Kirgisistan', flag: '🇰🇬', lat: 41.2, lng: 74.77, bounds: [39.17, 69.28, 43.24, 80.28], region: 'Asien' },
  { code: 'IL', name: 'Israel', nameDe: 'Israel', flag: '🇮🇱', lat: 31.05, lng: 34.85, bounds: [29.49, 34.27, 33.33, 35.89], region: 'Asien' },
  { code: 'JO', name: 'Jordan', nameDe: 'Jordanien', flag: '🇯🇴', lat: 30.59, lng: 36.24, bounds: [29.19, 34.96, 33.37, 39.3], region: 'Asien' },
  { code: 'AE', name: 'United Arab Emirates', nameDe: 'Vereinigte Arabische Emirate', flag: '🇦🇪', lat: 23.42, lng: 53.85, bounds: [22.63, 51.58, 26.08, 56.38], region: 'Asien' },
  { code: 'QA', name: 'Qatar', nameDe: 'Katar', flag: '🇶🇦', lat: 25.35, lng: 51.18, bounds: [24.47, 50.75, 26.18, 51.64], region: 'Asien' },
  { code: 'OM', name: 'Oman', nameDe: 'Oman', flag: '🇴🇲', lat: 21.51, lng: 55.92, bounds: [16.65, 52.0, 26.39, 59.84], region: 'Asien' },

  // ==================== OZEANIEN ====================
  { code: 'AU', name: 'Australia', nameDe: 'Australien', flag: '🇦🇺', lat: -25.27, lng: 133.78, bounds: [-43.63, 113.34, -10.67, 153.57], region: 'Ozeanien' },
  { code: 'NZ', name: 'New Zealand', nameDe: 'Neuseeland', flag: '🇳🇿', lat: -40.9, lng: 174.89, bounds: [-47.29, 166.43, -34.39, 178.55], region: 'Ozeanien' },
  { code: 'GU', name: 'Guam', nameDe: 'Guam', flag: '🇬🇺', lat: 13.44, lng: 144.79, bounds: [13.23, 144.62, 13.65, 144.96], region: 'Ozeanien' },
  { code: 'MP', name: 'Northern Mariana Islands', nameDe: 'Nördliche Marianen', flag: '🇲🇵', lat: 15.18, lng: 145.75, bounds: [14.11, 145.12, 15.29, 145.83], region: 'Ozeanien' },
  { code: 'AS', name: 'American Samoa', nameDe: 'Amerikanisch-Samoa', flag: '🇦🇸', lat: -14.27, lng: -170.7, bounds: [-14.37, -170.85, -14.23, -170.54], region: 'Ozeanien' },

  // ==================== AFRIKA ====================
  { code: 'ZA', name: 'South Africa', nameDe: 'Südafrika', flag: '🇿🇦', lat: -30.56, lng: 22.94, bounds: [-34.84, 16.45, -22.13, 32.89], region: 'Afrika' },
  { code: 'NA', name: 'Namibia', nameDe: 'Namibia', flag: '🇳🇦', lat: -22.96, lng: 18.49, bounds: [-28.97, 11.73, -16.96, 25.26], region: 'Afrika' },
  { code: 'BW', name: 'Botswana', nameDe: 'Botswana', flag: '🇧🇼', lat: -22.33, lng: 24.68, bounds: [-26.91, 20.0, -17.78, 29.37], region: 'Afrika' },
  { code: 'SZ', name: 'Eswatini', nameDe: 'Eswatini', flag: '🇸🇿', lat: -26.52, lng: 31.47, bounds: [-27.32, 30.79, -25.72, 32.14], region: 'Afrika' },
  { code: 'LS', name: 'Lesotho', nameDe: 'Lesotho', flag: '🇱🇸', lat: -29.61, lng: 28.23, bounds: [-30.67, 27.01, -28.57, 29.46], region: 'Afrika' },
  { code: 'KE', name: 'Kenya', nameDe: 'Kenia', flag: '🇰🇪', lat: -0.02, lng: 37.91, bounds: [-4.68, 33.91, 5.02, 41.91], region: 'Afrika' },
  { code: 'UG', name: 'Uganda', nameDe: 'Uganda', flag: '🇺🇬', lat: 1.37, lng: 32.29, bounds: [-1.48, 29.57, 4.23, 35.04], region: 'Afrika' },
  { code: 'RW', name: 'Rwanda', nameDe: 'Ruanda', flag: '🇷🇼', lat: -1.94, lng: 29.87, bounds: [-2.84, 28.86, -1.05, 30.9], region: 'Afrika' },
  { code: 'NG', name: 'Nigeria', nameDe: 'Nigeria', flag: '🇳🇬', lat: 9.08, lng: 8.68, bounds: [4.27, 2.67, 13.89, 14.68], region: 'Afrika' },
  { code: 'GH', name: 'Ghana', nameDe: 'Ghana', flag: '🇬🇭', lat: 7.95, lng: -1.02, bounds: [4.74, -3.26, 11.17, 1.2], region: 'Afrika' },
  { code: 'SN', name: 'Senegal', nameDe: 'Senegal', flag: '🇸🇳', lat: 14.5, lng: -14.45, bounds: [12.31, -17.54, 16.69, -11.36], region: 'Afrika' },
  { code: 'TN', name: 'Tunisia', nameDe: 'Tunesien', flag: '🇹🇳', lat: 33.89, lng: 9.54, bounds: [30.24, 7.52, 37.54, 11.6], region: 'Afrika' },
  { code: 'MA', name: 'Morocco', nameDe: 'Marokko', flag: '🇲🇦', lat: 31.79, lng: -7.09, bounds: [27.67, -13.17, 35.92, -0.99], region: 'Afrika' },
  { code: 'EG', name: 'Egypt', nameDe: 'Ägypten', flag: '🇪🇬', lat: 26.82, lng: 30.8, bounds: [22.0, 24.7, 31.67, 36.9], region: 'Afrika' },
  { code: 'MG', name: 'Madagascar', nameDe: 'Madagaskar', flag: '🇲🇬', lat: -18.77, lng: 46.87, bounds: [-25.61, 43.22, -11.95, 50.48], region: 'Afrika' },
  { code: 'RE', name: 'Réunion', nameDe: 'Réunion', flag: '🇷🇪', lat: -21.12, lng: 55.54, bounds: [-21.39, 55.22, -20.87, 55.84], region: 'Afrika' },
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
