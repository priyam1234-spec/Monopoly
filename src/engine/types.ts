import type { GameCard, SoundCueType } from '../data/boardData.ts';
import { STARTING_CASH } from '../data/boardData.ts';

/** Injected randomness. The server owns the real one; tests use scripted/seeded ones. */
export interface Rng {
  /** Returns an integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
}

export interface HouseRules {
  /** false = build on any owned property without needing the full colour set (custom rule). */
  requireFullSetForBuilding: boolean;
  /** true = a player may build at most one house/hotel per turn (custom rule). */
  oneBuildPerTurn: boolean;
  /** false = build/sell on any property of a complete set in any order (custom rule). */
  evenBuilding: boolean;
  /** Percent of houseCost returned when selling a building. */
  sellRefundPct: number;
  /** NOT IMPLEMENTED YET — reserved. */
  freeParkingJackpot: boolean;
  /** NOT IMPLEMENTED YET (trades come in the next step). false = proposer's own turn only. */
  tradingAnytime: boolean;
  /** Enforced by the server, not the engine. */
  turnTimerSec: number;
  startingCash: number;
  /** Enforced by the server (it sends END_AUCTION). */
  auctionTimerSec: number;
}

export const DEFAULT_HOUSE_RULES: HouseRules = {
  requireFullSetForBuilding: false,
  oneBuildPerTurn: true,
  evenBuilding: false,
  sellRefundPct: 80,
  freeParkingJackpot: false,
  tradingAnytime: false,
  turnTimerSec: 0,
  startingCash: STARTING_CASH,
  auctionTimerSec: 15,
};

export type PlayerId = string;
export type Payee = PlayerId | 'BANK';
export type DeckName = 'CHANCE' | 'COMMUNITY_CHEST';

export interface Player {
  id: PlayerId;
  name: string;
  tokenId: string;
  color: string;
  isBot: boolean;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  /** Card ids of held Get Out of Jail Free cards. */
  jailCards: string[];
  bankrupt: boolean;
  /** Mortgage interest this player couldn't afford after inheriting properties; charged at their next turn start. */
  interestDebt: number;
}

export interface PropertyState {
  ownerId: PlayerId | null;
  mortgaged: boolean;
  /** 0–4 houses, 5 = hotel. */
  buildings: number;
}

export interface Payment {
  to: Payee;
  amount: number;
}

export type DebtReason = 'RENT' | 'TAX' | 'CARD' | 'BAIL' | 'INTEREST';

export interface Debt {
  debtorId: PlayerId;
  payments: Payment[];
  reason: DebtReason;
}

export interface Auction {
  tileId: number;
  highBid: number;
  highBidderId: PlayerId | null;
  passed: PlayerId[];
}

export interface TradeProposal {
  toId: PlayerId;
  /** Properties moving from the proposer to the recipient. */
  giveTileIds: number[];
  /** Properties moving from the recipient to the proposer. */
  getTileIds: number[];
  /** Cash the proposer pays the recipient. */
  giveCash: number;
  /** Cash the recipient pays the proposer. */
  getCash: number;
  giveJailCardIds: string[];
  getJailCardIds: string[];
  /** Pay the full unmortgage cost on received mortgaged properties instead of just 10% interest. */
  clearMortgages: boolean;
}

export interface TradeOffer extends TradeProposal {
  id: number;
  fromId: PlayerId;
}

export type Phase =
  | { kind: 'AWAIT_ROLL' }
  | { kind: 'RESOLVING' } // transient, inside an action
  | { kind: 'AWAIT_BUY'; tileId: number }
  | { kind: 'AUCTION' }
  | { kind: 'DEBT' } // debtQueue[0] is the debt being resolved
  | { kind: 'AWAIT_END' }
  | { kind: 'GAME_OVER'; winnerId: PlayerId };

/** What to do when all pending debts/auctions are finished. */
export type After = 'SETTLE' | 'ADVANCE' | 'ROLL' | 'MOVE_AFTER_DEBT';

export interface TurnState {
  doubles: number;
  extraRoll: boolean;
  lastDice: [number, number] | null;
  pendingMove: number;
  /** Buildings each player has placed this turn (used by the oneBuildPerTurn rule). */
  buildsThisTurn: Record<PlayerId, number>;
}

export interface DeckState {
  draw: string[]; // draw from the front
  discard: string[];
}

