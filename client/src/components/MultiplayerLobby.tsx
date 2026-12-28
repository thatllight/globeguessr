import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Heart,
  LogOut,
  MessageSquare,
  Play,
  Radio,
  Send,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  MapDefinition,
  MPRoomState,
  MPRoundResultPayload,
  MPRoundStartPayload,
  MultiplayerMode,
  PlayerStats,
  Ruleset,
} from '../types/game';
import { P2PMultiplayerSession } from '../services/p2pMultiplayer';
import { CITY_MAPS, COUNTRY_MAPS, WORLD_MAPS } from '../data/maps';
import { COUNTRIES, findCountryByCode } from '../data/countryGeo';
import { formatDistance, reverseGeocode } from '../services/geoService';
import { PanoramaViewer } from './PanoramaViewer';
import { Compass } from './Compass';
import { GuessMiniMap } from './GuessMiniMap';

interface MultiplayerLobbyProps {
  stats: PlayerStats;
  selectedMap: MapDefinition;
  initialJoinCode?: string;
  onChangeName: (name: string, avatar?: string) => void;
}

const EMOTES = ['🔥', '🎯', '😱', '👏', '💀', '🌍'];
const AVATARS = ['🧭', '🌍', '🚀', '🦊', '🦉', '⚡'];
const PIN_COLORS = ['#10b981', '#0ea5e9', '#f43f5e', '#f59e0b', '#a3e635', '#ec4899', '#14b8a6'];

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  stats,
  selectedMap,
  initialJoinCode = '',
  onChangeName,
}) => {
  const sessionRef = useRef<P2PMultiplayerSession | null>(null);

  const [playerName, setPlayerName] = useState(stats.playerName === 'Explorer' ? '' : stats.playerName);
  const [avatar, setAvatar] = useState(stats.avatar || '🧭');
  const [myId, setMyId] = useState('');
  const [room, setRoom] = useState<MPRoomState | null>(null);
  const [joinCode, setJoinCode] = useState(initialJoinCode.toUpperCase());
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Active round state
  const [roundStart, setRoundStart] = useState<MPRoundStartPayload | null>(null);
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [roundResult, setRoundResult] = useState<MPRoundResultPayload | null>(null);
  const [heading, setHeading] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const [guess, setGuess] = useState<{ lat: number; lng: number } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [countdownNotice, setCountdownNotice] = useState('');

  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapPinned, setMapPinned] = useState(false);

  // Chat & Floating Emotes
  const [chatInput, setChatInput] = useState('');
  const [floatingEmotes, setFloatingEmotes] = useState<
    Array<{ id: string; emote: string; playerName: string; leftPct: number }>
  >([]);

  const resultMapElRef = useRef<HTMLDivElement | null>(null);

  // Cleanup P2P session on unmount
  useEffect(() => {
    return () => {
      sessionRef.current?.destroy();
      sessionRef.current = null;
    };
  }, []);

  const ensureSession = (): P2PMultiplayerSession => {
    if (sessionRef.current) return sessionRef.current;
    const s = new P2PMultiplayerSession({
      onRoomState: (state) => {
        setRoom(state);
        if (state.status === 'lobby') {
          setRoundStart(null);
          setRoundResult(null);
        }
      },
      onRoundStart: (payload) => {
        setRoundStart(payload);
        setActiveCoords({ lat: payload.panorama.lat, lng: payload.panorama.lng });
        setRoundResult(null);
        setGuess(null);
        setSubmitted(false);
        setCountdownNotice('');
        setHeading(payload.panorama.compassAngle);
        setResetToken((t) => t + 1);
      },
      onCountdown: (data) => {
        setRoundStart((prev) => (prev ? { ...prev, endsAt: data.endsAt } : prev));
        setCountdownNotice(`${data.triggeredBy} hat getippt — Countdown aktiv!`);
      },
      onRoundResult: (payload) => {
        setRoundResult(payload);
        setTimeLeftSec(null);
      },
      onChat: (msg) => {
        setRoom((prev) => {
          if (!prev) return prev;
          if (prev.chat.some((c) => c.id === msg.id)) return prev;
          return { ...prev, chat: [...prev.chat.slice(-49), msg] };
        });
      },
      onEmote: (ev) => {
        const leftPct = 15 + Math.random() * 70;
        setFloatingEmotes((prev) => [...prev, { ...ev, leftPct }]);
        setTimeout(() => {
          setFloatingEmotes((prev) => prev.filter((e) => e.id !== ev.id));
        }, 2200);
      },
      onError: (msg) => setErrorMsg(msg),
      onDisconnected: () => {
        setRoom(null);
        setRoundStart(null);
        setRoundResult(null);
      },
    });
    sessionRef.current = s;
    return s;
  };

  // Live countdown ticker
  useEffect(() => {
    if (!roundStart?.endsAt || roundResult) {
      setTimeLeftSec(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((roundStart.endsAt! - Date.now()) / 1000));
      setTimeLeftSec(rem);
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [roundStart?.endsAt, roundResult]);

  // Render Leaflet map on Multiplayer Round Results with ALL player pins + polylines
  useEffect(() => {
    if (!roundResult || !resultMapElRef.current) return;
    const map = L.map(resultMapElRef.current, {
      center: [roundResult.target.lat, roundResult.target.lng],
      zoom: 3,
      worldCopyJump: true,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const tLatLng: [number, number] = [roundResult.target.lat, roundResult.target.lng];
    const points: L.LatLngExpression[] = [tLatLng];

    L.circleMarker(tLatLng, {
      radius: 10,
      color: '#ffffff',
      weight: 3,
      fillColor: '#f59e0b',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<b>Ziel:</b> ${roundResult.target.title}`);

    roundResult.results.forEach((res, idx) => {
      if (!res.guess) return;
      const color = PIN_COLORS[idx % PIN_COLORS.length];
      const gLatLng: [number, number] = [res.guess.lat, res.guess.lng];
      points.push(gLatLng);

      L.circleMarker(gLatLng, {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup(`<b>${res.name}</b>: ${res.score} Pkt (${formatDistance(res.distanceKm)})`);

      L.polyline([gLatLng, tLatLng], {
        color,
        weight: 3,
        dashArray: '6, 6',
        opacity: 0.9,
      }).addTo(map);
    });

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 11 });
    }

    return () => {
      map.remove();
    };
  }, [roundResult]);

  const effectiveName = (playerName.trim() || stats.playerName || 'Spieler').slice(0, 20);

  const handleCreateRoom = async () => {
    setErrorMsg('');
    setBusy(true);
    onChangeName(effectiveName, avatar);
    const session = ensureSession();
    const res = await session.createRoom(effectiveName, avatar, selectedMap);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Konnte P2P-Raum nicht erstellen.');
      return;
    }
    setMyId(session.getPlayerId());
  };

  const handleJoinRoom = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) return;
    setErrorMsg('');
    setBusy(true);
    onChangeName(effectiveName, avatar);
    const session = ensureSession();
    const res = await session.joinRoom(code, effectiveName, avatar);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Konnte Raum nicht beitreten.');
      return;
    }
    setMyId(session.getPlayerId());
  };

  const handleLeaveRoom = () => {
    sessionRef.current?.destroy();
    sessionRef.current = null;
    setRoom(null);
    setRoundStart(null);
    setRoundResult(null);
    setErrorMsg('');
  };

  const handleMoveStep = (bearingDeg: number) => {
    if (!activeCoords || roundStart?.ruleset !== 'move') return;
    const stepMeters = 55;
    const rad = (bearingDeg * Math.PI) / 180;
    const dLat = (stepMeters * Math.cos(rad)) / 111320;
    const dLng =
      (stepMeters * Math.sin(rad)) /
      (111320 * Math.max(0.15, Math.cos((activeCoords.lat * Math.PI) / 180)));
    setActiveCoords({ lat: activeCoords.lat + dLat, lng: activeCoords.lng + dLng });
    setHeading(bearingDeg);
  };

  const handleSubmitMapGuess = async () => {
    if (!guess || submitted || !roundStart) return;
    setSubmitted(true);
    let countryCode: string | null = null;
    if (roundStart.mode === 'br-countries') {
      const rev = await reverseGeocode(guess.lat, guess.lng);
      countryCode = rev.countryCode;
    }
    sessionRef.current?.submitGuess({
      lat: guess.lat,
      lng: guess.lng,
      countryCode,
    });
  };

  const handleSubmitCountryFlag = (countryCode: string) => {
    if (submitted) return;
    setSubmitted(true);
    const info = findCountryByCode(countryCode);
    sessionRef.current?.submitGuess({
      lat: info?.lat ?? null,
      lng: info?.lng ?? null,
      countryCode,
    });
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sessionRef.current?.sendChat(chatInput.trim());
    setChatInput('');
  };

  const sendEmote = (emote: string) => {
    sessionRef.current?.sendEmote(emote);
  };

  const isHost = Boolean(room && room.hostId === myId);
  const me = room?.players.find((p) => p.id === myId);

  const emotesOverlay = (
    <>
      {floatingEmotes.map((fe) => (
        <div key={fe.id} className="floating-emote" style={{ left: `${fe.leftPct}%` }}>
          <span style={{ fontSize: '2.4rem' }}>{fe.emote}</span>
          <span className="badge" style={{ marginTop: 2 }}>{fe.playerName}</span>
        </div>
      ))}
    </>
  );

  // 1. MULTIPLAYER ROUND RESULT SCREEN
  if (room && roundResult) {
    const osmUrl = `https://www.openstreetmap.org/?mlat=${roundResult.target.lat}&mlon=${roundResult.target.lng}#map=15/${roundResult.target.lat}/${roundResult.target.lng}`;
    return (
      <div className="game-stage" style={{ display: 'flex', flexDirection: 'column', background: 'var(--bg-base)' }}>
        {emotesOverlay}
        <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
          <div ref={resultMapElRef} style={{ width: '100%', height: '100%' }} />
          <div className="hud-pill" style={{ position: 'absolute', top: 14, left: 14, zIndex: 500 }}>
            <div>
              <div className="hud-stat-label">
                Runde {roundResult.roundNumber} · {roundResult.mode.toUpperCase()}
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{roundResult.target.title}</div>
            </div>
          </div>

          {roundResult.duelSummary && roundResult.duelSummary.damage > 0 && (
            <div
              className="hud-pill"
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                zIndex: 500,
                borderColor: 'rgba(244,63,94,0.5)',
              }}
            >
              <Swords size={18} color="#f43f5e" />
              <div>
                <div className="hud-stat-label">Duels Schaden (x{roundResult.duelSummary.multiplier})</div>
                <div className="mono" style={{ fontWeight: 800, color: '#fb7185' }}>
                  -{roundResult.duelSummary.damage.toLocaleString('de-DE')} HP für {roundResult.duelSummary.loserSide}
                </div>
              </div>
            </div>
          )}

          {roundResult.matchOver && (
            <div
              className="hud-pill"
              style={{
                position: 'absolute',
                bottom: 18,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 500,
                borderColor: 'rgba(250, 204, 21, 0.6)',
              }}
            >
              <Trophy size={22} color="#facc15" />
              <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                Sieger: {roundResult.matchWinner || '—'}
              </div>
            </div>
          )}
        </div>

        <div className="glass-strong" style={{ padding: '16px 20px', borderTop: '1px solid var(--border-strong)' }}>
          <div style={{ maxWidth: 1180, margin: '0 auto', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
              {roundResult.leaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  style={{
                    minWidth: 175,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: p.eliminated ? 'rgba(244,63,94,0.08)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${idx === 0 ? 'rgba(16,185,129,0.5)' : 'var(--border-subtle)'}`,
                    opacity: p.eliminated ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                      #{idx + 1} {p.avatar} {p.name}
                    </span>
                    {room.settings.teamMode && <span className="badge">T{p.team}</span>}
                  </div>
                  <div className="mono" style={{ fontSize: '0.86rem', marginTop: 4, color: '#10b981', fontWeight: 700 }}>
                    {room.settings.mode === 'duels'
                      ? `${p.hp.toLocaleString('de-DE')} HP`
                      : room.settings.mode.startsWith('br-')
                      ? p.eliminated
                        ? 'Ausgeschieden'
                        : `${'❤️'.repeat(p.lives)}`
                      : `${p.totalScore.toLocaleString('de-DE')} Pkt`}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {EMOTES.map((em) => (
                  <button key={em} type="button" className="btn btn-icon" onClick={() => sendEmote(em)}>
                    {em}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <a href={osmUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                  <ExternalLink size={14} /> OSM
                </a>
                {isHost ? (
                  roundResult.matchOver ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => sessionRef.current?.returnToLobby()}
                    >
                      Zurück zur Lobby
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => sessionRef.current?.nextRound()}
                    >
                      Nächste Runde <ArrowRight size={16} />
                    </button>
                  )
                ) : (
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Warte auf Host…
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. ACTIVE MULTIPLAYER ROUND STAGE
  if (room && room.status === 'playing' && roundStart && activeCoords) {
    const guessedCount = room.players.filter((p) => p.hasGuessed).length;
    const activeCount = room.players.filter((p) => !p.eliminated).length;
    const isBRCountries = roundStart.mode === 'br-countries';
    const filteredFlags = COUNTRIES.filter(
      (c) =>
        c.nameDe.toLowerCase().includes(countrySearch.toLowerCase()) ||
        c.name.toLowerCase().includes(countrySearch.toLowerCase())
    );

    return (
      <div className="game-stage">
        {emotesOverlay}
        <PanoramaViewer
          lat={activeCoords.lat}
          lng={activeCoords.lng}
          imageUrl={roundStart.panorama.imageUrl}
          isPano={roundStart.panorama.isPano}
          compassAngle={heading}
          ruleset={roundStart.ruleset}
          source={roundStart.panorama.source}
          resetToken={resetToken}
          onHeadingChange={setHeading}
          onMoveStep={handleMoveStep}
        />

        <div className="hud-top">
          <div className="hud-pill">
            <div>
              <div className="hud-stat-label">P2P · {room.code}</div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                R{roundStart.roundNumber}
                {roundStart.totalRounds ? `/${roundStart.totalRounds}` : ''}
              </div>
            </div>
            {roundStart.mode === 'duels' && (
              <span className="badge badge-rose">
                <Swords size={12} /> x{roundStart.duelMultiplier}
              </span>
            )}
          </div>

          <Compass heading={heading} />

          <div className="hud-pill">
            {timeLeftSec != null && (
              <div>
                <div className="hud-stat-label">Zeit</div>
                <div
                  className="hud-stat-val"
                  style={{ color: timeLeftSec <= 10 ? '#f43f5e' : 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <Clock size={14} /> {timeLeftSec}s
                </div>
              </div>
            )}
            <div>
              <div className="hud-stat-label">Tipps</div>
              <div className="hud-stat-val">
                {guessedCount}/{activeCount}
              </div>
            </div>
            {me && roundStart.mode === 'duels' && (
              <div>
                <div className="hud-stat-label">HP</div>
                <div className="hud-stat-val" style={{ color: '#10b981' }}>
                  {me.hp}
                </div>
              </div>
            )}
            {me && roundStart.mode.startsWith('br-') && (
              <div>
                <div className="hud-stat-label">Leben</div>
                <div className="hud-stat-val" style={{ color: '#f43f5e', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Heart size={14} fill="#f43f5e" /> {me.lives}
                </div>
              </div>
            )}
          </div>
        </div>

        {countdownNotice && (
          <div
            className="badge badge-amber"
            style={{
              position: 'absolute',
              top: 74,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 35,
              padding: '6px 14px',
            }}
          >
            {countdownNotice}
          </div>
        )}

        {isBRCountries && !me?.eliminated && (
          <div
            className="glass-strong"
            style={{
              position: 'absolute',
              left: 14,
              bottom: 84,
              zIndex: 35,
              width: 'min(300px, calc(100vw - 28px))',
              maxHeight: 250,
              borderRadius: 16,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              BR Countries — Land wählen:
            </div>
            <input
              className="input"
              style={{ padding: '7px 10px', fontSize: '0.82rem' }}
              placeholder="Land suchen…"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
            />
            <div style={{ overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {filteredFlags.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  disabled={submitted}
                  className="btn btn-sm"
                  style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                  onClick={() => handleSubmitCountryFlag(c.code)}
                >
                  {c.flag} {c.nameDe}
                </button>
              ))}
            </div>
          </div>
        )}

        <GuessMiniMap
          guess={guess}
          onSelectGuess={setGuess}
          onSubmitGuess={handleSubmitMapGuess}
          disabled={Boolean(me?.eliminated)}
          submitted={submitted}
          submitLabel={me?.eliminated ? 'Ausgeschieden (Zuschauer)' : 'Tipp abgeben'}
          expanded={mapExpanded}
          pinned={mapPinned}
          onToggleExpand={() => setMapExpanded((v) => !v)}
          onTogglePin={() => setMapPinned((v) => !v)}
        />
      </div>
    );
  }

  // 3. LOBBY WAITING ROOM
  if (room) {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?join=${room.code}`;
    const selectableMaps = [selectedMap, ...WORLD_MAPS, ...CITY_MAPS.slice(0, 12), ...COUNTRY_MAPS.slice(0, 10)].filter(
      (m, idx, arr) => arr.findIndex((x) => x.id === m.id) === idx
    );

    const updateSetting = (patch: Partial<MPRoomState['settings']>) => {
      if (!isHost) return;
      sessionRef.current?.updateSettings(patch);
    };

    return (
      <div className="page-shell">
        {emotesOverlay}
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
              <span className="badge badge-emerald">
                <Radio size={11} /> P2P ONLINE
              </span>
              <span className="mono" style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '0.12em' }}>
                {room.code}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(inviteUrl);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1800);
                }}
              >
                {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                {copiedCode ? 'Kopiert!' : 'Invite-Link'}
              </button>
            </div>
            <h1 className="page-h1">Party-Lobby</h1>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-danger" onClick={handleLeaveRoom}>
              <LogOut size={15} /> Verlassen
            </button>
            {isHost && (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => sessionRef.current?.startGame()}
              >
                <Play size={18} fill="currentColor" /> Spiel starten
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
          {/* Host Settings */}
          <div className="card" style={{ display: 'grid', gap: 14 }}>
            <h3 style={{ margin: 0 }}>Einstellungen {isHost ? '(Host)' : '(Nur Host)'}</h3>

            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Spielmodus</div>
              <div className="segmented">
                {(
                  [
                    ['party', 'Party Score'],
                    ['duels', 'Duels (6000 HP)'],
                    ['br-distance', 'BR Distance'],
                    ['br-countries', 'BR Countries'],
                  ] as Array<[MultiplayerMode, string]>
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    disabled={!isHost}
                    className={`segmented-btn ${room.settings.mode === m ? 'active' : ''}`}
                    onClick={() => updateSetting({ mode: m })}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Karte</div>
              <select
                className="input"
                disabled={!isHost}
                value={room.settings.mapConfig?.id || 'diverse'}
                onChange={(e) => {
                  const found = selectableMaps.find((m) => m.id === e.target.value);
                  if (found) updateSetting({ mapConfig: found });
                }}
              >
                {selectableMaps.map((m) => (
                  <option key={m.id} value={m.id} style={{ background: '#0f1720' }}>
                    {m.flag || '🌍'} {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Bewegung</div>
              <div className="segmented">
                {(
                  [
                    ['move', 'Move'],
                    ['nm', 'No Move'],
                    ['nmpz', 'NMPZ'],
                  ] as Array<[Ruleset, string]>
                ).map(([r, lbl]) => (
                  <button
                    key={r}
                    type="button"
                    disabled={!isHost}
                    className={`segmented-btn ${room.settings.ruleset === r ? 'active' : ''}`}
                    onClick={() => updateSetting({ ruleset: r })}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Zeit/Runde</div>
                <div className="segmented">
                  {[0, 30, 60, 120].map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={!isHost}
                      className={`segmented-btn ${room.settings.timeLimitSec === s ? 'active' : ''}`}
                      onClick={() => updateSetting({ timeLimitSec: s })}
                    >
                      {s === 0 ? '∞' : `${s}s`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Nach 1. Tipp</div>
                <div className="segmented">
                  {[0, 15, 25].map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={!isHost}
                      className={`segmented-btn ${room.settings.afterFirstGuessSec === s ? 'active' : ''}`}
                      onClick={() => updateSetting({ afterFirstGuessSec: s })}
                    >
                      {s === 0 ? 'Aus' : `${s}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              {room.settings.mode === 'party' && (
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Runden</div>
                  <div className="segmented">
                    {[3, 5, 8, 10].map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={!isHost}
                        className={`segmented-btn ${room.settings.rounds === r ? 'active' : ''}`}
                        onClick={() => updateSetting({ rounds: r })}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Teams</div>
                <div className="segmented">
                  <button
                    type="button"
                    disabled={!isHost}
                    className={`segmented-btn ${!room.settings.teamMode ? 'active' : ''}`}
                    onClick={() => updateSetting({ teamMode: false })}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    disabled={!isHost}
                    className={`segmented-btn ${room.settings.teamMode ? 'active' : ''}`}
                    onClick={() => updateSetting({ teamMode: true })}
                  >
                    Team A vs B
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Players + Chat */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={18} color="#10b981" /> Spieler ({room.players.length})
                </h3>
                {room.settings.teamMode && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => sessionRef.current?.switchTeam('A')}>
                      Team A
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => sessionRef.current?.switchTeam('B')}>
                      Team B
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '1.2rem' }}>{p.avatar}</span>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                      {p.id === room.hostId && (
                        <span className="badge badge-amber">
                          <Crown size={11} /> Host
                        </span>
                      )}
                    </div>
                    {room.settings.teamMode && (
                      <span className={`badge ${p.team === 'A' ? 'badge-emerald' : 'badge-sky'}`}>
                        <Shield size={11} /> Team {p.team}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <MessageSquare size={16} color="#0ea5e9" /> Chat
                </h3>
                <div style={{ display: 'flex', gap: 4 }}>
                  {EMOTES.slice(0, 4).map((em) => (
                    <button key={em} type="button" className="btn btn-sm" style={{ padding: '3px 7px' }} onClick={() => sendEmote(em)}>
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ height: 155, overflowY: 'auto', display: 'grid', gap: 6, alignContent: 'start' }}>
                {room.chat.map((msg) => (
                  <div key={msg.id} style={{ fontSize: '0.84rem', color: msg.system ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                    {!msg.system && <strong style={{ color: '#34d399' }}>{msg.sender}: </strong>}
                    {msg.text}
                  </div>
                ))}
              </div>

              <form onSubmit={sendChat} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Nachricht…"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. NAME-AND-GO P2P ENTRY SCREEN (Zero Account, Zero Server!)
  return (
    <div className="page-shell">
      <div className="section-header">
        <div>
          <h1 className="page-h1">Online Party (P2P)</h1>
          <p className="page-lead">
            Kein Account, kein Server — einfach Namen eingeben, Party erstellen oder per 6-stelligem Code direkt beitreten.
          </p>
        </div>
        <span className="badge badge-emerald">
          <Radio size={12} /> WebRTC Peer-to-Peer
        </span>
      </div>

      {/* Instant Name & Avatar Bar */}
      <div className="card" style={{ marginBottom: 18, padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 220px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 6 }}>
              Dein Spielername
            </div>
            <input
              className="input"
              maxLength={20}
              placeholder="Name eingeben (z. B. Alex)…"
              value={playerName}
              onChange={(e) => {
                setPlayerName(e.target.value);
                if (e.target.value.trim()) onChangeName(e.target.value.trim(), avatar);
              }}
            />
          </div>
          <div>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 6 }}>
              Icon
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`btn btn-icon ${avatar === av ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setAvatar(av);
                    onChangeName(effectiveName, av);
                  }}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(244, 63, 94, 0.5)',
            background: 'rgba(244, 63, 94, 0.1)',
            marginBottom: 18,
            padding: 14,
            color: '#fda4af',
          }}
        >
          {errorMsg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>Neue Party starten</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Erstelle direkt im Browser einen Raumcode für Party Challenge, Battle Royale (Distance / Countries) oder 6.000-HP Duels.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={busy}
            onClick={handleCreateRoom}
          >
            <Users size={18} /> {busy ? 'Verbinde…' : 'Party erstellen'}
          </button>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>Per Code beitreten</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Gib den 6-stelligen Raumcode deiner Freunde ein und spiel sofort mit.
            </p>
          </div>
          <form onSubmit={handleJoinRoom} style={{ display: 'flex', gap: 10 }}>
            <input
              className="input mono"
              style={{ textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: '1.05rem' }}
              maxLength={6}
              placeholder="A7X9K2"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            />
            <button type="submit" className="btn btn-amber btn-lg" disabled={busy || joinCode.length < 4}>
              {busy ? '…' : 'Go'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
