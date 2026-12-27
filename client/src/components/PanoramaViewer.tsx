import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EyeOff, Lock, Move, Navigation, ZoomIn, ZoomOut } from 'lucide-react';
import { PanoramaNeighbor, Ruleset } from '../types/game';
import { generateProcedural360DataUrl } from '../services/proceduralPanorama';

interface PanoramaViewerProps {
  imageUrl: string;
  isPano: boolean;
  compassAngle: number;
  ruleset: Ruleset;
  source: string;
  neighbors?: PanoramaNeighbor[];
  blinkDurationSec?: number;
  resetToken: number;
  onHeadingChange: (heading: number) => void;
  onStepToNeighbor?: (neighbor: PanoramaNeighbor) => void;
}

function resolveInitialImageUrl(url: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('/')) return url;
  const isLocalBackend =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocalBackend) {
    return `/api/image-proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export const PanoramaViewer: React.FC<PanoramaViewerProps> = ({
  imageUrl,
  isPano,
  compassAngle,
  ruleset,
  source,
  neighbors = [],
  blinkDurationSec = 0,
  resetToken,
  onHeadingChange,
  onStepToNeighbor,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [effectiveUrl, setEffectiveUrl] = useState<string>(() => resolveInitialImageUrl(imageUrl));
  const [effectiveIsPano, setEffectiveIsPano] = useState<boolean>(isPano);
  const [effectiveSource, setEffectiveSource] = useState<string>(source);

  // Sync when props change
  useEffect(() => {
    setLoading(true);
    setEffectiveUrl(resolveInitialImageUrl(imageUrl));
    setEffectiveIsPano(isPano);
    setEffectiveSource(source);
  }, [imageUrl, isPano, source]);

  const activateProcedural360Fallback = () => {
    // If local proxy failed, try direct URL once before procedural 360° fallback
    if (effectiveUrl.startsWith('/api/image-proxy') && imageUrl && !imageUrl.startsWith('/')) {
      setEffectiveUrl(imageUrl);
      return;
    }
    const dataUrl = generateProcedural360DataUrl(imageUrl || String(compassAngle), compassAngle);
    if (dataUrl) {
      setEffectiveUrl(dataUrl);
      setEffectiveIsPano(true);
      setEffectiveSource('360° synthetic');
    } else {
      setLoading(false);
    }
  };

  // Blink mode state
  const [blinkHidden, setBlinkHidden] = useState(false);
  const [blinkRemainingMs, setBlinkRemainingMs] = useState(0);

  // Flat panoramic pan/zoom state (when effectiveIsPano === false)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.18);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // 360 Three.js spherical camera angles
  const sphereStateRef = useRef({ lon: 0, lat: 0, fov: 75 });

  const canPanZoom = ruleset !== 'nmpz';
  const canMove = ruleset === 'move';

  // Reset camera on new image or resetToken
  useEffect(() => {
    setPan({ x: 0, y: 0 });
    setZoom(1.18);
    sphereStateRef.current = { lon: 0, lat: 0, fov: 75 };
    onHeadingChange(compassAngle);
  }, [imageUrl, resetToken, compassAngle]);

  // Blink countdown triggered once image finishes loading
  useEffect(() => {
    setBlinkHidden(false);
    if (!blinkDurationSec || blinkDurationSec <= 0 || loading) {
      setBlinkRemainingMs(0);
      return;
    }
    const endAt = Date.now() + blinkDurationSec * 1000;
    setBlinkRemainingMs(blinkDurationSec * 1000);
    const interval = setInterval(() => {
      const rem = endAt - Date.now();
      if (rem <= 0) {
        setBlinkRemainingMs(0);
        setBlinkHidden(true);
        clearInterval(interval);
      } else {
        setBlinkRemainingMs(rem);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [blinkDurationSec, loading, imageUrl]);

  // Keyboard W/A/S/D and Arrow panning
  useEffect(() => {
    if (!canPanZoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        return;
      }
      if (effectiveIsPano) {
        const st = sphereStateRef.current;
        if (key === 'a' || key === 'arrowleft') st.lon -= 8;
        if (key === 'd' || key === 'arrowright') st.lon += 8;
        if (key === 'w' || key === 'arrowup') st.lat = Math.min(82, st.lat + 6);
        if (key === 's' || key === 'arrowdown') st.lat = Math.max(-82, st.lat - 6);
        onHeadingChange((compassAngle + st.lon + 360) % 360);
      } else {
        setPan((prev) => {
          const step = 36;
          let nx = prev.x;
          let ny = prev.y;
          if (key === 'a' || key === 'arrowleft') nx += step;
          if (key === 'd' || key === 'arrowright') nx -= step;
          if (key === 'w' || key === 'arrowup') ny += step;
          if (key === 's' || key === 'arrowdown') ny -= step;
          const maxX = 220 * zoom;
          const maxY = 120 * zoom;
          const clampedX = Math.max(-maxX, Math.min(maxX, nx));
          const clampedY = Math.max(-maxY, Math.min(maxY, ny));
          onHeadingChange((compassAngle - clampedX * 0.25 + 360) % 360);
          return { x: clampedX, y: clampedY };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canPanZoom, effectiveIsPano, compassAngle, zoom, onHeadingChange]);

  // Three.js WebGL 360° Equirectangular renderer (active when effectiveIsPano === true)
  useEffect(() => {
    if (!effectiveIsPano || !containerRef.current) return;
    setLoading(true);

    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, width / height, 1, 1100);
    const geometry = new THREE.SphereGeometry(500, 60, 40);
    geometry.scale(-1, 1, 1);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');

    const material = new THREE.MeshBasicMaterial({ color: 0x0b1117 });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
    } catch {
      setLoading(false);
      return;
    }

    textureLoader.load(
      effectiveUrl,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        material.map = tex;
        material.color.setHex(0xffffff);
        material.needsUpdate = true;
        setLoading(false);
      },
      undefined,
      () => {
        if (!effectiveUrl.startsWith('data:')) {
          activateProcedural360Fallback();
        } else {
          setLoading(false);
        }
      }
    );

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const st = sphereStateRef.current;
      const phi = THREE.MathUtils.degToRad(90 - st.lat);
      const theta = THREE.MathUtils.degToRad(st.lon);
      camera.fov = st.fov;
      camera.updateProjectionMatrix();
      camera.lookAt(
        500 * Math.sin(phi) * Math.cos(theta),
        500 * Math.cos(phi),
        500 * Math.sin(phi) * Math.sin(theta)
      );
      renderer?.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      geometry.dispose();
      material.dispose();
      renderer?.dispose();
      container.innerHTML = '';
    };
  }, [effectiveUrl, effectiveIsPano]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canPanZoom || blinkHidden) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: effectiveIsPano ? sphereStateRef.current.lon : pan.x,
      origY: effectiveIsPano ? sphereStateRef.current.lat : pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || !canPanZoom) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (effectiveIsPano) {
      sphereStateRef.current.lon = dragRef.current.origX - dx * 0.18;
      sphereStateRef.current.lat = Math.max(-82, Math.min(82, dragRef.current.origY + dy * 0.16));
      onHeadingChange((compassAngle + sphereStateRef.current.lon + 360) % 360);
    } else {
      const maxX = 240 * zoom;
      const maxY = 140 * zoom;
      const nx = Math.max(-maxX, Math.min(maxX, dragRef.current.origX + dx));
      const ny = Math.max(-maxY, Math.min(maxY, dragRef.current.origY + dy));
      setPan({ x: nx, y: ny });
      onHeadingChange((compassAngle - nx * 0.25 + 360) % 360);
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!canPanZoom || blinkHidden) return;
    if (effectiveIsPano) {
      sphereStateRef.current.fov = Math.max(35, Math.min(95, sphereStateRef.current.fov + e.deltaY * 0.05));
    } else {
      setZoom((z) => Math.max(1.05, Math.min(3.2, z - e.deltaY * 0.0012)));
    }
  };

  const adjustZoom = (delta: number) => {
    if (!canPanZoom) return;
    if (effectiveIsPano) {
      sphereStateRef.current.fov = Math.max(35, Math.min(95, sphereStateRef.current.fov - delta * 12));
    } else {
      setZoom((z) => Math.max(1.05, Math.min(3.2, z + delta * 0.28)));
    }
  };

  return (
    <div
      className="pano-container"
      style={{ cursor: canPanZoom && !blinkHidden ? 'grab' : 'default' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
    >
      {/* 360° Three.js WebGL Mount */}
      {effectiveIsPano && <div ref={containerRef} style={{ width: '100%', height: '100%' }} />}

      {/* High-Res Interactive Panoramic Image Stage */}
      {!effectiveIsPano && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <img
            src={effectiveUrl}
            alt="Street-Level Panorama"
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={() => {
              setLoading(false);
            }}
            onError={() => {
              activateProcedural360Fallback();
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transition: dragRef.current.active ? 'none' : 'transform 0.14s ease-out',
              filter: blinkHidden ? 'blur(40px) brightness(0.1)' : 'none',
            }}
          />
        </div>
      )}

      {/* Loading Shimmer */}
      {loading && (
        <div className="blink-veil" style={{ background: 'rgba(8, 13, 19, 0.88)' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: '3px solid rgba(16, 185, 129, 0.25)',
              borderTopColor: 'var(--accent-emerald)',
              animation: 'spin 0.8s linear infinite',
            }}
          />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Lade Straßenpanorama ({effectiveSource})…
          </span>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {/* Blink Countdown Bar */}
      {blinkDurationSec > 0 && !blinkHidden && !loading && (
        <div
          style={{
            position: 'absolute',
            top: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 28,
            width: 220,
            padding: '6px 10px',
            borderRadius: 10,
            background: 'rgba(10, 16, 22, 0.85)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: 4 }}>
            <span style={{ color: '#fbbf24', fontWeight: 700 }}>BLINK</span>
            <span className="mono">{(blinkRemainingMs / 1000).toFixed(1)}s</span>
          </div>
          <div style={{ height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.max(0, (blinkRemainingMs / (blinkDurationSec * 1000)) * 100)}%`,
                background: '#f59e0b',
                transition: 'width 0.06s linear',
              }}
            />
          </div>
        </div>
      )}

      {/* Blink Veil */}
      {blinkHidden && (
        <div className="blink-veil">
          <EyeOff size={44} color="#f59e0b" />
          <h2 style={{ margin: 0, fontSize: '1.35rem' }}>Blink-Zeit abgelaufen</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Setze jetzt deinen Pin auf der Karte unten rechts!
          </p>
        </div>
      )}

      {/* Ruleset & Source Indicator + Zoom Buttons */}
      <div
        style={{
          position: 'absolute',
          left: 16,
          top: 78,
          zIndex: 25,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {ruleset === 'nmpz' && (
            <span className="badge badge-rose">
              <Lock size={12} /> NMPZ
            </span>
          )}
          {ruleset === 'nm' && (
            <span className="badge badge-amber">
              <Move size={12} /> No Move
            </span>
          )}
          {effectiveIsPano && <span className="badge badge-emerald">360°</span>}
          <span className="badge" style={{ background: 'rgba(10,16,22,0.72)' }}>
            {effectiveSource}
          </span>
        </div>

        {canPanZoom && !blinkHidden && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn btn-icon glass"
              onClick={() => adjustZoom(1)}
              title="Hineinzoomen"
              type="button"
            >
              <ZoomIn size={16} />
            </button>
            <button
              className="btn btn-icon glass"
              onClick={() => adjustZoom(-1)}
              title="Herauszoomen"
              type="button"
            >
              <ZoomOut size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Move Mode Neighbor Street Arrows */}
      {canMove && !blinkHidden && neighbors.length > 0 && onStepToNeighbor && (
        <div className="move-arrows-bar">
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', paddingLeft: 6 }}>
            Bewegen:
          </span>
          {neighbors.map((nb) => (
            <button
              key={nb.id}
              type="button"
              className="btn btn-sm"
              style={{ borderRadius: 999, padding: '5px 10px' }}
              onClick={() => onStepToNeighbor(nb)}
              title={`Richtung ${nb.bearing}°`}
            >
              <Navigation
                size={13}
                style={{ transform: `rotate(${nb.bearing}deg)` }}
              />
              {nb.bearing}°
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
