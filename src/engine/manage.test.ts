import { describe, expect, it } from 'vitest';
import { reduce } from './reduce.ts';
import { createRng } from './rng.ts';
import { act, makeGame, own, P } from './testUtils.ts';
import { unmortgageCost } from '../data/boardData.ts';

describe('building & supply', () => {
  it('builds on a single owned property without the full colour set (default)', () => {
    const s = makeGame(2);
    own(s, 1, P(0));
    const { state } = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(1);
  });

  it('requires the whole colour set when requireFullSetForBuilding is on', () => {
    const s = makeGame(2, { houseRules: { requireFullSetForBuilding: true } });
    own(s, 1, P(0));
    const res = reduce(s, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/full unmortgaged colour set/);
  });

  it('cannot build on a mortgaged property', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 0, true);
    const res = reduce(s, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/Unmortgage this property/);
  });

  it('builds a house and charges the house cost', () => {
    const s = makeGame(2);
    own(s, 1, P(0));
    own(s, 3, P(0));
    const { state } = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(1);
    expect(state.players[0].cash).toBe(1450);
    expect(state.houseSupply).toBe(31);
  });

  it('allows only one building per turn by default', () => {
    const s = makeGame(2);
    own(s, 1, P(0));
    const first = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    expect(first.state.props[1].buildings).toBe(1);
    const res = reduce(first.state, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/one building per turn/);
  });

  it('free building allows stacking in any order when the per-turn cap is off', () => {
    const s = makeGame(2, { houseRules: { oneBuildPerTurn: false } });
    own(s, 1, P(0));
    own(s, 3, P(0));
    const { state } = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    const second = act(state, { type: 'BUILD', playerId: P(0), tileId: 1 });
    expect(second.state.props[1].buildings).toBe(2);
    expect(second.state.props[3].buildings).toBe(0);
  });

  it('evenBuilding rule forces even distribution', () => {
    const s = makeGame(2, { houseRules: { evenBuilding: true, oneBuildPerTurn: false } });
    own(s, 1, P(0));
    own(s, 3, P(0));
    const first = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    const res = reduce(first.state, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/evenly/);
    const other = act(first.state, { type: 'BUILD', playerId: P(0), tileId: 3 });
    expect(other.state.props[3].buildings).toBe(1);
  });

  it('upgrades four houses into a hotel and returns the houses', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 4);
    own(s, 3, P(0));
    s.houseSupply = 28; // the four houses are already out on tile 1
    const { state } = act(s, { type: 'BUILD', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(5);
    expect(state.houseSupply).toBe(32);
    expect(state.hotelSupply).toBe(11);
  });

  it('cannot build a house when the supply is empty', () => {
    const s = makeGame(2);
    own(s, 1, P(0));
    own(s, 3, P(0));
    s.houseSupply = 0;
    const res = reduce(s, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/No houses left/);
  });

  it('cannot build a hotel when the hotel supply is empty', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 4);
    own(s, 3, P(0));
    s.hotelSupply = 0;
    const res = reduce(s, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/No hotels left/);
  });
});

describe('selling buildings', () => {
  it('refunds 80% of houseCost by default', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 1);
    own(s, 3, P(0));
    const start = s.players[0].cash;
    const { state } = act(s, { type: 'SELL_BUILDING', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(0);
    expect(state.players[0].cash).toBe(start + 40);
    expect(state.houseSupply).toBe(33);
  });

  it('sells a hotel back into four houses when the supply allows', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 5);
    own(s, 3, P(0));
    s.houseSupply = 10;
    const start = s.players[0].cash;
    const { state } = act(s, { type: 'SELL_BUILDING', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(4);
    expect(state.houseSupply).toBe(6);
    expect(state.hotelSupply).toBe(13);
    expect(state.players[0].cash).toBe(start + 40);
  });

  it('sells the whole hotel when fewer than four houses remain', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 5);
    own(s, 3, P(0));
    s.houseSupply = 2;
    const start = s.players[0].cash;
    const { state } = act(s, { type: 'SELL_BUILDING', playerId: P(0), tileId: 1 });
    expect(state.props[1].buildings).toBe(0);
    expect(state.houseSupply).toBe(2);
    expect(state.hotelSupply).toBe(13);
    expect(state.players[0].cash).toBe(start + 200);
  });
});

describe('mortgage', () => {
  it('mortgages for half price and unmortgages for value + 10%', () => {
    const s = makeGame(2);
    own(s, 1, P(0));
    const start = s.players[0].cash;
    const mortgaged = act(s, { type: 'MORTGAGE', playerId: P(0), tileId: 1 }).state;
    expect(mortgaged.props[1].mortgaged).toBe(true);
    expect(mortgaged.players[0].cash).toBe(start + 30);
    const cleared = act(mortgaged, { type: 'UNMORTGAGE', playerId: P(0), tileId: 1 }).state;
    expect(cleared.props[1].mortgaged).toBe(false);
    expect(cleared.players[0].cash).toBe(start + 30 - unmortgageCost(30));
  });

  it('cannot mortgage a property with buildings on it', () => {
    const s = makeGame(2);
    own(s, 1, P(0), 1);
    const res = reduce(s, { type: 'MORTGAGE', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/buildings/);
  });

  it('blocks building on a set with a mortgaged property when the full-set rule is on', () => {
    const s = makeGame(2, { houseRules: { requireFullSetForBuilding: true } });
    own(s, 1, P(0));
    own(s, 3, P(0), 0, true);
    const res = reduce(s, { type: 'BUILD', playerId: P(0), tileId: 1 }, createRng(1));
    expect(res.error).toMatch(/full unmortgaged colour set/);
  });
});
