import { useCallback, useEffect, useRef, useState } from 'react';
import { DESI_TOKENS, formatMoney, getTile, isOwnable } from '../data/boardData.ts';
import type { Action, GameState, PlayerId } from '../engine/types.ts';
import { isMuted, setMuted } from '../utils/soundEffects.ts';
import { ActivityFeed, TONE } from './ActivityFeed.tsx';
import { ActionBar } from './ActionBar.tsx';
import { CardDrawModal } from './CardDrawModal.tsx';
import { DeedPreview } from './DeedPreview.tsx';
import { Dice } from './Dice.tsx';
import { GameBoard } from './GameBoard.tsx';
import { HUD } from './HUD.tsx';
import { OpponentDrawer } from './OpponentDrawer.tsx';
import { OpponentStrip } from './OpponentStrip.tsx';
import { TradeOfferPanel } from './TradeOfferPanel.tsx';
import type { FeedEntry } from './eventText.ts';

const TOKEN_EMOJI: Record<string, string> = Object.fromEntries(DESI_TOKENS.map((t) => [t.id, t.emoji]));

function EventToast({ feed }: { feed: FeedEntry[] }) {
  const latest = feed[feed.length - 1];
  if (!latest) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center px-2">
      <div
        key={latest.id}
        className={`event-toast max-w-full truncate rounded-full border border-white/15 bg-black/75 px-3 py-1 text-xs font-semibold shadow-lg backdrop-blur ${TONE[latest.tone]}`}
      >
        {latest.text}
      </div>
    </div>
  );
}

