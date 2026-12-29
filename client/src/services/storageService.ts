import {
  MapDefinition,
  MatchHistoryEntry,
  MedalTier,
  PlayerStats,
} from '../types/game';
import { computeMedal } from './geoService';

const STORAGE_KEY = 'globeguessr_profile_v1';
const LEGACY_STORAGE_KEY = 'terraguess_geoworld_profile_v1';

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
  platinum: 4,
};

export function getDefaultStats(): PlayerStats {
  return {
    playerName: 'Explorer',
    avatar: '🧭',
    gamesPlayed: 0,
    bestClassicScore: 0,
    bestCountryStreak: 0,
    bestCityStreak: 0,
    totalPoints: 0,
    explorer: {},
    history: [],
    customMaps: [],
  };
}

export function loadPlayerStats(): PlayerStats {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        localStorage.setItem(STORAGE_KEY, raw);
      }
    }
    if (!raw) return getDefaultStats();
    const parsed = JSON.parse(raw);
    return {
      ...getDefaultStats(),
      ...parsed,
      explorer: parsed?.explorer || {},
      history: Array.isArray(parsed?.history) ? parsed.history : [],
      customMaps: Array.isArray(parsed?.customMaps) ? parsed.customMaps : [],
    };
  } catch {
    return getDefaultStats();
  }
}

export function savePlayerStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordGameResult(
  entry: MatchHistoryEntry,
  countryCodeForExplorer?: string
): PlayerStats {
  const stats = loadPlayerStats();
  stats.gamesPlayed += 1;
  stats.totalPoints += entry.totalScore;

  if (entry.mode === 'classic' || entry.mode === 'blink' || entry.mode === 'explorer') {
    if (entry.totalScore > stats.bestClassicScore) {
      stats.bestClassicScore = entry.totalScore;
    }
  }
  if (entry.mode === 'country-streak' && (entry.streakCount ?? 0) > stats.bestCountryStreak) {
    stats.bestCountryStreak = entry.streakCount ?? 0;
  }
  if (entry.mode === 'city-streak' && (entry.streakCount ?? 0) > stats.bestCityStreak) {
    stats.bestCityStreak = entry.streakCount ?? 0;
  }

  if (countryCodeForExplorer) {
    const code = countryCodeForExplorer.toUpperCase();
    const prev = stats.explorer[code];
    const earnedMedal = computeMedal(entry.totalScore);
    const bestScore = Math.max(prev?.bestScore ?? 0, entry.totalScore);
    const bestMedal =
      MEDAL_RANK[earnedMedal] >= MEDAL_RANK[prev?.medal ?? 'none']
        ? earnedMedal
        : prev.medal;
    stats.explorer[code] = {
      bestScore,
      medal: bestMedal,
      gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
      lastPlayedAt: Date.now(),
    };
    entry.medal = earnedMedal;
  }

  stats.history = [entry, ...stats.history].slice(0, 60);
  savePlayerStats(stats);
  return stats;
}

export function saveCustomMap(map: MapDefinition): PlayerStats {
  const stats = loadPlayerStats();
  const idx = stats.customMaps.findIndex((m) => m.id === map.id);
  if (idx >= 0) {
    stats.customMaps[idx] = map;
  } else {
    stats.customMaps = [map, ...stats.customMaps];
  }
  savePlayerStats(stats);
  return stats;
}

export function deleteCustomMap(mapId: string): PlayerStats {
  const stats = loadPlayerStats();
  stats.customMaps = stats.customMaps.filter((m) => m.id !== mapId);
  savePlayerStats(stats);
  return stats;
}

export function exportStatsJSON(): string {
  return JSON.stringify(loadPlayerStats(), null, 2);
}

export function importStatsJSON(jsonText: string): { ok: boolean; stats?: PlayerStats; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Ungültiges JSON-Format.' };
    }
    const merged: PlayerStats = {
      ...getDefaultStats(),
      ...parsed,
      explorer: parsed.explorer && typeof parsed.explorer === 'object' ? parsed.explorer : {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      customMaps: Array.isArray(parsed.customMaps) ? parsed.customMaps : [],
    };
    savePlayerStats(merged);
    return { ok: true, stats: merged };
  } catch {
    return { ok: false, error: 'JSON konnte nicht geparst werden.' };
  }
}

/**
 * Encode/Decode compact shareable Custom Map codes.
 */
export function encodeCustomMapCode(map: MapDefinition): string {
  const payload = {
    n: map.name,
    s: map.subtitle,
    l: (map.customLocations || []).map((loc) => ({
      a: Number(loc.lat.toFixed(5)),
      o: Number(loc.lng.toFixed(5)),
      t: loc.title,
      u: loc.imageUrl,
      c: loc.compassAngle || 0,
      p: loc.isPano ? 1 : 0,
    })),
  };
  const json = JSON.stringify(payload);
  return 'GG1-' + btoa(unescape(encodeURIComponent(json)));
}

export function decodeCustomMapCode(code: string): MapDefinition | null {
  try {
    const trimmed = code.trim();
    const raw =
      trimmed.startsWith('GG1-') || trimmed.startsWith('TG1-') ? trimmed.slice(4) : trimmed;
    const json = decodeURIComponent(escape(atob(raw)));
    const p = JSON.parse(json);
    if (!p?.n || !Array.isArray(p?.l) || p.l.length === 0) return null;
    const locations = p.l.map((item: any, i: number) => ({
      id: `imp-${Date.now()}-${i}`,
      lat: Number(item.a),
      lng: Number(item.o),
      title: String(item.t || `Ort #${i + 1}`),
      imageUrl: String(item.u || ''),
      compassAngle: Number(item.c) || 0,
      isPano: Boolean(item.p),
      source: 'custom' as const,
      country: '',
      countryCode: '',
      state: '',
      city: '',
    }));
    const lats = locations.map((x: any) => x.lat);
    const lngs = locations.map((x: any) => x.lng);
    return {
      id: `custom-${Date.now()}`,
      name: String(p.n),
      subtitle: String(p.s || `${locations.length} eigene Orte`),
      type: 'custom',
      flag: '📍',
      bounds: [Math.min(...lats) - 0.05, Math.min(...lngs) - 0.05, Math.max(...lats) + 0.05, Math.max(...lngs) + 0.05],
      customLocations: locations,
      locationCount: locations.length,
    };
  } catch {
    return null;
  }
}
