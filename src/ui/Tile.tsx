import type { CSSProperties } from 'react';
import { RAILWAY_RENT, UTILITY_MULTIPLIERS, formatMoney, getTile, isOwnable } from '../data/boardData.ts';
import type { BoardTile } from '../data/boardData.ts';
import type { GameState } from '../engine/types.ts';
import { tileColor } from './DeedPreview.tsx';

const ICONS: Record<string, string> = {
  go: '➡️',
  jail: '🚔',
  parking: '🅿️',
  police: '👮',
  chance: '❓',
  chest: '🎁',
  train: '🚆',
  bulb: '💡',
  tap: '🚰',
  tax: '🧾',
  luxury: '💎',
};

// UI-only display names (board data is untouched). A hyphen lets long names wrap cleanly.
const SHORT_NAMES: Record<number, string> = {
  2: 'Comm. Chest',
  17: 'Comm. Chest',
  33: 'Comm. Chest',
  3: 'Bhubanesh-war',
  23: 'Chandi-garh',
  5: 'Chennai Central',
  15: 'Howrah Jn',
  25: 'New Delhi Stn',
  35: 'CST Mumbai',
  12: 'Electric Co.',
};

const CORNER_LABEL: Record<number, string[]> = {
  0: ['GO'],
  10: ['Just', 'Visiting'],
  20: ['Free', 'Parking'],
  30: ['Go To', 'Jail'],
};

const RENT_LABELS = ['Rent', '1 house', '2 houses', '3 houses', '4 houses', 'Hotel'];

const NAME_FS = 'clamp(7px, 1.25cqw, 14px)';
const ABBR_FS = 'max(7px, 2cqw)';
const PRICE_FS = 'clamp(6.5px, 1.1cqw, 12px)';
const ICON_FS = 'clamp(10px, 1.7cqw, 20px)';
const CORNER_ICON_FS = 'clamp(14px, 3cqw, 32px)';

/** Where the hover card appears, so it never runs off the board edge. */
function tipPosition(id: number): string {
  if (id === 0) return 'bottom-full right-0 mb-1';
  if (id < 10) return 'bottom-full left-1/2 -translate-x-1/2 mb-1';
  if (id === 10) return 'bottom-full left-0 mb-1';
  if (id < 20) return 'left-full top-1/2 -translate-y-1/2 ml-1';
  if (id === 20) return 'top-full left-0 mt-1';
  if (id < 30) return 'top-full left-1/2 -translate-x-1/2 mt-1';
  if (id === 30) return 'top-full right-0 mt-1';
  return 'right-full top-1/2 -translate-y-1/2 mr-1';
}

function TipBody({ tile }: { tile: BoardTile }) {
  if (tile.type === 'PROPERTY') {
    return (
      <>
        <div className="text-white/70">Price {formatMoney(tile.price)} · Mortgage {formatMoney(tile.mortgageValue)}</div>
        <div className="mt-1 grid grid-cols-[1fr_auto] gap-x-3">
          {tile.rent.map((r, i) => (
            <div key={i} className="contents">
              <span className="text-white/60">{RENT_LABELS[i]}</span>
              <span className="text-right font-semibold">{formatMoney(r)}</span>
            </div>
          ))}
        </div>
        <div className="mt-1 text-white/60">House cost {formatMoney(tile.houseCost)}</div>
      </>
    );
  }
  if (tile.type === 'RAILWAY') {
    return (
      <>
        <div className="text-white/70">Price {formatMoney(tile.price)}</div>
        {RAILWAY_RENT.map((r, i) => (
          <div key={i} className="text-white/80">
            {i + 1} owned: {formatMoney(r)}
          </div>
        ))}
      </>
    );
  }
  if (tile.type === 'UTILITY') {
    return (
      <>
        <div className="text-white/70">Price {formatMoney(tile.price)}</div>
        <div className="text-white/80">1 owned: {UTILITY_MULTIPLIERS[0]}× dice</div>
        <div className="text-white/80">Both owned: {UTILITY_MULTIPLIERS[1]}× dice</div>
      </>
    );
  }
  if (tile.type === 'TAX') return <div className="text-white/80">Pay {formatMoney(tile.amount)}</div>;
  return <div className="text-white/60">{tile.type.replaceAll('_', ' ')}</div>;
}

