export type Ruleset = 'move' | 'nm' | 'nmpz';

export type SingleplayerMode =
  | 'classic'
  | 'country-streak'
  | 'city-streak'
  | 'blink'
  | 'explorer';

export type MultiplayerMode = 'party' | 'br-distance' | 'br-countries' | 'duels';

export type MapCategory = 'world' | 'country' | 'city' | 'custom';

export interface PanoramaNeighbor {
  id: string;
  lat: number;
  lng: number;
  imageUrl: string;
  compassAngle: number;
  isPano: boolean;
  bearing: number; // Direction in degrees from current spot
}

export interface PanoramaLocation {
  id: string;
  lat: number;
  lng: number;
  imageUrl: string;
  compassAngle: number;
  isPano: boolean;
  source: 'streetview' | 'mapillary' | 'panoramax' | 'wikimedia' | 'custom';
  title: string;
  country: string;
  countryCode: string;
  state: string;
  city: string;
  category?: string[];
  neighbors?: PanoramaNeighbor[];
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  type: MapCategory;
  countryCode?: string;
  flag?: string;
  /** [south, west, north, east] */
  bounds?: [number, number, number, number];
  geojson?: GeoJSON.GeoJsonObject | null;
  customLocations?: PanoramaLocation[];
  locationCount?: number;
  badge?: string;
}

export interface GameConfig {
  mode: SingleplayerMode;
  map: MapDefinition;
  ruleset: Ruleset;
  rounds: number; // ignored for streaks
  timeLimitSec: number; // 0 = unlimited
  blinkDurationSec: number; // 0 = off, else 1..3
  streakScope?: 'country' | 'state-city';
}

export interface RoundGuessRecord {
  roundNumber: number;
  target: PanoramaLocation;
  guess: { lat: number; lng: number } | null;
  guessedCountryCode?: string | null;
  guessedCityOrState?: string | null;
  distanceKm: number | null;
  score: number;
  timeMs: number;
  streakCorrect?: boolean;
}

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export interface ExplorerProgress {
  [countryCode: string]: {
    bestScore: number;
    medal: MedalTier;
    gamesPlayed: number;
    lastPlayedAt: number;
  };
}

export interface MatchHistoryEntry {
  id: string;
  playedAt: number;
  mode: SingleplayerMode | MultiplayerMode;
  mapName: string;
  ruleset: Ruleset;
  totalScore: number;
  maxScore: number;
  rounds: number;
  streakCount?: number;
  medal?: MedalTier;
}

export interface PlayerStats {
  playerName: string;
  avatar: string;
  gamesPlayed: number;
  bestClassicScore: number;
  bestCountryStreak: number;
  bestCityStreak: number;
  totalPoints: number;
  explorer: ExplorerProgress;
  history: MatchHistoryEntry[];
  customMaps: MapDefinition[];
}

// Multiplayer Types
export interface MPPlayer {
  id: string;
  name: string;
  avatar: string;
  team: 'A' | 'B';
  totalScore: number;
  hp: number;
  lives: number;
  eliminated: boolean;
  hasGuessed: boolean;
  connected: boolean;
}

export interface MPChatMessage {
  id: string;
  sender: string;
  avatar?: string;
  text: string;
  system?: boolean;
  timestamp: number;
}

export interface MPRoomSettings {
  mode: MultiplayerMode;
  mapConfig: MapDefinition;
  rounds: number;
  timeLimitSec: number;
  afterFirstGuessSec: number;
  ruleset: Ruleset;
  teamMode: boolean;
}

export interface MPRoomState {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'round_result' | 'finished';
  settings: MPRoomSettings;
  roundNumber: number;
  duelMultiplier: number;
  players: MPPlayer[];
  chat: MPChatMessage[];
}

export interface MPRoundStartPayload {
  roundNumber: number;
  totalRounds: number | null;
  mode: MultiplayerMode;
  ruleset: Ruleset;
  duelMultiplier: number;
  endsAt: number | null;
  panorama: {
    id: string;
    lat: number;
    lng: number;
    imageUrl: string;
    compassAngle: number;
    isPano: boolean;
    source: 'streetview' | 'mapillary' | 'panoramax' | 'wikimedia' | 'custom';
  };
}

export interface MPRoundResultPlayer {
  playerId: string;
  name: string;
  team?: 'A' | 'B';
  guess: { lat: number; lng: number } | null;
  distanceKm?: number | null;
  score: number;
  timeMs?: number | null;
  countryCode?: string | null;
  correct?: boolean;
  eliminated?: boolean;
  lives?: number;
}

export interface MPRoundResultPayload {
  roundNumber: number;
  mode: MultiplayerMode;
  target: {
    lat: number;
    lng: number;
    title: string;
    city: string;
    state: string;
    country: string;
    countryCode: string;
  };
  results: MPRoundResultPlayer[];
  duelSummary: {
    multiplier: number;
    damage: number;
    winnerSide: string | null;
    loserSide: string | null;
    hpAfter: Record<string, number>;
    matchOver: boolean;
    matchWinner: string | null;
  } | null;
  brSummary: {
    variant: 'distance' | 'countries';
    targetCountryCode?: string;
    targetCountry?: string;
    eliminatedThisRound: string[];
    remainingCount: number;
    matchOver: boolean;
    matchWinner: string | null;
  } | null;
  matchOver: boolean;
  matchWinner: string | null;
  leaderboard: Array<{
    id: string;
    name: string;
    avatar: string;
    team: 'A' | 'B';
    totalScore: number;
    hp: number;
    lives: number;
    eliminated: boolean;
  }>;
}
