import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, GameEvent, GameState, HouseRules } from '../engine/types.ts';
import type { BotLevel } from '../engine/bots/chooseAction.ts';
import type { FeedEntry } from '../ui/eventText.ts';
import { describeEvent } from '../ui/eventText.ts';
import { canSendReaction, playSoundCue } from '../utils/soundEffects.ts';
import type { Ack, LobbySnapshot, RoomSnapshot } from './protocol.ts';
import { socket } from './socket.ts';

const MAX_FEED = 80;

export const loadSession = (): boolean => {
  try {
    const raw = localStorage.getItem('DESI_CHAOS_SESSION');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { code?: string; playerId?: string; token?: string };
    return Boolean(parsed.code && parsed.playerId && parsed.token);
  } catch {
    return false;
  }
};

export interface Reaction {
  id: number;
  playerId: string;
  emoji: string;
}

function emitAck<T>(event: string, payload: T): Promise<Ack> {
  return new Promise((resolve) => {
    (socket as unknown as { emit: (e: string, p: T, cb: (res: Ack) => void) => void }).emit(event, payload, resolve);
  });
}

export function useOnlineGame() {
  const [connected, setConnected] = useState(socket.connected);
  const [lobby, setLobby] = useState<LobbySnapshot | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const versionRef = useRef(-1);
  const feedIdRef = useRef(0);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onSnapshot = (snap: RoomSnapshot) => {
      setLobby(snap.lobby);
      setState(snap.state);
      if (snap.state && snap.version !== versionRef.current) {
        versionRef.current = snap.version;
        const entries: FeedEntry[] = [];
        for (const event of snap.events as GameEvent[]) {
          const entry = describeEvent(event, snap.state, feedIdRef.current++);
          if (entry) entries.push(entry);
          if (event.type === 'CARD_DRAWN' && event.soundCue) playSoundCue(event.soundCue);
        }
        setFeed((old) => [...old, ...entries].slice(-MAX_FEED));
      }
    };
    const onError = (msg: string) => setError(msg);
    const onReaction = (payload: { playerId: string; emoji: string }) => {
      const id = Date.now() + Math.random();
      setReactions((old) => [...old, { id, ...payload }].slice(-8));
      window.setTimeout(() => setReactions((old) => old.filter((r) => r.id !== id)), 1500);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:snapshot', onSnapshot);
    socket.on('room:error', onError);
    socket.on('reaction', onReaction);
    if (!socket.connected) socket.connect();
    setConnected(socket.connected);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:snapshot', onSnapshot);
      socket.off('room:error', onError);
      socket.off('reaction', onReaction);
    };
  }, []);

  const resetFeed = () => {
    versionRef.current = -1;
    feedIdRef.current = 0;
    setFeed([]);
  };

  const createRoom = useCallback(async (name: string, tokenId: string, color: string) => {
    const res = await emitAck('room:create', { name, tokenId, color });
    if (res.ok && res.playerId) {
      setPlayerId(res.playerId);
      resetFeed();
    }
    if (!res.ok) setError(res.error ?? 'Could not create room');
    return res;
  }, []);

  const joinRoom = useCallback(async (code: string, name: string, tokenId: string, color: string) => {
    const res = await emitAck('room:join', { code, name, tokenId, color });
    if (res.ok && res.playerId) {
      setPlayerId(res.playerId);
      resetFeed();
    }
    if (!res.ok) setError(res.error ?? 'Could not join room');
    return res;
  }, []);

  const addBot = useCallback(async (level: BotLevel) => {
    const res = await emitAck('lobby:addBot', { level });
    if (!res.ok) setError(res.error ?? 'Could not add bot');
  }, []);

  const removePlayer = useCallback(async (id: string) => {
    const res = await emitAck('lobby:removePlayer', { playerId: id });
    if (!res.ok) setError(res.error ?? 'Could not remove player');
  }, []);

  const setRules = useCallback(async (rules: Partial<HouseRules>) => {
    const res = await emitAck('lobby:rules', rules);
    if (!res.ok) setError(res.error ?? 'Could not update rules');
  }, []);

  const start = useCallback(async () => {
    const res = await emitAck('room:start', {});
    if (!res.ok) setError(res.error ?? 'Could not start');
    return res;
  }, []);

  const dispatch = useCallback((action: Action) => {
    socket.emit('action', action);
  }, []);

  const react = useCallback((emoji: string) => {
    if (!canSendReaction()) return;
    socket.emit('reaction', { emoji });
  }, []);

  const leave = useCallback(() => {
    socket.emit('room:leave');
    setLobby(null);
    setState(null);
    setPlayerId(null);
    setFeed([]);
    versionRef.current = -1;
  }, []);

  const spectate = async (code: string, name?: string) => {
    const res = await emitAck('room:spectate', { code, name });
    if (!res.ok) throw new Error(res.error ?? 'Could not spectate');
  };

  const cancelRestore = () => {
    // Session restore is server-driven via room:snapshot; nothing local to cancel.
    setPlayerId(null);
  };

  const loadSession = () => {
    try {
      const raw = localStorage.getItem('DESI_CHAOS_SESSION');
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { code?: string; playerId?: string; token?: string };
      return Boolean(parsed.code && parsed.playerId && parsed.token);
    } catch {
      return false;
    }
  };

  const snapAt = Date.now();

  return {
    connected,
    lobby,
    state,
    feed,
    error,
    playerId,
    reactions,
    createRoom,
    joinRoom,
    addBot,
    removePlayer,
    setRules,
    start,
    dispatch,
    react,
    leave,
    clearError: () => setError(null),
    loadSession,
    spectator: false,
    restoring: false,
    snapAt,
    spectate,
    cancelRestore,
  };
}
