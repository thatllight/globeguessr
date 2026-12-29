/**
 * GlobeGuessr — Real-Time Multiplayer Room Manager (Socket.io)
 */

import {
  boundsScaleKm,
  evaluateBRCountriesRound,
  evaluateBRDistanceRound,
  evaluateDuelsRound,
  evaluatePartyRound,
  getDuelMultiplier,
} from './gameEngine.js';
import { pickMultiplayerLocation } from './locationService.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing) {
  let code = '';
  for (let attempt = 0; attempt < 100; attempt++) {
    code = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    if (!existing.has(code)) return code;
  }
  return `TG${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export class RoomManager {
  constructor(io, mapillaryToken = '') {
    this.io = io;
    this.mapillaryToken = mapillaryToken;
    this.rooms = new Map();
  }

  getPublicRoomState(room) {
    return {
      code: room.code,
      hostId: room.hostId,
      status: room.status, // 'lobby' | 'playing' | 'round_result' | 'finished'
      settings: room.settings,
      roundNumber: room.roundNumber,
      duelMultiplier: room.settings.mode === 'duels' ? getDuelMultiplier(room.roundNumber || 1) : 1,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        team: p.team,
        totalScore: p.totalScore,
        hp: p.hp,
        lives: p.lives,
        eliminated: p.eliminated,
        hasGuessed: Boolean(room.currentGuesses[p.id]),
        connected: p.connected,
      })),
      chat: room.chat.slice(-40),
    };
  }

  broadcastRoom(room) {
    this.io.to(room.code).emit('room:state', this.getPublicRoomState(room));
  }

  clearTimers(room) {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
    if (room.countdownInterval) {
      clearInterval(room.countdownInterval);
      room.countdownInterval = null;
    }
  }

  createRoom(socket, { playerName, avatar, settings }) {
    const code = generateRoomCode(this.rooms);
    const player = {
      id: socket.id,
      name: (playerName || 'Explorer').trim().slice(0, 20),
      avatar: avatar || '🧭',
      team: 'A',
      totalScore: 0,
      hp: 6000,
      lives: 3,
      eliminated: false,
      connected: true,
    };

    const room = {
      code,
      hostId: socket.id,
      status: 'lobby',
      settings: {
        mode: settings?.mode || 'party', // 'party' | 'br-distance' | 'br-countries' | 'duels'
        mapConfig: settings?.mapConfig || {
          id: 'diverse',
          name: 'A Diverse World',
          type: 'world',
        },
        rounds: Number(settings?.rounds) || 5,
        timeLimitSec: settings?.timeLimitSec ?? 60,
        afterFirstGuessSec: settings?.afterFirstGuessSec ?? 15,
        ruleset: settings?.ruleset || 'move', // 'move' | 'nm' | 'nmpz'
        teamMode: Boolean(settings?.teamMode),
      },
      players: [player],
      chat: [
        {
          id: `sys-${Date.now()}`,
          sender: 'System',
          text: `Raum ${code} erstellt. Teile den Code oder Invite-Link!`,
          system: true,
          timestamp: Date.now(),
        },
      ],
      roundNumber: 0,
      usedLocationIds: new Set(),
      currentTarget: null,
      currentGuesses: {},
      roundStartedAt: null,
      roundEndsAt: null,
      roundTimer: null,
      countdownInterval: null,
      roundHistory: [],
    };

    this.rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    this.broadcastRoom(room);
    return room;
  }

  joinRoom(socket, { code, playerName, avatar }) {
    const normalized = (code || '').trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) {
      return { error: `Raum "${normalized}" nicht gefunden.` };
    }
    if (room.players.length >= 16) {
      return { error: 'Raum ist voll (max. 16 Spieler).' };
    }

    const existing = room.players.find((p) => p.id === socket.id);
    if (!existing) {
      const teamACount = room.players.filter((p) => p.team === 'A').length;
      const teamBCount = room.players.filter((p) => p.team === 'B').length;
      const player = {
        id: socket.id,
        name: (playerName || `Spieler ${room.players.length + 1}`).trim().slice(0, 20),
        avatar: avatar || '🌍',
        team: teamACount <= teamBCount ? 'A' : 'B',
        totalScore: 0,
        hp: 6000,
        lives: room.settings.mode === 'br-countries' ? 3 : 2,
        eliminated: room.status !== 'lobby',
        connected: true,
      };
      room.players.push(player);
      room.chat.push({
        id: `sys-${Date.now()}-${Math.random()}`,
        sender: 'System',
        text: `${player.name} ist dem Raum beigetreten.`,
        system: true,
        timestamp: Date.now(),
      });
    }

    socket.join(normalized);
    socket.data.roomCode = normalized;
    this.broadcastRoom(room);
    return { room };
  }

  updateSettings(socket, newSettings) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.id || room.status !== 'lobby') return;
    const next = {
      ...room.settings,
      ...newSettings,
    };
    if (newSettings?.rounds !== undefined) {
      const r = Math.round(Number(newSettings.rounds));
      next.rounds = Number.isFinite(r) ? Math.min(100, Math.max(1, r)) : 5;
    }
    if (newSettings?.timeLimitSec !== undefined) {
      const t = Math.round(Number(newSettings.timeLimitSec));
      next.timeLimitSec = Number.isFinite(t) ? Math.min(3600, Math.max(0, t)) : 60;
    }
    if (newSettings?.afterFirstGuessSec !== undefined) {
      const a = Math.round(Number(newSettings.afterFirstGuessSec));
      next.afterFirstGuessSec = Number.isFinite(a) ? Math.min(300, Math.max(0, a)) : 15;
    }
    room.settings = next;
    this.broadcastRoom(room);
  }

  switchTeam(socket, team) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.status !== 'lobby') return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;
    player.team = team === 'B' ? 'B' : 'A';
    this.broadcastRoom(room);
  }

  async startGame(socket) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.id) return;

    this.clearTimers(room);
    room.roundNumber = 0;
    room.usedLocationIds = new Set();
    room.roundHistory = [];

    const initialLives = room.settings.mode === 'br-countries' ? 3 : room.settings.mode === 'br-distance' ? 2 : 3;
    room.players.forEach((p) => {
      p.totalScore = 0;
      p.hp = 6000;
      p.lives = initialLives;
      p.eliminated = false;
    });

    await this.startNextRound(room);
  }

  async startNextRound(room) {
    this.clearTimers(room);
    room.roundNumber += 1;
    room.status = 'playing';
    room.currentGuesses = {};

    const target = await pickMultiplayerLocation(
      room.settings.mapConfig,
      room.usedLocationIds,
      this.mapillaryToken
    );
    room.usedLocationIds.add(target.id);
    room.currentTarget = target;
    room.roundStartedAt = Date.now();

    const limitSec = Number(room.settings.timeLimitSec) || 0;
    room.roundEndsAt = limitSec > 0 ? Date.now() + limitSec * 1000 : null;

    if (limitSec > 0) {
      room.roundTimer = setTimeout(() => {
        this.finishRound(room);
      }, limitSec * 1000);
    }

    // Send sanitized location (NO answer coordinates/country!) to clients
    this.io.to(room.code).emit('round:start', {
      roundNumber: room.roundNumber,
      totalRounds: room.settings.mode === 'party' ? room.settings.rounds : null,
      mode: room.settings.mode,
      ruleset: room.settings.ruleset,
      duelMultiplier: room.settings.mode === 'duels' ? getDuelMultiplier(room.roundNumber) : 1,
      endsAt: room.roundEndsAt,
      panorama: {
        id: target.id,
        lat: target.lat,
        lng: target.lng,
        imageUrl: target.imageUrl,
        compassAngle: target.compassAngle ?? 0,
        isPano: true,
        source: target.source === 'mapillary' || target.source === 'panoramax' ? target.source : 'streetview',
      },
    });
    this.broadcastRoom(room);
  }

  submitGuess(socket, payload) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.status !== 'playing') return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player || player.eliminated) return;
    if (room.currentGuesses[player.id]) return;

    room.currentGuesses[player.id] = {
      lat: payload?.lat ?? null,
      lng: payload?.lng ?? null,
      countryCode: payload?.countryCode || null,
      timeMs: Date.now() - (room.roundStartedAt || Date.now()),
    };

    const activePlayers = room.players.filter((p) => !p.eliminated && p.connected);
    const guessedCount = activePlayers.filter((p) => Boolean(room.currentGuesses[p.id])).length;

    // Trigger post-first-guess countdown if configured
    if (guessedCount === 1 && activePlayers.length > 1 && room.settings.afterFirstGuessSec > 0) {
      const quickEnd = Date.now() + room.settings.afterFirstGuessSec * 1000;
      if (!room.roundEndsAt || quickEnd < room.roundEndsAt) {
        this.clearTimers(room);
        room.roundEndsAt = quickEnd;
        room.roundTimer = setTimeout(() => {
          this.finishRound(room);
        }, room.settings.afterFirstGuessSec * 1000);
        this.io.to(room.code).emit('round:countdown', {
          endsAt: room.roundEndsAt,
          triggeredBy: player.name,
        });
      }
    }

    this.broadcastRoom(room);

    if (guessedCount >= activePlayers.length) {
      this.finishRound(room);
    }
  }

  finishRound(room) {
    if (room.status !== 'playing') return;
    this.clearTimers(room);
    room.status = 'round_result';

    const target = room.currentTarget;
    const mapScaleKm = boundsScaleKm(room.settings.mapConfig?.bounds);
    let evalOut;
    let matchOver = false;
    let matchWinner = null;

    if (room.settings.mode === 'duels') {
      evalOut = evaluateDuelsRound(
        room.players,
        room.currentGuesses,
        target,
        mapScaleKm,
        room.roundNumber,
        room.settings.teamMode
      );
      matchOver = evalOut.duelSummary.matchOver;
      matchWinner = evalOut.duelSummary.matchWinner;
    } else if (room.settings.mode === 'br-distance') {
      evalOut = evaluateBRDistanceRound(room.players, room.currentGuesses, target, mapScaleKm);
      matchOver = evalOut.brSummary.matchOver;
      matchWinner = evalOut.brSummary.matchWinner;
    } else if (room.settings.mode === 'br-countries') {
      evalOut = evaluateBRCountriesRound(room.players, room.currentGuesses, target);
      matchOver = evalOut.brSummary.matchOver;
      matchWinner = evalOut.brSummary.matchWinner;
    } else {
      evalOut = evaluatePartyRound(room.players, room.currentGuesses, target, mapScaleKm);
      if (room.roundNumber >= room.settings.rounds) {
        matchOver = true;
        const sorted = [...room.players].sort((a, b) => b.totalScore - a.totalScore);
        matchWinner = sorted[0]?.name || null;
      }
    }

    if (matchOver) {
      room.status = 'finished';
    }

    const roundResultPayload = {
      roundNumber: room.roundNumber,
      mode: room.settings.mode,
      target: {
        lat: target.lat,
        lng: target.lng,
        title: target.title,
        city: target.city,
        state: target.state,
        country: target.country,
        countryCode: target.countryCode,
      },
      results: evalOut.results,
      duelSummary: evalOut.duelSummary || null,
      brSummary: evalOut.brSummary || null,
      matchOver,
      matchWinner,
      leaderboard: [...room.players]
        .sort((a, b) => {
          if (room.settings.mode === 'duels') return (b.hp ?? 0) - (a.hp ?? 0);
          if (room.settings.mode.startsWith('br-')) {
            if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
            return (b.lives ?? 0) - (a.lives ?? 0);
          }
          return (b.totalScore ?? 0) - (a.totalScore ?? 0);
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
        })),
    };

    room.roundHistory.push(roundResultPayload);
    this.io.to(room.code).emit('round:result', roundResultPayload);
    this.broadcastRoom(room);
  }

  async nextRound(socket) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.id) return;
    if (room.status === 'round_result') {
      await this.startNextRound(room);
    }
  }

  returnToLobby(socket) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.id) return;
    this.clearTimers(room);
    room.status = 'lobby';
    room.roundNumber = 0;
    room.currentGuesses = {};
    room.players.forEach((p) => {
      p.totalScore = 0;
      p.hp = 6000;
      p.lives = 3;
      p.eliminated = false;
    });
    this.broadcastRoom(room);
  }

  sendChat(socket, text) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;
    const clean = String(text || '').trim().slice(0, 240);
    if (!clean) return;
    const msg = {
      id: `${Date.now()}-${Math.random()}`,
      sender: player.name,
      avatar: player.avatar,
      text: clean,
      timestamp: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 80) room.chat.shift();
    this.io.to(room.code).emit('room:chat', msg);
  }

  sendEmote(socket, emote) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;
    const allowed = ['🔥', '🎯', '😱', '👏', '💀', '🌍', '🤯', '👑'];
    const safeEmote = allowed.includes(emote) ? emote : '🌍';
    this.io.to(room.code).emit('room:emote', {
      id: `${Date.now()}-${Math.random()}`,
      playerId: player.id,
      playerName: player.name,
      emote: safeEmote,
    });
  }

  leaveRoom(socket) {
    const code = socket.data.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === socket.id);
    if (idx !== -1) {
      const [removed] = room.players.splice(idx, 1);
      room.chat.push({
        id: `sys-${Date.now()}-${Math.random()}`,
        sender: 'System',
        text: `${removed.name} hat den Raum verlassen.`,
        system: true,
        timestamp: Date.now(),
      });
    }

    socket.leave(code);
    socket.data.roomCode = null;

    if (room.players.length === 0) {
      this.clearTimers(room);
      this.rooms.delete(code);
      return;
    }

    if (room.hostId === socket.id) {
      room.hostId = room.players[0].id;
    }
    this.broadcastRoom(room);
  }
}
