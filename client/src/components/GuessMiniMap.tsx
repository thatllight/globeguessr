import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Minimize2, Pin, PinOff, Send } from 'lucide-react';

interface GuessMiniMapProps {
  guess: { lat: number; lng: number } | null;
  onSelectGuess: (pos: { lat: number; lng: number }) => void;
  onSubmitGuess: () => void;
  disabled?: boolean;
  submitted?: boolean;
  submitLabel?: string;
  initialBounds?: [number, number, number, number];
  expanded: boolean;
  pinned: boolean;
  onToggleExpand: () => void;
  onTogglePin: () => void;
}

type TileLayerKey = 'osm' | 'dark' | 'topo';

const TILE_LAYERS: Record<TileLayerKey, { label: string; url: string; attribution: string; className?: string }> = {
  osm: {
    label: 'OSM',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  dark: {
    label: 'Dark',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    className: 'osm-dark-tiles',
  },
  topo: {
    label: 'Topo',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap &copy; OpenTopoMap',
  },
};

const guessPinIcon = L.divIcon({
  className: 'tg-guess-pin',
  html: `<div style="
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #10b981;
    border: 3px solid #ffffff;
    box-shadow: 0 0 0 4px rgba(16,185,129,0.35), 0 4px 12px rgba(0,0,0,0.6);
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export const GuessMiniMap: React.FC<GuessMiniMapProps> = ({
  guess,
  onSelectGuess,
  onSubmitGuess,
  disabled = false,
  submitted = false,
  submitLabel = 'Tipp abgeben (Space)',
  initialBounds,
  expanded,
  pinned,
  onToggleExpand,
  onTogglePin,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [hovered, setHovered] = useState(false);
  const [tileKey, setTileKey] = useState<TileLayerKey>('osm');

  const isBig = expanded || pinned || hovered;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [22, 10],
      zoom: 2,
      minZoom: 1,
      maxZoom: 18,
      zoomControl: true,
      worldCopyJump: true,
    });

    const cfg = TILE_LAYERS[tileKey];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
      className: cfg.className || '',
    }).addTo(map);

    if (initialBounds) {
      const [s, w, n, e] = initialBounds;
      map.fitBounds(
        [
          [s, w],
          [n, e],
        ],
        { padding: [12, 12], maxZoom: 13 }
      );
    }

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (disabled || submitted) return;
      onSelectGuess({ lat: ev.latlng.lat, lng: ev.latlng.lng });
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(mapElRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Re-bind click handler if disabled/submitted changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.off('click');
    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (disabled || submitted) return;
      onSelectGuess({ lat: ev.latlng.lat, lng: ev.latlng.lng });
    });
  }, [disabled, submitted, onSelectGuess]);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_LAYERS[tileKey];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
      className: cfg.className || '',
    }).addTo(map);
  }, [tileKey]);

  // Update guess marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!guess) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([guess.lat, guess.lng]);
    } else {
      markerRef.current = L.marker([guess.lat, guess.lng], { icon: guessPinIcon }).addTo(map);
    }
  }, [guess]);

  // Invalidate size after CSS resize transition
  useEffect(() => {
    const t = setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
    }, 240);
    return () => clearTimeout(t);
  }, [isBig]);

  const cycleTiles = () => {
    const order: TileLayerKey[] = ['osm', 'dark', 'topo'];
    const next = order[(order.indexOf(tileKey) + 1) % order.length];
    setTileKey(next);
  };

  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Re-invalidate Leaflet size whenever mobile sheet opens
  useEffect(() => {
    if (isMobile && expanded) {
      const t = setTimeout(() => mapRef.current?.invalidateSize({ animate: false }), 220);
      return () => clearTimeout(t);
    }
  }, [isMobile, expanded]);

  return (
    <>
      {/* Mobile Compact Floating Trigger when Map Sheet is collapsed */}
      {isMobile && !expanded && (
        <button
          type="button"
          className="btn btn-primary mobile-map-fab"
          onClick={onToggleExpand}
        >
          <Maximize2 size={17} />
          {guess ? 'Tipp gesetzt · Karte' : 'Karte öffnen'}
        </button>
      )}

      <div
        className={`minimap-shell ${isBig ? 'expanded' : ''} ${pinned ? 'pinned' : ''} ${
          isMobile && !expanded ? 'mobile-hidden' : ''
        }`}
        onMouseEnter={() => !isMobile && setHovered(true)}
        onMouseLeave={() => !isMobile && setHovered(false)}
      >
        <div className="minimap-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ padding: '4px 8px', fontSize: '0.74rem' }}
              onClick={cycleTiles}
              title="Kartenstil wechseln"
            >
              <Layers size={13} />
              {TILE_LAYERS[tileKey].label}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {!isMobile && (
              <button
                type="button"
                className={`btn btn-sm ${pinned ? 'btn-primary' : ''}`}
                style={{ padding: '4px 7px' }}
                onClick={onTogglePin}
                title={pinned ? 'Karte lösen' : 'Größe anheften'}
              >
                {pinned ? <Pin size={13} /> : <PinOff size={13} />}
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              style={{ padding: '4px 7px' }}
              onClick={onToggleExpand}
              title="Karte vergrößern/verkleinern (M)"
            >
              {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          </div>
        </div>

        <div ref={mapElRef} className="minimap-canvas" />

        <div className="minimap-footer">
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={!guess || disabled || submitted}
            onClick={onSubmitGuess}
          >
            <Send size={15} />
            {submitted ? 'Tipp eingeloggt — Warte…' : guess ? submitLabel : 'Klicke auf die Karte…'}
          </button>
        </div>
      </div>
    </>
  );
};
