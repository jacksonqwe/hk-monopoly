import React from 'react';
import { FishPrawnCrabSymbol, MemoryIconId, RpsChoice } from '@shared/types';

/** Custom glossy SVG emblems for 魚蝦蟹 (Fish-Prawn-Crab) */
export const FishPrawnCrabSvg: React.FC<{ symbol: FishPrawnCrabSymbol; className?: string }> = ({
  symbol,
  className = 'w-10 h-10',
}) => {
  switch (symbol) {
    case 'fish':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <path d="M12 32 C18 20, 34 18, 45 28 L54 20 L51 32 L54 44 L45 36 C34 46, 18 44, 12 32 Z" fill="#EF4444" stroke="#FFF3C4" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M22 26 Q30 32 22 38" stroke="#FCEBB6" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="19" cy="29.5" r="2.2" fill="#FFFDF7" />
          <circle cx="18.6" cy="29.5" r="1.1" fill="#0A1914" />
        </svg>
      );
    case 'prawn':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <path d="M44 19 C32 15, 18 22, 18 35 C18 44, 27 49, 38 46 C44 44, 46 39, 43 36 C38 39, 29 38, 28 33 C27 27, 36 24, 44 26 Z" fill="#10B981" stroke="#FFF3C4" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M44 20 Q51 16 54 22 M45 23 Q53 23 55 29" stroke="#FCEBB6" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="40" cy="22" r="1.8" fill="#FFFDF7" />
        </svg>
      );
    case 'crab':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <ellipse cx="32" cy="35" rx="14" ry="10" fill="#22C55E" stroke="#FFF3C4" strokeWidth="1.8" />
          <path d="M22 27 C17 20, 17 15, 23 16 C21 19, 23 21, 26 22 M42 27 C47 20, 47 15, 41 16 C43 19, 41 21, 38 22" stroke="#22C55E" strokeWidth="4" strokeLinecap="round" />
          <path d="M18 36 L11 39 M19 40 L13 45 M46 36 L53 39 M45 40 L51 45" stroke="#FCEBB6" strokeWidth="2" strokeLinecap="round" />
          <circle cx="27" cy="31" r="1.8" fill="#0A1914" />
          <circle cx="37" cy="31" r="1.8" fill="#0A1914" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="19" fill="#E5B84B" stroke="#FFF3C4" strokeWidth="2" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#855E15" strokeWidth="1.4" strokeDasharray="3 3" />
          <rect x="26" y="26" width="12" height="12" rx="1.5" fill="#0A241C" stroke="#FFF3C4" strokeWidth="1.6" />
        </svg>
      );
    case 'gourd':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <path d="M32 13 C36 13, 39 17, 38 22 C37 26, 35 28, 36 30 C43 32, 46 39, 43 45 C40 50, 24 50, 21 45 C18 39, 21 32, 28 30 C29 28, 27 26, 26 22 C25 17, 28 13, 32 13 Z" fill="#38BDF8" stroke="#FFF3C4" strokeWidth="1.8" />
          <path d="M27 30 L37 30" stroke="#EF4444" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M32 13 L35 9" stroke="#E5B84B" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'rooster':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="29" fill="#0A241C" stroke="#E5B84B" strokeWidth="2.2" />
          <path d="M22 44 C20 35, 24 27, 31 25 C34 24, 37 21, 38 18 C42 20, 44 24, 42 29 C46 31, 47 38, 43 44 Z" fill="#F97316" stroke="#FFF3C4" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M33 17 C35 13, 39 13, 40 16 C43 15, 45 18, 42 20" fill="#EF4444" />
          <polygon points="43,23 50,25 43,27" fill="#FACC15" />
          <circle cx="39" cy="23" r="1.5" fill="#0A1914" />
        </svg>
      );
  }
};

