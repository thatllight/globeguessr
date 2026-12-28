import React, { useState } from 'react';
import {
  Award,
  Clock,
  Compass,
  Eye,
  Flame,
  Globe2,
  MapPin,
  Play,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import {
  GameConfig,
  MapDefinition,
  PlayerStats,
  Ruleset,
  SingleplayerMode,
} from '../types/game';
import { CITY_MAPS, WORLD_MAPS } from '../data/maps';

interface HomeViewProps {
  selectedMap: MapDefinition;
  stats: PlayerStats;
  onSelectMap: (map: MapDefinition) => void;
  onStartGame: (config: GameConfig) => void;
  onNavigate: (tab: 'maps' | 'explorer' | 'multiplayer' | 'custom') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  selectedMap,
  stats,
  onSelectMap,
  onStartGame,
  onNavigate,
}) => {
  const [mode, setMode] = useState<SingleplayerMode>('classic');
  const [ruleset, setRuleset] = useState<Ruleset>('move');
  const [rounds, setRounds] = useState<number>(5);
  const [timeLimitSec, setTimeLimitSec] = useState<number>(0);
  const [blinkDurationSec, setBlinkDurationSec] = useState<number>(2);

  const isStreak = mode === 'country-streak' || mode === 'city-streak';

  const handleLaunch = () => {
    onStartGame({
      mode,
      map: selectedMap,
      ruleset,
      rounds,
      timeLimitSec,
      blinkDurationSec: mode === 'blink' ? blinkDurationSec : 0,
      streakScope: mode === 'city-streak' ? 'state-city' : 'country',
    });
  };

  const medalCount = Object.values(stats.explorer).filter((e) => e.medal !== 'none').length;

  const modes: Array<{
    id: SingleplayerMode;
    title: string;
    desc: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'classic',
      title: 'Standard (Classic)',
      desc: '5 Runden, max. 25.000 Punkte mit Haversine-Distanzwertung.',
      icon: <Compass size={22} color="#10b981" />,
      badge: '5×5.000',
    },
    {
      id: 'country-streak',
      title: 'Country Streak',
      desc: 'Rate so viele Länder in Folge wie möglich ohne einen einzigen Fehler.',
      icon: <Flame size={22} color="#f59e0b" />,
      badge: `Rekord: ${stats.bestCountryStreak}`,
    },
    {
      id: 'city-streak',
      title: 'City / State Streak',
      desc: 'Triff Städte oder Bundesländer/Regionen am Stück — weltweit oder pro Land.',
      icon: <MapPin size={22} color="#0ea5e9" />,
      badge: `Rekord: ${stats.bestCityStreak}`,
    },
    {
      id: 'blink',
      title: 'Blink / Timed',
      desc: 'Das Panorama blitzt nur 1–3 Sekunden auf — pures Geo-Instinkt-Training.',
      icon: <Eye size={22} color="#f43f5e" />,
      badge: '1–3 Sek.',
    },
  ];

  return (
    <div className="page-shell">
      {/* Hero / Quick Summary */}
      <div className="section-header" style={{ marginBottom: 28 }}>
        <div>
          <h1 className="page-h1">Entdecke die Welt. Punktgenau.</h1>
          <p className="page-lead">
            100 % kostenlose Open-Source-Panoramen (Mapillary, Panoramax &amp; Wikimedia), Leaflet-Karten &amp; Echtzeit-Multiplayer.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="hud-pill" style={{ padding: '8px 14px' }}>
            <Trophy size={16} color="#f59e0b" />
            <div>
              <div className="hud-stat-label">Highscore</div>
              <div className="hud-stat-val">{stats.bestClassicScore.toLocaleString('de-DE')}</div>
            </div>
          </div>
          <div className="hud-pill" style={{ padding: '8px 14px' }}>
            <Award size={16} color="#10b981" />
            <div>
              <div className="hud-stat-label">Medaillen</div>
              <div className="hud-stat-val">{medalCount}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-amber"
            onClick={() => onNavigate('multiplayer')}
          >
            <Users size={16} /> Multiplayer-Lobby
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 12 }}>
          1 · Spielmodus wählen
        </div>
        <div className="grid-modes">
          {modes.map((m) => (
            <div
              key={m.id}
              className={`card card-interactive ${mode === m.id ? 'card-selected' : ''}`}
              onClick={() => setMode(m.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                {m.icon}
                {m.badge && <span className="badge">{m.badge}</span>}
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: 6 }}>{m.title}</div>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Main Config & Launch Panel */}
      <div
        className="glass"
        style={{
          borderRadius: 20,
          padding: 24,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 24,
          marginBottom: 24,
        }}
      >
        {/* Selected Map Column */}
        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 10 }}>
            2 · Aktive Karte
          </div>
          <div
            style={{
              padding: 16,
              borderRadius: 14,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-subtle)',
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '1.8rem' }}>{selectedMap.flag || '🌍'}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.06rem' }}>{selectedMap.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {selectedMap.subtitle}
                  </div>
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => onNavigate('maps')}>
                Ändern
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {WORLD_MAPS.map((wm) => (
              <button
                key={wm.id}
                type="button"
                className={`btn btn-sm ${selectedMap.id === wm.id ? 'btn-primary' : ''}`}
                onClick={() => onSelectMap(wm)}
              >
                {wm.flag} {wm.name}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {CITY_MAPS.slice(0, 6).map((cm) => (
              <button
                key={cm.id}
                type="button"
                className={`btn btn-sm ${selectedMap.id === cm.id ? 'btn-primary' : ''}`}
                onClick={() => onSelectMap(cm)}
              >
                {cm.flag} {cm.name}
              </button>
            ))}
          </div>
        </div>

        {/* Ruleset & Timer Column */}
        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <SlidersHorizontal size={13} /> 3 · Regeln &amp; Zeitlimit
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                Bewegungsregeln (Ruleset)
              </div>
              <div className="segmented">
                {(
                  [
                    ['move', 'Move (Frei)'],
                    ['nm', 'No Move (NM)'],
                    ['nmpz', 'NMPZ (Starr)'],
                  ] as Array<[Ruleset, string]>
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={`segmented-btn ${ruleset === val ? 'active' : ''}`}
                    onClick={() => setRuleset(val)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={13} /> Zeitlimit / Runde
                </div>
                <div className="segmented">
                  {[
                    [0, '∞'],
                    [10, '10s'],
                    [30, '30s'],
                    [60, '60s'],
                  ].map(([sec, lbl]) => (
                    <button
                      key={sec}
                      type="button"
                      className={`segmented-btn ${timeLimitSec === sec ? 'active' : ''}`}
                      onClick={() => setTimeLimitSec(Number(sec))}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'blink' && (
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Blink-Dauer
                  </div>
                  <div className="segmented">
                    {[1, 2, 3].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`segmented-btn ${blinkDurationSec === s ? 'active' : ''}`}
                        onClick={() => setBlinkDurationSec(s)}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isStreak && (
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Runden
                  </div>
                  <div className="segmented">
                    {[3, 5, 10].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`segmented-btn ${rounds === r ? 'active' : ''}`}
                        onClick={() => setRounds(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Launch Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => onNavigate('explorer')}>
            <Award size={16} color="#f59e0b" /> Explorer Mode (Weltkarte)
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('maps')}>
            <Globe2 size={16} color="#0ea5e9" /> Beliebige Stadt suchen
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('custom')}>
            <MapPin size={16} color="#10b981" /> Custom Map erstellen
          </button>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg"
          style={{ minWidth: 230 }}
          onClick={handleLaunch}
        >
          <Play size={19} fill="currentColor" />
          Spiel starten
        </button>
      </div>
    </div>
  );
};
