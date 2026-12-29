import React from 'react';
import { motion } from 'framer-motion';
import { PlayerState } from '@shared/types';
import { ChessPawnSvg } from './SvgIcons';

interface PawnTokenProps {
  player: PlayerState;
  xPercent: number;
  yPercent: number;
  hopTick: number;
  isHopping: boolean;
  isActive: boolean;
  is3DView: boolean;
  offsetX: number;
  offsetY: number;
}

export const PawnToken: React.FC<PawnTokenProps> = ({
  player,
  xPercent,
  yPercent,
  hopTick,
  isHopping,
  isActive,
  is3DView,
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
        y: offsetY,
      }}
      transition={{
        left: { type: 'spring', stiffness: 320, damping: 24 },
        top: { type: 'spring', stiffness: 320, damping: 24 },
        x: { type: 'spring', stiffness: 300, damping: 22 },
        y: { type: 'spring', stiffness: 300, damping: 22 },
      }}
      style={{
        transformStyle: 'preserve-3d',
      }}
    >
      <div
        className="relative flex flex-col items-center justify-center"
        style={{
          transform: is3DView ? 'rotateX(-18deg) translateY(-5px)' : 'none',
          transition: 'transform 0.55s ease',
        }}
      >
        {/* Ground contact shadow that shrinks when hopping */}
        <motion.span
          animate={{
            scale: isHopping ? [1, 0.58, 1] : 1,
            opacity: isHopping ? [0.55, 0.25, 0.55] : 0.55,
          }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="absolute -bottom-1 w-5 h-2 rounded-full bg-black blur-[2px]"
        />

        {/* Standing 3D metallic pawn with parabolic hop keyed cleanly on hopTick (outer div keeps smooth x/y spring!) */}
        <motion.div
          key={isHopping ? `hop-${hopTick}` : 'idle'}
          animate={{
            y: isHopping ? [0, -20, 0] : 0,
            scale: isHopping ? [1, 1.18, 1] : isActive ? 1.12 : 0.96,
          }}
          transition={{
            y: isHopping ? { duration: 0.175, ease: 'easeOut' } : { type: 'spring', stiffness: 300, damping: 20 },
            scale: { duration: 0.175 },
          }}
          className="relative flex items-center justify-center"
          style={{
            filter: isActive
              ? 'drop-shadow(0 5px 8px rgba(0,0,0,0.65)) drop-shadow(0 0 8px rgba(212,175,55,0.65))'
              : 'drop-shadow(0 3px 4px rgba(0,0,0,0.55))',
          }}
        >
          {isActive && (
            <span
              className="absolute -inset-1.5 rounded-full animate-ping opacity-30"
              style={{ backgroundColor: '#D4AF37' }}
            />
          )}
          <ChessPawnSvg
            emblem={player.emblem}
            color={player.color}
            className="w-7 h-7 sm:w-8 sm:h-8 relative z-10"
          />
        </motion.div>
      </div>
    </motion.div>
  );
};
