import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { nextBotAction } from '../src/engine/bots/chooseAction.ts';
import type { BotLevel } from '../src/engine/bots/chooseAction.ts';
import { reduce } from '../src/engine/reduce.ts';
import { createRng } from '../src/engine/rng.ts';
import { createGame } from '../src/engine/setup.ts';
import type { Action, GameEvent, GameState, HouseRules, PlayerId, Rng } from '../src/engine/types.ts';
import { DEFAULT_HOUSE_RULES } from '../src/engine/types.ts';
import { DESI_TOKENS } from '../src/data/boardData.ts';
import type {
  Ack,
  AddBotPayload,
  ClientToServerEvents,
  CreatePayload,
  JoinPayload,
  LobbySnapshot,
  RoomSnapshot,
  ServerToClientEvents,
} from '../src/net/protocol.ts';

// ---- Crash safety net: one bad event must never kill the server ----
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err));
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));

const PORT = Number(process.env.PORT ?? 3001);
const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const TAKEOVER_MS = 120_000;
const ROOM_TTL_MS = 10 * 60_000;

const allowedOrigins = [
  'http://localhost:5173',
  'https://monopoly-ochre-rho.vercel.app',
  process.env.CLIENT_URL?.replace(/\/+$/, ''),
].filter((url): url is string => Boolean(url));

interface ServerPlayer {
  id: string;
  name: string;
  tokenId: string;
  color: string;
  isBot: boolean;
  level: BotLevel;
  connected: boolean;
  socketId: string | null;
}

interface Room {
  code: string;
  hostId: string;
  players: ServerPlayer[];
  started: boolean;
  houseRules: HouseRules;
  state: GameState | null;
  rng: Rng;
  events: GameEvent[];
  createdAt: number;
  lastActivity: number;
  botTimer: NodeJS.Timeout | null;
  auctionTimer: NodeJS.Timeout | null;
  seq: number;
  version: number;
}

const rooms = new Map<string, Room>();
const takeoverTimers = new Map<string, NodeJS.Timeout>();
let playerSeq = 0;

function newCode(): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
}

function lobbyOf(room: Room): LobbySnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    started: room.started,
    houseRules: room.houseRules,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      tokenId: p.tokenId,
      color: p.color,
      isBot: p.isBot,
      level: p.level,
      connected: p.connected,
      isHost: p.id === room.hostId,
    })),
  };
}

function snapshot(room: Room): RoomSnapshot {
  return { lobby: lobbyOf(room), state: room.state, events: room.events, version: room.version };
}

function broadcast(room: Room): void {
  room.lastActivity = Date.now();
  io.to(room.code).emit('room:snapshot', snapshot(room));
}

function cleanupRoom(room: Room): void {
  if (room.botTimer) clearTimeout(room.botTimer);
  if (room.auctionTimer) clearTimeout(room.auctionTimer);
  for (const p of room.players) {
    const key = `${room.code}:${p.id}`;
    const timer = takeoverTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      takeoverTimers.delete(key);
    }
  }
  rooms.delete(room.code);
}

function reassignHost(room: Room): void {
  if (room.players.some((p) => p.id === room.hostId && p.connected)) return;
  const next =
    room.players.find((p) => p.connected && !p.isBot) ??
    room.players.find((p) => p.connected) ??
    room.players[0];
  if (next) room.hostId = next.id;
}

function syncBotFlags(room: Room): void {
  if (!room.state) return;
  for (const sp of room.players) {
    const gp = room.state.players.find((p) => p.id === sp.id);
    if (gp) gp.isBot = sp.isBot;
  }
}

function applyAction(room: Room, action: Action): boolean {
  if (!room.state) return false;
  const result = reduce(room.state, action, room.rng);
  if (result.error) return false;
  room.state = result.state;
  room.events = result.events;
  room.version += 1;
  syncBotFlags(room);
  broadcast(room);
  scheduleBots(room);
  scheduleAuctionTimer(room);
  return true;
}

function scheduleAuctionTimer(room: Room): void {
  if (room.auctionTimer) {
    clearTimeout(room.auctionTimer);
    room.auctionTimer = null;
  }
  if (!room.state || room.state.phase.kind !== 'AUCTION') return;
  const secs = room.state.houseRules.auctionTimerSec;
  if (secs <= 0) return;
  room.auctionTimer = setTimeout(() => {
    try {
      if (room.state?.phase.kind === 'AUCTION') applyAction(room, { type: 'END_AUCTION', playerId: 'SERVER' });
    } catch (err) {
      console.error('Auction timer error:', err);
    }
  }, secs * 1000);
}

