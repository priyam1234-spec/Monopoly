import { DESI_TOKENS } from '../data/boardData.ts';
import { OWNABLE_TILE_IDS } from '../engine/rent.ts';
import type { GameState, PlayerId } from '../engine/types.ts';
import { AnimatedCash } from './AnimatedCash.tsx';

const TOKEN_EMOJI: Record<string, string> = Object.fromEntries(DESI_TOKENS.map((t) => [t.id, t.emoji]));

export function OpponentStrip({
  state,
  viewerId,
  onOpen,
}: {
  state: GameState;
  viewerId: PlayerId;
  onOpen: (id: PlayerId) => void;
}) {
  const opponents = state.players.filter((p) => p.id !== viewerId);
  const order = state.players;

  return (
    <div className="panel flex h-full flex-col gap-2 overflow-y-auto p-3">
      <div className="text-[11px] font-bold uppercase tracking-widest text-white/40">Players</div>
      {opponents.map((p) => {
        const owned = OWNABLE_TILE_IDS.filter((id) => state.props[id].ownerId === p.id).length;
        const turnIdx = order.findIndex((x) => x.id === p.id);
        const isTurn = state.players[state.currentIdx].id === p.id;
        return (
          <button
            key={p.id}
            onClick={() => onOpen(p.id)}
            className={`rounded-xl border px-2 py-2 text-left transition duration-200 hover:-translate-y-0.5 hover:bg-white/10 active:scale-[0.98] ${
              isTurn ? 'pulse-ring border-gold/70 bg-gold/10' : 'border-white/10 bg-black/20'
            } ${p.bankrupt ? 'opacity-40' : ''}`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex min-w-0 items-center gap-1">
                <span className="text-lg">{TOKEN_EMOJI[p.tokenId] ?? '🔘'}</span>
                <span className="truncate text-sm font-semibold" style={{ color: p.color }}>
                  {p.name}
                </span>
              </span>
              <span className="text-[10px] text-white/40">#{turnIdx + 1}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs">
              <AnimatedCash value={p.cash} className="font-bold text-gold" />
              <span className="text-white/50">
                {owned} props{p.inJail ? ' · 🚔' : ''}
                {p.bankrupt ? ' · OUT' : ''}
              </span>
            </div>
            <div className="mt-1 flex gap-[2px]">
              {OWNABLE_TILE_IDS.filter((id) => state.props[id].ownerId === p.id)
                .slice(0, 12)
                .map((id) => (
                  <span
                    key={id}
                    className="animate-pop h-1.5 w-1.5 rounded-full"
                    style={{ background: state.props[id].mortgaged ? '#666' : p.color }}
                  />
                ))}
            </div>
          </button>
        );
      })}
      <div className="mt-auto rounded-xl bg-black/20 p-2 text-[11px] text-white/50">
        Houses left: <span className="font-bold text-white">{state.houseSupply}</span> · Hotels left:{' '}
        <span className="font-bold text-white">{state.hotelSupply}</span>
      </div>
    </div>
  );
}
