import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Globe2, MapPin, Play, Search, Trash2 } from 'lucide-react';
import { MapDefinition } from '../types/game';
import { CITY_MAPS, COUNTRY_MAPS, POPULAR_CITY_PRESETS, WORLD_MAPS } from '../data/maps';
import { CitySearchResult, searchCity } from '../services/geoService';
import { findCountryByCode } from '../data/countryGeo';
import { MAP_TILE_PROVIDERS } from '../utils/mapPins';

interface MapLibraryProps {
  selectedMap: MapDefinition;
  customMaps: MapDefinition[];
  onSelectAndPlay: (map: MapDefinition) => void;
  onSelectOnly: (map: MapDefinition) => void;
  onDeleteCustomMap: (mapId: string) => void;
}

export const MapLibrary: React.FC<MapLibraryProps> = ({
  selectedMap,
  customMaps,
  onSelectAndPlay,
  onSelectOnly,
  onDeleteCustomMap,
}) => {
  const [category, setCategory] = useState<'world' | 'country' | 'city' | 'custom'>('world');
  const [filterText, setFilterText] = useState('');
  const [cityFilter, setCityFilter] = useState('');

  // City search via Nominatim
  const [cityQuery, setCityQuery] = useState('');
  const [cityLoading, setCityLoading] = useState(false);
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [previewCity, setPreviewCity] = useState<CitySearchResult | null>(null);
  const previewMapElRef = useRef<HTMLDivElement | null>(null);
  const previewMapRef = useRef<L.Map | null>(null);
  const previewLayerRef = useRef<L.Layer | null>(null);

  const runCitySearch = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setCityLoading(true);
    const res = await searchCity(trimmed);
    setCityResults(res);
    if (res.length > 0) setPreviewCity(res[0]);
    setCityLoading(false);
  };

  // Render Nominatim GeoJSON polygon / bbox preview in Leaflet
  useEffect(() => {
    if (category !== 'city' || !previewCity || !previewMapElRef.current) return;

    if (!previewMapRef.current) {
      previewMapRef.current = L.map(previewMapElRef.current, {
        center: [previewCity.lat, previewCity.lng],
        zoom: 11,
      });
      L.tileLayer(MAP_TILE_PROVIDERS.street.url, {
        attribution: MAP_TILE_PROVIDERS.street.attribution,
        maxZoom: MAP_TILE_PROVIDERS.street.maxZoom,
      }).addTo(previewMapRef.current);
    }

    const map = previewMapRef.current;
    if (previewLayerRef.current) {
      map.removeLayer(previewLayerRef.current);
      previewLayerRef.current = null;
    }

    if (previewCity.geojson) {
      const geoLayer = L.geoJSON(previewCity.geojson, {
        style: {
          color: '#10b981',
          weight: 2.5,
          fillColor: '#10b981',
          fillOpacity: 0.16,
        },
      }).addTo(map);
      previewLayerRef.current = geoLayer;
      map.fitBounds(geoLayer.getBounds(), { padding: [20, 20], maxZoom: 13 });
    } else if (previewCity.bounds) {
      const [s, w, n, e] = previewCity.bounds;
      const rect = L.rectangle(
        [
          [s, w],
          [n, e],
        ],
        { color: '#10b981', weight: 2, fillOpacity: 0.14 }
      ).addTo(map);
      previewLayerRef.current = rect;
      map.fitBounds(rect.getBounds(), { padding: [20, 20], maxZoom: 13 });
    } else {
      map.setView([previewCity.lat, previewCity.lng], 12);
    }

    setTimeout(() => map.invalidateSize(), 100);
  }, [category, previewCity]);

  useEffect(() => {
    return () => {
      if (previewMapRef.current) {
        previewMapRef.current.remove();
        previewMapRef.current = null;
      }
    };
  }, [category]);

  const toCityMapDef = (c: CitySearchResult): MapDefinition => {
    const country = findCountryByCode(c.countryCode);
    return {
      id: `city-${c.placeId}`,
      name: c.name,
      subtitle: `${c.state ? `${c.state}, ` : ''}${c.country || 'Stadtgrenze via Nominatim'}`,
      type: 'city',
      countryCode: c.countryCode || undefined,
      flag: country?.flag || '🏙️',
      bounds: c.bounds || [c.lat - 0.06, c.lng - 0.08, c.lat + 0.06, c.lng + 0.08],
      geojson: c.geojson,
    };
  };

  const filteredCountries = COUNTRY_MAPS.filter(
    (m) =>
      m.name.toLowerCase().includes(filterText.toLowerCase()) ||
      m.subtitle.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="page-shell">
      <div className="section-header">
        <div>
          <h1 className="page-h1">Karten- &amp; Städte-Bibliothek</h1>
          <p className="page-lead">
            Wähle eine Weltkarte, ein einzelnes Land, suche eine beliebige Stadt weltweit oder spiele eigene Karten.
          </p>
        </div>

        <div className="segmented">
          {(
            [
              ['world', 'Welt'],
              ['country', `Länder (${COUNTRY_MAPS.length})`],
              ['city', `Städte (${CITY_MAPS.length}+)`],
              ['custom', `Eigene (${customMaps.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`segmented-btn ${category === id ? 'active' : ''}`}
              onClick={() => setCategory(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* WORLD MAPS */}
      {category === 'world' && (
        <div className="grid-maps">
          {WORLD_MAPS.map((m) => (
            <div
              key={m.id}
              className={`card ${selectedMap.id === m.id ? 'card-selected' : ''}`}
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: '2rem' }}>{m.flag}</span>
                  {m.badge && <span className="badge badge-emerald">{m.badge}</span>}
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: 4 }}>{m.name}</div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {m.subtitle}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => onSelectAndPlay(m)}>
                  <Play size={14} fill="currentColor" /> Spielen
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onSelectOnly(m)}>
                  Auswählen
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* COUNTRY MAPS */}
      {category === 'country' && (
        <div>
          <div style={{ maxWidth: 400, marginBottom: 18, position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 38 }}
              placeholder="Land oder Region filtern (z. B. Deutschland, Japan, Europa)…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
          <div className="grid-maps">
            {filteredCountries.map((m) => (
              <div
                key={m.id}
                className={`card ${selectedMap.id === m.id ? 'card-selected' : ''}`}
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: '2rem' }}>{m.flag}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{m.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{m.subtitle}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => onSelectAndPlay(m)}>
                    <Play size={14} fill="currentColor" /> Spielen
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => onSelectOnly(m)}>
                    Auswählen
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CITIES: 36 READY-TO-PLAY CITIES + ANY CITY SEARCH (NOMINATIM) */}
      {category === 'city' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Fertige Stadtkarten ({CITY_MAPS.length} Städte — zufällige Straßen)</h3>
              <div style={{ maxWidth: 320, width: '100%', position: 'relative' }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  className="input"
                  style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
                  placeholder="Stadt filtern (z. B. Bremen, Tokio, Paris)…"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-maps">
              {CITY_MAPS.filter(
                (m) =>
                  m.name.toLowerCase().includes(cityFilter.toLowerCase()) ||
                  m.subtitle.toLowerCase().includes(cityFilter.toLowerCase())
              ).map((m) => (
                <div
                  key={m.id}
                  className={`card ${selectedMap.id === m.id ? 'card-selected' : ''}`}
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: '1.85rem' }}>{m.flag}</span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{m.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{m.subtitle}</div>
                      </div>
                    </div>
                    {m.badge && <span className="badge">{m.badge}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => onSelectAndPlay(m)}>
                      <Play size={14} fill="currentColor" /> Spielen
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onSelectOnly(m)}>
                      Auswählen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          <div className="card">
            <h3 style={{ marginTop: 0, marginBottom: 6 }}>Jede beliebige Stadt weltweit suchen (OSM)</h3>
            <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              Gib eine beliebige Stadt ein (z. B. Bremen, Tokio, New York, Paris). GlobeGuessr lädt die exakte Stadtgrenze über OpenStreetMap Nominatim und generiert gültige Panoramen innerhalb des Polygons.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runCitySearch(cityQuery);
              }}
              style={{ display: 'flex', gap: 8, marginBottom: 14 }}
            >
              <input
                className="input"
                placeholder="Stadt eingeben (z. B. Bremen, Tokio, Paris)…"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={cityLoading}>
                <Search size={16} />
                {cityLoading ? '…' : 'Suchen'}
              </button>
            </form>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
              {POPULAR_CITY_PRESETS.map((p) => (
                <button
                  key={p.query}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setCityQuery(p.label);
                    runCitySearch(p.query);
                  }}
                >
                  {p.flag} {p.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {cityResults.map((c) => {
                const isSelected = previewCity?.placeId === c.placeId;
                return (
                  <div
                    key={c.placeId}
                    onClick={() => setPreviewCity(c)}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      cursor: 'pointer',
                      border: `1px solid ${isSelected ? 'var(--accent-emerald)' : 'var(--border-subtle)'}`,
                      background: isSelected ? 'var(--accent-emerald-soft)' : 'rgba(255,255,255,0.03)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{c.name}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.displayName}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAndPlay(toCityMapDef(c));
                      }}
                    >
                      <Play size={13} fill="currentColor" /> Start
                    </button>
                  </div>
                );
              })}
              {!cityLoading && cityResults.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '12px 0' }}>
                  Klicke auf einen Schnell-Tipp oben oder suche nach einer beliebigen Stadt weltweit.
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 360 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe2 size={17} color="#10b981" />
                {previewCity ? `Stadtgrenze: ${previewCity.name}` : 'Stadtgrenzen-Vorschau'}
              </div>
              {previewCity && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onSelectAndPlay(toCityMapDef(previewCity))}
                >
                  <Play size={13} fill="currentColor" /> In {previewCity.name} spielen
                </button>
              )}
            </div>
            <div
              ref={previewMapElRef}
              style={{
                flex: 1,
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--border-subtle)',
                minHeight: 280,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
              }}
            >
              {!previewCity && 'Wähle eine Stadt aus den Suchergebnissen, um das GeoJSON-Polygon zu sehen.'}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* CUSTOM MAPS */}
      {category === 'custom' && (
        <div>
          {customMaps.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40 }}>
              <MapPin size={34} color="var(--text-muted)" style={{ marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 6px' }}>Noch keine eigenen Karten</h3>
              <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                Öffne den „Map Creator“ in der Navigation, um eigene Koordinaten-Sets zu erstellen oder einen Map-Code zu importieren.
              </p>
            </div>
          ) : (
            <div className="grid-maps">
              {customMaps.map((m) => (
                <div key={m.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span className="badge badge-sky">{m.customLocations?.length || 0} Orte</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => onDeleteCustomMap(m.id)}
                        title="Karte löschen"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{m.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{m.subtitle}</div>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onSelectAndPlay(m)}>
                    <Play size={14} fill="currentColor" /> Spielen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
