import type { BotLevel } from '../engine/bots/chooseAction.ts';
import type { Action, GameEvent, GameState, HouseRules } from '../engine/types.ts';

export interface LobbyPlayer {
  id: string;
  name: string;
  tokenId: string;
  color: string;
  isBot: boolean;
  level: BotLevel;
  connected: boolean;
  isHost: boolean;
}

export interface LobbySnapshot {
  code: string;
  hostId: string;
  players: LobbyPlayer[];
  started: boolean;
  houseRules: HouseRules;
}

export interface RoomSnapshot {
  lobby: LobbySnapshot;
  state: GameState | null;
  events: GameEvent[];
  /** Increments on every applied action; clients use it to avoid duplicating feed entries. */
  version: number;
}

export interface Ack {
  ok: boolean;
  error?: string;
  code?: string;
  playerId?: string;
}

export interface CreatePayload {
  name: string;
  tokenId: string;
  color: string;
}

export interface JoinPayload extends CreatePayload {
  code: string;
}

export interface AddBotPayload {
  level: BotLevel;
  name?: string;
  tokenId?: string;
  color?: string;
}

export interface ServerToClientEvents {
  'room:snapshot': (snapshot: RoomSnapshot) => void;
  'room:error': (message: string) => void;
  reaction: (payload: { playerId: string; emoji: string }) => void;
}

export interface ClientToServerEvents {
  'room:create': (payload: CreatePayload, ack: (res: Ack) => void) => void;
  'room:join': (payload: JoinPayload, ack: (res: Ack) => void) => void;
  'room:leave': () => void;
  'lobby:addBot': (payload: AddBotPayload, ack: (res: Ack) => void) => void;
  'lobby:removePlayer': (payload: { playerId: string }, ack: (res: Ack) => void) => void;
  'lobby:rules': (payload: Partial<HouseRules>, ack: (res: Ack) => void) => void;
  'room:start': (ack: (res: Ack) => void) => void;
  action: (action: Action) => void;
  reaction: (payload: { emoji: string }) => void;
}
