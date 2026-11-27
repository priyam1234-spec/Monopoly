import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DESI_TOKENS } from '../data/boardData.ts';
import type { GameState, Player } from '../engine/types.ts';
import { Tile } from './Tile.tsx';

const TOKEN_EMOJI: Record<string, string> = Object.fromEntries(DESI_TOKENS.map((t) => [t.id, t.emoji]));

function cellFor(tileId: number): { row: number; col: number } {
  if (tileId <= 10) return { row: 11, col: 11 - tileId };
  if (tileId <= 20) return { row: 21 - tileId, col: 1 };
  if (tileId <= 30) return { row: 1, col: tileId - 19 };
  return { row: tileId - 29, col: 11 };
}

const CELL = 'calc((100% - 26px) / 11)';

function tileCenter(tileId: number): { left: string; top: string } {
  const { row, col } = cellFor(tileId);
  return {
    left: `calc(3px + ${col - 0.5} * ${CELL} + ${col - 1} * 2px)`,
    top: `calc(3px + ${row - 0.5} * ${CELL} + ${row - 1} * 2px)`,
  };
}

/** Offsets are in cqw (% of board width) so they scale with the board. */
function tokenOffset(slot: number, count: number): { dx: number; dy: number } {
  if (count <= 1) return { dx: 0, dy: 0 };
  const angle = (Math.PI * 2 * slot) / count - Math.PI / 2;
  const radius = count === 2 ? 1.4 : 1.8;
  return { dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius };
}

function AnimatedToken({
  player,
  slot,
  count,
  isCurrent,
}: {
  player: Player;
  slot: number;
  count: number;
  isCurrent: boolean;
}) {
  const target = player.position;
  const posRef = useRef(target);
  const [pos, setPos] = useState(target);
  const [stepMs, setStepMs] = useState(140);

  useEffect(() => {
    const start = posRef.current;
    if (start === target) return;
    const forward = (target - start + 40) % 40;
    const backward = (start - target + 40) % 40;
    const dir = forward <= backward ? 1 : -1;
    const steps = Math.min(forward, backward);
    const delay = steps > 8 ? 150 : 240;
    setStepMs(delay);
    const id = window.setInterval(() => {
      posRef.current = (posRef.current + dir + 40) % 40;
      setPos(posRef.current);
      if (posRef.current === target) window.clearInterval(id);
    }, delay);
    return () => window.clearInterval(id);
  }, [target]);

  const { left, top } = tileCenter(pos);
  const { dx, dy } = tokenOffset(slot, count);
  const size = 'clamp(18px, 2.9cqw, 34px)';

  return (
    <span
      className="pointer-events-none absolute z-20 flex items-center justify-center rounded-full leading-none"
      style={{
        left,
        top,
        width: size,
        height: size,
        fontSize: 'clamp(11px, 1.85cqw, 22px)',
        background: 'rgba(0,0,0,0.92)',
        boxShadow: `0 0 0 2px ${player.color}, 0 3px 8px rgba(0,0,0,0.7)${
          isCurrent ? ', 0 0 12px 3px rgba(242,193,78,0.85)' : ''
        }`,
        transform: `translate(calc(-50% + ${dx}cqw), calc(-50% + ${dy}cqw))`,
        transition: `left ${stepMs}ms linear, top ${stepMs}ms linear`,
      }}
      title={player.name}
    >
      {TOKEN_EMOJI[player.tokenId] ?? '🔘'}
    </span>
  );
}

export function GameBoard({
  state,
  heatmap,
  selectedTileId,
  onSelect,
  center,
  overlay,
}: {
  state: GameState;
  heatmap: boolean;
  selectedTileId: number | null;
  onSelect: (tileId: number) => void;
  center: ReactNode;
  overlay?: ReactNode;
}) {
  const alive = state.players.filter((p) => !p.bankrupt);
  const currentId = state.players[state.currentIdx]?.id;
  const counts = new Map<number, number>();
  const slots = new Map<string, number>();
  for (const p of alive) {
    const slot = counts.get(p.position) ?? 0;
    slots.set(p.id, slot);
    counts.set(p.position, slot + 1);
  }

  return (
    <div
      className="relative mx-auto"
      style={{ width: 'min(100%, 1100px, calc(100vh - 100px))', containerType: 'inline-size' }}
    >
      <div
        className="animate-board-in grid aspect-square w-full gap-[2px] rounded-xl bg-feltdark/80 p-[3px] shadow-2xl ring-1 ring-white/10"
        style={{ gridTemplateColumns: 'repeat(11, minmax(0, 1fr))', gridTemplateRows: 'repeat(11, minmax(0, 1fr))' }}
      >
        {Array.from({ length: 40 }, (_, id) => {
          const { row, col } = cellFor(id);
          return (
            <div key={id} style={{ gridRow: row, gridColumn: col }} className="min-h-0 min-w-0">
              <Tile
                tileId={id}
                state={state}
                heatmap={heatmap}
                onSelect={onSelect}
                style={selectedTileId === id ? { outline: '2px solid #f2c14e', outlineOffset: '1px' } : undefined}
              />
            </div>
          );
        })}
        <div
          className="flex min-h-0 flex-col overflow-hidden rounded-lg p-2 sm:p-3"
          style={{
            gridRow: '2 / 11',
            gridColumn: '2 / 11',
            backgroundColor: 'rgba(0,0,0,0.55)',
            backgroundImage: 'radial-gradient(circle at 50% 35%, rgba(242,193,78,0.08), transparent 65%), var(--board-texture)',
            boxShadow: 'inset 0 0 40px rgba(0,0,0,0.6)',
          }}
        >
          {center}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 z-20">
        {alive.map((p) => (
          <AnimatedToken
            key={p.id}
            player={p}
            slot={slots.get(p.id) ?? 0}
            count={counts.get(p.position) ?? 1}
            isCurrent={p.id === currentId}
          />
        ))}
      </div>

      {overlay}
    </div>
  );
}