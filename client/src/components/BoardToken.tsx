import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PawnEmblem, PlayerState } from '@shared/types';

interface BoardTokenProps {
  player: PlayerState;
  xPercent: number;
  yPercent: number;
  hopTick: number;
  isHopping: boolean;
  isActive: boolean;
  offsetX: number;
  offsetY: number;
  zIndex?: number;
}

const VALID_EMBLEMS = new Set<PawnEmblem>(['crown', 'rook', 'knight', 'bishop']);

function resolveEmblem(emblem: unknown): PawnEmblem {
  return typeof emblem === 'string' && VALID_EMBLEMS.has(emblem as PawnEmblem)
    ? (emblem as PawnEmblem)
    : 'crown';
}

const SculptedPieceBody: React.FC<{
  emblem: PawnEmblem;
  bodyTint: string;
  bodyGradId: string;
  goldGradId: string;
  jailed: boolean;
}> = ({ emblem, bodyTint, bodyGradId, goldGradId, jailed }) => {
  const jewel = jailed ? '#CBD5E1' : '#FFF8DC';

  switch (emblem) {
    case 'crown':
      return (
        <g data-emblem="crown">
          {/* Sculpted 3D Royal Crown: velvet dome + 5-point arched gold-trimmed crown */}
          {/* Inner cushion dome */}
          <ellipse cx="24" cy="28" rx="11.5" ry="9.5" fill={bodyTint} opacity="0.92" />
          {/* Lower flared pedestal collar */}
          <path
            d="M13 42.5 C15 39, 33 39, 35 42.5 C31.5 45, 16.5 45, 13 42.5 Z"
            fill={`url(#${goldGradId})`}
            stroke="#4B360B"
            strokeWidth="0.7"
          />
          {/* Main sculpted crown body */}
          <path
            d="M13.5 41.5 L10.5 22 L17.5 28.5 L24 14.5 L30.5 28.5 L37.5 22 L34.5 41.5 C30 43.8, 18 43.8, 13.5 41.5 Z"
            fill={bodyTint}
          />
          <path
            d="M13.5 41.5 L10.5 22 L17.5 28.5 L24 14.5 L30.5 28.5 L37.5 22 L34.5 41.5 C30 43.8, 18 43.8, 13.5 41.5 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Crown gold circlet band */}
          <path
            d="M13.8 36.2 Q24 39.2 34.2 36.2 L34.6 40.5 Q24 43.4 13.4 40.5 Z"
            fill={`url(#${goldGradId})`}
            stroke="#593F0D"
            strokeWidth="0.6"
          />
          {/* Center & side crown gems */}
          <circle cx="24" cy="38.5" r="2.1" fill={bodyTint} stroke={jewel} strokeWidth="0.9" />
          <circle cx="17.8" cy="38" r="1.3" fill={jewel} />
          <circle cx="30.2" cy="38" r="1.3" fill={jewel} />
          {/* Sculpted crown tip pearls / finials */}
          <circle cx="10.5" cy="20.5" r="2.3" fill={`url(#${goldGradId})`} stroke="#4B360B" strokeWidth="0.6" />
          <circle cx="24" cy="12.5" r="3.1" fill={`url(#${goldGradId})`} stroke="#4B360B" strokeWidth="0.7" />
          <circle cx="23.2" cy="11.6" r="1" fill="#FFFFFF" opacity="0.85" />
          <circle cx="37.5" cy="20.5" r="2.3" fill={`url(#${goldGradId})`} stroke="#4B360B" strokeWidth="0.6" />
          {/* Left specular highlight */}
          <path d="M16 34.5 L14.8 26.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
        </g>
      );

    case 'rook':
      return (
        <g data-emblem="rook">
          {/* Sculpted 3D Fortress Castle Rook: crenellated turret + tapered tower */}
          {/* Tapered tower shaft */}
          <path
            d="M14.2 42.8 L16.8 23.5 L31.2 23.5 L33.8 42.8 C29.5 45, 18.5 45, 14.2 42.8 Z"
            fill={bodyTint}
          />
          <path
            d="M14.2 42.8 L16.8 23.5 L31.2 23.5 L33.8 42.8 C29.5 45, 18.5 45, 14.2 42.8 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.4"
          />
          {/* Battlement parapet crown (3 merlons) */}
          <path
            d="M13 23.5 L13 13 L18.2 13 L18.2 17 L21.4 17 L21.4 12.5 L26.6 12.5 L26.6 17 L29.8 17 L29.8 13 L35 13 L35 23.5 Z"
            fill={bodyTint}
          />
          <path
            d="M13 23.5 L13 13 L18.2 13 L18.2 17 L21.4 17 L21.4 12.5 L26.6 12.5 L26.6 17 L29.8 17 L29.8 13 L35 13 L35 23.5 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Gold machicolation collar */}
          <rect
            x="14.5"
            y="22.2"
            width="19"
            height="3.2"
            rx="1.2"
            fill={`url(#${goldGradId})`}
            stroke="#4B360B"
            strokeWidth="0.6"
          />
          {/* Recessed fortress archway window */}
          <path
            d="M21.5 39.5 L21.5 32.5 C21.5 30.2, 26.5 30.2, 26.5 32.5 L26.5 39.5 Z"
            fill="#071611"
            stroke={`url(#${goldGradId})`}
            strokeWidth="1"
          />
          {/* Left tower specular highlight */}
          <line x1="18.2" y1="27" x2="17" y2="40" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
        </g>
      );

    case 'knight':
      return (
        <g data-emblem="knight">
          {/* Sculpted 3D Imperial Chess Knight: arched horse head, mane & neck */}
          <path
            d="M14.5 42.8 C15 35.5, 16.2 29, 17.5 23 C16.5 18.5, 18.8 13, 22.8 10.5 L24.5 7.5 L27 11.2 C31.5 12.5, 35.5 17, 36.2 21.8 C36.5 23.8, 34.8 25.5, 32.5 25.2 L28.2 24.2 C28.6 28.5, 32.2 35, 33.5 42.8 C29.2 45, 18.8 45, 14.5 42.8 Z"
            fill={bodyTint}
          />
          <path
            d="M14.5 42.8 C15 35.5, 16.2 29, 17.5 23 C16.5 18.5, 18.8 13, 22.8 10.5 L24.5 7.5 L27 11.2 C31.5 12.5, 35.5 17, 36.2 21.8 C36.5 23.8, 34.8 25.5, 32.5 25.2 L28.2 24.2 C28.6 28.5, 32.2 35, 33.5 42.8 C29.2 45, 18.8 45, 14.5 42.8 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Sculpted golden mane ridge along back of neck */}
          <path
            d="M21.5 13 C18.5 16.5, 17.5 22, 18.8 28.5"
            stroke={`url(#${goldGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Bridle & gleaming eye */}
          <circle cx="28.6" cy="16.8" r="1.5" fill={jewel} />
          <path d="M29.5 21.5 L34.5 22.2" stroke={`url(#${goldGradId})`} strokeWidth="1.2" strokeLinecap="round" />
          {/* Specular chest highlight */}
          <path d="M21.2 39.5 C21.8 34, 23 29.5, 24.2 26" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.42" />
        </g>
      );

    case 'bishop':
      return (
        <g data-emblem="bishop">
          {/* Sculpted 3D Sovereign Bishop Mitre: tapered dome, diagonal cleft & gold orb finial */}
          {/* Flared robe stem */}
          <path
            d="M14.5 42.8 C16.2 36, 18.6 31, 19.6 27.5 L28.4 27.5 C29.4 31, 31.8 36, 33.5 42.8 C29.5 45, 18.5 45, 14.5 42.8 Z"
            fill={bodyTint}
          />
          <path
            d="M14.5 42.8 C16.2 36, 18.6 31, 19.6 27.5 L28.4 27.5 C29.4 31, 31.8 36, 33.5 42.8 C29.5 45, 18.5 45, 14.5 42.8 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.4"
          />
          {/* Tall sculpted mitre dome */}
          <path
            d="M16.5 26.5 C15.2 20, 18.8 13.5, 24 10.2 C29.2 13.5, 32.8 20, 31.5 26.5 Z"
            fill={bodyTint}
          />
          <path
            d="M16.5 26.5 C15.2 20, 18.8 13.5, 24 10.2 C29.2 13.5, 32.8 20, 31.5 26.5 Z"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Iconic diagonal bishop cleft */}
          <path d="M23.5 14.5 L29.2 20.2" stroke={`url(#${goldGradId})`} strokeWidth="2.1" strokeLinecap="round" />
          {/* Gold neck collar */}
          <ellipse
            cx="24"
            cy="27"
            rx="7.6"
            ry="2.3"
            fill={`url(#${goldGradId})`}
            stroke="#4B360B"
            strokeWidth="0.6"
          />
          {/* Top gleaming gold orb finial */}
          <circle cx="24" cy="8.2" r="3.1" fill={`url(#${goldGradId})`} stroke="#4B360B" strokeWidth="0.7" />
          <circle cx="23.1" cy="7.3" r="1" fill="#FFFFFF" opacity="0.85" />
          {/* Left specular highlight */}
          <path d="M19.2 23.5 C19.2 19.5, 20.4 16, 22.2 13.8" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.48" />
        </g>
      );
  }
};

export const BoardToken: React.FC<BoardTokenProps> = ({
  player,
  xPercent,
  yPercent,
  hopTick,
  isHopping,
  isActive,
  offsetX,
  offsetY,
  zIndex = 30,
}) => {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const emblem = resolveEmblem(player.emblem);
  const bodyTint = player.inJail ? '#64748B' : player.color;
  const bodyGradId = `body-${uid}`;
  const goldGradId = `gold-${uid}`;
  const baseGradId = `base-${uid}`;

  return (
    <motion.div
      data-player-token={player.id}
      data-token-emblem={emblem}
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
      style={{ zIndex }}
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
    >
      <div className="relative flex flex-col items-center justify-end w-9 h-11 sm:w-10 sm:h-12">
        {/* 1. Detached elliptical ground shadow anchored to the 2D board plane */}
        <motion.span
          key={isHopping ? `shadow-${hopTick}` : 'shadow-idle'}
          animate={
            prefersReduced
              ? { scale: 1, opacity: 0.52 }
              : {
                  scale: isHopping ? [1, 0.52, 1.06, 1] : isActive ? [1, 0.9, 1] : 1,
                  opacity: isHopping ? [0.55, 0.22, 0.6, 0.52] : isActive ? [0.54, 0.42, 0.54] : 0.52,
                }
          }
          transition={
            isHopping
              ? { duration: 0.19, ease: 'easeOut' }
              : isActive
                ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
          }
          className="pointer-events-none absolute bottom-[1px] left-[54%] -translate-x-1/2 w-7 h-2.5 rounded-full bg-black/80 blur-[2.5px]"
        />

        {/* 2. Subtle Gold Pedestal Halo for Active Turn Player */}
        {isActive && !prefersReduced && (
          <motion.span
            animate={{ scale: [0.92, 1.28, 0.92], opacity: [0.55, 0.18, 0.55] }}
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute bottom-[1px] w-8 h-3 rounded-full border border-[#F5D77A]"
            style={{ boxShadow: '0 0 10px rgba(212,175,55,0.65)' }}
          />
        )}

        {/* 3. Delicate Gold Landing Ripple Ring on Hop Settle */}
        {isHopping && !prefersReduced && (
          <motion.span
            key={`ripple-${hopTick}`}
            initial={{ scale: 0.6, opacity: 0.85 }}
            animate={{ scale: 1.75, opacity: 0 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className="pointer-events-none absolute bottom-[2px] w-7 h-2.5 rounded-full border border-[#FCEBB6]"
          />
        )}

        {/* 4. Sculpted 3D Luxury Game Piece with Parabolic Hop + Squash/Settle */}
        <motion.div
          key={isHopping ? `hop-${hopTick}` : 'idle'}
          animate={
            prefersReduced
              ? { y: 0, scale: isActive ? 1.08 : 0.96 }
              : isHopping
                ? {
                    y: [0, -22, 0, -2, 0],
                    scaleX: [1, 0.94, 1.08, 1],
                    scaleY: [1, 1.08, 0.92, 1],
                  }
                : isActive
                  ? { y: [0, -2.5, 0], scale: 1.08 }
                  : { y: 0, scale: 0.95 }
          }
          transition={
            isHopping
              ? { duration: 0.19, ease: 'easeOut' }
              : isActive
                ? { y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }, scale: { duration: 0.2 } }
                : { type: 'spring', stiffness: 300, damping: 22 }
          }
          className="relative z-10 w-full h-full flex items-end justify-center"
          style={{
            transformOrigin: '50% 92%',
            filter: isActive
              ? 'drop-shadow(0 4px 6px rgba(0,0,0,0.65)) drop-shadow(0 0 7px rgba(212,175,55,0.55))'
              : 'drop-shadow(0 3px 4px rgba(0,0,0,0.6))',
          }}
        >
          <svg viewBox="0 0 48 58" className="w-full h-full overflow-visible" fill="none">
            <defs>
              {/* Multi-stop sculpted enamel body shading tinted with player's accentColor */}
              <linearGradient id={bodyGradId} x1="15%" y1="10%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
                <stop offset="28%" stopColor={bodyTint} stopOpacity="1" />
                <stop offset="74%" stopColor={bodyTint} stopOpacity="0.88" />
                <stop offset="100%" stopColor="#07130F" stopOpacity="0.96" />
              </linearGradient>

              {/* Brushed metallic champagne gold rim */}
              <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF5D4" />
                <stop offset="45%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#7A5A17" />
              </linearGradient>

              {/* Obsidian pedestal cylinder */}
              <linearGradient id={baseGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1B322A" />
                <stop offset="35%" stopColor="#0A1B16" />
                <stop offset="100%" stopColor="#040C09" />
              </linearGradient>
            </defs>

            {/* === STEPPED OBSIDIAN & GOLD 3/4 PEDESTAL BASE === */}
            <path
              d="M9 45.5 L9 49.5 C9 53.2, 15.7 55.8, 24 55.8 C32.3 55.8, 39 53.2, 39 49.5 L39 45.5 Z"
              fill={`url(#${baseGradId})`}
              stroke={`url(#${goldGradId})`}
              strokeWidth="1.3"
            />
            <ellipse
              cx="24"
              cy="45.5"
              rx="15"
              ry="5.2"
              fill="#0E251E"
              stroke={`url(#${goldGradId})`}
              strokeWidth="1.5"
            />
            <ellipse
              cx="24"
              cy="44.2"
              rx="10.8"
              ry="3.6"
              fill={`url(#${goldGradId})`}
              opacity="0.92"
            />

            {/* === SCULPTED 3D PIECE SILHOUETTE MATCHING PLAYER'S LOBBY EMBLEM === */}
            <SculptedPieceBody
              emblem={emblem}
              bodyTint={bodyTint}
              bodyGradId={bodyGradId}
              goldGradId={goldGradId}
              jailed={player.inJail}
            />

            {/* Jailed miniature prison-bar sheen */}
            {player.inJail && (
              <g opacity="0.72" stroke="#E2E8F0" strokeWidth="1.25" strokeLinecap="round">
                <line x1="20" y1="22" x2="19.5" y2="42" />
                <line x1="24" y1="21.5" x2="24" y2="42.8" />
                <line x1="28" y1="22" x2="28.5" y2="42" />
              </g>
            )}
          </svg>
        </motion.div>
      </div>
    </motion.div>
  );
};
