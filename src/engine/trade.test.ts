import { describe, expect, it } from 'vitest';
import { checkInvariants } from './invariants.ts';
import { reduce } from './reduce.ts';
import { createRng } from './rng.ts';
import { act, makeGame, own, P } from './testUtils.ts';
import type { GameState, TradeProposal } from './types.ts';

function baseOffer(over: Partial<TradeProposal> = {}): TradeProposal {
  return {
    toId: P(1),
    giveTileIds: [],
    getTileIds: [],
    giveCash: 0,
    getCash: 0,
    giveJailCardIds: [],
    getJailCardIds: [],
    clearMortgages: false,
    ...over,
  };
}

function tradeSetup(): GameState {
  const s = makeGame(2);
  own(s, 1, P(0));
  own(s, 3, P(1));
  return s;
}

describe('trades', () => {
  it('swaps properties and cash atomically', () => {
    let s = tradeSetup();
    s = act(s, {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1], getTileIds: [3], giveCash: 100 }),
    }).state;
    expect(s.tradeOffer?.fromId).toBe(P(0));
    expect(s.tradeOffer?.toId).toBe(P(1));

    const { state, events } = act(s, { type: 'ACCEPT_TRADE', playerId: P(1) });
    expect(state.props[1].ownerId).toBe(P(1));
    expect(state.props[3].ownerId).toBe(P(0));
    expect(state.players[0].cash).toBe(1400);
    expect(state.players[1].cash).toBe(1600);
    expect(state.tradeOffer).toBeNull();
    expect(events.some((e) => e.type === 'TRADE_EXECUTED')).toBe(true);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('refuses to trade a colour set that has buildings', () => {
    const s = tradeSetup();
    s.props[3].buildings = 1;
    const res = reduce(
      s,
      { type: 'PROPOSE_TRADE', playerId: P(0), offer: baseOffer({ giveTileIds: [1] }) },
      createRng(1),
    );
    expect(res.error).toMatch(/buildings/);
  });

  it('refuses a trade the proposer cannot fund', () => {
    const s = tradeSetup();
    const res = reduce(
      s,
      { type: 'PROPOSE_TRADE', playerId: P(0), offer: baseOffer({ giveTileIds: [1], giveCash: 5000 }) },
      createRng(1),
    );
    expect(res.error).toMatch(/cannot cover/);
  });

  it('only allows the current player to propose by default', () => {
    const s = tradeSetup();
    const res = reduce(
      s,
      { type: 'PROPOSE_TRADE', playerId: P(1), offer: baseOffer({ toId: P(0), getTileIds: [1] }) },
      createRng(1),
    );
    expect(res.error).toMatch(/own turn/);
  });

  it('allows off-turn proposals when tradingAnytime is enabled', () => {
    const s = makeGame(2, { houseRules: { tradingAnytime: true } });
    own(s, 1, P(0));
    own(s, 3, P(1));
    const res = act(s, {
      type: 'PROPOSE_TRADE',
      playerId: P(1),
      offer: baseOffer({ toId: P(0), giveTileIds: [3], getTileIds: [1] }),
    });
    expect(res.state.tradeOffer?.fromId).toBe(P(1));
  });

  it('only the recipient may accept and only the proposer may cancel', () => {
    const s = act(tradeSetup(), {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1] }),
    }).state;
    expect(reduce(s, { type: 'ACCEPT_TRADE', playerId: P(0) }, createRng(1)).error).toMatch(/no trade offer/);
    const cancelled = act(s, { type: 'CANCEL_TRADE', playerId: P(0) }).state;
    expect(cancelled.tradeOffer).toBeNull();
  });

  it('the recipient can decline', () => {
    const s = act(tradeSetup(), {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1] }),
    }).state;
    const { state, events } = act(s, { type: 'DECLINE_TRADE', playerId: P(1) });
    expect(state.tradeOffer).toBeNull();
    expect(events.some((e) => e.type === 'TRADE_DECLINED' && e.by === 'RECIPIENT')).toBe(true);
  });

  it('charges 10% interest on a received mortgaged property and keeps it mortgaged', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 0, true); // mortgage value 30 → interest 3
    own(s, 3, P(1));
    const proposed = act(s, {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1], getTileIds: [3] }),
    }).state;
    const { state } = act(proposed, { type: 'ACCEPT_TRADE', playerId: P(1) });
    expect(state.props[1].ownerId).toBe(P(1));
    expect(state.props[1].mortgaged).toBe(true);
    expect(state.players[1].cash).toBe(1497);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('can clear received mortgages for the full unmortgage cost', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 0, true); // unmortgage cost 33
    own(s, 3, P(1));
    const proposed = act(s, {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1], getTileIds: [3], clearMortgages: true }),
    }).state;
    const { state } = act(proposed, { type: 'ACCEPT_TRADE', playerId: P(1) });
    expect(state.props[1].mortgaged).toBe(false);
    expect(state.players[1].cash).toBe(1467);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('moves Get Out of Jail Free cards between players', () => {
    const s = tradeSetup();
    s.players[0].jailCards = ['ch_6'];
    s.decks.CHANCE.draw = s.decks.CHANCE.draw.filter((id) => id !== 'ch_6');
    const proposed = act(s, {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveJailCardIds: ['ch_6'], getTileIds: [3] }),
    }).state;
    const { state } = act(proposed, { type: 'ACCEPT_TRADE', playerId: P(1) });
    expect(state.players[0].jailCards).toEqual([]);
    expect(state.players[1].jailCards).toContain('ch_6');
    expect(checkInvariants(state)).toEqual([]);
  });

  it('expires the offer when the proposer ends their turn', () => {
    let s = act(tradeSetup(), {
      type: 'PROPOSE_TRADE',
      playerId: P(0),
      offer: baseOffer({ giveTileIds: [1] }),
    }).state;
    s = { ...s, phase: { kind: 'AWAIT_END' } };
    const { state, events } = act(s, { type: 'END_TURN', playerId: P(0) });
    expect(state.tradeOffer).toBeNull();
    expect(events.some((e) => e.type === 'TRADE_DECLINED' && e.by === 'PROPOSER')).toBe(true);
    expect(state.players[state.currentIdx].id).toBe(P(1));
  });
});
