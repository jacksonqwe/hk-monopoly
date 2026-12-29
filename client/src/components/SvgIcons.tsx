import React from 'react';
import { PawnEmblem } from '@shared/types';

export const BauhiniaWatermark: React.FC<{ className?: string }> = ({ className = 'w-64 h-64' }) => (
  <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true">
    <g stroke="#C5A059" strokeWidth="1.2" opacity="0.22">
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 100 100)`}>
          <path
            d="M100 100 C92 72, 74 52, 88 28 C100 10, 122 26, 118 52 C115 70, 108 84, 100 100 Z"
            fill="#C5A059"
            fillOpacity="0.06"
          />
          <path d="M100 94 C98 74, 96 58, 101 40" strokeWidth="0.9" />
          <circle cx="102" cy="40" r="2.2" fill="#C5A059" fillOpacity="0.35" />
        </g>
      ))}
      <circle cx="100" cy="100" r="78" strokeDasharray="3 4" strokeWidth="0.8" />
      <circle cx="100" cy="100" r="88" strokeWidth="0.6" />
    </g>
  </svg>
);

export const MtrEmblem: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M8 9 C12 9, 14 11, 14 16 C14 21, 12 23, 8 23"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M24 9 C20 9, 18 11, 18 16 C18 21, 20 23, 24 23"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <line x1="16" y1="7" x2="16" y2="25" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const HouseSilhouette: React.FC<{ className?: string; isHotel?: boolean }> = ({
  className = 'w-2.5 h-2.5',
  isHotel = false,
}) =>
  isHotel ? (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2 14V5l6-3 6 3v9H2zm3-7v2h2V7H5zm4 0v2h2V7H9zm-4 3v2h2v-2H5zm4 0v2h2v-2H9z" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 2L1.5 7.5H3.5V14H12.5V7.5H14.5L8 2Z" />
    </svg>
  );

export const HorseSilhouette: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-6 h-4',
  color = 'currentColor',
}) => (
  <svg viewBox="0 0 40 24" fill={color} className={className} aria-hidden="true">
    <path d="M35.5 6.5 L31 3 L27.5 4.2 L25 8.5 L15 9.2 L10.5 7.5 L6.5 9.5 L3 12 L4.5 13.5 L8.5 11.5 L11.5 14 L8.5 21 L11 21.5 L14.5 15.5 L21.5 15.2 L25 21.5 L27.5 21 L25.5 14.5 L28.5 12.2 L32 10.5 L36.5 9 L35.5 6.5 Z" />
  </svg>
);

export const ChessPawnSvg: React.FC<{
  emblem: PawnEmblem;
  color: string;
  className?: string;
}> = ({ emblem, color, className = 'w-6 h-6' }) => {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`grad-${emblem}-${color.replace('#', '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F4EFE6" stopOpacity="0.45" />
          <stop offset="50%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor="#1E1B18" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {/* Pedestal base */}
      <path
        d="M7 27.5 C7 25.5, 9.5 24.5, 16 24.5 C22.5 24.5, 25 25.5, 25 27.5 L26 29 H6 Z"
        fill={color}
        stroke="#F4EFE6"
        strokeWidth="1.2"
      />
      {emblem === 'crown' && (
        <path
          d="M10 24.5 L8.5 11 L13 15 L16 7 L19 15 L23.5 11 L22 24.5 Z"
          fill={color}
          stroke="#F4EFE6"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}
      {emblem === 'rook' && (
        <path
          d="M10 24.5 L11 13 H9.5 V8 H13 V10.5 H15 V8 H17 V10.5 H19 V8 H22.5 V13 H21 L22 24.5 Z"
          fill={color}
          stroke="#F4EFE6"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}
      {emblem === 'knight' && (
        <path
          d="M10.5 24.5 C10.5 19, 13.5 17, 13 14 C10.5 14, 9 13, 9.5 10.5 C10 8.5, 13 6.5, 16.5 6.5 C20 6.5, 22.5 9.5, 22 14.5 C21.5 18.5, 21.5 21.5, 22 24.5 Z"
          fill={color}
          stroke="#F4EFE6"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}
      {emblem === 'bishop' && (
        <>
          <circle cx="16" cy="6.2" r="2.2" fill={color} stroke="#F4EFE6" strokeWidth="1.2" />
          <path
            d="M11 24.5 C11 20, 12.5 17.5, 11.5 14 C10.8 11.5, 13 8.5, 16 8.5 C19 8.5, 21.2 11.5, 20.5 14 C19.5 17.5, 21 20, 21 24.5 Z"
            fill={color}
            stroke="#F4EFE6"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="16" y1="11" x2="16" y2="15" stroke="#F4EFE6" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="14" y1="13" x2="18" y2="13" stroke="#F4EFE6" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};