/** Custom HK luxury SVG icons for 記憶翻牌 (Memory Match) */
export const MemoryIconSvg: React.FC<{ icon: MemoryIconId; className?: string }> = ({
  icon,
  className = 'w-9 h-9',
}) => {
  switch (icon) {
    case 'junk':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 31 L36 31 L32 38 L16 38 Z" fill="#D4AF37" stroke="#FFF3C4" strokeWidth="1.5" />
          <path d="M24 10 L24 31 M24 12 C33 15, 36 22, 34 29 L24 28 Z" fill="#C0392B" stroke="#FFF3C4" strokeWidth="1.4" />
          <path d="M22 15 C15 17, 13 23, 14 28 L22 28 Z" fill="#E11D48" stroke="#FFF3C4" strokeWidth="1.4" />
        </svg>
      );
    case 'bauhinia':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M24 24 C20 16, 22 9, 27 10 C30 11, 29 18, 24 24 Z"
              fill="#F5D77A"
              stroke="#FFF8DC"
              strokeWidth="1.1"
              transform={`rotate(${deg} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="3" fill="#0E2A22" stroke="#FCEBB6" strokeWidth="1.2" />
        </svg>
      );
    case 'tram':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="13" y="11" width="22" height="27" rx="4" fill="#10B981" stroke="#FCEBB6" strokeWidth="1.6" />
          <rect x="16" y="15" width="16" height="7" rx="1.5" fill="#E0F2FE" />
          <rect x="16" y="25" width="16" height="7" rx="1.5" fill="#E0F2FE" />
          <line x1="24" y1="6" x2="24" y2="11" stroke="#D4AF37" strokeWidth="2" />
          <circle cx="18" cy="35" r="1.5" fill="#FCEBB6" />
          <circle cx="30" cy="35" r="1.5" fill="#FCEBB6" />
        </svg>
      );
    case 'ferry':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M9 31 L39 31 L35 37 L13 37 Z" fill="#0EA5E9" stroke="#FFF3C4" strokeWidth="1.5" />
          <rect x="14" y="22" width="20" height="9" rx="2" fill="#FAF3E3" stroke="#10B981" strokeWidth="1.5" />
          <rect x="20" y="15" width="8" height="7" rx="1" fill="#10B981" stroke="#FCEBB6" strokeWidth="1.3" />
          <line x1="18" y1="26" x2="30" y2="26" stroke="#10B981" strokeWidth="2" />
        </svg>
      );
    case 'peak_tram':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <line x1="8" y1="39" x2="40" y2="17" stroke="#D4AF37" strokeWidth="2.2" />
          <g transform="rotate(-33 24 25)">
            <rect x="12" y="17" width="24" height="12" rx="3" fill="#B91C1C" stroke="#FCEBB6" strokeWidth="1.6" />
            <rect x="15" y="20" width="5" height="5" rx="1" fill="#FCEBB6" />
            <rect x="22" y="20" width="5" height="5" rx="1" fill="#FCEBB6" />
            <rect x="29" y="20" width="4" height="5" rx="1" fill="#FCEBB6" />
          </g>
        </svg>
      );
    case 'pineapple_bun':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M10 31 C10 18, 38 18, 38 31 Z" fill="#D97706" stroke="#FFF3C4" strokeWidth="1.6" />
          <path d="M17 22 L23 30 M24 20 L30 30 M31 22 L25 30 M24 20 L18 30" stroke="#FCEBB6" strokeWidth="1.2" opacity="0.85" />
          <rect x="12" y="31" width="24" height="5" rx="2" fill="#FEF08A" stroke="#D97706" strokeWidth="1.2" />
          <path d="M10 36 L38 36 C38 39, 10 39, 10 36 Z" fill="#92400E" />
        </svg>
      );
  }
};

/** Crisp metallic gold die face */
export const DuelDieSvg: React.FC<{ value: number; triple?: boolean; className?: string }> = ({
  value,
  triple = false,
  className = 'w-11 h-11',
}) => {
  const pips: Record<number, [number, number][]> = {
    1: [[24, 24]],
    2: [[14, 14], [34, 34]],
    3: [[14, 14], [24, 24], [34, 34]],
    4: [[14, 14], [34, 14], [14, 34], [34, 34]],
    5: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]],
    6: [[14, 13], [34, 13], [14, 24], [34, 24], [14, 35], [34, 35]],
  };
  const coords = pips[Math.max(1, Math.min(6, value))] ?? pips[1];
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none">
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="9"
        fill={triple ? '#FCEBB6' : '#F4E3B2'}
        stroke={triple ? '#F59E0B' : '#B88928'}
        strokeWidth="2.5"
      />
      {coords.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={value === 1 ? 5.2 : 3.6}
          fill={value === 1 || value === 4 ? '#B91C1C' : '#14100A'}
        />
      ))}
    </svg>
  );
};

export const RpsEmblemSvg: React.FC<{ choice: RpsChoice; className?: string }> = ({
  choice,
  className = 'w-9 h-9',
}) => {
  if (choice === 'rock') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none">
        <circle cx="24" cy="24" r="21" fill="#0B221B" stroke="#D4AF37" strokeWidth="2" />
        <rect x="14" y="16" width="20" height="17" rx="6" fill="#FCEBB6" stroke="#855E15" strokeWidth="1.6" />
        <line x1="19" y1="16" x2="19" y2="25" stroke="#855E15" strokeWidth="1.4" />
        <line x1="24" y1="16" x2="24" y2="25" stroke="#855E15" strokeWidth="1.4" />
        <line x1="29" y1="16" x2="29" y2="25" stroke="#855E15" strokeWidth="1.4" />
      </svg>
    );
  }
  if (choice === 'paper') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none">
        <circle cx="24" cy="24" r="21" fill="#0B221B" stroke="#D4AF37" strokeWidth="2" />
        <path d="M16 34 L16 15 C16 13, 19 13, 19 15 L19 22 L20 12 C20 10, 23 10, 23 12 L23 22 L24 11 C24 9, 27 9, 27 11 L27 22 L28 14 C28 12, 31 12, 31 14 L31 28 C31 33, 27 36, 22 36 C18 36, 16 34, 16 34 Z" fill="#FCEBB6" stroke="#855E15" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none">
      <circle cx="24" cy="24" r="21" fill="#0B221B" stroke="#D4AF37" strokeWidth="2" />
      <path d="M18 34 L18 22 L15 12 C14.5 10, 18 9, 19 11 L23 21 L27 11 C28 9, 31.5 10, 31 12 L28 22 L28 32 C28 35, 18 36, 18 34 Z" fill="#FCEBB6" stroke="#855E15" strokeWidth="1.5" />
    </svg>
  );
};
