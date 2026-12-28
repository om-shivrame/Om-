import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Module-scope Gemini client specifically configured for v1beta TTS models.
const hasGeminiKey = Boolean(
  process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
);

const audioAi = hasGeminiKey
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 48;

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ttsEnabled: Boolean(audioAi),
    rooms: rooms.size,
  });
});

app.post('/api/tts', async (req, res) => {
  if (!audioAi) {
    res.status(503).json({
      error: 'Server TTS unavailable: GEMINI_API_KEY is not configured.',
    });
    return;
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const style =
    typeof req.body?.style === 'string'
      ? req.body.style.trim().slice(0, 120)
      : 'Warm, natural everyday Marathi street vendor speaking with lively emotion';
  const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Puck';
  const voice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Puck';

  if (!text || text.length > 260) {
    res.status(400).json({ error: 'Text must be between 1 and 260 characters.' });
    return;
  }

  const cacheKey = `${voice}::${style}::${text}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'mr-IN',
            voice,
          },
        ],
      },
      store: false,
    });

    const audioData = interaction.output_audio?.data;
    if (!audioData) {
      res.status(502).json({ error: 'TTS model returned no audio output.' });
      return;
    }

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, audioData);

    res.json({ audioBase64: audioData, mimeType: 'audio/wav', cached: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS generation failed.';
    res.status(502).json({ error: message });
  }
});

// ---- Real-Time Multiplayer Room Management ----
type VehicleType = 'walk' | 'bike' | 'car' | 'auto' | 'sports' | 'police';
type WeaponId =
  | 'fists'
  | 'baton'
  | 'pistol'
  | 'deagle'
  | 'uzi'
  | 'smg'
  | 'shotgun'
  | 'ak47'
  | 'm4a1'
  | 'scar'
  | 'sniper'
  | 'lmg';

const WEAPON_DAMAGE: Record<WeaponId, { dmg: number; cdMs: number; label: string }> = {
  fists: { dmg: 22, cdMs: 280, label: 'Fists' },
  baton: { dmg: 35, cdMs: 260, label: 'Baton' },
  pistol: { dmg: 26, cdMs: 220, label: '9mm Pistol' },
  deagle: { dmg: 48, cdMs: 360, label: 'Desert Eagle' },
  uzi: { dmg: 18, cdMs: 75, label: 'Micro Uzi' },
  smg: { dmg: 21, cdMs: 90, label: 'MP5 SMG' },
  shotgun: { dmg: 65, cdMs: 500, label: 'Shotgun' },
  ak47: { dmg: 34, cdMs: 115, label: 'AK-47' },
  m4a1: { dmg: 31, cdMs: 100, label: 'M4A1' },
  scar: { dmg: 37, cdMs: 130, label: 'SCAR-L' },
  sniper: { dmg: 92, cdMs: 750, label: 'AWM Sniper' },
  lmg: { dmg: 28, cdMs: 85, label: 'M249 LMG' },
};

const VALID_WEAPONS = new Set<string>(Object.keys(WEAPON_DAMAGE));

interface PlayerRecord {
  id: string;
  name: string;
  room: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  vehicle: VehicleType;
  weapon: WeaponId;
  hp: number;
  isDead: boolean;
  kills: number;
  deaths: number;
  lastShotAt: number;
  shirtAccent: string;
  placeName: string;
  lastUpdated: number;
}

interface ChatRecord {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  marathi?: string;
  timestamp: number;
  isSystem?: boolean;
}

interface MatchState {
  active: boolean;
  roundNumber: number;
  targetKills: 5 | 10;
  winnerId: string | null;
  winnerName: string | null;
}

interface RoomState {
  players: Map<string, { player: PlayerRecord; socket: WebSocket }>;
  activeEventId: string;
  chatHistory: ChatRecord[];
  match: MatchState;
}

const rooms = new Map<string, RoomState>();

function buildScoreboard(room: RoomState) {
  return Array.from(room.players.values())
    .map(({ player }) => ({
      id: player.id,
      name: player.name,
      kills: player.kills,
      deaths: player.deaths,
      weapon: player.weapon,
      hp: player.hp,
      isDead: player.isDead,
    }))
    .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
}

function matchPayload(room: RoomState) {
  return {
    active: room.match.active,
    roundNumber: room.match.roundNumber,
    targetKills: room.match.targetKills,
    winnerId: room.match.winnerId,
    winnerName: room.match.winnerName,
    scoreboard: buildScoreboard(room),
  };
}

function pushSystemChat(room: RoomState, text: string) {
  const sysMsg: ChatRecord = {
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId: 'system',
    playerName: 'Jalgaon PvP',
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chatHistory.push(sysMsg);
  if (room.chatHistory.length > 40) room.chatHistory.shift();
  broadcast(room, { type: 'chat:message', message: sysMsg });
}

function sanitizeRoomCode(raw: unknown): string {
  const cleaned = String(raw || 'JALGAON-MAIN')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 18);
  return cleaned || 'JALGAON-MAIN';
}

function sanitizeName(raw: unknown): string {
  const cleaned = String(raw || 'Jalgaon Traveler')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 22);
  return cleaned || 'Jalgaon Traveler';
}

function clampCoord(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(-460, Math.min(460, num));
}

function getOrCreateRoom(roomCode: string): RoomState {
  let room = rooms.get(roomCode);
  if (!room) {
    room = {
      players: new Map(),
      activeEventId: 'ganesh_chaturthi',
      chatHistory: [],
      match: {
        active: false,
        roundNumber: 1,
        targetKills: 5,
        winnerId: null,
        winnerName: null,
      },
    };
    rooms.set(roomCode, room);
  }
  return room;
}

function broadcast(room: RoomState, payload: unknown, excludeId?: string) {
  const serialized = JSON.stringify(payload);
  for (const [id, entry] of room.players) {
    if (excludeId && id === excludeId) continue;
    if (entry.socket.readyState === WebSocket.OPEN) {
      entry.socket.send(serialized);
    }
  }
}

app.get('/api/rooms', (_req, res) => {
  const list = Array.from(rooms.entries()).map(([code, r]) => ({
    code,
    players: r.players.size,
    activeEventId: r.activeEventId,
  }));
  res.json({ rooms: list });
});

async function startServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    let joinedId: string | null = null;
    let joinedRoomCode: string | null = null;

    const cleanupPlayer = () => {
      if (!joinedId || !joinedRoomCode) return;
      const room = rooms.get(joinedRoomCode);
      if (room && room.players.has(joinedId)) {
        const departing = room.players.get(joinedId)?.player;
        room.players.delete(joinedId);
        broadcast(room, { type: 'player:left', id: joinedId });
        if (departing) {
          const sysMsg: ChatRecord = {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            playerId: 'system',
            playerName: 'Jalgaon Live',
            text: `${departing.name} left the city.`,
            timestamp: Date.now(),
            isSystem: true,
          };
          room.chatHistory.push(sysMsg);
          if (room.chatHistory.length > 40) room.chatHistory.shift();
          broadcast(room, { type: 'chat:message', message: sysMsg });
        }
        if (room.players.size === 0 && joinedRoomCode !== 'JALGAON-MAIN') {
          rooms.delete(joinedRoomCode);
        }
      }
      joinedId = null;
      joinedRoomCode = null;
    };

    socket.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'join') {
        if (joinedId) cleanupPlayer();

        const roomCode = sanitizeRoomCode(msg.room);
        const room = getOrCreateRoom(roomCode);
        const id =
          typeof msg.id === 'string' && msg.id.length > 3 && msg.id.length < 48
            ? msg.id
            : `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const player: PlayerRecord = {
          id,
          name: sanitizeName(msg.name),
          room: roomCode,
          x: clampCoord(msg.x, 0),
          y: 0,
          z: clampCoord(msg.z, -210),
          rotY: Number.isFinite(Number(msg.rotY)) ? Number(msg.rotY) : 0,
          speed: 0,
          vehicle: ['walk', 'bike', 'car', 'auto', 'sports', 'police'].includes(String(msg.vehicle))
            ? (String(msg.vehicle) as VehicleType)
            : 'walk',
          weapon: VALID_WEAPONS.has(String(msg.weapon)) ? (String(msg.weapon) as WeaponId) : 'fists',
          hp: 100,
          isDead: false,
          kills: 0,
          deaths: 0,
          lastShotAt: 0,
          shirtAccent: typeof msg.shirtAccent === 'string' ? msg.shirtAccent.slice(0, 16) : '#f8fafc',
          placeName: typeof msg.placeName === 'string' ? msg.placeName.slice(0, 60) : 'Jalgaon Junction',
          lastUpdated: Date.now(),
        };

        joinedId = id;
        joinedRoomCode = roomCode;
        room.players.set(id, { player, socket });

        const existingPlayers = Array.from(room.players.values())
          .map((e) => e.player)
          .filter((p) => p.id !== id);

        socket.send(
          JSON.stringify({
            type: 'room:state',
            room: roomCode,
            selfId: id,
            players: existingPlayers,
            activeEventId: room.activeEventId,
            chatHistory: room.chatHistory.slice(-20),
            match: matchPayload(room),
          })
        );

        broadcast(room, { type: 'player:joined', player }, id);
        broadcast(room, { type: 'match:state', match: matchPayload(room) });

        const sysMsg: ChatRecord = {
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          playerId: 'system',
          playerName: 'Jalgaon Live',
          text: `${player.name} arrived in Jalgaon.`,
          timestamp: Date.now(),
          isSystem: true,
        };
        room.chatHistory.push(sysMsg);
        if (room.chatHistory.length > 40) room.chatHistory.shift();
        broadcast(room, { type: 'chat:message', message: sysMsg });
        return;
      }

      if (!joinedId || !joinedRoomCode) return;
      const room = rooms.get(joinedRoomCode);
      const entry = room?.players.get(joinedId);
      if (!room || !entry) return;

      if (type === 'move') {
        entry.player.x = clampCoord(msg.x, entry.player.x);
        entry.player.z = clampCoord(msg.z, entry.player.z);
        entry.player.rotY = Number.isFinite(Number(msg.rotY))
          ? Number(msg.rotY)
          : entry.player.rotY;
        entry.player.speed = Math.max(0, Math.min(140, Number(msg.speed) || 0));
        if (['walk', 'bike', 'car', 'auto', 'sports', 'police'].includes(String(msg.vehicle))) {
          entry.player.vehicle = String(msg.vehicle) as VehicleType;
        }
        if (VALID_WEAPONS.has(String(msg.weapon))) {
          entry.player.weapon = String(msg.weapon) as WeaponId;
        }
        if (typeof msg.placeName === 'string') {
          entry.player.placeName = msg.placeName.slice(0, 60);
        }
        entry.player.lastUpdated = Date.now();
        broadcast(room, { type: 'player:updated', player: entry.player }, joinedId);
        return;
      }

      if (type === 'weapon') {
        const w = String(msg.weapon || 'fists');
        if (VALID_WEAPONS.has(w)) {
          entry.player.weapon = w as WeaponId;
          broadcast(room, { type: 'player:updated', player: entry.player }, joinedId);
        }
        return;
      }

      if (type === 'match:start') {
        const targetKills: 5 | 10 = Number(msg.targetKills) === 10 ? 10 : 5;
        room.match.active = true;
        room.match.targetKills = targetKills;
        room.match.winnerId = null;
        room.match.winnerName = null;
        room.match.roundNumber = (room.match.roundNumber || 0) + 1;
        for (const pEntry of room.players.values()) {
          pEntry.player.kills = 0;
          pEntry.player.deaths = 0;
          pEntry.player.hp = 100;
          pEntry.player.isDead = false;
        }
        const mPayload = matchPayload(room);
        broadcast(room, { type: 'match:state', match: mPayload });
        broadcast(room, { type: 'pvp:revive_all' });
        pushSystemChat(
          room,
          `Round ${room.match.roundNumber} started by ${entry.player.name}! First to ${targetKills} kills wins!`
        );
        return;
      }

      if (type === 'revive') {
        if (entry.player.isDead) {
          entry.player.isDead = false;
          entry.player.hp = 100;
          broadcast(room, { type: 'pvp:revive', id: entry.player.id });
          broadcast(room, { type: 'match:state', match: matchPayload(room) });
        }
        return;
      }

      if (type === 'shoot') {
        if (entry.player.isDead) return;
        const wKey = VALID_WEAPONS.has(String(msg.weapon))
          ? (String(msg.weapon) as WeaponId)
          : entry.player.weapon;
        const wSpec = WEAPON_DAMAGE[wKey];
        const now = Date.now();
        if (now - entry.player.lastShotAt < Math.max(45, wSpec.cdMs * 0.7)) return;
        entry.player.lastShotAt = now;

        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const hitX = clampCoord(msg.hitX, entry.player.x);
        const hitZ = clampCoord(msg.hitZ, entry.player.z);

        // Broadcast shot tracer visually to everyone else
        broadcast(
          room,
          {
            type: 'pvp:tracer',
            shooterId: entry.player.id,
            x1: entry.player.x,
            z1: entry.player.z,
            x2: hitX,
            z2: hitZ,
            weapon: wKey,
          },
          entry.player.id
        );

        if (!targetId || targetId === entry.player.id) return;
        const targetEntry = room.players.get(targetId);
        if (!targetEntry || targetEntry.player.isDead) return;

        // Server-authoritative damage calculation
        const dmg = wSpec.dmg;
        targetEntry.player.hp = Math.max(0, targetEntry.player.hp - dmg);

        broadcast(room, {
          type: 'pvp:hit',
          shooterId: entry.player.id,
          shooterName: entry.player.name,
          targetId: targetEntry.player.id,
          targetName: targetEntry.player.name,
          weapon: wKey,
          damage: dmg,
          hp: targetEntry.player.hp,
        });

        if (targetEntry.player.hp <= 0) {
          targetEntry.player.isDead = true;
          targetEntry.player.deaths += 1;
          entry.player.kills += 1;

          broadcast(room, {
            type: 'pvp:kill',
            killerId: entry.player.id,
            killerName: entry.player.name,
            victimId: targetEntry.player.id,
            victimName: targetEntry.player.name,
            weapon: wKey,
            killerKills: entry.player.kills,
            targetKills: room.match.targetKills,
          });

          pushSystemChat(
            room,
            `${entry.player.name} eliminated ${targetEntry.player.name} with ${wSpec.label} (${entry.player.kills}/${room.match.targetKills})`
          );

          // Check win condition if a 5-kill or 10-kill round is active
          if (room.match.active && entry.player.kills >= room.match.targetKills) {
            room.match.active = false;
            room.match.winnerId = entry.player.id;
            room.match.winnerName = entry.player.name;
            const mPayload = matchPayload(room);
            broadcast(room, { type: 'match:winner', match: mPayload });
            broadcast(room, { type: 'match:state', match: mPayload });
            pushSystemChat(
              room,
              `🏆 ${entry.player.name} won Round ${room.match.roundNumber} (${entry.player.kills}/${room.match.targetKills} kills)!`
            );
          } else {
            broadcast(room, { type: 'match:state', match: matchPayload(room) });
          }

          // Server-scheduled automatic revive after 4 seconds (idempotent)
          const victimIdRef = targetEntry.player.id;
          const roomRef = room;
          setTimeout(() => {
            const v = roomRef.players.get(victimIdRef);
            if (v && v.player.isDead) {
              v.player.isDead = false;
              v.player.hp = 100;
              broadcast(roomRef, { type: 'pvp:revive', id: victimIdRef });
              broadcast(roomRef, { type: 'match:state', match: matchPayload(roomRef) });
            }
          }, 4000);
        }
        return;
      }

      if (type === 'chat') {
        const text = String(msg.text || '').replace(/[<>]/g, '').trim().slice(0, 200);
        const marathi =
          typeof msg.marathi === 'string'
            ? msg.marathi.replace(/[<>]/g, '').trim().slice(0, 200)
            : undefined;
        if (!text && !marathi) return;
        const message: ChatRecord = {
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          playerId: joinedId,
          playerName: entry.player.name,
          text: text || marathi || '',
          marathi,
          timestamp: Date.now(),
        };
        room.chatHistory.push(message);
        if (room.chatHistory.length > 40) room.chatHistory.shift();
        broadcast(room, { type: 'chat:message', message });
        return;
      }

      if (type === 'event') {
        const eventId = String(msg.eventId || '').slice(0, 40);
        if (!eventId) return;
        room.activeEventId = eventId;
        broadcast(room, {
          type: 'event:changed',
          eventId,
          by: entry.player.name,
        });
      }
    });

    socket.on('close', cleanupPlayer);
    socket.on('error', cleanupPlayer);
  });

  // Periodic stale client cleanup
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      for (const [id, entry] of room.players.entries()) {
        if (entry.socket.readyState !== WebSocket.OPEN || now - entry.player.lastUpdated > 120_000) {
          room.players.delete(id);
          broadcast(room, { type: 'player:left', id });
        }
      }
      if (room.players.size === 0 && code !== 'JALGAON-MAIN') {
        rooms.delete(code);
      }
    }
  }, 30_000);

  // Serve Vite middlewares in dev, built static files in production
  const distPath = path.resolve(__dirname, 'dist');
  if (!isProduction || !fs.existsSync(distPath)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Jalgaon Live server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
