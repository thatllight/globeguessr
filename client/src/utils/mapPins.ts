import L from 'leaflet';

/**
 * 100% Free, Zero-API-Key High-Quality World Map Tile Layers.
 */
export const MAP_TILE_PROVIDERS = {
  street: {
    label: 'Weltkarte',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; World Street Map',
    maxZoom: 18,
  },
  dark: {
    label: 'Dark',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Dark Gray Canvas',
    maxZoom: 16,
  },
  satellite: {
    label: 'Satellit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; World Imagery',
    maxZoom: 18,
  },
  osm: {
    label: 'OSM',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
} as const;

export type MapTileKey = keyof typeof MAP_TILE_PROVIDERS;

/**
 * High-contrast distinct pin colors for players.
 * Every player keeps the EXACT SAME pin color across every round of a match.
 */
export const PLAYER_PIN_PALETTE = [
  '#10b981', // Emerald
  '#38bdf8', // Sky Blue
  '#f43f5e', // Rose / Coral
  '#a855f7', // Violet
  '#fb923c', // Orange
  '#facc15', // Yellow
  '#2dd4bf', // Teal
  '#f472b6', // Pink
  '#84cc16', // Lime
  '#60a5fa', // Blue
  '#e879f9', // Fuchsia
  '#34d399', // Mint
];

/**
 * Deterministic pin color per player:
 * Uses the player's stable index in the room roster (or hashes playerId) so
 * their pin color NEVER changes between rounds.
 */
export function getPlayerPinColor(playerId: string, rosterIds?: string[]): string {
  if (rosterIds && rosterIds.length > 0) {
    const idx = rosterIds.indexOf(playerId);
    if (idx !== -1) {
      return PLAYER_PIN_PALETTE[idx % PLAYER_PIN_PALETTE.length];
    }
  }
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) | 0;
  }
  return PLAYER_PIN_PALETTE[Math.abs(hash) % PLAYER_PIN_PALETTE.length];
}

/**
 * Crisp SVG teardrop map pin with white stroke, drop shadow, and optional short label/initial.
 */
export function createPinIcon(color: string, label = ''): L.DivIcon {
  const safeLabel = (label || '').slice(0, 2).toUpperCase();
  return L.divIcon({
    className: 'tg-svg-pin',
    html: `<div style="position:relative;width:30px;height:40px;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.55));">
      <svg viewBox="0 0 30 40" width="30" height="40" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 1.5C7.8 1.5 2 7.3 2 14.5C2 24.2 15 38.5 15 38.5C15 38.5 28 24.2 28 14.5C28 7.3 22.2 1.5 15 1.5Z"
          fill="${color}" stroke="#ffffff" stroke-width="2.4"/>
        ${
          safeLabel
            ? `<text x="15" y="18.2" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="11" font-weight="800">${safeLabel}</text>`
            : `<circle cx="15" cy="14.2" r="4.8" fill="#ffffff"/>`
        }
      </svg>
    </div>`,
    iconSize: [30, 40],
    iconAnchor: [15, 39],
    popupAnchor: [0, -36],
  });
}

/**
 * Distinctive golden target flag pin for the true location on result maps.
 */
export function createTargetFlagIcon(): L.DivIcon {
  return L.divIcon({
    className: 'tg-target-flag-pin',
    html: `<div style="position:relative;width:34px;height:44px;filter:drop-shadow(0 5px 10px rgba(0,0,0,0.65));">
      <svg viewBox="0 0 34 44" width="34" height="44" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 1.5C9 1.5 2.5 8 2.5 16C2.5 26.8 17 42.5 17 42.5C17 42.5 31.5 26.8 31.5 16C31.5 8 25 1.5 17 1.5Z"
          fill="#f59e0b" stroke="#ffffff" stroke-width="2.5"/>
        <path d="M13 10V22M13 10.5L22.5 13.5L13 16.8" stroke="#111827" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="#111827"/>
      </svg>
    </div>`,
    iconSize: [34, 44],
    iconAnchor: [17, 43],
    popupAnchor: [0, -40],
  });
}
