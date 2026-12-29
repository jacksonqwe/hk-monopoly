import React from 'react';
import { motion } from 'framer-motion';
import { PlayerState } from '@shared/types';
import { ChessPawnSvg } from './SvgIcons';

interface PawnTokenProps {
  player: PlayerState;
  xPercent: number;
  yPercent: number;
  isHopping: boolean;
  isActive: boolean;
  offsetX: number;
  offsetY: number;
}

export const PawnToken: React.FC<PawnTokenProps> = ({
  player,
  xPercent,
  yPercent,
  isHopping,
  isActive,
  offsetX,
  offsetY,
}) => {
  return (
    <motion.div
      className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
      initial={false}
      animate={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        x: offsetX,
        y: isHopping ? [offsetY, offsetY - 16, offsetY] : offsetY,
        scale: isHopping ? [1, 1.18, 1] : isActive ? 1.08 : 0.96,
      }}
      transition={{
        left: { type: 'spring', stiffness: 320, damping: 24 },
        top: { type: 'spring', stiffness: 320, damping: 24 },
        y: isHopping
          ? { duration: 0.175, ease: 'easeOut' }
          : { type: 'spring', stiffness: 300, damping: 22 },
        scale: { duration: 0.175 },
      }}
      style={{
        filter: isActive
          ? 'drop-shadow(0 4px 6px rgba(14,42,34,0.65))'
          : 'drop-shadow(0 2px 3px rgba(30,27,24,0.45))',
      }}
    >
      <div className="relative flex items-center justify-center">
        {isActive && (
          <span
            className="absolute -inset-1 rounded-full animate-ping opacity-30"
            style={{ backgroundColor: player.color }}
          />
        )}
        <ChessPawnSvg
          emblem={player.emblem}
          color={player.color}
          className="w-6 h-6 sm:w-7 sm:h-7 relative z-10"
        />
      </div>
    </motion.div>
  );
};
