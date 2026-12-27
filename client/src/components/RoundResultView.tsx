import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { ArrowRight, CheckCircle2, Clock, ExternalLink, MapPin, XCircle } from 'lucide-react';
import { RoundGuessRecord } from '../types/game';
import { formatDistance } from '../services/geoService';
import { findCountryByCode } from '../data/countryGeo';

interface RoundResultViewProps {
  record: RoundGuessRecord;
  totalRounds: number | null;
  totalScore: number;
  isStreakMode: boolean;
  streakCount: number;
  streakEnded: boolean;
  onNext: () => void;
}

const targetIcon = L.divIcon({
  className: 'tg-target-pin',
  html: `<div style="
    width: 22px; height: 22px; border-radius: 50%;
    background: #f59e0b; border: 3px solid #ffffff;
    box-shadow: 0 0 0 5px rgba(245,158,11,0.35), 0 4px 12px rgba(0,0,0,0.6);
  "></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const guessIcon = L.divIcon({
  className: 'tg-guess-pin',
  html: `<div style="
    width: 18px; height: 18px; border-radius: 50%;
    background: #10b981; border: 3px solid #ffffff;
    box-shadow: 0 0 0 4px rgba(16,185,129,0.35), 0 4px 12px rgba(0,0,0,0.6);
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export const RoundResultView: React.FC<RoundResultViewProps> = ({
  record,
  totalRounds,
  totalScore,
  isStreakMode,
  streakCount,
  streakEnded,
  onNext,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNext]);

  useEffect(() => {
    if (!mapElRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [record.target.lat, record.target.lng],
      zoom: 4,
      worldCopyJump: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const tLatLng: [number, number] = [record.target.lat, record.target.lng];
    L.marker(tLatLng, { icon: targetIcon })
      .addTo(map)
      .bindPopup(`<b>Ziel:</b> ${record.target.title}`);

    if (record.guess) {
      const gLatLng: [number, number] = [record.guess.lat, record.guess.lng];
      L.marker(gLatLng, { icon: guessIcon }).addTo(map).bindPopup('<b>Dein Tipp</b>');

      L.polyline([gLatLng, tLatLng], {
        color: '#10b981',
        weight: 3,
        dashArray: '8, 8',
        opacity: 0.9,
      }).addTo(map);

      const bounds = L.latLngBounds([gLatLng, tLatLng]);
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 12 });
    }

    return () => {
      map.remove();
    };
  }, [record]);

  const countryInfo = findCountryByCode(record.target.countryCode);
  const osmUrl = `https://www.openstreetmap.org/?mlat=${record.target.lat}&mlon=${record.target.lng}#map=15/${record.target.lat}/${record.target.lng}`;
  const scorePct = Math.min(100, (record.score / 5000) * 100);
  const isFinal = streakEnded || (totalRounds != null && record.roundNumber >= totalRounds);

  return (
    <div
      className="game-stage"
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-base)',
      }}
    >
      {/* Result Map */}
      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        <div ref={mapElRef} style={{ width: '100%', height: '100%' }} />
        <div
          className="hud-pill"
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            zIndex: 500,
          }}
        >
          <MapPin size={18} color="#f59e0b" />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
              {countryInfo?.flag || '🌍'} {record.target.title}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {[record.target.city, record.target.state, countryInfo?.nameDe || record.target.country]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Summary Panel */}
      <div
        className="glass-strong"
        style={{
          padding: '20px 24px',
          borderTop: '1px solid var(--border-strong)',
          borderLeft: 'none',
          borderRight: 'none',
          borderBottom: 'none',
        }}
      >
        <div
          style={{
            maxWidth: 1100,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            {isStreakMode ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {record.streakCorrect ? (
                  <CheckCircle2 size={36} color="#10b981" />
                ) : (
                  <XCircle size={36} color="#f43f5e" />
                )}
                <div>
                  <div className="hud-stat-label">
                    {record.streakCorrect ? 'Korrekt!' : 'Streak beendet'}
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                    Streak: <span className="mono" style={{ color: '#10b981' }}>{streakCount}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="hud-stat-label">Rundenpunkte</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span className="mono" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#10b981' }}>
                    {record.score.toLocaleString('de-DE')}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>/ 5.000</span>
                </div>
                <div
                  style={{
                    width: 190,
                    height: 6,
                    borderRadius: 99,
                    background: 'rgba(255,255,255,0.1)',
                    overflow: 'hidden',
                    marginTop: 6,
                  }}
                >
                  <div
                    style={{
                      width: `${scorePct}%`,
                      height: '100%',
                      background: scorePct > 80 ? '#10b981' : scorePct > 40 ? '#f59e0b' : '#f43f5e',
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <div className="hud-stat-label">Distanz</div>
              <div className="hud-stat-val" style={{ fontSize: '1.25rem' }}>
                {formatDistance(record.distanceKm)}
              </div>
            </div>

            <div>
              <div className="hud-stat-label">Zeit</div>
              <div className="hud-stat-val" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Clock size={14} color="var(--text-muted)" />
                {(record.timeMs / 1000).toFixed(1)} s
              </div>
            </div>

            {!isStreakMode && (
              <div>
                <div className="hud-stat-label">Gesamt</div>
                <div className="hud-stat-val" style={{ fontSize: '1.15rem' }}>
                  {totalScore.toLocaleString('de-DE')}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <a
              href={osmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              <ExternalLink size={15} />
              In OpenStreetMap öffnen
            </a>
            <button type="button" className="btn btn-primary btn-lg" onClick={onNext}>
              {isFinal ? 'Auswertung anzeigen' : 'Nächste Runde (Space)'}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
