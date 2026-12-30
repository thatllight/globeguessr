import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, LocateFixed, Maximize2, Minimize2, Pin, PinOff, Send } from 'lucide-react';
import { createPinIcon, createTileLayerGroup, MAP_TILE_PROVIDERS, MapTileKey } from '../utils/mapPins';

interface GuessMiniMapProps {
  guess: { lat: number; lng: number } | null;
  onSelectGuess: (pos: { lat: number; lng: number }) => void;
  onSubmitGuess: () => void;
  disabled?: boolean;
  submitted?: boolean;
  submitLabel?: string;
  initialBounds?: [number, number, number, number];
  focusKey?: string | number;
  expanded: boolean;
  pinned: boolean;
  onToggleExpand: () => void;
  onTogglePin: () => void;
  pinColor?: string;
  pinLabel?: string;
}

export const GuessMiniMap: React.FC<GuessMiniMapProps> = ({
  guess,
  onSelectGuess,
  onSubmitGuess,
  disabled = false,
  submitted = false,
  submitLabel = 'Tipp abgeben (Space)',
  initialBounds,
  focusKey,
  expanded,
  pinned,
  onToggleExpand,
  onTogglePin,
  pinColor = '#10b981',
  pinLabel = '',
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const initialBoundsRef = useRef<[number, number, number, number] | undefined>(initialBounds);
  const userInteractedRef = useRef<boolean>(false);
  const isProgrammaticMoveRef = useRef<boolean>(false);

  const [hovered, setHovered] = useState(false);
  const [tileKey, setTileKey] = useState<MapTileKey>('street');
  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  const isBig = expanded || pinned || hovered;
  const boundsSignature = initialBounds ? initialBounds.join(',') : '';

  useEffect(() => {
    initialBoundsRef.current = initialBounds;
  }, [boundsSignature, initialBounds]);

  const fitToBounds = useCallback(
    (map: L.Map, bounds: [number, number, number, number]): boolean => {
      const el = mapElRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) return false;
      const [s, w, n, e] = bounds;
      isProgrammaticMoveRef.current = true;
      try {
        map.invalidateSize({ animate: false });
        map.fitBounds(
          [
            [s, w],
            [n, e],
          ],
          { padding: [14, 14], maxZoom: 15, animate: false }
        );
      } finally {
        isProgrammaticMoveRef.current = false;
      }
      return true;
    },
    []
  );

  const resetToWorldView = useCallback((map: L.Map) => {
    isProgrammaticMoveRef.current = true;
    try {
      map.setView([22, 10], 2, { animate: false });
    } finally {
      isProgrammaticMoveRef.current = false;
    }
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const applyTileLayer = (map: L.Map, key: MapTileKey) => {
    if (tileGroupRef.current) {
      map.removeLayer(tileGroupRef.current);
    }
    const group = createTileLayerGroup(key);
    group.addTo(map);
    tileGroupRef.current = group;
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [22, 10],
      zoom: 2,
      minZoom: 1,
      maxZoom: 20,
      zoomControl: true,
      worldCopyJump: true,
    });

    applyTileLayer(map, tileKey);

    map.on('dragstart', () => {
      userInteractedRef.current = true;
    });

    map.on('zoomstart', () => {
      if (!isProgrammaticMoveRef.current) {
        userInteractedRef.current = true;
      }
    });

    if (initialBoundsRef.current) {
      fitToBounds(map, initialBoundsRef.current);
    }

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (disabled || submitted) return;
      onSelectGuess({ lat: ev.latlng.lat, lng: ev.latlng.lng });
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      const bounds = initialBoundsRef.current;
      if (bounds && !userInteractedRef.current) {
        fitToBounds(map, bounds);
      }
    });
    ro.observe(mapElRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileGroupRef.current = null;
    };
  }, [fitToBounds]);

  // Re-focus map whenever the selected city/country bounds or round changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    userInteractedRef.current = false;
    if (initialBoundsRef.current) {
      fitToBounds(map, initialBoundsRef.current);
    } else {
      resetToWorldView(map);
    }
  }, [boundsSignature, focusKey, fitToBounds, resetToWorldView]);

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
    applyTileLayer(map, tileKey);
  }, [tileKey]);

  // Update colored SVG guess pin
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
    const icon = createPinIcon(pinColor, pinLabel);
    if (markerRef.current) {
      markerRef.current.setLatLng([guess.lat, guess.lng]);
      markerRef.current.setIcon(icon);
    } else {
      markerRef.current = L.marker([guess.lat, guess.lng], { icon }).addTo(map);
    }
  }, [guess, pinColor, pinLabel]);

  // Invalidate size after CSS resize transition and re-fit if user hasn't manually panned/zoomed
  useEffect(() => {
    const t = setTimeout(() => {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false });
      const bounds = initialBoundsRef.current;
      if (bounds && !userInteractedRef.current) {
        fitToBounds(map, bounds);
      }
    }, 240);
    return () => clearTimeout(t);
  }, [isBig, isMobile, expanded, fitToBounds]);

  const handleRecenter = () => {
    const map = mapRef.current;
    const bounds = initialBoundsRef.current;
    if (!map || !bounds) return;
    userInteractedRef.current = false;
    fitToBounds(map, bounds);
  };

  const cycleTiles = () => {
    const order: MapTileKey[] = ['street', 'satellite', 'terrain', 'dark', 'osm'];
    const next = order[(order.indexOf(tileKey) + 1) % order.length];
    setTileKey(next);
  };

  return (
    <>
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
              title="Kartenstil wechseln (Google Maps / Satellit / Gelände / Dark / OSM)"
            >
              <Layers size={13} />
              {MAP_TILE_PROVIDERS[tileKey].label}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {initialBounds && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '4px 7px' }}
                onClick={handleRecenter}
                title="Auf Stadt/Land zentrieren"
              >
                <LocateFixed size={13} />
              </button>
            )}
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
