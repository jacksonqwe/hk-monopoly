import React from 'react';
import { motion } from 'framer-motion';
import {
  Compass,
  Droplets,
  HelpCircle,
  Landmark,
  Lock,
  ShieldAlert,
  Sparkles,
  Trees,
  Zap,
} from 'lucide-react';
import { COLOR_GROUP_HEX, formatHKD } from '@shared/boardData';
import { BoardTileData, PlayerState, PropertyState } from '@shared/types';
import { MtrEmblem } from './SvgIcons';

export type BoardSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';

interface BoardTileProps {
  tile: BoardTileData;
  side: BoardSide;
  gridColumn: number;
  gridRow: number;
  propertyState?: PropertyState;
  owner?: PlayerState;
  isHighlighted?: boolean;
  onClick: (tile: BoardTileData) => void;
}

/* Crisp Isometric 3D Miniature House / Hotel Blocks that pop up on build */
const Building3D: React.FC<{ isHotel?: boolean }> = ({ isHotel = false }) => (
  <motion.div
    initial={{ scale: 0, y: 6 }}
    animate={{ scale: 1, y: 0 }}
    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
    className="relative shrink-0"
    style={{
      width: isHotel ? '12px' : '8px',
      height: isHotel ? '10px' : '8px',
    }}
    title={isHotel ? '五星酒店' : '洋房'}
  >
    <div
      className="w-full h-full rounded-[2px]"
      style={
        isHotel
          ? {
              background: 'linear-gradient(135deg, #FFF3C4 0%, #D4AF37 52%, #9B7420 100%)',
              boxShadow: '1.5px 2px 0 #5C4312, 0 3px 5px rgba(0,0,0,0.45)',
              border: '0.8px solid #FFF8DC',
            }
          : {
              background: 'linear-gradient(135deg, #6EE7B7 0%, #1F7A54 55%, #0E4730 100%)',
              boxShadow: '1.5px 1.5px 0 #07291B, 0 2px 3px rgba(0,0,0,0.4)',
              border: '0.6px solid #D1FAE5',
            }
      }
    />
  </motion.div>
);

