import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Flag,
  Flame,
  HelpCircle,
  Home,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  GameConfig,
  PanoramaLocation,
  PanoramaNeighbor,
  RoundGuessRecord,
} from '../types/game';
import { fetchValidatedRoundLocation } from '../services/panoramaProvider';
import { boundsScaleKm, calculateScore, getMapFocusBounds, haversineKm, reverseGeocode } from '../services/geoService';
import { recordGameResult } from '../services/storageService';
import { PanoramaViewer } from './PanoramaViewer';
import { Compass } from './Compass';
import { GuessMiniMap } from './GuessMiniMap';
import { RoundResultView } from './RoundResultView';
import { GameSummaryView } from './GameSummaryView';

interface GamePlayViewProps {
  config: GameConfig;
  onExit: () => void;
  onStatsUpdated: () => void;
}

export const GamePlayView: React.FC<GamePlayViewProps> = ({
  config,
  onExit,
  onStatsUpdated,
}) => {
  const isStreak = config.mode === 'country-streak' || config.mode === 'city-streak';
  const totalRounds = isStreak ? null : config.rounds;

  const [phase, setPhase] = useState<'loading' | 'playing' | 'result' | 'summary'>('loading');
  const [roundNumber, setRoundNumber] = useState(1);
  const [startLocation, setStartLocation] = useState<PanoramaLocation | null>(null);
  const [activeLocation, setActiveLocation] = useState<PanoramaLocation | null>(null);
  const [checkpoint, setCheckpoint] = useState<PanoramaLocation | null>(null);

  const [heading, setHeading] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const [guess, setGuess] = useState<{ lat: number; lng: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapPinned, setMapPinned] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [records, setRecords] = useState<RoundGuessRecord[]>([]);
  const [lastRecord, setLastRecord] = useState<RoundGuessRecord | null>(null);
  const [streakCount, setStreakCount] = useState(0);
  const [streakEnded, setStreakEnded] = useState(false);

  const [timeLeftSec, setTimeLeftSec] = useState<number>(config.timeLimitSec);
  const roundStartRef = useRef<number>(Date.now());
  const usedIdsRef = useRef<Set<string>>(new Set());

  const totalScore = records.reduce((acc, r) => acc + r.score, 0);

  const loadRound = useCallback(
    async (nextRoundNum: number) => {
      setPhase('loading');
      setGuess(null);
      setCheckpoint(null);
      setSubmitting(false);

      const loc = await fetchValidatedRoundLocation(config.map, usedIdsRef.current);
      usedIdsRef.current.add(loc.id);
      setStartLocation(loc);
      setActiveLocation(loc);
      setHeading(loc.compassAngle);
      setRoundNumber(nextRoundNum);
      setTimeLeftSec(config.timeLimitSec);
      roundStartRef.current = Date.now();
      setPhase('playing');
    },
    [config.map, config.timeLimitSec]
  );

  // Initial load
  useEffect(() => {
    usedIdsRef.current = new Set();
    setRecords([]);
    setStreakCount(0);
    setStreakEnded(false);
    loadRound(1);
  }, [loadRound]);

  // Evaluate and finalize current round guess
  const finalizeGuess = useCallback(
    async (chosenGuess: { lat: number; lng: number } | null) => {
      if (!startLocation || submitting || phase !== 'playing') return;
      setSubmitting(true);

      const timeMs = Date.now() - roundStartRef.current;
      const mapScale = boundsScaleKm(config.map.bounds);
      const distanceKm = chosenGuess
        ? haversineKm(chosenGuess.lat, chosenGuess.lng, startLocation.lat, startLocation.lng)
        : null;
      const score = distanceKm != null ? calculateScore(distanceKm, mapScale) : 0;

      let streakCorrect: boolean | undefined = undefined;
      let guessedCountryCode: string | null = null;
      let guessedCityOrState: string | null = null;

      if (isStreak) {
        if (!chosenGuess) {
          streakCorrect = false;
        } else {
          const rev = await reverseGeocode(chosenGuess.lat, chosenGuess.lng);
          guessedCountryCode = rev.countryCode;
          guessedCityOrState = rev.city || rev.state;

          if (config.mode === 'country-streak') {
            streakCorrect =
              Boolean(rev.countryCode) &&
              rev.countryCode.toUpperCase() === startLocation.countryCode.toUpperCase();
          } else {
            // City / State streak: match city OR state OR within 35km
            const targetCity = (startLocation.city || '').toLowerCase();
            const targetState = (startLocation.state || '').toLowerCase();
            const gCity = (rev.city || '').toLowerCase();
            const gState = (rev.state || '').toLowerCase();
            streakCorrect =
              (Boolean(targetCity) && gCity === targetCity) ||
              (Boolean(targetState) && gState === targetState) ||
              (distanceKm != null && distanceKm <= 35);
          }
        }

        if (streakCorrect) {
          setStreakCount((c) => c + 1);
        } else {
          setStreakEnded(true);
        }
      }

      const rec: RoundGuessRecord = {
        roundNumber,
        target: startLocation,
        guess: chosenGuess,
        guessedCountryCode,
        guessedCityOrState,
        distanceKm,
        score,
        timeMs,
        streakCorrect,
      };

      setRecords((prev) => [...prev, rec]);
      setLastRecord(rec);
      setPhase('result');
      setSubmitting(false);
    },
    [startLocation, submitting, phase, config, isStreak, roundNumber]
  );

  // Round countdown timer
  useEffect(() => {
    if (phase !== 'playing' || config.timeLimitSec <= 0) return;
    const interval = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finalizeGuess(guess);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, config.timeLimitSec, finalizeGuess, guess]);

  // Global keyboard shortcuts (Space, M, R, C, ?)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (guess) finalizeGuess(guess);
      } else if (e.key.toLowerCase() === 'm') {
        setMapExpanded((v) => !v);
      } else if (e.key.toLowerCase() === 'r') {
        if (startLocation) {
          setActiveLocation(startLocation);
          setResetToken((t) => t + 1);
        }
      } else if (e.key.toLowerCase() === 'c' && config.ruleset === 'move') {
        if (checkpoint && activeLocation?.id !== checkpoint.id) {
          setActiveLocation(checkpoint);
          setResetToken((t) => t + 1);
        } else if (activeLocation) {
          setCheckpoint(activeLocation);
        }
      } else if (e.key === '?') {
        setShowShortcuts((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, guess, finalizeGuess, startLocation, activeLocation, checkpoint, config.ruleset]);

  const handleNextAfterResult = () => {
    const finished = streakEnded || (totalRounds != null && roundNumber >= totalRounds);
    if (finished) {
      const finalTotal = records.reduce((acc, r) => acc + r.score, 0);
      recordGameResult(
        {
          id: `game-${Date.now()}`,
          playedAt: Date.now(),
          mode: config.mode,
          mapName: config.map.name,
          ruleset: config.ruleset,
          totalScore: finalTotal,
          maxScore: records.length * 5000,
          rounds: records.length,
          streakCount: isStreak ? streakCount : undefined,
        },
        !isStreak ? config.map.countryCode : undefined
      );
      onStatsUpdated();
      setPhase('summary');
    } else {
      loadRound(roundNumber + 1);
    }
  };

  const handleStepToNeighbor = (nb: PanoramaNeighbor) => {
    if (!activeLocation || config.ruleset !== 'move') return;
    setActiveLocation({
      ...activeLocation,
      id: nb.id,
      lat: nb.lat,
      lng: nb.lng,
      imageUrl: nb.imageUrl,
      compassAngle: nb.compassAngle,
      isPano: nb.isPano,
    });
  };

  const handleMoveStep = (bearingDeg: number) => {
    if (!activeLocation || config.ruleset !== 'move') return;
    const stepMeters = 55;
    const rad = (bearingDeg * Math.PI) / 180;
    const dLat = (stepMeters * Math.cos(rad)) / 111320;
    const dLng =
      (stepMeters * Math.sin(rad)) /
      (111320 * Math.max(0.15, Math.cos((activeLocation.lat * Math.PI) / 180)));
    setActiveLocation({
      ...activeLocation,
      id: `${activeLocation.id}-step-${Date.now()}`,
      lat: activeLocation.lat + dLat,
      lng: activeLocation.lng + dLng,
      compassAngle: bearingDeg,
    });
    setHeading(bearingDeg);
  };

  if (phase === 'summary') {
    return (
      <GameSummaryView
        config={config}
        records={records}
        streakCount={streakCount}
        onPlayAgain={() => {
          usedIdsRef.current = new Set();
          setRecords([]);
          setStreakCount(0);
          setStreakEnded(false);
          loadRound(1);
        }}
        onExit={onExit}
      />
    );
  }

  if (phase === 'result' && lastRecord) {
    return (
      <RoundResultView
        record={lastRecord}
        totalRounds={totalRounds}
        totalScore={totalScore}
        isStreakMode={isStreak}
        streakCount={streakCount}
        streakEnded={streakEnded}
        onNext={handleNextAfterResult}
      />
    );
  }

  return (
    <div className="game-stage">
      {/* Panorama Stage */}
      {phase === 'loading' || !activeLocation ? (
        <div className="blink-veil">
          <div style={{ fontSize: '2.2rem' }}>🌍</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
            Suche zufällige Straße…
          </div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            {config.map.name} · Runde {roundNumber}
          </div>
        </div>
      ) : (
        <PanoramaViewer
          lat={activeLocation.lat}
          lng={activeLocation.lng}
          imageUrl={activeLocation.imageUrl}
          isPano={activeLocation.isPano}
          compassAngle={activeLocation.compassAngle}
          ruleset={config.ruleset}
          source={activeLocation.source}
          neighbors={activeLocation.neighbors}
          blinkDurationSec={config.blinkDurationSec}
          resetToken={resetToken}
          onHeadingChange={setHeading}
          onStepToNeighbor={handleStepToNeighbor}
          onMoveStep={handleMoveStep}
        />
      )}

      {/* Top HUD */}
      <div className="hud-top">
        <div className="hud-pill">
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '6px 9px' }}
            onClick={onExit}
            title="Spiel verlassen"
          >
            <Home size={15} />
          </button>
          <div>
            <div className="hud-stat-label">Karte</div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
              {config.map.flag || '🌍'} {config.map.name}
            </div>
          </div>
        </div>

        <Compass heading={heading} />

        <div className="hud-pill">
          {config.timeLimitSec > 0 && (
            <div>
              <div className="hud-stat-label">Zeit</div>
              <div
                className="hud-stat-val"
                style={{
                  color: timeLeftSec <= 10 ? '#f43f5e' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Clock size={14} />
                {Math.floor(timeLeftSec / 60)}:{String(timeLeftSec % 60).padStart(2, '0')}
              </div>
            </div>
          )}

          <div>
            <div className="hud-stat-label">Runde</div>
            <div className="hud-stat-val">
              {roundNumber}
              {totalRounds ? ` / ${totalRounds}` : ''}
            </div>
          </div>

          {isStreak ? (
            <div>
              <div className="hud-stat-label">Streak</div>
              <div className="hud-stat-val" style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Flame size={15} /> {streakCount}
              </div>
            </div>
          ) : (
            <div>
              <div className="hud-stat-label">Punkte</div>
              <div className="hud-stat-val" style={{ color: '#10b981' }}>
                {totalScore.toLocaleString('de-DE')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Left Floating Utility Controls */}
      <div className="hud-left-controls">
        <button
          type="button"
          className="btn btn-icon glass"
          title="Zurück zum Startpunkt (R)"
          onClick={() => {
            if (startLocation) {
              setActiveLocation(startLocation);
              setResetToken((t) => t + 1);
            }
          }}
        >
          <RotateCcw size={17} />
        </button>

        {config.ruleset === 'move' && (
          <button
            type="button"
            className={`btn btn-icon glass ${checkpoint ? 'btn-amber' : ''}`}
            title={
              checkpoint
                ? 'Zum Checkpoint springen / Neu setzen (C)'
                : 'Checkpoint / Flagge setzen (C)'
            }
            onClick={() => {
              if (checkpoint && activeLocation && checkpoint.id !== activeLocation.id) {
                setActiveLocation(checkpoint);
                setResetToken((t) => t + 1);
              } else if (activeLocation) {
                setCheckpoint(activeLocation);
              }
            }}
          >
            <Flag size={17} />
          </button>
        )}

        <button
          type="button"
          className="btn btn-icon glass"
          title="Tastaturkürzel (?)"
          onClick={() => setShowShortcuts(true)}
        >
          <HelpCircle size={17} />
        </button>
      </div>

      {/* Bottom-Right Expandable Leaflet Mini-Map */}
      <GuessMiniMap
        guess={guess}
        onSelectGuess={setGuess}
        onSubmitGuess={() => finalizeGuess(guess)}
        disabled={phase !== 'playing' || submitting}
        initialBounds={getMapFocusBounds(config.map)}
        focusKey={`${config.map.id}-${roundNumber}`}
        expanded={mapExpanded}
        pinned={mapPinned}
        onToggleExpand={() => setMapExpanded((v) => !v)}
        onTogglePin={() => setMapPinned((v) => !v)}
      />

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div className="modal-backdrop" onClick={() => setShowShortcuts(false)}>
          <div className="modal-card glass-strong" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Tastaturkürzel</h3>
              <button type="button" className="btn btn-icon" onClick={() => setShowShortcuts(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'grid', gap: 10, fontSize: '0.9rem' }}>
              {[
                ['Space', 'Tipp einloggen / Nächste Runde'],
                ['W A S D / Pfeile', 'Umsehen / Kamera bewegen'],
                ['M', 'Mini-Map vergrößern / verkleinern'],
                ['R', 'Zurück zum Startpunkt'],
                ['C', 'Checkpoint setzen / anspringen (Move)'],
                ['?', 'Diese Hilfe öffnen'],
              ].map(([k, desc]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge mono" style={{ color: 'var(--text-primary)' }}>{k}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
