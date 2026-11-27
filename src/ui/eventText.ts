import { formatMoney, getTile } from '../data/boardData.ts';
import type { DeckName, GameEvent, GameState, PaymentReason } from '../engine/types.ts';

export interface FeedEntry {
  id: number;
  text: string;
  tone: 'neutral' | 'good' | 'bad' | 'jail';
  /** Present for CARD_DRAWN events so the UI can pop the card up. */
  card?: { deck: DeckName; title: string; text: string };
}

const nameOf = (s: GameState, id: string): string => s.players.find((p) => p.id === id)?.name ?? id;

const PAYMENT_LABELS: Record<PaymentReason, string> = {
  RENT: 'rent',
  TAX: 'tax',
  CARD: 'card',
  BAIL: 'bail',
  INTEREST: 'mortgage interest',
  GO: 'GO salary',
  BUY: 'property purchase',
  AUCTION: 'auction',
  BUILD: 'building',
  SELL: 'building sale',
  MORTGAGE: 'mortgage',
  UNMORTGAGE: 'unmortgage',
  BANKRUPTCY: 'bankruptcy',
  CARD_COLLECT: 'card payout',
  TRADE: 'trade',
};

export function describeEvent(event: GameEvent, s: GameState, index: number): FeedEntry | null {
  const tone = 'neutral' as FeedEntry['tone'];
  switch (event.type) {
    case 'OPENING_ROLLS':
      return { id: index, text: 'Turn order decided by the opening rolls.', tone };
    case 'TURN_STARTED':
      return { id: index, text: `${nameOf(s, event.playerId)}'s turn.`, tone };
    case 'DICE':
      return {
        id: index,
        text: `${nameOf(s, event.playerId)} rolled ${event.dice[0]} + ${event.dice[1]}${event.doubles ? ' (doubles!)' : ''}.`,
        tone,
      };
    case 'MOVED':
      return {
        id: index,
        text: `${nameOf(s, event.playerId)} moved to ${getTile(event.to).name}${event.passedGo ? ' (passed GO, +' + formatMoney(200) + ')' : ''}.`,
        tone,
      };
    case 'PAYMENT':
      return {
        id: index,
        text: `${event.from === 'BANK' ? 'Bank' : nameOf(s, event.from)} paid ${
          event.to === 'BANK' ? 'the Bank' : nameOf(s, event.to)
        } ${formatMoney(event.amount)} (${PAYMENT_LABELS[event.reason]}).`,
        tone: event.to === 'BANK' ? 'bad' : 'good',
      };
    case 'BOUGHT':
      return { id: index, text: `${nameOf(s, event.playerId)} bought ${getTile(event.tileId).name} for ${formatMoney(event.price)}.`, tone: 'good' };
    case 'AUCTION_STARTED':
      return { id: index, text: `Auction started for ${getTile(event.tileId).name}.`, tone };
    case 'AUCTION_BID':
      return { id: index, text: `${nameOf(s, event.playerId)} bid ${formatMoney(event.amount)}.`, tone };
    case 'AUCTION_WON':
      return { id: index, text: `${nameOf(s, event.playerId)} won ${getTile(event.tileId).name} for ${formatMoney(event.amount)}.`, tone: 'good' };
    case 'AUCTION_NO_SALE':
      return { id: index, text: `No bids for ${getTile(event.tileId).name}; it stays with the Bank.`, tone };
    case 'CARD_DRAWN':
      return {
        id: index,
        text: `${nameOf(s, event.playerId)} drew “${event.title}”.`,
        tone,
        card: { deck: event.deck, title: event.title, text: event.text },
      };
    case 'SENT_TO_JAIL':
      return { id: index, text: `${nameOf(s, event.playerId)} was sent to Jail.`, tone: 'jail' };
    case 'LEFT_JAIL':
      return { id: index, text: `${nameOf(s, event.playerId)} left Jail (${event.how.toLowerCase()}).`, tone: 'good' };
    case 'BUILT':
      return {
        id: index,
        text: `${nameOf(s, event.playerId)} built ${event.level === 5 ? 'a hotel' : 'a house'} on ${getTile(event.tileId).name}.`,
        tone: 'good',
      };
    case 'SOLD_BUILDING':
      return { id: index, text: `${nameOf(s, event.playerId)} sold a building on ${getTile(event.tileId).name}.`, tone };
    case 'MORTGAGED':
      return { id: index, text: `${nameOf(s, event.playerId)} mortgaged ${getTile(event.tileId).name}.`, tone };
    case 'UNMORTGAGED':
      return { id: index, text: `${nameOf(s, event.playerId)} cleared the mortgage on ${getTile(event.tileId).name}.`, tone: 'good' };
    case 'DEBT_STARTED':
      return { id: index, text: `${nameOf(s, event.debtorId)} must raise ${formatMoney(event.total)}.`, tone: 'bad' };
    case 'BANKRUPT':
      return { id: index, text: `${nameOf(s, event.playerId)} is bankrupt!`, tone: 'bad' };
    case 'GAME_OVER':
      return { id: index, text: `${nameOf(s, event.winnerId)} wins the game! 🎉`, tone: 'good' };
    default:
      return null;
  }
}