export function Tile({
  tileId,
  state,
  heatmap,
  onSelect,
  style,
}: {
  tileId: number;
  state: GameState;
  heatmap: boolean;
  onSelect: (tileId: number) => void;
  style?: CSSProperties;
}) {
  const tile: BoardTile = getTile(tileId);
  const ps = state.props[tileId];
  const owner = ps?.ownerId ? state.players.find((p) => p.id === ps.ownerId) : null;
  const color = tileColor(tile);
  const corner = tileId % 10 === 0;
  const label = SHORT_NAMES[tileId] ?? tile.name;
  const abbr = tile.type === 'PROPERTY' ? label.replace(/[^A-Za-z]/g, '').slice(0, 3) : '';
  const bg = heatmap && owner ? `${owner.color}55` : 'rgba(14,14,17,0.9)';

  return (
    <div className="group relative h-full w-full hover:z-40">
      <button
        type="button"
        onClick={() => onSelect(tileId)}
        aria-label={tile.name}
        style={{ ...style, background: bg, borderColor: owner ? owner.color : 'rgba(255,255,255,0.1)' }}
        className={`relative flex h-full w-full flex-col overflow-hidden rounded-[4px] text-left transition duration-150 hover:brightness-125 active:scale-[0.97] ${
          owner ? 'border-2' : 'border'
        } ${tile.isHomeTurf ? 'ring-1 ring-gold' : ''}`}
      >
        {color && <div className="w-full shrink-0" style={{ background: color, height: 'clamp(5px, 1.1cqw, 12px)' }} />}

        {ps?.mortgaged && (
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgba(0,0,0,0.55) 0 4px, transparent 4px 8px)' }}
          />
        )}

        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-[1px] px-[3px] py-[2px] text-center">
          {corner ? (
            <>
              {tile.icon && <span className="leading-none" style={{ fontSize: CORNER_ICON_FS }}>{ICONS[tile.icon]}</span>}
              <span className="font-display font-extrabold uppercase leading-[1.05] text-ink" style={{ fontSize: NAME_FS }}>
                {CORNER_LABEL[tileId].map((l) => (
                  <span key={l} className="block">{l}</span>
                ))}
              </span>
            </>
          ) : (
            <>
              {tile.icon && <span className="leading-none" style={{ fontSize: ICON_FS }}>{ICONS[tile.icon] ?? '•'}</span>}
              <span className="tile-full w-full font-bold leading-[1.1] text-ink" style={{ fontSize: NAME_FS, overflowWrap: 'anywhere' }}>
                {label}
              </span>
              <span className="tile-abbr font-bold uppercase leading-none text-ink" style={{ fontSize: ABBR_FS }}>
                {abbr}
              </span>
              {isOwnable(tile) && (
                <span className="tile-price font-semibold leading-none text-gold" style={{ fontSize: PRICE_FS }}>
                  {formatMoney(tile.price)}
                </span>
              )}
            </>
          )}
          {ps?.buildings ? (
            <span key={ps.buildings} className="animate-pop leading-none" style={{ fontSize: 'clamp(9px, 1.4cqw, 16px)' }}>
              {ps.buildings === 5 ? '🏨' : `🏠${ps.buildings}`}
            </span>
          ) : null}
        </div>

        {owner && (
          <span
            key={owner.id}
            className="animate-pop absolute right-0 top-0 flex items-center justify-center rounded-bl font-bold text-black"
            style={{
              background: owner.color,
              width: 'clamp(10px, 1.7cqw, 18px)',
              height: 'clamp(10px, 1.7cqw, 18px)',
              fontSize: 'clamp(7px, 1.1cqw, 11px)',
            }}
          >
            {owner.name.charAt(0).toUpperCase()}
          </span>
        )}
      </button>

      <div role="tooltip" className={`tile-tooltip hidden lg:block ${tipPosition(tileId)}`}>
        <div className="font-display text-[13px] font-bold leading-tight text-gold">{tile.name}</div>
        <TipBody tile={tile} />
        {isOwnable(tile) && (
          <div className="mt-1 border-t border-white/10 pt-1 text-white/80">
            {owner ? `Owner: ${owner.name}` : 'Unowned'}
            {ps?.mortgaged ? ' · Mortgaged' : ''}
          </div>
        )}
      </div>
    </div>
  );
}