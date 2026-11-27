import { formatMoney, getTile, isOwnable } from '../data/boardData.ts';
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
  style?: React.CSSProperties;
}) {
  const tile: BoardTile = getTile(tileId);
  const ps = state.props[tileId];
  const owner = ps?.ownerId ? state.players.find((p) => p.id === ps.ownerId) : null;
  const color = tileColor(tile);
  const corner = tileId % 10 === 0;

  const bg = heatmap && owner ? `${owner.color}55` : 'rgba(11,19,42,0.76)';

  return (
    <button
      type="button"
      onClick={() => onSelect(tileId)}
      style={{ ...style, background: bg, borderColor: owner ? owner.color : 'rgba(255,255,255,0.08)' }}
      className={`relative flex h-full w-full flex-col overflow-hidden rounded-[3px] border p-1 text-left transition duration-150 hover:z-10 hover:brightness-125 active:scale-[0.97] ${
        tile.isHomeTurf ? 'ring-1 ring-gold' : ''
      } ${corner ? 'items-center justify-center text-center' : ''}`}
      title={tile.name}
    >
      {color && <div className="h-2 w-full shrink-0 rounded-sm" style={{ background: color }} />}

      {ps?.mortgaged && (
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(0,0,0,0.55) 0 4px, transparent 4px 8px)',
          }}
        />
      )}

      <div className={`relative flex min-h-0 flex-1 flex-col ${corner ? 'items-center justify-center' : ''} px-0.5`}>
        {tile.icon && <span className="text-[12px] leading-none sm:text-[14px]">{ICONS[tile.icon] ?? '•'}</span>}
        <span
          className={`w-full truncate font-semibold leading-tight ${
            corner ? 'text-[8px] sm:text-[10px]' : 'text-[8px] sm:text-[10px] lg:text-[11px]'
          }`}
        >
          {tile.name}
        </span>
        {isOwnable(tile) && <span className="text-[7px] text-white/60 sm:text-[9px]">{formatMoney(tile.price)}</span>}
        {ps?.buildings ? (
          <span key={ps.buildings} className="animate-pop text-[10px] leading-none sm:text-[12px]">
            {ps.buildings === 5 ? '🏨' : `🏠${ps.buildings}`}
          </span>
        ) : null}
      </div>

      {owner && (
        <span
          key={owner.id}
          className="animate-pop absolute right-0 top-0 flex h-3 w-3 items-center justify-center rounded-bl text-[7px] font-bold text-black sm:h-3.5 sm:w-3.5 sm:text-[9px]"
          style={{ background: owner.color }}
          title={`Owned by ${owner.name}`}
        >
          {owner.name.charAt(0).toUpperCase()}
        </span>
      )}
    </button>
  );
}