export const BoardTile: React.FC<BoardTileProps> = ({
  tile,
  side,
  gridColumn,
  gridRow,
  propertyState,
  owner,
  isHighlighted,
  onClick,
}) => {
  const bandColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : undefined;

  const isVertical = side === 'left' || side === 'right';
  const propertyFlexClass =
    side === 'bottom'
      ? 'flex-col'
      : side === 'top'
        ? 'flex-col-reverse'
        : side === 'left'
          ? 'flex-row-reverse'
          : 'flex-row';

  const bandSizeClass =
    side === 'bottom'
      ? 'w-full h-[22%] border-b shrink-0'
      : side === 'top'
        ? 'w-full h-[22%] border-t shrink-0'
        : side === 'left'
          ? 'h-full w-[22%] border-l shrink-0'
          : 'h-full w-[22%] border-r shrink-0';

  return (
    <button
      type="button"
      onClick={() => onClick(tile)}
      style={{ gridColumn, gridRow }}
      className={`group relative ivory-paper-bg border border-[#C5A059]/65 text-[#1E1B18] transition-all duration-150 focus:outline-none overflow-hidden select-none cursor-pointer ${
        isHighlighted
          ? 'ring-2 ring-[#D4AF37] ring-inset z-10 brightness-[1.04]'
          : 'hover:brightness-[1.03] hover:z-10'
      }`}
      title={`${tile.name}${tile.price ? ` (${formatHKD(tile.price)})` : ''}`}
    >
      {/* Subtle owner tint border */}
      {owner && (
        <span
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{ boxShadow: `inset 0 0 0 2.5px ${owner.color}` }}
        />
      )}

      {/* Tile Interior */}
      {tile.type === 'property' ? (
        <div className={`w-full h-full flex ${propertyFlexClass}`}>
          {bandColor && (
            <div
              className={`${bandSizeClass} border-[#1E1B18]/15 flex items-center justify-center gap-0.5`}
              style={{ backgroundColor: bandColor }}
            >
              {propertyState && propertyState.houses > 0 && (
                <div className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-[2px]`}>
                  {propertyState.houses === 5 ? (
                    <Building3D isHotel />
                  ) : (
                    Array.from({ length: propertyState.houses }).map((_, i) => (
                      <Building3D key={i} />
                    ))
                  )}
                </div>
              )}
            </div>
          )}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-between py-1 px-0.5">
            <span className="font-serif-hk font-bold text-[10px] sm:text-[11px] leading-tight tracking-tight text-[#1E1B18] text-center line-clamp-2">
              {tile.name}
            </span>
            <span className="font-sans-ui tabular-nums text-[9px] sm:text-[10px] font-semibold text-[#1E1B18]/75">
              {tile.price ? formatHKD(tile.price) : ''}
            </span>
          </div>
        </div>
      ) : side === 'corner' ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 p-1 text-center">
          {tile.type === 'go' && (
            <>
              <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-[#A93226]" strokeWidth={1.75} />
              <span className="font-serif-hk font-black text-xs sm:text-sm text-[#1E1B18] tracking-wide">
                {tile.name}
              </span>
              <span className="font-sans-ui tabular-nums text-[9px] font-semibold text-[#2E7D5B]">+$2,000</span>
            </>
          )}
          {tile.type === 'jail' && (
            <>
              <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-[#7C4D3A]" strokeWidth={1.75} />
              <span className="font-serif-hk font-bold text-[10px] sm:text-[11px] leading-tight text-[#1E1B18]">
                {tile.name}
              </span>
            </>
          )}
          {tile.type === 'freeParking' && (
            <>
              <Trees className="w-4 h-4 sm:w-5 sm:h-5 text-[#2E7D5B]" strokeWidth={1.75} />
              <span className="font-serif-hk font-bold text-[9.5px] sm:text-[10.5px] leading-tight text-[#1E1B18]">
                {tile.name}
              </span>
            </>
          )}
          {tile.type === 'goToJail' && (
            <>
              <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 text-[#C0392B]" strokeWidth={1.75} />
              <span className="font-serif-hk font-bold text-[11px] sm:text-xs text-[#1E1B18]">{tile.name}</span>
            </>
          )}
        </div>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-between py-1 px-0.5 text-center">
          <span className="font-serif-hk font-bold text-[9.5px] sm:text-[10.5px] leading-tight text-[#1E1B18]">
            {tile.name}
          </span>
          <div className="my-auto text-[#1E1B18]/80">
            {tile.type === 'mtr' && <MtrEmblem className="w-4 h-4 text-[#A93226]" />}
            {tile.type === 'utility' &&
              (tile.id === 12 ? (
                <Zap className="w-3.5 h-3.5 text-[#C5A059]" strokeWidth={2} />
              ) : (
                <Droplets className="w-3.5 h-3.5 text-[#5B9BD5]" strokeWidth={2} />
              ))}
            {tile.type === 'chance' && <HelpCircle className="w-4 h-4 text-[#D97736]" strokeWidth={1.9} />}
            {tile.type === 'fate' && <Sparkles className="w-4 h-4 text-[#1F3A68]" strokeWidth={1.9} />}
            {tile.type === 'tax' && <Landmark className="w-3.5 h-3.5 text-[#7C4D3A]" strokeWidth={1.9} />}
          </div>
          {(tile.price || tile.taxAmount) && (
            <span className="font-sans-ui tabular-nums text-[8.5px] sm:text-[9.5px] font-semibold text-[#1E1B18]/75">
              {tile.price ? formatHKD(tile.price) : formatHKD(tile.taxAmount!)}
            </span>
          )}
        </div>
      )}

      {/* Owner corner dot */}
      {owner && (
        <span
          className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-[#F4EFE6] shadow-sm"
          style={{ backgroundColor: owner.color }}
        />
      )}
    </button>
  );
};