function TileList({ state, onSelect }: { state: GameState; onSelect: (id: number) => void }) {
  return (
    <div className="panel max-h-[70vh] overflow-y-auto p-2 text-xs">
      {Array.from({ length: 40 }, (_, id) => {
        const tile = getTile(id);
        const ps = state.props[id];
        const owner = ps?.ownerId ? state.players.find((p) => p.id === ps.ownerId) : null;
        return (
          <button
            key={id}
            onClick={() => onSelect(id)}
            className="flex w-full items-center justify-between gap-2 border-b border-white/5 px-1 py-1 text-left hover:bg-white/5"
          >
            <span className="flex min-w-0 items-center gap-1">
              <span className="w-4 text-right text-white/30">{id}</span>
              <span className="truncate">{tile.name}</span>
              {ps?.buildings === 5 && <span>🏨</span>}
              {ps?.buildings && ps.buildings < 5 ? <span>🏠{ps.buildings}</span> : null}
              {ps?.mortgaged && <span className="text-amber-300">M</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-white/50">
              {isOwnable(tile) && <span>{formatMoney(tile.price)}</span>}
              {owner && <span className="inline-block h-2 w-2 rounded-full" style={{ background: owner.color }} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function GameScreen({
  state,
  feed,
  error,
  dispatch,
  thinking,
  viewerId,
  allowAll,
  title,
  onExit,
  reactions,
  onReact,
}: {
  state: GameState;
  feed: FeedEntry[];
  error: string | null;
  dispatch: (a: Action) => void;
  thinking: boolean;
  viewerId: PlayerId;
  allowAll: boolean;
  title: string;
  onExit: () => void;
  reactions?: Array<{ id: number; playerId: string; emoji: string }>;
  onReact?: (emoji: string) => void;
}) {
  const [heatmap, setHeatmap] = useState(false);
  const [listView, setListView] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [opponentId, setOpponentId] = useState<PlayerId | null>(null);
  const [activeCard, setActiveCard] = useState<FeedEntry | null>(null);
  const lastCardId = useRef<number | null>(null);

  useEffect(() => {
    const card = [...feed].reverse().find((entry) => entry.card);
    if (card && card.id !== lastCardId.current) {
      lastCardId.current = card.id;
      setActiveCard(card);
    }
  }, [feed]);

  const closeCard = useCallback(() => setActiveCard(null), []);

  const current = state.players[state.currentIdx];
  const phase = state.phase;
  const winner = phase.kind === 'GAME_OVER' ? state.players.find((p) => p.id === phase.winnerId) : null;
  const selectedTile = selectedTileId !== null ? getTile(selectedTileId) : null;

  return (
    <div className="min-h-screen p-2 sm:p-4">
      <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-lg font-extrabold tracking-tight text-gold sm:text-2xl">{title}</h1>
          <span key={current.id} className="animate-pop chip bg-white/10 text-white/70">
            {TOKEN_EMOJI[current.tokenId]} {current.name}'s turn
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button className="btn-ghost !py-1" onClick={() => setHeatmap((v) => !v)}>
            {heatmap ? '🎨 Heatmap on' : '🎨 Heatmap'}
          </button>
          <button className="btn-ghost !py-1 lg:hidden" onClick={() => setListView((v) => !v)}>
            {listView ? '🔲 Board' : '📋 List'}
          </button>
          <button
            className="btn-ghost !py-1"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setMutedState(next);
            }}
          >
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
          {onReact && (
            <div className="flex gap-1">
              {['👍', '😂', '😱', '🔥'].map((e) => (
                <button key={e} className="btn-ghost !px-2 !py-1" onClick={() => onReact(e)}>
                  {e}
                </button>
              ))}
            </div>
          )}
          <button className="btn-danger !py-1" onClick={onExit}>
            Exit
          </button>
        </div>
      </header>

      <div className="grid gap-2 lg:grid-cols-[250px_minmax(0,1fr)_280px] lg:gap-3">
        <div className="order-2 hidden min-h-0 lg:order-1 lg:block">
          <HUD state={state} viewerId={viewerId} dispatch={dispatch} onSelect={setSelectedTileId} />
        </div>

        <div className="order-1 flex min-w-0 flex-col gap-2 lg:order-2">
          {listView ? (
            <TileList state={state} onSelect={setSelectedTileId} />
          ) : (
            <GameBoard
              state={state}
              heatmap={heatmap}
              selectedTileId={selectedTileId}
              onSelect={setSelectedTileId}
              overlay={<EventToast feed={feed} />}
              center={
                <div className="flex h-full min-h-0 flex-col items-center gap-1 sm:gap-2">
                  <div className="hidden text-center sm:block">
                    <div className="font-display text-2xl font-extrabold tracking-wide text-gold">Desi Dhandha</div>
                    <div className="text-[10px] uppercase tracking-[0.3em] text-white/45">Chaos Edition</div>
                  </div>
                  <div
                    key={current.id}
                    className="animate-pop flex items-center gap-2 rounded-full border bg-black/30 px-3 py-0.5 text-[11px] font-semibold sm:py-1 sm:text-sm"
                    style={{ borderColor: current.color, boxShadow: `0 0 14px -2px ${current.color}` }}
                  >
                    <span className="text-sm sm:text-xl">{TOKEN_EMOJI[current.tokenId]}</span>
                    {current.name}'s turn
                  </div>
                  <Dice dice={state.turn.lastDice} rolling={thinking} />
                  <div className="w-full flex-1 overflow-y-auto">
                    <ActionBar state={state} viewerId={viewerId} allowAll={allowAll} dispatch={dispatch} thinking={thinking} />
                    {state.tradeOffer && (
                      <div className="mt-2">
                        <TradeOfferPanel state={state} viewerId={viewerId} allowAll={allowAll} dispatch={dispatch} />
                      </div>
                    )}
                  </div>
                  <div className="text-center text-[10px] text-white/50">
                    Houses {state.houseSupply} · Hotels {state.hotelSupply} · Turn {state.turnNumber}
                  </div>
                </div>
              }
            />
          )}

          <div className="lg:hidden">
            <HUD state={state} viewerId={viewerId} dispatch={dispatch} onSelect={setSelectedTileId} />
          </div>
        </div>

        <div className="order-3 flex min-h-0 flex-col gap-2">
          <OpponentStrip state={state} viewerId={viewerId} onOpen={setOpponentId} />
          <div className="lg:max-h-[45vh] lg:overflow-y-auto">
            <ActivityFeed feed={feed} />
          </div>
        </div>
      </div>

      {selectedTileId !== null && selectedTile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setSelectedTileId(null)}>
          <div key={selectedTileId} className="animate-modal-in" onClick={(e) => e.stopPropagation()}>
            {isOwnable(selectedTile) ? (
              <DeedPreview tileId={selectedTileId} state={state} onClose={() => setSelectedTileId(null)} />
            ) : (
              <div className="panel max-w-xs p-4">
                <div className="text-lg font-bold">{selectedTile.name}</div>
                <div className="text-xs text-white/50">{selectedTile.type.replaceAll('_', ' ')}</div>
                {selectedTile.type === 'TAX' && <div className="mt-2 text-sm">Pay {formatMoney(selectedTile.amount)}.</div>}
                {selectedTile.isHomeTurf && <div className="mt-2 text-gold">🏠 Home Turf</div>}
                <button className="btn-ghost mt-3 w-full" onClick={() => setSelectedTileId(null)}>
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {activeCard && <CardDrawModal key={activeCard.id} entry={activeCard} onClose={closeCard} />}

      {opponentId && (
        <OpponentDrawer
          state={state}
          viewerId={viewerId}
          partnerId={opponentId}
          dispatch={dispatch}
          onClose={() => setOpponentId(null)}
        />
      )}

      {winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="animate-modal-in panel max-w-sm p-6 text-center">
            <div className="text-5xl">🏆</div>
            <h2 className="mt-2 text-2xl font-extrabold text-gold">{winner.name} wins!</h2>
            <p className="mt-1 text-sm text-white/60">Last solvent player standing. Paisa hi paisa!</p>
            <button className="btn-primary mt-4 w-full" onClick={onExit}>
              New game
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-16 right-4 z-40 flex flex-col items-end gap-1">
        {reactions?.map((r) => (
          <div key={r.id} className="reaction-float rounded-full bg-black/60 px-2 py-1 text-sm shadow">
            {r.emoji}
          </div>
        ))}
      </div>

      {error && (
        <div key={error} className="animate-toast-in fixed bottom-3 left-1/2 z-50 rounded-xl bg-red-700/90 px-3 py-2 text-xs font-semibold text-white shadow-lg">
          {error}
        </div>
      )}
    </div>
  );
}