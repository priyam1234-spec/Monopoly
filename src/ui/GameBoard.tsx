import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DESI_TOKENS } from '../data/boardData.ts';
import type { GameState, Player } from '../engine/types.ts';
import { Tile } from './Tile.tsx';
import { playSound } from '../utils/soundEffects.ts';

const TOKEN_EMOJI: Record<string, string> = Object.fromEntries(DESI_TOKENS.map((t) => [t.id, t.emoji]));

// Corner tiles are 1.5x the size of a normal tile (weights of the 11 grid tracks).
const CORNER = 1.5;
const TOTAL = 9 + 2 * CORNER;

function cellFor(tileId: number): { row: number; col: number } {
  if (tileId <= 10) return { row: 11, col: 11 - tileId };
  if (tileId <= 20) return { row: 21 - tileId, col: 1 };
  if (tileId <= 30) return { row: 1, col: tileId - 19 };
  return { row: tileId - 29, col: 11 };
}

/** Center of grid track i (1..11) as a fraction of the usable board size. */
function trackCenter(i: number): number {
  const before = i === 1 ? 0 : CORNER + (i - 2);
  const w = i === 1 || i === 11 ? CORNER : 1;
  return (before + w / 2) / TOTAL;
}

function tileCenter(tileId: number): { left: string; top: string } {
  const { row, col } = cellFor(tileId);
  // 26px = 2*3px padding + 10 gaps * 2px
  return {
    left: `calc(3px + ${trackCenter(col)} * (100% - 26px) + ${col - 1} * 2px)`,
    top: `calc(3px + ${trackCenter(row)} * (100% - 26px) + ${row - 1} * 2px)`,
  };
}

type TokenAxis = 'x' | 'y' | 'diag';

/**
 * Tokens are nudged toward the board-centre edge of their tile so they sit on
 * the colour band instead of covering the city name in the middle of the tile.
 * Offsets are in cqw (% of board width) so they scale with the board.
 */
function tileAnchor(tileId: number): { dx: number; dy: number; axis: TokenAxis } {
  if (tileId === 0) return { dx: 2, dy: -2, axis: 'diag' };
  if (tileId === 10) return { dx: -2, dy: -2, axis: 'diag' };
  if (tileId === 20) return { dx: -2, dy: 2, axis: 'diag' };
  if (tileId === 30) return { dx: 2, dy: 2, axis: 'diag' };
  if (tileId < 10) return { dx: 0, dy: -2, axis: 'x' };
  if (tileId < 20) return { dx: 2, dy: 0, axis: 'y' };
  if (tileId < 30) return { dx: 0, dy: 2, axis: 'y' };
  return { dx: -2, dy: 0, axis: 'y' };
}

/** Spread multiple tokens in a line along the tile edge so none sit on the name. */
function tokenSpread(slot: number, count: number, axis: TokenAxis): { dx: number; dy: number } {
  if (count <= 1) return { dx: 0, dy: 0 };
  const t = (slot - (count - 1) / 2) * 1.4;
  if (axis === 'x') return { dx: t, dy: 0 };
  if (axis === 'y') return { dx: 0, dy: t };
  return { dx: t * 0.72, dy: t * 0.72 };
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
  const [stepMs, setStepMs] = useState(120);

  useEffect(() => {
    const start = posRef.current;
    if (start === target) return;
    const forward = (target - start + 40) % 40;
    const backward = (start - target + 40) % 40;
    const dir = forward <= backward ? 1 : -1;
    const steps = Math.min(forward, backward);
    // Faster hop for long moves, slightly slower for short ones.
    const delay = steps > 8 ? 90 : 130;
    setStepMs(delay);
    const id = window.setInterval(() => {
      posRef.current = (posRef.current + dir + 40) % 40;
      setPos(posRef.current);
      playSound('step');
      if (posRef.current === target) window.clearInterval(id);
    }, delay);
    return () => window.clearInterval(id);
  }, [target]);

  const { left, top } = tileCenter(pos);
  const anchor = tileAnchor(pos);
  const spread = tokenSpread(slot, count, anchor.axis);
  const dx = anchor.dx + spread.dx;
  const dy = anchor.dy + spread.dy;
  const size = 'clamp(14px, 2.2cqw, 28px)';

  return (
    <span
      className="pointer-events-none absolute z-20 flex items-center justify-center rounded-full leading-none"
      style={{
        left,
        top,
        width: size,
        height: size,
        fontSize: 'clamp(8px, 1.5cqw, 17px)',
        background: 'rgba(0,0,0,0.92)',
        boxShadow: `0 0 0 2px ${player.color}, 0 3px 8px rgba(0,0,0,0.7)${
          isCurrent ? ', 0 0 12px 3px rgba(242,193,78,0.85)' : ''
        }`,
        transform: `translate(calc(-50% + ${dx}cqw), calc(-50% + ${dy}cqw))`,
        transition: `left ${stepMs}ms linear, top ${stepMs}ms linear, transform ${stepMs}ms linear`,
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

  const tracks = `minmax(0, ${CORNER}fr) repeat(9, minmax(0, 1fr)) minmax(0, ${CORNER}fr)`;

  // The board is always a square that fits the screen: as wide as the column,
  // but never taller than the viewport minus the header/padding (~130px).
  return (
    <div
      className="relative mx-auto"
      style={{
        width: 'min(100%, calc(100dvh - 130px))',
        aspectRatio: '1 / 1',
        containerType: 'inline-size',
      }}
    >
      <div
        className="animate-board-in grid h-full w-full gap-[2px] rounded-xl bg-feltdark/80 p-[3px] shadow-2xl ring-1 ring-white/10"
        style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}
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