function scheduleBots(room: Room): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (!room.state || !room.started) return;
  const botIds = new Set(room.players.filter((p) => p.isBot).map((p) => p.id));
  const levelOf = (id: PlayerId): BotLevel => room.players.find((p) => p.id === id)?.level ?? 'BALANCED';
  const action = nextBotAction(room.state, botIds, levelOf, room.rng);
  if (!action) return;
  room.botTimer = setTimeout(() => {
    try {
      applyAction(room, action);
    } catch (err) {
      console.error('Bot action error:', err);
    }
  }, 650);
}

function startGame(room: Room): string | null {
  if (room.players.length < 2) return 'Need at least 2 players';
  const { state, events } = createGame(
    {
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        tokenId: p.tokenId,
        color: p.color,
        isBot: p.isBot,
      })),
      houseRules: room.houseRules,
    },
    room.rng,
  );
  room.state = state;
  room.events = events;
  room.version += 1;
  room.started = true;
  broadcast(room);
  scheduleBots(room);
  return null;
}

function nextPlayerId(prefix: string): string {
  playerSeq += 1;
  return `${prefix}-${playerSeq}`;
}

const httpServer = createServer((req, res) => {
  if (req.url === '/' || req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Desi Dhandha server OK');
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  // FIX: guarantee every event has an ack callback, even if the client didn't send one.
  // Without this, calling ack(...) on a missing callback throws and crashes the server.
  socket.use((packet, next) => {
    if (typeof packet[packet.length - 1] !== 'function') packet.push(() => {});
    next();
  });

  const data = socket.data as { code?: string; playerId?: string };

  const roomOf = (): Room | undefined => (data.code ? rooms.get(data.code) : undefined);
  const meOf = (room: Room): ServerPlayer | undefined => room.players.find((p) => p.id === data.playerId);

  const fail = (ack: (res: Ack) => void, error: string) => ack({ ok: false, error });

  socket.on('room:create', (payload: CreatePayload, ack) => {
    const name = String(payload?.name ?? '').trim().slice(0, 20) || 'Player';
    const code = newCode();
    const room: Room = {
      code,
      hostId: '',
      players: [],
      started: false,
      houseRules: { ...DEFAULT_HOUSE_RULES },
      state: null,
      rng: createRng((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0),
      events: [],
      createdAt: Date.now(),
      lastActivity: Date.now(),
      botTimer: null,
      auctionTimer: null,
      seq: 0,
      version: 0,
    };
    const player: ServerPlayer = {
      id: nextPlayerId('p'),
      name,
      tokenId: String(payload?.tokenId ?? DESI_TOKENS[0].id),
      color: String(payload?.color ?? '#f2c14e'),
      isBot: false,
      level: 'BALANCED',
      connected: true,
      socketId: socket.id,
    };
    room.players.push(player);
    room.hostId = player.id;
    rooms.set(code, room);
    data.code = code;
    data.playerId = player.id;
    void socket.join(code);
    ack({ ok: true, code, playerId: player.id });
    broadcast(room);
  });

  socket.on('room:join', (payload: JoinPayload, ack) => {
    const code = String(payload?.code ?? '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return fail(ack, 'Room not found');
    if (room.players.length >= 6 && !room.players.some((p) => !p.connected)) return fail(ack, 'Room is full');

    const name = String(payload?.name ?? '').trim().slice(0, 20) || 'Player';
    const existing = room.players.find((p) => !p.isBot && p.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      existing.socketId = socket.id;
      existing.connected = true;
      if (existing.isBot) existing.isBot = false;
      const key = `${room.code}:${existing.id}`;
      const timer = takeoverTimers.get(key);
      if (timer) {
        clearTimeout(timer);
        takeoverTimers.delete(key);
      }
      data.code = code;
      data.playerId = existing.id;
      void socket.join(code);
      syncBotFlags(room);
      ack({ ok: true, code, playerId: existing.id });
      broadcast(room);
      scheduleBots(room);
      return;
    }

    if (room.started) return fail(ack, 'Game already started');
    if (room.players.length >= 6) return fail(ack, 'Room is full');

    const player: ServerPlayer = {
      id: nextPlayerId('p'),
      name,
      tokenId: String(payload?.tokenId ?? DESI_TOKENS[room.players.length % DESI_TOKENS.length].id),
      color: String(payload?.color ?? '#4ade80'),
      isBot: false,
      level: 'BALANCED',
      connected: true,
      socketId: socket.id,
    };
    room.players.push(player);
    data.code = code;
    data.playerId = player.id;
    void socket.join(code);
    ack({ ok: true, code, playerId: player.id });
    broadcast(room);
  });

  socket.on('lobby:addBot', (payload: AddBotPayload, ack) => {
    const room = roomOf();
    const me = room ? meOf(room) : undefined;
    if (!room || !me) return fail(ack, 'Not in a room');
    if (room.hostId !== me.id) return fail(ack, 'Only the host can add bots');
    if (room.started) return fail(ack, 'Game already started');
    if (room.players.length >= 6) return fail(ack, 'Room is full');
    const used = new Set(room.players.map((p) => p.tokenId));
    const token = String(payload?.tokenId ?? DESI_TOKENS.find((t) => !used.has(t.id))?.id ?? DESI_TOKENS[0].id);
    const colors = ['#4ade80', '#60a5fa', '#f472b6', '#fb923c', '#a78bfa'];
    room.players.push({
      id: nextPlayerId('bot'),
      name: String(payload?.name ?? `Bot ${room.players.length}`).slice(0, 20),
      tokenId: token,
      color: String(payload?.color ?? colors[room.players.length % colors.length]),
      isBot: true,
      level: (payload?.level ?? 'BALANCED') as BotLevel,
      connected: true,
      socketId: null,
    });
    ack({ ok: true });
    broadcast(room);
  });

  socket.on('lobby:removePlayer', (payload: { playerId: string }, ack) => {
    const room = roomOf();
    const me = room ? meOf(room) : undefined;
    if (!room || !me) return fail(ack, 'Not in a room');
    if (room.hostId !== me.id) return fail(ack, 'Only the host can remove players');
    if (room.started) return fail(ack, 'Game already started');
    if (payload.playerId === room.hostId) return fail(ack, 'The host cannot remove themselves');
    room.players = room.players.filter((p) => p.id !== payload.playerId);
    ack({ ok: true });
    broadcast(room);
  });

  socket.on('lobby:rules', (payload: Partial<HouseRules>, ack) => {
    const room = roomOf();
    const me = room ? meOf(room) : undefined;
    if (!room || !me) return fail(ack, 'Not in a room');
    if (room.hostId !== me.id) return fail(ack, 'Only the host can change rules');
    if (room.started) return fail(ack, 'Game already started');
    room.houseRules = { ...room.houseRules, ...payload };
    ack({ ok: true });
    broadcast(room);
  });

  socket.on('room:start', (ack) => {
    const room = roomOf();
    const me = room ? meOf(room) : undefined;
    if (!room || !me) return fail(ack, 'Not in a room');
    if (room.hostId !== me.id) return fail(ack, 'Only the host can start');
    if (room.started) return fail(ack, 'Already started');
    const err = startGame(room);
    if (err) return fail(ack, err);
    ack({ ok: true });
  });

  socket.on('action', (action: Action) => {
    try {
      const room = roomOf();
      const me = room ? meOf(room) : undefined;
      if (!room || !me || !room.state) {
        socket.emit('room:error', 'Room not found. The server may have restarted, please create a new room.');
        return;
      }
      if (action.type === 'END_AUCTION') return; // server-owned
      if (action.playerId !== me.id) return; // no impersonation
      if (!applyAction(room, action)) {
        socket.emit('room:error', `Illegal action: ${action.type}`);
      }
    } catch (err) {
      console.error('Action handler error:', err);
      socket.emit('room:error', 'Server error while processing action');
    }
  });

  socket.on('reaction', (payload: { emoji: string }) => {
    const room = roomOf();
    const me = room ? meOf(room) : undefined;
    if (!room || !me) return;
    const emoji = String(payload?.emoji ?? '').slice(0, 4);
    if (emoji) io.to(room.code).emit('reaction', { playerId: me.id, emoji });
  });

  socket.on('room:leave', () => {
    const room = roomOf();
    if (!room) return;
    const me = meOf(room);
    void socket.leave(room.code);
    if (me && !room.started) {
      room.players = room.players.filter((p) => p.id !== me.id);
      reassignHost(room);
      if (room.players.length === 0) cleanupRoom(room);
      else broadcast(room);
    }
    data.code = undefined;
    data.playerId = undefined;
  });

  socket.on('disconnect', () => {
    const room = roomOf();
    if (!room) return;
    const me = meOf(room);
    if (!me) return;
    me.connected = false;
    me.socketId = null;
    reassignHost(room);

    if (!room.started) {
      room.players = room.players.filter((p) => p.id !== me.id);
      reassignHost(room);
      if (room.players.length === 0) cleanupRoom(room);
      else broadcast(room);
      return;
    }

    broadcast(room);
    const key = `${room.code}:${me.id}`;
    const timer = setTimeout(() => {
      takeoverTimers.delete(key);
      if (!room.players.some((p) => p.id === me.id && p.connected)) {
        me.isBot = true;
        me.level = 'CASUAL';
        syncBotFlags(room);
        broadcast(room);
        scheduleBots(room);
      }
    }, TAKEOVER_MS);
    takeoverTimers.set(key, timer);
  });
});

setInterval(() => {
  const now = Date.now();
  for (const room of [...rooms.values()]) {
    if (room.players.length === 0 || now - room.lastActivity > ROOM_TTL_MS) cleanupRoom(room);
  }
}, 60_000);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Desi Dhandha server listening on :${PORT}`);
});