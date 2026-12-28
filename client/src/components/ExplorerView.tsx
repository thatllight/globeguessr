import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Award, Play } from 'lucide-react';
import { ExplorerProgress, MapDefinition, MedalTier } from '../types/game';
import { COUNTRIES } from '../data/countryGeo';
import { COUNTRY_MAPS } from '../data/maps';
import { MAP_TILE_PROVIDERS } from '../utils/mapPins';

interface ExplorerViewProps {
  explorer: ExplorerProgress;
  onPlayCountry: (map: MapDefinition) => void;
}

const MEDAL_COLOR: Record<MedalTier, string> = {
  none: '#475569',
  bronze: '#d97706',
  silver: '#cbd5e1',
  gold: '#facc15',
  platinum: '#38bdf8',
};

const MEDAL_NAME: Record<MedalTier, string> = {
  none: 'Offen',
  bronze: 'Bronze',
  silver: 'Silber',
  gold: 'Gold',
  platinum: 'Platin',
};

export const ExplorerView: React.FC<ExplorerViewProps> = ({ explorer, onPlayCountry }) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>('Alle');

  const regions = ['Alle', 'Europa', 'Nordamerika', 'Südamerika', 'Asien', 'Ozeanien', 'Afrika'];

  const counts = {
    platinum: 0,
    gold: 0,
    silver: 0,
    bronze: 0,
  };
  Object.values(explorer).forEach((entry) => {
    if (entry.medal !== 'none') counts[entry.medal] += 1;
  });

  useEffect(() => {
    if (!mapElRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [24, 12],
      zoom: 2,
      minZoom: 2,
      worldCopyJump: true,
    });

    L.tileLayer(MAP_TILE_PROVIDERS.dark.url, {
      attribution: MAP_TILE_PROVIDERS.dark.attribution,
      maxZoom: 12,
    }).addTo(map);
    L.tileLayer(MAP_TILE_PROVIDERS.dark.overlayUrl, {
      maxZoom: 12,
    }).addTo(map);

    COUNTRIES.forEach((c) => {
      const prog = explorer[c.code];
      const medal: MedalTier = prog?.medal || 'none';
      const marker = L.circleMarker([c.lat, c.lng], {
        radius: medal === 'none' ? 7 : 10,
        color: '#ffffff',
        weight: medal === 'none' ? 1.5 : 2.5,
        fillColor: MEDAL_COLOR[medal],
        fillOpacity: medal === 'none' ? 0.55 : 0.95,
      }).addTo(map);

      marker.bindTooltip(
        `<b>${c.flag} ${c.nameDe}</b><br/>Medaille: ${MEDAL_NAME[medal]}${
          prog ? `<br/>Bestwert: ${prog.bestScore.toLocaleString('de-DE')} Pkt` : ''
        }`,
        { direction: 'top' }
      );

      marker.on('click', () => {
        const m = COUNTRY_MAPS.find((cm) => cm.countryCode === c.code);
        if (m) onPlayCountry(m);
      });
    });

    return () => {
      map.remove();
    };
  }, [explorer, onPlayCountry]);

  const visibleCountries = COUNTRIES.filter(
    (c) => regionFilter === 'Alle' || c.region.includes(regionFilter)
  );

  return (
    <div className="page-shell">
      <div className="section-header">
        <div>
          <h1 className="page-h1">Explorer Mode</h1>
          <p className="page-lead">
            Sammle Medaillen in jedem Land: Bronze (5.000+), Silber (15.000+), Gold (22.500+) &amp; Platin (25.000). Klicke auf ein Land zum Starten.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {(
            [
              ['platinum', 'Platin', 'medal-platinum'],
              ['gold', 'Gold', 'medal-gold'],
              ['silver', 'Silber', 'medal-silver'],
              ['bronze', 'Bronze', 'medal-bronze'],
            ] as const
          ).map(([tier, label, cls]) => (
            <div key={tier} className="hud-pill" style={{ padding: '7px 13px' }}>
              <Award size={16} className={cls} />
              <div>
                <div className="hud-stat-label">{label}</div>
                <div className="hud-stat-val">{counts[tier]}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive World Progress Map */}
      <div
        className="glass"
        style={{
          borderRadius: 20,
          overflow: 'hidden',
          height: 390,
          marginBottom: 24,
        }}
      >
        <div ref={mapElRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Region Filter */}
      <div style={{ marginBottom: 16 }}>
        <div className="segmented">
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              className={`segmented-btn ${regionFilter === r ? 'active' : ''}`}
              onClick={() => setRegionFilter(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Country Medal Cards */}
      <div className="grid-maps">
        {visibleCountries.map((c) => {
          const prog = explorer[c.code];
          const medal: MedalTier = prog?.medal || 'none';
          const countryMap = COUNTRY_MAPS.find((cm) => cm.countryCode === c.code);
          return (
            <div
              key={c.code}
              className="card"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '1.9rem' }}>{c.flag}</span>
                <div>
                  <div style={{ fontWeight: 700 }}>{c.nameDe}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ color: MEDAL_COLOR[medal], fontWeight: 700 }}>{MEDAL_NAME[medal]}</span>
                    {prog && <span className="mono">· {prog.bestScore.toLocaleString('de-DE')}</span>}
                  </div>
                </div>
              </div>
              {countryMap && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onPlayCountry(countryMap)}
                >
                  <Play size={13} fill="currentColor" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
