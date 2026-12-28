import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Award, ExternalLink, Home, RotateCcw, Trophy } from 'lucide-react';
import { GameConfig, MedalTier, RoundGuessRecord } from '../types/game';
import { computeMedal, formatDistance } from '../services/geoService';
import { createPinIcon, createTargetFlagIcon, MAP_TILE_PROVIDERS } from '../utils/mapPins';

interface GameSummaryViewProps {
  config: GameConfig;
  records: RoundGuessRecord[];
  streakCount: number;
  onPlayAgain: () => void;
  onExit: () => void;
}

const MEDAL_LABELS: Record<MedalTier, { label: string; cls: string }> = {
  none: { label: 'Keine Medaille', cls: '' },
  bronze: { label: 'Bronze-Medaille', cls: 'medal-bronze' },
  silver: { label: 'Silber-Medaille', cls: 'medal-silver' },
  gold: { label: 'Gold-Medaille', cls: 'medal-gold' },
  platinum: { label: 'Platin-Medaille', cls: 'medal-platinum' },
};

export const GameSummaryView: React.FC<GameSummaryViewProps> = ({
  config,
  records,
  streakCount,
  onPlayAgain,
  onExit,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const totalScore = records.reduce((acc, r) => acc + r.score, 0);
  const maxScore = records.length * 5000;
  const isStreak = config.mode === 'country-streak' || config.mode === 'city-streak';
  const medal: MedalTier = !isStreak && config.map.countryCode ? computeMedal(totalScore) : 'none';

  useEffect(() => {
    if (!mapElRef.current) return;
    const map = L.map(mapElRef.current, { center: [20, 0], zoom: 2, worldCopyJump: true });
    L.tileLayer(MAP_TILE_PROVIDERS.dark.url, {
      attribution: MAP_TILE_PROVIDERS.dark.attribution,
      maxZoom: MAP_TILE_PROVIDERS.dark.maxZoom,
    }).addTo(map);
    L.tileLayer(MAP_TILE_PROVIDERS.dark.overlayUrl, {
      maxZoom: MAP_TILE_PROVIDERS.dark.maxZoom,
    }).addTo(map);

    const points: L.LatLngExpression[] = [];
    records.forEach((rec) => {
      const t: [number, number] = [rec.target.lat, rec.target.lng];
      points.push(t);
      L.marker(t, { icon: createTargetFlagIcon() })
        .addTo(map)
        .bindPopup(`<b>Runde ${rec.roundNumber}:</b> ${rec.target.title}`);

      if (rec.guess) {
        const g: [number, number] = [rec.guess.lat, rec.guess.lng];
        points.push(g);
        L.marker(g, { icon: createPinIcon('#10b981', String(rec.roundNumber)) }).addTo(map);
        L.polyline([g, t], { color: '#10b981', weight: 2.5, dashArray: '6, 6', opacity: 0.85 }).addTo(map);
      }
    });

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 10 });
    }

    return () => {
      map.remove();
    };
  }, [records]);

  return (
    <div className="page-shell">
      <div className="glass" style={{ borderRadius: 24, overflow: 'hidden' }}>
        <div style={{ height: 300, width: '100%' }} ref={mapElRef} />

        <div style={{ padding: 28 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span className="badge badge-emerald">{config.map.name}</span>
                <span className="badge">{config.ruleset.toUpperCase()}</span>
                {medal !== 'none' && (
                  <span className={`badge badge-amber ${MEDAL_LABELS[medal].cls}`}>
                    <Award size={13} /> {MEDAL_LABELS[medal].label}
                  </span>
                )}
              </div>
              <h1 className="page-h1" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Trophy size={30} color="#f59e0b" />
                {isStreak
                  ? `Streak: ${streakCount} in Folge`
                  : `${totalScore.toLocaleString('de-DE')} / ${maxScore.toLocaleString('de-DE')} Punkte`}
              </h1>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn" onClick={onExit}>
                <Home size={16} /> Hauptmenü
              </button>
              <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                <RotateCcw size={16} /> Nochmal spielen
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {records.map((rec) => {
              const osmUrl = `https://www.openstreetmap.org/?mlat=${rec.target.lat}&mlon=${rec.target.lng}#map=15/${rec.target.lat}/${rec.target.lng}`;
              return (
                <div
                  key={rec.roundNumber}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '12px 16px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="badge mono">R{rec.roundNumber}</span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{rec.target.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {[rec.target.city, rec.target.country].filter(Boolean).join(', ')}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <span className="mono" style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                      {formatDistance(rec.distanceKm)}
                    </span>
                    <span className="mono" style={{ color: '#10b981', fontWeight: 700, minWidth: 64, textAlign: 'right' }}>
                      {isStreak ? (rec.streakCorrect ? '✓' : '✕') : `${rec.score} Pkt`}
                    </span>
                    <a
                      href={osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                      title="In OpenStreetMap öffnen"
                    >
                      <ExternalLink size={13} /> OSM
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
