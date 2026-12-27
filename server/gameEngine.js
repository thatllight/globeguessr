/**
 * TerraGuess / GeoWorld — Core Scoring & Multiplayer Game Engine
 */

const EARTH_RADIUS_KM = 6371.0088;

/**
 * Compute great-circle Haversine distance in kilometers.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Exponential GeoGuessr-style score (0 - 5000) scaled to map diagonal.
 */
export function calculateScore(distanceKm, mapScaleKm = 14916.862) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 0;
  const perfectThresholdKm = Math.min(0.15, Math.max(0.02, mapScaleKm * 0.00005));
  if (distanceKm <= perfectThresholdKm) return 5000;
  const scale = Math.max(mapScaleKm, 1.5);
  const raw = 5000 * Math.exp((-10 * distanceKm) / scale);
  return Math.max(0, Math.min(5000, Math.round(raw)));
}

/**
 * Compute bounding box diagonal in km for map scale calibration.
 */
export function boundsScaleKm(bounds) {
  if (!bounds || bounds.length !== 4) return 14916.862;
  const [south, west, north, east] = bounds;
  const diag = haversineKm(south, west, north, east);
  return Math.max(diag, 2);
}

/**
 * Duels damage multiplier: x1.0 rounds 1-4, then x1.5, x2.0, x2.5, ... from round 5 onward.
 */
export function getDuelMultiplier(roundNumber) {
  if (roundNumber < 5) return 1.0;
  return Number((1.0 + (roundNumber - 4) * 0.5).toFixed(1));
}

/**
 * Evaluate a single round for Party / Live Challenge (total score).
 */
export function evaluatePartyRound(players, guesses, target, mapScaleKm) {
  const results = players.map((p) => {
    const g = guesses[p.id];
    if (!g || g.lat == null || g.lng == null) {
      return {
        playerId: p.id,
        name: p.name,
        team: p.team,
        guess: null,
        distanceKm: null,
        score: 0,
        timeMs: g?.timeMs ?? null,
      };
    }
    const distanceKm = haversineKm(g.lat, g.lng, target.lat, target.lng);
    const score = calculateScore(distanceKm, mapScaleKm);
    p.totalScore = (p.totalScore || 0) + score;
    return {
      playerId: p.id,
      name: p.name,
      team: p.team,
      guess: { lat: g.lat, lng: g.lng },
      distanceKm: Number(distanceKm.toFixed(3)),
      score,
      timeMs: g.timeMs ?? null,
    };
  });

  results.sort((a, b) => b.score - a.score);
  return { results };
}

/**
 * Evaluate a Duels round (1v1 or Team Duels, starting at 6,000 HP).
 */
export function evaluateDuelsRound(players, guesses, target, mapScaleKm, roundNumber, isTeamMode) {
  const multiplier = getDuelMultiplier(roundNumber);
  const playerResults = players.map((p) => {
    const g = guesses[p.id];
    if (!g || g.lat == null || g.lng == null) {
      return {
        playerId: p.id,
        name: p.name,
        team: p.team,
        guess: null,
        distanceKm: null,
        score: 0,
        timeMs: g?.timeMs ?? null,
      };
    }
    const distanceKm = haversineKm(g.lat, g.lng, target.lat, target.lng);
    const score = calculateScore(distanceKm, mapScaleKm);
    p.totalScore = (p.totalScore || 0) + score;
    return {
      playerId: p.id,
      name: p.name,
      team: p.team,
      guess: { lat: g.lat, lng: g.lng },
      distanceKm: Number(distanceKm.toFixed(3)),
      score,
      timeMs: g.timeMs ?? null,
    };
  });

  let duelSummary = {
    multiplier,
    damage: 0,
    winnerSide: null,
    loserSide: null,
    hpAfter: {},
    matchOver: false,
    matchWinner: null,
  };

  if (isTeamMode) {
    const teamAScores = playerResults.filter((r) => r.team === 'A').map((r) => r.score);
    const teamBScores = playerResults.filter((r) => r.team === 'B').map((r) => r.score);
    const bestA = teamAScores.length ? Math.max(...teamAScores) : 0;
    const bestB = teamBScores.length ? Math.max(...teamBScores) : 0;
    const diff = Math.abs(bestA - bestB);
    const damage = Math.round(diff * multiplier);

    const teamAPlayers = players.filter((p) => p.team === 'A');
    const teamBPlayers = players.filter((p) => p.team === 'B');
    let hpA = teamAPlayers[0]?.hp ?? 6000;
    let hpB = teamBPlayers[0]?.hp ?? 6000;

    if (bestA > bestB) {
      hpB = Math.max(0, hpB - damage);
      duelSummary.winnerSide = 'Team A';
      duelSummary.loserSide = 'Team B';
      duelSummary.damage = damage;
    } else if (bestB > bestA) {
      hpA = Math.max(0, hpA - damage);
      duelSummary.winnerSide = 'Team B';
      duelSummary.loserSide = 'Team A';
      duelSummary.damage = damage;
    }

    teamAPlayers.forEach((p) => (p.hp = hpA));
    teamBPlayers.forEach((p) => (p.hp = hpB));
    duelSummary.hpAfter = { A: hpA, B: hpB };

    if (hpA <= 0 || hpB <= 0) {
      duelSummary.matchOver = true;
      duelSummary.matchWinner = hpA > hpB ? 'Team A' : 'Team B';
    }
  } else {
    // 1v1 or FFA Duels: highest scorer deals damage to everyone else
    const sorted = [...playerResults].sort((a, b) => b.score - a.score);
    const topScore = sorted[0]?.score ?? 0;
    const secondScore = sorted[1]?.score ?? 0;

    if (sorted.length >= 2) {
      duelSummary.winnerSide = sorted[0].name;
      duelSummary.damage = Math.round((topScore - secondScore) * multiplier);
      for (const r of sorted.slice(1)) {
        const player = players.find((p) => p.id === r.playerId);
        if (player && !player.eliminated) {
          const dmg = Math.round((topScore - r.score) * multiplier);
          player.hp = Math.max(0, (player.hp ?? 6000) - dmg);
          if (player.hp <= 0) player.eliminated = true;
          duelSummary.loserSide = player.name;
        }
      }
    }

    const alive = players.filter((p) => (p.hp ?? 6000) > 0);
    players.forEach((p) => {
      duelSummary.hpAfter[p.id] = p.hp ?? 6000;
    });
    if (alive.length <= 1 && players.length >= 2) {
      duelSummary.matchOver = true;
      duelSummary.matchWinner = alive[0]?.name || sorted[0]?.name || null;
    }
  }

  return { results: playerResults, duelSummary };
}

