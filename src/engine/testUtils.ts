import { DESI_TOKENS, getTile } from '../data/boardData.ts';
import { reduce } from './reduce.ts';
import { createRng } from './rng.ts';
import { createGame } from './setup.ts';
import type { Action, GameState, HouseRules, PlayerId, ReduceResult, Rng } from './types.ts';

export const P = (i: number): PlayerId => `p${i + 1}`;

export function makeGame(n = 2, opts: { houseRules?: Partial<HouseRules>; rng?: Rng } = {}): GameState {
  const { state } = createGame(
    {
      players: Array.from({ length: n }, (_, i) => ({
        id: P(i),
        name: `Player ${i + 1}`,
        tokenId: DESI_TOKENS[i % DESI_TOKENS.length].id,
        color: `#${(0x111111 * (i + 1)).toString(16).slice(0, 6)}`,
      })),
      houseRules: opts.houseRules,
      keepOrder: true,
    },
    opts.rng ?? createRng(1),
  );
  return state;
}

export function act(state: GameState, action: Action, rng: Rng = createRng(1)): ReduceResult {
  const result = reduce(state, action, rng);
  if (result.error) throw new Error(`Action ${action.type} rejected: ${result.error}`);
  return result;
}

export function own(state: GameState, tileId: number, playerId: PlayerId, buildings = 0, mortgaged = false): void {
  state.props[tileId] = { ownerId: playerId, mortgaged, buildings };
}

export function setCash(state: GameState, playerId: PlayerId, cash: number): void {
  const p = state.players.find((x) => x.id === playerId)!;
  state.bankFlow += cash - p.cash;
  p.cash = cash;
}

export function tileName(id: number): string {
  return getTile(id).name;
}