export interface GameState {
  houseRules: HouseRules;
  players: Player[]; // in turn order
  currentIdx: number;
  turnNumber: number;
  phase: Phase;
  after: After;
  turn: TurnState;
  props: Record<number, PropertyState>;
  houseSupply: number;
  hotelSupply: number;
  decks: Record<DeckName, DeckState>;
  cards: Record<string, GameCard>;
  auction: Auction | null;
  auctionQueue: number[];
  debtQueue: Debt[];
  tradeOffer: TradeOffer | null;
  tradeSeq: number;
  /** Net cash the Bank has paid into players' hands. Invariant: Σcash = players×startingCash + bankFlow. */
  bankFlow: number;
}

type A<T extends string, X extends object = object> = { type: T; playerId: PlayerId } & X;

export type Action =
  | A<'ROLL_DICE'>
  | A<'BUY'>
  | A<'PASS_BUY'>
  | A<'BID', { amount: number }>
  | A<'AUCTION_PASS'>
  | A<'END_AUCTION'> // server timer
  | A<'PAY_BAIL'>
  | A<'USE_JAIL_CARD'>
  | A<'BUILD', { tileId: number }>
  | A<'SELL_BUILDING', { tileId: number }>
  | A<'MORTGAGE', { tileId: number }>
  | A<'UNMORTGAGE', { tileId: number }>
  | A<'DECLARE_BANKRUPTCY'>
  | A<'END_TURN'>
  | A<'PROPOSE_TRADE', { offer: TradeProposal }>
  | A<'ACCEPT_TRADE'>
  | A<'DECLINE_TRADE'>
  | A<'CANCEL_TRADE'>;

export type PaymentReason =
  | DebtReason
  | 'GO'
  | 'BUY'
  | 'AUCTION'
  | 'BUILD'
  | 'SELL'
  | 'MORTGAGE'
  | 'UNMORTGAGE'
  | 'BANKRUPTCY'
  | 'CARD_COLLECT'
  | 'TRADE';

export type GameEvent =
  | { type: 'OPENING_ROLLS'; rolls: Array<{ playerId: PlayerId; total: number }> }
  | { type: 'TURN_STARTED'; playerId: PlayerId }
  | { type: 'DICE'; playerId: PlayerId; dice: [number, number]; doubles: boolean; purpose: 'MOVE' | 'JAIL' | 'UTILITY_RENT' }
  | { type: 'MOVED'; playerId: PlayerId; from: number; to: number; passedGo: boolean }
  | { type: 'PAYMENT'; from: Payee; to: Payee; amount: number; reason: PaymentReason }
  | { type: 'BOUGHT'; playerId: PlayerId; tileId: number; price: number }
  | { type: 'AUCTION_STARTED'; tileId: number }
  | { type: 'AUCTION_BID'; playerId: PlayerId; amount: number }
  | { type: 'AUCTION_WON'; playerId: PlayerId; tileId: number; amount: number }
  | { type: 'AUCTION_NO_SALE'; tileId: number }
  | { type: 'CARD_DRAWN'; playerId: PlayerId; cardId: string; deck: DeckName; title: string; text: string; soundCue?: SoundCueType }
  | { type: 'SENT_TO_JAIL'; playerId: PlayerId }
  | { type: 'LEFT_JAIL'; playerId: PlayerId; how: 'DOUBLES' | 'BAIL' | 'CARD' | 'FORCED' }
  | { type: 'BUILT'; playerId: PlayerId; tileId: number; level: number }
  | { type: 'SOLD_BUILDING'; playerId: PlayerId; tileId: number; level: number }
  | { type: 'MORTGAGED'; playerId: PlayerId; tileId: number }
  | { type: 'UNMORTGAGED'; playerId: PlayerId; tileId: number }
  | { type: 'DEBT_STARTED'; debtorId: PlayerId; total: number }
  | { type: 'BANKRUPT'; playerId: PlayerId; creditorIds: PlayerId[] }
  | { type: 'TRADE_PROPOSED'; fromId: PlayerId; toId: PlayerId }
  | { type: 'TRADE_EXECUTED'; fromId: PlayerId; toId: PlayerId }
  | { type: 'TRADE_DECLINED'; fromId: PlayerId; toId: PlayerId; by: 'RECIPIENT' | 'PROPOSER' }
  | { type: 'GAME_OVER'; winnerId: PlayerId };

export interface ReduceResult {
  state: GameState;
  events: GameEvent[];
  /** Set (and state unchanged) when the action was illegal. */
  error?: string;
}
