import Peer, { DataConnection } from 'peerjs';
import {
  MapDefinition,
  MPChatMessage,
  MPPlayer,
  MPRoomSettings,
  MPRoomState,
  MPRoundResultPayload,
  MPRoundResultPlayer,
  MPRoundStartPayload,
  PanoramaLocation,
} from '../types/game';
import { boundsScaleKm, calculateScore, haversineKm } from './geoService';
import { fetchValidatedRoundLocation } from './panoramaProvider';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'globeguessr-p2p-';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function generateRoomCode(): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
}

function getDuelMultiplier(roundNumber: number): number {
  if (roundNumber < 5) return 1.0;
  return Number((1.0 + (roundNumber - 4) * 0.5).toFixed(1));
}

export interface P2PCallbacks {
  onRoomState: (state: MPRoomState) => void;
  onRoundStart: (payload: MPRoundStartPayload) => void;
  onCountdown: (payload: { endsAt: number; triggeredBy: string }) => void;
  onRoundResult: (payload: MPRoundResultPayload) => void;
  onChat: (msg: MPChatMessage) => void;
  onEmote: (ev: { id: string; playerId: string; playerName: string; emote: string }) => void;
  onError: (msg: string) => void;
  onDisconnected: () => void;
}

interface StoredGuess {
  lat: number | null;
  lng: number | null;
  countryCode: string | null;
  timeMs: number;
}

/**
 * Serverless WebRTC Peer-to-Peer Multiplayer Session (PeerJS).
 * Host runs the authoritative game loop directly in the browser — zero backend needed!
 */
export class P2PMultiplayerSession {
  private peer: Peer | null = null;
  private isHost = false;
  private myId = '';
  private hostConn: DataConnection | null = null;
  private guestConns: Map<string, DataConnection> = new Map();
  private callbacks: P2PCallbacks;

  // Host-only authoritative state
  private roomState: MPRoomState | null = null;
  private usedIds: Set<string> = new Set();
  private currentTarget: PanoramaLocation | null = null;
  private currentGuesses: Record<string, StoredGuess> = {};
  private roundStartedAt = 0;
  private roundEndsAt: number | null = null;
  private roundTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(callbacks: P2PCallbacks) {
    this.callbacks = callbacks;
  }

  public getPlayerId(): string {
    return this.myId;
  }

  public destroy(): void {
    this.clearTimer();
    this.guestConns.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.guestConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.roomState = null;
  }

  private clearTimer(): void {
    if (this.roundTimer) {
      clearTimeout(this.roundTimer);
      this.roundTimer = null;
    }
  }

