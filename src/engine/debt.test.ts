import { describe, expect, it } from 'vitest';
import { act, makeGame, own, P, setCash } from './testUtils.ts';
import { diceScript, scriptedRng } from './rng.ts';

describe('debt flow', () => {
  it('enters DEBT when a tax exceeds cash, then auto-pays after mortgaging', () => {
    const s = makeGame(2);
    setCash(s, P(0), 50);
    own(s, 39, P(0)); // Mumbai, mortgage value 200
    const rolled = act(s, { type: 'ROLL_DICE', playerId: P(0) }, scriptedRng(diceScript([1, 3]))).state;
    expect(rolled.players[0].position).toBe(4); // Income Tax
    expect(rolled.phase.kind).toBe('DEBT');
    expect(rolled.debtQueue[0].payments[0]).toEqual({ to: 'BANK', amount: 200 });

    const { state } = act(rolled, { type: 'MORTGAGE', playerId: P(0), tileId: 39 });
    expect(state.props[39].mortgaged).toBe(true);
    expect(state.players[0].cash).toBe(50);
    expect(state.phase.kind).toBe('AWAIT_END');
    expect(state.debtQueue).toHaveLength(0);
  });

  it('bankruptcy to a single creditor transfers cash, properties and jail cards', () => {
    const s = makeGame(2);
    setCash(s, P(0), 10);
    own(s, 1, P(0));
    own(s, 3, P(0), 0, true);
    s.players[0].jailCards = ['ch_6'];
    s.decks.CHANCE.draw = s.decks.CHANCE.draw.filter((id) => id !== 'ch_6');
    s.phase = { kind: 'DEBT' };
    s.debtQueue = [{ debtorId: P(0), payments: [{ to: P(1), amount: 500 }], reason: 'RENT' }];

    const { state, events } = act(s, { type: 'DECLARE_BANKRUPTCY', playerId: P(0) });
    const debtor = state.players[0];
    const creditor = state.players[1];
    expect(debtor.bankrupt).toBe(true);
    expect(debtor.cash).toBe(0);
    expect(state.props[1].ownerId).toBe(P(1));
    expect(state.props[3].ownerId).toBe(P(1));
    expect(state.props[3].mortgaged).toBe(true);
    expect(creditor.jailCards).toContain('ch_6');
    expect(events.some((e) => e.type === 'BANKRUPT' && e.playerId === P(0))).toBe(true);
    expect(state.phase.kind).toBe('GAME_OVER');
    expect(state.phase.kind === 'GAME_OVER' && state.phase.winnerId).toBe(P(1));
  });

  it('bankruptcy to the Bank returns properties and queues them for auction', () => {
    const s = makeGame(3);
    own(s, 1, P(0), 0, true);
    s.phase = { kind: 'DEBT' };
    s.debtQueue = [{ debtorId: P(0), payments: [{ to: 'BANK', amount: 500 }], reason: 'TAX' }];
    const { state } = act(s, { type: 'DECLARE_BANKRUPTCY', playerId: P(0) });
    expect(state.players[0].bankrupt).toBe(true);
    expect(state.props[1].ownerId).toBeNull();
    expect(state.props[1].mortgaged).toBe(false);
    expect(state.phase.kind).toBe('AUCTION');
    expect(state.auction?.tileId).toBe(1);
  });

  it('splits cash equally among multiple creditors', () => {
    const s = makeGame(3);
    setCash(s, P(0), 10);
    own(s, 1, P(0));
    s.phase = { kind: 'DEBT' };
    s.debtQueue = [
      {
        debtorId: P(0),
        payments: [
          { to: P(1), amount: 100 },
          { to: P(2), amount: 100 },
        ],
        reason: 'CARD',
      },
    ];
    const { state } = act(s, { type: 'DECLARE_BANKRUPTCY', playerId: P(0) });
    expect(state.players[0].bankrupt).toBe(true);
    expect(state.players[1].cash).toBe(1500 + 5);
    expect(state.players[2].cash).toBe(1500 + 5);
  });
});
