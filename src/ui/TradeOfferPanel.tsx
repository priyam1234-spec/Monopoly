import { formatMoney, getTile } from '../data/boardData.ts';
import type { Action, GameState, PlayerId } from '../engine/types.ts';

function names(ids: number[]): string {
  return ids.length ? ids.map((id) => getTile(id).name).join(', ') : '—';
}

export function TradeOfferPanel({
  state,
  viewerId,
  allowAll,
  dispatch,
}: {
  state: GameState;
  viewerId: PlayerId;
  allowAll: boolean;
  dispatch: (a: Action) => void;
}) {
  const offer = state.tradeOffer;
  if (!offer) return null;
  const from = state.players.find((p) => p.id === offer.fromId);
  const to = state.players.find((p) => p.id === offer.toId);
  if (!from || !to) return null;

  const canRespond = allowAll || viewerId === offer.toId;
  const canCancel = allowAll || viewerId === offer.fromId;

  return (
    <div className="panel border-gold/40 bg-gold/10 p-3 text-xs">
      <div className="mb-1 font-bold text-gold">Open trade offer</div>
      <div className="space-y-0.5 text-white/80">
        <div>
          <b>{from.name}</b> gives: {names(offer.giveTileIds)}
          {offer.giveCash > 0 ? ` + ${formatMoney(offer.giveCash)}` : ''}
          {offer.giveJailCardIds.length ? ` + ${offer.giveJailCardIds.length} jail card(s)` : ''}
        </div>
        <div>
          <b>{to.name}</b> gives: {names(offer.getTileIds)}
          {offer.getCash > 0 ? ` + ${formatMoney(offer.getCash)}` : ''}
          {offer.getJailCardIds.length ? ` + ${offer.getJailCardIds.length} jail card(s)` : ''}
        </div>
        {offer.clearMortgages && <div className="text-white/50">Mortgages cleared on receipt.</div>}
      </div>
      <div className="mt-2 flex gap-2">
        {canRespond && (
          <>
            <button className="btn-primary flex-1 !py-1" onClick={() => dispatch({ type: 'ACCEPT_TRADE', playerId: offer.toId })}>
              Accept
            </button>
            <button className="btn-ghost flex-1 !py-1" onClick={() => dispatch({ type: 'DECLINE_TRADE', playerId: offer.toId })}>
              Decline
            </button>
          </>
        )}
        {!canRespond && canCancel && (
          <button className="btn-ghost flex-1 !py-1" onClick={() => dispatch({ type: 'CANCEL_TRADE', playerId: offer.fromId })}>
            Cancel offer
          </button>
        )}
      </div>
    </div>
  );
}
