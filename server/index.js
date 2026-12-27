import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import {
  reverseGeocodeNominatim,
  searchCityNominatim,
  searchMapillaryByBbox,
  searchPanoramaxByBbox,
} from './locationService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const MAPILLARY_TOKEN = process.env.MAPILLARY_TOKEN || process.env.VITE_MAPILLARY_TOKEN || '';

const app = express();
app.use(cors());
app.use(express.json());

// Health & config status
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'TerraGuess / GeoWorld API',
    hasMapillaryToken: Boolean(MAPILLARY_TOKEN),
    providers: [MAPILLARY_TOKEN ? 'mapillary' : null, 'panoramax', 'wikimedia-curated'].filter(Boolean),
  });
});

// Free Panorama search proxy (Mapillary if token present -> Panoramax)
app.get('/api/panorama/search', async (req, res) => {
  const west = parseFloat(req.query.west);
  const south = parseFloat(req.query.south);
  const east = parseFloat(req.query.east);
  const north = parseFloat(req.query.north);
  const limit = Math.min(20, parseInt(req.query.limit, 10) || 10);

  if ([west, south, east, north].some((n) => Number.isNaN(n))) {
    return res.status(400).json({ error: 'Invalid bbox parameters' });
  }

  let items = [];
  if (MAPILLARY_TOKEN) {
    items = await searchMapillaryByBbox(west, south, east, north, MAPILLARY_TOKEN, limit);
  }
  if (!items.length) {
    items = await searchPanoramaxByBbox(west, south, east, north, limit);
  }

  res.json({ items });
});

// Nominatim City Search proxy (avoids browser User-Agent restrictions)
app.get('/api/geo/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) {
    return res.json({ results: [] });
  }
  const results = await searchCityNominatim(q);
  res.json({ results });
});

// Nominatim Reverse Geocoding proxy
app.get('/api/geo/reverse', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: 'Invalid lat/lng' });
  }
  const result = await reverseGeocodeNominatim(lat, lng);
  res.json({ result });
});

// Safe image proxy for Wikimedia / Panoramax / Mapillary street-level imagery
const ALLOWED_IMAGE_HOSTS = [
  'upload.wikimedia.org',
  'api.panoramax.xyz',
  'panoramax.ign.fr',
  'panoramax.openstreetmap.fr',
  'scontent.xx.fbcdn.net',
];

app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '');
  try {
    const parsed = new URL(rawUrl);
    const allowed =
      ALLOWED_IMAGE_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`)) ||
      parsed.hostname.includes('fbcdn.net') ||
      parsed.hostname.includes('mapillary') ||
      parsed.hostname.includes('panoramax');
    if (!allowed || !['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(403).end();
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const upstream = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'TerraGuess-GeoWorld/1.0 (https://github.com/thatllight/globeguessr)',
        Accept: 'image/webp,image/jpeg,image/png,*/*',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!upstream.ok) return res.status(upstream.status).end();
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

// Serve built client in production
const clientDist = path.resolve(__dirname, '../client/dist');
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager(io, MAPILLARY_TOKEN);

io.on('connection', (socket) => {
  socket.on('room:create', (payload, cb) => {
    const room = roomManager.createRoom(socket, payload || {});
    cb?.({ ok: true, code: room.code });
  });

  socket.on('room:join', (payload, cb) => {
    const out = roomManager.joinRoom(socket, payload || {});
    if (out.error) return cb?.({ ok: false, error: out.error });
    cb?.({ ok: true, code: out.room.code });
  });

  socket.on('room:leave', () => roomManager.leaveRoom(socket));
  socket.on('room:updateSettings', (settings) => roomManager.updateSettings(socket, settings));
  socket.on('room:switchTeam', (team) => roomManager.switchTeam(socket, team));
  socket.on('room:start', () => roomManager.startGame(socket));
  socket.on('game:guess', (payload) => roomManager.submitGuess(socket, payload));
  socket.on('game:nextRound', () => roomManager.nextRound(socket));
  socket.on('room:playAgain', () => roomManager.returnToLobby(socket));
  socket.on('room:chat', (text) => roomManager.sendChat(socket, text));
  socket.on('room:emote', (emote) => roomManager.sendEmote(socket, emote));
  socket.on('disconnect', () => roomManager.leaveRoom(socket));
});

server.listen(PORT, () => {
  console.log(`[TerraGuess] Server listening on http://localhost:${PORT}`);
  console.log(
    `[TerraGuess] Panorama Providers: ${MAPILLARY_TOKEN ? 'Mapillary + ' : ''}Panoramax (free) + Curated Fallback`
  );
});
