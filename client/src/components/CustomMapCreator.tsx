import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Check, Copy, Download, MapPin, Play, Plus, Save, Trash2 } from 'lucide-react';
import { MapDefinition, PanoramaLocation } from '../types/game';
import { decodeCustomMapCode, encodeCustomMapCode } from '../services/storageService';

interface CustomMapCreatorProps {
  onSaveMap: (map: MapDefinition) => void;
  onPlayMap: (map: MapDefinition) => void;
}

export const CustomMapCreator: React.FC<CustomMapCreatorProps> = ({ onSaveMap, onPlayMap }) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapName, setMapName] = useState('Meine Lieblingsorte');
  const [mapSubtitle, setMapSubtitle] = useState('Handverlesene Koordinaten');
  const [locations, setLocations] = useState<PanoramaLocation[]>([]);

  const [pendingLatLng, setPendingLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [pinTitle, setPinTitle] = useState('');
  const [pinImageUrl, setPinImageUrl] = useState('');
  const [pinIsPano, setPinIsPano] = useState(false);

  const [shareCode, setShareCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [importMsg, setImportMsg] = useState('');

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, { center: [48.5, 10], zoom: 4, worldCopyJump: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      setPendingLatLng({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    locations.forEach((loc, idx) => {
      L.circleMarker([loc.lat, loc.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#10b981',
        fillOpacity: 0.95,
      })
        .addTo(layer)
        .bindPopup(`<b>#${idx + 1} ${loc.title}</b>`);
    });

    if (pendingLatLng) {
      L.circleMarker([pendingLatLng.lat, pendingLatLng.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: '#f59e0b',
        fillOpacity: 0.9,
      }).addTo(layer);
    }
  }, [locations, pendingLatLng]);

  const addPin = () => {
    if (!pendingLatLng) return;
    const loc: PanoramaLocation = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lat: Number(pendingLatLng.lat.toFixed(5)),
      lng: Number(pendingLatLng.lng.toFixed(5)),
      title: pinTitle.trim() || `Ort #${locations.length + 1}`,
      imageUrl: pinImageUrl.trim(),
      compassAngle: 0,
      isPano: pinIsPano,
      source: 'custom',
      country: '',
      countryCode: '',
      state: '',
      city: '',
    };
    setLocations((prev) => [...prev, loc]);
    setPendingLatLng(null);
    setPinTitle('');
    setPinImageUrl('');
    setPinIsPano(false);
  };

  const buildMapDef = (): MapDefinition => {
    const lats = locations.map((l) => l.lat);
    const lngs = locations.map((l) => l.lng);
    return {
      id: `custom-${Date.now()}`,
      name: mapName.trim() || 'Eigene Karte',
      subtitle: mapSubtitle.trim() || `${locations.length} eigene Orte`,
      type: 'custom',
      flag: '📍',
      bounds: locations.length
        ? [Math.min(...lats) - 0.1, Math.min(...lngs) - 0.1, Math.max(...lats) + 0.1, Math.max(...lngs) + 0.1]
        : [-55, -165, 72, 175],
      customLocations: locations,
      locationCount: locations.length,
    };
  };

  const handleSave = () => {
    if (locations.length === 0) return;
    const def = buildMapDef();
    onSaveMap(def);
    setShareCode(encodeCustomMapCode(def));
  };

  const handleImport = () => {
    const decoded = decodeCustomMapCode(importCode);
    if (!decoded) {
      setImportMsg('Ungültiger Map-Code.');
      return;
    }
    onSaveMap(decoded);
    setMapName(decoded.name);
    setMapSubtitle(decoded.subtitle);
    setLocations(decoded.customLocations || []);
    setImportCode('');
    setImportMsg(`Karte „${decoded.name}“ (${decoded.customLocations?.length} Orte) importiert & gespeichert!`);
  };

  return (
    <div className="page-shell">
      <div className="section-header">
        <div>
          <h1 className="page-h1">Custom Map Creator</h1>
          <p className="page-lead">
            Klicke auf die Karte, um eigene Orte hinzuzufügen. Ohne eigene Bild-URL sucht TerraGuess automatisch ein freies Panoramax-/Mapillary-Straßenbild an der Koordinate.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
        {/* Left: Interactive Pin Map */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={17} color="#10b981" /> Auf die Karte klicken, um einen Pin zu setzen
          </div>
          <div
            ref={mapElRef}
            style={{
              height: 410,
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
            }}
          />

          {pendingLatLng && (
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fbbf24' }}>
                Neuer Pin: {pendingLatLng.lat.toFixed(5)}, {pendingLatLng.lng.toFixed(5)}
              </div>
              <input
                className="input"
                placeholder="Ortsname (z. B. Bremer Viertel)"
                value={pinTitle}
                onChange={(e) => setPinTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Optionale Panorama-Bild-URL (leer = automatisches Straßenbild)"
                value={pinImageUrl}
                onChange={(e) => setPinImageUrl(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={pinIsPano} onChange={(e) => setPinIsPano(e.target.checked)} />
                  360° Equirectangular Panorama
                </label>
                <button type="button" className="btn btn-primary btn-sm" onClick={addPin}>
                  <Plus size={14} /> Hinzufügen
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Metadata, Pin List, Share & Import */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0 }}>Kartendetails ({locations.length} Orte)</h3>
            <input
              className="input"
              placeholder="Kartenname"
              value={mapName}
              onChange={(e) => setMapName(e.target.value)}
            />
            <input
              className="input"
              placeholder="Kurzbeschreibung"
              value={mapSubtitle}
              onChange={(e) => setMapSubtitle(e.target.value)}
            />

            <div style={{ maxHeight: 190, overflowY: 'auto', display: 'grid', gap: 6 }}>
              {locations.map((loc, idx) => (
                <div
                  key={loc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>#{idx + 1} {loc.title}</div>
                    <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {loc.lat}, {loc.lng}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setLocations((prev) => prev.filter((x) => x.id !== loc.id))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {locations.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  Noch keine Pins gesetzt. Klicke links auf die Karte.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={locations.length === 0}
                onClick={handleSave}
              >
                <Save size={15} /> Speichern &amp; Code erzeugen
              </button>
              <button
                type="button"
                className="btn"
                disabled={locations.length === 0}
                onClick={() => {
                  const def = buildMapDef();
                  onSaveMap(def);
                  onPlayMap(def);
                }}
              >
                <Play size={15} /> Testen
              </button>
            </div>

            {shareCode && (
              <div style={{ marginTop: 4 }}>
                <div style={{ fontSize: '0.78rem', color: '#34d399', marginBottom: 6, fontWeight: 600 }}>
                  Karte gespeichert! Teile diesen Code:
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input mono" readOnly value={shareCode} style={{ fontSize: '0.78rem' }} />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareCode);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                  >
                    {copied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Map-Code importieren</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input mono"
                placeholder="TG1-..."
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
              />
              <button type="button" className="btn" onClick={handleImport}>
                <Download size={15} /> Laden
              </button>
            </div>
            {importMsg && (
              <div style={{ fontSize: '0.82rem', color: 'var(--accent-emerald)' }}>{importMsg}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