  /**
   * Create a new P2P room as Host.
   */
  public createRoom(
    playerName: string,
    avatar: string,
    initialMap: MapDefinition
  ): Promise<{ ok: boolean; code?: string; error?: string }> {
    this.destroy();
    this.isHost = true;
    const code = generateRoomCode();
    const peerId = `${PEER_PREFIX}${code}`;

    return new Promise((resolve) => {
      let settled = false;
      const done = (res: { ok: boolean; code?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      const peer = new Peer(peerId, { config: ICE_CONFIG });
      this.peer = peer;

      const timeout = setTimeout(() => {
        done({ ok: false, error: 'P2P-Verbindung hat zu lange gedauert. Bitte erneut versuchen.' });
      }, 10000);

      peer.on('open', (id) => {
        clearTimeout(timeout);
        this.myId = id;
        const cleanName = playerName.trim().slice(0, 20) || 'Host';

        this.roomState = {
          code,
          hostId: id,
          status: 'lobby',
          settings: {
            mode: 'party',
            mapConfig: initialMap,
            rounds: 5,
            timeLimitSec: 60,
            afterFirstGuessSec: 15,
            ruleset: 'move',
            teamMode: false,
          },
          roundNumber: 0,
          duelMultiplier: 1,
          players: [
            {
              id,
              name: cleanName,
              avatar: avatar || '🧭',
              team: 'A',
              totalScore: 0,
              hp: 6000,
              lives: 3,
              eliminated: false,
              hasGuessed: false,
              connected: true,
            },
          ],
          chat: [
            {
              id: `sys-${Date.now()}`,
              sender: 'System',
              text: `P2P-Raum ${code} erstellt! Teile den Code oder Invite-Link — funktioniert ohne Server.`,
              system: true,
              timestamp: Date.now(),
            },
          ],
        };

        this.broadcastRoomState();
        done({ ok: true, code });
      });

      peer.on('connection', (conn) => {
        this.attachGuestConnection(conn);
      });

      peer.on('error', (err: any) => {
        clearTimeout(timeout);
        const msg =
          err?.type === 'unavailable-id'
            ? 'Raumcode belegt — bitte erneut versuchen.'
            : `P2P-Fehler: ${err?.message || err?.type || 'Verbindung fehlgeschlagen'}`;
        if (!settled) {
          done({ ok: false, error: msg });
        } else {
          this.callbacks.onError(msg);
        }
      });
    });
  }

  /**
   * Join an existing P2P room as Guest via 6-character code.
   */
  public joinRoom(
    code: string,
    playerName: string,
    avatar: string
  ): Promise<{ ok: boolean; code?: string; error?: string }> {
    this.destroy();
    this.isHost = false;
    const normalized = code.trim().toUpperCase();
    const targetPeerId = `${PEER_PREFIX}${normalized}`;

    return new Promise((resolve) => {
      let settled = false;
      const done = (res: { ok: boolean; code?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      const peer = new Peer({ config: ICE_CONFIG });
      this.peer = peer;

      const timeout = setTimeout(() => {
        done({
          ok: false,
          error: `Raum „${normalized}“ nicht erreichbar. Prüfe den Code oder ob der Host noch online ist.`,
        });
      }, 10000);

      peer.on('open', (id) => {
        this.myId = id;
        const conn = peer.connect(targetPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          clearTimeout(timeout);
          conn.send({
            type: 'join',
            playerId: id,
            playerName: playerName.trim().slice(0, 20) || 'Spieler',
            avatar: avatar || '🌍',
          });
          done({ ok: true, code: normalized });
        });

        conn.on('data', (raw: any) => {
          this.handleMessageFromHost(raw);
        });

        conn.on('close', () => {
          this.callbacks.onError('Verbindung zum Host wurde getrennt.');
          this.callbacks.onDisconnected();
        });

        conn.on('error', () => {
          clearTimeout(timeout);
          done({ ok: false, error: `Konnte nicht mit Raum „${normalized}“ verbinden.` });
        });
      });

      peer.on('error', (err: any) => {
        clearTimeout(timeout);
        const msg =
          err?.type === 'peer-unavailable'
            ? `Raum „${normalized}“ existiert nicht oder Host ist offline.`
            : `P2P-Fehler: ${err?.message || err?.type || 'Verbindung fehlgeschlagen'}`;
        if (!settled) {
          done({ ok: false, error: msg });
        } else {
          this.callbacks.onError(msg);
        }
      });
    });
  }

  // ==================== HOST CONNECTION HANDLING ====================

  private attachGuestConnection(conn: DataConnection): void {
    conn.on('data', (raw: any) => {
      this.handleMessageFromGuest(conn, raw);
    });

    conn.on('close', () => {
      const pid = conn.peer;
      this.guestConns.delete(pid);
      if (!this.roomState) return;
      const idx = this.roomState.players.findIndex((p) => p.id === pid);
      if (idx !== -1) {
        const [removed] = this.roomState.players.splice(idx, 1);
        this.pushSystemChat(`${removed.name} hat den Raum verlassen.`);
        this.broadcastRoomState();
      }
    });
  }

  private handleMessageFromGuest(conn: DataConnection, msg: any): void {
    if (!this.isHost || !this.roomState || !msg?.type) return;
    const pid = conn.peer;

    switch (msg.type) {
      case 'join': {
        this.guestConns.set(pid, conn);
        const existing = this.roomState.players.find((p) => p.id === pid);
        if (!existing) {
          const teamACount = this.roomState.players.filter((p) => p.team === 'A').length;
          const teamBCount = this.roomState.players.filter((p) => p.team === 'B').length;
          const player: MPPlayer = {
            id: pid,
            name: String(msg.playerName || 'Spieler').slice(0, 20),
            avatar: msg.avatar || '🌍',
            team: teamACount <= teamBCount ? 'A' : 'B',
            totalScore: 0,
            hp: 6000,
            lives: this.roomState.settings.mode === 'br-countries' ? 3 : 2,
            eliminated: this.roomState.status !== 'lobby',
            hasGuessed: false,
            connected: true,
          };
          this.roomState.players.push(player);
          this.pushSystemChat(`${player.name} ist per P2P beigetreten.`);
        }
        this.broadcastRoomState();
        break;
      }
      case 'switchTeam': {
        const p = this.roomState.players.find((x) => x.id === pid);
        if (p && this.roomState.status === 'lobby') {
          p.team = msg.team === 'B' ? 'B' : 'A';
          this.broadcastRoomState();
        }
        break;
      }
      case 'guess': {
        this.recordGuess(pid, msg.payload);
        break;
      }
      case 'chat': {
        this.handleChatMessage(pid, msg.text);
        break;
      }
      case 'emote': {
        this.handleEmote(pid, msg.emote);
        break;
      }
      case 'leave': {
        conn.close();
        break;
      }
    }
  }

  private handleMessageFromHost(msg: any): void {
    if (!msg?.type) return;
    switch (msg.type) {
      case 'room:state':
        this.callbacks.onRoomState(msg.payload);
        break;
      case 'round:start':
        this.callbacks.onRoundStart(msg.payload);
        break;
      case 'round:countdown':
        this.callbacks.onCountdown(msg.payload);
        break;
      case 'round:result':
        this.callbacks.onRoundResult(msg.payload);
        break;
      case 'room:chat':
        this.callbacks.onChat(msg.payload);
        break;
      case 'room:emote':
        this.callbacks.onEmote(msg.payload);
        break;
    }
  }

  private broadcast(type: string, payload: any): void {
    const packet = { type, payload };
    this.guestConns.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send(packet);
        } catch {
          // ignore broken pipe
        }
      }
    });
  }

  private broadcastRoomState(): void {
    if (!this.roomState) return;
    const snapshot: MPRoomState = {
      ...this.roomState,
      players: this.roomState.players.map((p) => ({
        ...p,
        hasGuessed: Boolean(this.currentGuesses[p.id]),
      })),
      chat: this.roomState.chat.slice(-40),
    };
    this.callbacks.onRoomState(snapshot);
    this.broadcast('room:state', snapshot);
  }

  private pushSystemChat(text: string): void {
    if (!this.roomState) return;
    const msg: MPChatMessage = {
      id: `sys-${Date.now()}-${Math.random()}`,
      sender: 'System',
      text,
      system: true,
      timestamp: Date.now(),
    };
    this.roomState.chat.push(msg);
    this.callbacks.onChat(msg);
    this.broadcast('room:chat', msg);
  }

  // ==================== PUBLIC ACTIONS (HOST OR GUEST) ====================

  public updateSettings(patch: Partial<MPRoomSettings>): void {
    if (!this.isHost || !this.roomState || this.roomState.status !== 'lobby') return;
    const next: MPRoomSettings = { ...this.roomState.settings, ...patch };
    if (patch.rounds !== undefined) {
      const r = Math.round(Number(patch.rounds));
      next.rounds = Number.isFinite(r) ? Math.min(100, Math.max(1, r)) : 5;
    }
    if (patch.timeLimitSec !== undefined) {
      const t = Math.round(Number(patch.timeLimitSec));
      next.timeLimitSec = Number.isFinite(t) ? Math.min(3600, Math.max(0, t)) : 60;
    }
    if (patch.afterFirstGuessSec !== undefined) {
      const a = Math.round(Number(patch.afterFirstGuessSec));
      next.afterFirstGuessSec = Number.isFinite(a) ? Math.min(300, Math.max(0, a)) : 15;
    }
    this.roomState.settings = next;
    this.broadcastRoomState();
  }

  public switchTeam(team: 'A' | 'B'): void {
    if (this.isHost) {
      if (!this.roomState || this.roomState.status !== 'lobby') return;
      const p = this.roomState.players.find((x) => x.id === this.myId);
      if (p) {
        p.team = team;
        this.broadcastRoomState();
      }
    } else {
      this.hostConn?.send({ type: 'switchTeam', team });
    }
  }

  public async startGame(): Promise<void> {
    if (!this.isHost || !this.roomState) return;
    this.clearTimer();
    this.roomState.roundNumber = 0;
    this.usedIds = new Set();

    const initialLives =
      this.roomState.settings.mode === 'br-countries'
        ? 3
        : this.roomState.settings.mode === 'br-distance'
        ? 2
        : 3;

    this.roomState.players.forEach((p) => {
      p.totalScore = 0;
      p.hp = 6000;
      p.lives = initialLives;
      p.eliminated = false;
      p.hasGuessed = false;
    });

    await this.startNextRound();
  }

  public async nextRound(): Promise<void> {
    if (!this.isHost || !this.roomState || this.roomState.status !== 'round_result') return;
    await this.startNextRound();
  }

  public returnToLobby(): void {
    if (!this.isHost || !this.roomState) return;
    this.clearTimer();
    this.roomState.status = 'lobby';
    this.roomState.roundNumber = 0;
    this.currentGuesses = {};
    this.roomState.players.forEach((p) => {
      p.totalScore = 0;
      p.hp = 6000;
      p.lives = 3;
      p.eliminated = false;
      p.hasGuessed = false;
    });
    this.broadcastRoomState();
  }

  public submitGuess(payload: { lat: number | null; lng: number | null; countryCode?: string | null }): void {
    if (this.isHost) {
      this.recordGuess(this.myId, payload);
    } else {
      this.hostConn?.send({ type: 'guess', payload });
    }
  }

  public sendChat(text: string): void {
    if (this.isHost) {
      this.handleChatMessage(this.myId, text);
    } else {
      this.hostConn?.send({ type: 'chat', text });
    }
  }

  public sendEmote(emote: string): void {
    if (this.isHost) {
      this.handleEmote(this.myId, emote);
    } else {
      this.hostConn?.send({ type: 'emote', emote });
    }
  }

  // ==================== HOST GAME LOOP ====================

  private async startNextRound(): Promise<void> {
    if (!this.roomState) return;
    this.clearTimer();
    this.roomState.roundNumber += 1;
    this.roomState.status = 'playing';
    this.roomState.duelMultiplier =
      this.roomState.settings.mode === 'duels' ? getDuelMultiplier(this.roomState.roundNumber) : 1;
    this.currentGuesses = {};

    const target = await fetchValidatedRoundLocation(this.roomState.settings.mapConfig, this.usedIds);
    this.usedIds.add(target.id);
    this.currentTarget = target;
    this.roundStartedAt = Date.now();

    const limitSec = Number(this.roomState.settings.timeLimitSec) || 0;
    this.roundEndsAt = limitSec > 0 ? Date.now() + limitSec * 1000 : null;

    if (limitSec > 0) {
      this.roundTimer = setTimeout(() => {
        this.finishRound();
      }, limitSec * 1000);
    }

    const startPayload: MPRoundStartPayload = {
      roundNumber: this.roomState.roundNumber,
      totalRounds: this.roomState.settings.mode === 'party' ? this.roomState.settings.rounds : null,
      mode: this.roomState.settings.mode,
      ruleset: this.roomState.settings.ruleset,
      duelMultiplier: this.roomState.duelMultiplier,
      endsAt: this.roundEndsAt,
      panorama: {
        id: target.id,
        lat: target.lat,
        lng: target.lng,
        imageUrl: target.imageUrl,
        compassAngle: target.compassAngle,
        isPano: target.isPano,
        source: target.source,
      },
    };

    this.callbacks.onRoundStart(startPayload);
    this.broadcast('round:start', startPayload);
    this.broadcastRoomState();
  }

  private recordGuess(
    playerId: string,
    payload: { lat?: number | null; lng?: number | null; countryCode?: string | null }
  ): void {
    if (!this.roomState || this.roomState.status !== 'playing') return;
    const player = this.roomState.players.find((p) => p.id === playerId);
    if (!player || player.eliminated || this.currentGuesses[playerId]) return;

    this.currentGuesses[playerId] = {
      lat: payload?.lat ?? null,
      lng: payload?.lng ?? null,
      countryCode: payload?.countryCode ?? null,
      timeMs: Date.now() - this.roundStartedAt,
    };

    const activePlayers = this.roomState.players.filter((p) => !p.eliminated && p.connected);
    const guessedCount = activePlayers.filter((p) => Boolean(this.currentGuesses[p.id])).length;

    if (
      guessedCount === 1 &&
      activePlayers.length > 1 &&
      this.roomState.settings.afterFirstGuessSec > 0
    ) {
      const quickEnd = Date.now() + this.roomState.settings.afterFirstGuessSec * 1000;
      if (!this.roundEndsAt || quickEnd < this.roundEndsAt) {
        this.clearTimer();
        this.roundEndsAt = quickEnd;
        this.roundTimer = setTimeout(() => {
          this.finishRound();
        }, this.roomState.settings.afterFirstGuessSec * 1000);
        const cdPayload = { endsAt: quickEnd, triggeredBy: player.name };
        this.callbacks.onCountdown(cdPayload);
        this.broadcast('round:countdown', cdPayload);
      }
    }

    this.broadcastRoomState();
    if (guessedCount >= activePlayers.length) {
      this.finishRound();
    }
  }

  private finishRound(): void {
    if (!this.roomState || this.roomState.status !== 'playing' || !this.currentTarget) return;
    this.clearTimer();
    this.roomState.status = 'round_result';

    const target = this.currentTarget;
    const mode = this.roomState.settings.mode;
    const mapScale = boundsScaleKm(this.roomState.settings.mapConfig?.bounds);
    const players = this.roomState.players;

    let results: MPRoundResultPlayer[] = [];
    let duelSummary: MPRoundResultPayload['duelSummary'] = null;
    let brSummary: MPRoundResultPayload['brSummary'] = null;
    let matchOver = false;
    let matchWinner: string | null = null;

    if (mode === 'br-countries') {
      const targetCode = (target.countryCode || '').toUpperCase();
      const eliminatedThisRound: string[] = [];

      results = players.map((p) => {
        if (p.eliminated) {
          return { playerId: p.id, name: p.name, guess: null, countryCode: null, correct: false, eliminated: true, lives: 0, score: 0 };
        }
        const g = this.currentGuesses[p.id];
        const guessedCode = (g?.countryCode || '').toUpperCase();
        const correct = Boolean(guessedCode && guessedCode === targetCode);
        if (correct) {
          p.totalScore += 1000;
        } else {
          p.lives = Math.max(0, p.lives - 1);
          if (p.lives <= 0) {
            p.eliminated = true;
            eliminatedThisRound.push(p.name);
          }
        }
        return {
          playerId: p.id,
          name: p.name,
          guess: g?.lat != null && g?.lng != null ? { lat: g.lat, lng: g.lng } : null,
          countryCode: guessedCode || null,
          correct,
          eliminated: p.eliminated,
          lives: p.lives,
          score: correct ? 1000 : 0,
        };
      });

      const remaining = players.filter((p) => !p.eliminated);
      matchOver = remaining.length <= 1 && players.length >= 2;
      matchWinner = matchOver ? remaining[0]?.name || results.find((r) => r.correct)?.name || null : null;
      brSummary = {
        variant: 'countries',
        targetCountryCode: targetCode,
        targetCountry: target.country,
        eliminatedThisRound,
        remainingCount: remaining.length,
        matchOver,
        matchWinner,
      };
    } else {
      // Distance-based evaluation (Party, Duels, BR Distance)
      results = players.map((p) => {
        const g = this.currentGuesses[p.id];
        if (p.eliminated || !g || g.lat == null || g.lng == null) {
          return {
            playerId: p.id,
            name: p.name,
            team: p.team,
            guess: null,
            distanceKm: p.eliminated ? null : 99999,
            score: 0,
            timeMs: g?.timeMs ?? null,
            eliminated: p.eliminated,
            lives: p.lives,
          };
        }
        const dist = haversineKm(g.lat, g.lng, target.lat, target.lng);
        const sc = calculateScore(dist, mapScale);
        p.totalScore += sc;
        return {
          playerId: p.id,
          name: p.name,
          team: p.team,
          guess: { lat: g.lat, lng: g.lng },
          distanceKm: Number(dist.toFixed(3)),
          score: sc,
          timeMs: g.timeMs,
          eliminated: p.eliminated,
          lives: p.lives,
        };
      });

      if (mode === 'duels') {
        const mult = getDuelMultiplier(this.roomState.roundNumber);
        const hpAfter: Record<string, number> = {};
        let winnerSide: string | null = null;
        let loserSide: string | null = null;
        let damage = 0;

        if (this.roomState.settings.teamMode) {
          const bestA = Math.max(0, ...results.filter((r) => r.team === 'A').map((r) => r.score));
          const bestB = Math.max(0, ...results.filter((r) => r.team === 'B').map((r) => r.score));
          damage = Math.round(Math.abs(bestA - bestB) * mult);
          const teamA = players.filter((p) => p.team === 'A');
          const teamB = players.filter((p) => p.team === 'B');
          let hpA = teamA[0]?.hp ?? 6000;
          let hpB = teamB[0]?.hp ?? 6000;
          if (bestA > bestB) {
            hpB = Math.max(0, hpB - damage);
            winnerSide = 'Team A';
            loserSide = 'Team B';
          } else if (bestB > bestA) {
            hpA = Math.max(0, hpA - damage);
            winnerSide = 'Team B';
            loserSide = 'Team A';
          }
          teamA.forEach((p) => (p.hp = hpA));
          teamB.forEach((p) => (p.hp = hpB));
          hpAfter.A = hpA;
          hpAfter.B = hpB;
          if (hpA <= 0 || hpB <= 0) {
            matchOver = true;
            matchWinner = hpA > hpB ? 'Team A' : 'Team B';
          }
        } else {
          const sorted = [...results].sort((a, b) => b.score - a.score);
          const top = sorted[0]?.score ?? 0;
          if (sorted.length >= 2) {
            winnerSide = sorted[0].name;
            damage = Math.round((top - sorted[1].score) * mult);
            for (const r of sorted.slice(1)) {
              const pl = players.find((p) => p.id === r.playerId);
              if (pl && !pl.eliminated) {
                pl.hp = Math.max(0, pl.hp - Math.round((top - r.score) * mult));
                if (pl.hp <= 0) pl.eliminated = true;
                loserSide = pl.name;
              }
            }
          }
          players.forEach((p) => (hpAfter[p.id] = p.hp));
          const alive = players.filter((p) => p.hp > 0);
          if (alive.length <= 1 && players.length >= 2) {
            matchOver = true;
            matchWinner = alive[0]?.name || sorted[0]?.name || null;
          }
        }

        duelSummary = { multiplier: mult, damage, winnerSide, loserSide, hpAfter, matchOver, matchWinner };
      } else if (mode === 'br-distance') {
        const activeResults = results
          .filter((r) => !r.eliminated)
          .sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
        const eliminatedThisRound: string[] = [];
        if (activeResults.length >= 2) {
          const furthest = activeResults[activeResults.length - 1];
          const pl = players.find((p) => p.id === furthest.playerId);
          if (pl) {
            pl.lives = Math.max(0, pl.lives - 1);
            furthest.lives = pl.lives;
            if (pl.lives <= 0) {
              pl.eliminated = true;
              furthest.eliminated = true;
              eliminatedThisRound.push(pl.name);
            }
          }
        }
        const remaining = players.filter((p) => !p.eliminated);
        matchOver = remaining.length <= 1 && activeResults.length >= 2;
        matchWinner = matchOver ? remaining[0]?.name || activeResults[0]?.name || null : null;
        brSummary = {
          variant: 'distance',
          eliminatedThisRound,
          remainingCount: remaining.length,
          matchOver,
          matchWinner,
        };
      } else {
        // Party
        results.sort((a, b) => b.score - a.score);
        if (this.roomState.roundNumber >= this.roomState.settings.rounds) {
          matchOver = true;
          const sorted = [...players].sort((a, b) => b.totalScore - a.totalScore);
          matchWinner = sorted[0]?.name || null;
        }
      }
    }

    if (matchOver) {
      this.roomState.status = 'finished';
    }

    const leaderboard = [...players]
      .sort((a, b) => {
        if (mode === 'duels') return b.hp - a.hp;
        if (mode.startsWith('br-')) {
          if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
          return b.lives - a.lives;
        }
        return b.totalScore - a.totalScore;
      })
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        team: p.team,
        totalScore: p.totalScore,
        hp: p.hp,
        lives: p.lives,
        eliminated: p.eliminated,
      }));

    const payload: MPRoundResultPayload = {
      roundNumber: this.roomState.roundNumber,
      mode,
      target: {
        lat: target.lat,
        lng: target.lng,
        title: target.title,
        city: target.city,
        state: target.state,
        country: target.country,
        countryCode: target.countryCode,
      },
      results,
      duelSummary,
      brSummary,
      matchOver,
      matchWinner,
      leaderboard,
    };

    this.callbacks.onRoundResult(payload);
    this.broadcast('round:result', payload);
    this.broadcastRoomState();
  }

  private handleChatMessage(playerId: string, text: string): void {
    if (!this.roomState) return;
    const p = this.roomState.players.find((x) => x.id === playerId);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 240);
    if (!clean) return;
    const msg: MPChatMessage = {
      id: `${Date.now()}-${Math.random()}`,
      sender: p.name,
      avatar: p.avatar,
      text: clean,
      timestamp: Date.now(),
    };
    this.roomState.chat.push(msg);
    if (this.roomState.chat.length > 80) this.roomState.chat.shift();
    this.callbacks.onChat(msg);
    this.broadcast('room:chat', msg);
  }

  private handleEmote(playerId: string, emote: string): void {
    if (!this.roomState) return;
    const p = this.roomState.players.find((x) => x.id === playerId);
    if (!p) return;
    const allowed = ['🔥', '🎯', '😱', '👏', '💀', '🌍', '🤯', '👑'];
    const ev = {
      id: `${Date.now()}-${Math.random()}`,
      playerId: p.id,
      playerName: p.name,
      emote: allowed.includes(emote) ? emote : '🌍',
    };
    this.callbacks.onEmote(ev);
    this.broadcast('room:emote', ev);
  }
}