/**
 * Evaluate a Battle Royale Distance round.
 * Furthest active player loses a life (eliminated at 0 lives).
 */
export function evaluateBRDistanceRound(players, guesses, target, mapScaleKm) {
  const active = players.filter((p) => !p.eliminated);
  const results = players.map((p) => {
    const g = guesses[p.id];
    if (p.eliminated) {
      return {
        playerId: p.id,
        name: p.name,
        guess: null,
        distanceKm: null,
        score: 0,
        eliminated: true,
        lives: 0,
      };
    }
    if (!g || g.lat == null || g.lng == null) {
      return {
        playerId: p.id,
        name: p.name,
        guess: null,
        distanceKm: 99999,
        score: 0,
        eliminated: false,
        lives: p.lives,
      };
    }
    const distanceKm = haversineKm(g.lat, g.lng, target.lat, target.lng);
    const score = calculateScore(distanceKm, mapScaleKm);
    p.totalScore = (p.totalScore || 0) + score;
    return {
      playerId: p.id,
      name: p.name,
      guess: { lat: g.lat, lng: g.lng },
      distanceKm: Number(distanceKm.toFixed(3)),
      score,
      eliminated: false,
      lives: p.lives,
    };
  });

  const activeResults = results
    .filter((r) => !r.eliminated)
    .sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));

  const eliminatedThisRound = [];
  if (activeResults.length >= 2) {
    const furthest = activeResults[activeResults.length - 1];
    const targetPlayer = players.find((p) => p.id === furthest.playerId);
    if (targetPlayer) {
      targetPlayer.lives = Math.max(0, (targetPlayer.lives ?? 1) - 1);
      furthest.lives = targetPlayer.lives;
      if (targetPlayer.lives <= 0) {
        targetPlayer.eliminated = true;
        furthest.eliminated = true;
        eliminatedThisRound.push(targetPlayer.name);
      }
    }
  }

  const remaining = players.filter((p) => !p.eliminated);
  const matchOver = remaining.length <= 1 && active.length >= 2;
  const matchWinner = matchOver ? remaining[0]?.name || activeResults[0]?.name : null;

  return {
    results,
    brSummary: {
      variant: 'distance',
      eliminatedThisRound,
      remainingCount: remaining.length,
      matchOver,
      matchWinner,
    },
  };
}

/**
 * Evaluate a Battle Royale Countries round.
 * Players who guessed the wrong country (or didn't guess) lose 1 life.
 */
export function evaluateBRCountriesRound(players, guesses, target) {
  const targetCode = (target.countryCode || '').toUpperCase();
  const eliminatedThisRound = [];

  const results = players.map((p) => {
    if (p.eliminated) {
      return {
        playerId: p.id,
        name: p.name,
        countryCode: null,
        correct: false,
        eliminated: true,
        lives: 0,
        score: 0,
      };
    }
    const g = guesses[p.id];
    const guessedCode = (g?.countryCode || '').toUpperCase();
    const correct = Boolean(guessedCode && guessedCode === targetCode);

    if (correct) {
      p.totalScore = (p.totalScore || 0) + 1000;
    } else {
      p.lives = Math.max(0, (p.lives ?? 3) - 1);
      if (p.lives <= 0) {
        p.eliminated = true;
        eliminatedThisRound.push(p.name);
      }
    }

    return {
      playerId: p.id,
      name: p.name,
      countryCode: guessedCode || null,
      guess: g?.lat != null && g?.lng != null ? { lat: g.lat, lng: g.lng } : null,
      correct,
      eliminated: p.eliminated,
      lives: p.lives,
      score: correct ? 1000 : 0,
    };
  });

  const remaining = players.filter((p) => !p.eliminated);
  const matchOver = remaining.length <= 1 && players.length >= 2;
  const matchWinner = matchOver
    ? remaining[0]?.name || results.find((r) => r.correct)?.name || null
    : null;

  return {
    results,
    brSummary: {
      variant: 'countries',
      targetCountryCode: targetCode,
      targetCountry: target.country,
      eliminatedThisRound,
      remainingCount: remaining.length,
      matchOver,
      matchWinner,
    },
  };
}
