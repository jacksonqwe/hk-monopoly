import React from 'react';
import { motion } from 'framer-motion';

interface IsometricBuildingProps {
  houses: number; // 0 = empty land flag, 1..4 = escalating buildings, 5 = hotel skyscraper
  ownerColor: string;
  ownerInitial: string;
  mortgaged?: boolean;
  compact?: boolean; // overview LOD mode
}

/**
 * Crisp 2.5D isometric SVG miniature buildings rising above owned MTR stations.
 * Uses lit top face, owner-tinted left face, shaded right face, and brushed-gold trim.
 */
export const IsometricBuilding: React.FC<IsometricBuildingProps> = ({
  houses,
  ownerColor,
  ownerInitial,
  mortgaged = false,
  compact = false,
}) => {
  const fillColor = mortgaged ? '#64748B' : ownerColor;
  const strokeDash = mortgaged ? '2 1.5' : undefined;
  const opacity = mortgaged ? 0.65 : 1;

  // Level 0: Owner flag/pin
  if (houses === 0) {
    return (
      <motion.div
        initial={{ scale: 0.4, y: 4, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity }}
        transition={{ type: 'spring', stiffness: 420, damping: 20 }}
        className="pointer-events-none flex flex-col items-center"
      >
        <svg
          width={compact ? 12 : 16}
          height={compact ? 14 : 18}
          viewBox="0 0 18 20"
          className="overflow-visible drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]"
        >
          {/* Ground shadow */}
          <ellipse cx="6" cy="18.5" rx="4" ry="1.4" fill="rgba(0,0,0,0.55)" />
          {/* Gold flagpole */}
          <line x1="6" y1="18.5" x2="6" y2="2.5" stroke="#FCEBB6" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="6" cy="2.2" r="1.4" fill="#F6D77E" />
          {/* Pennant flag */}
          <path
            d="M 6.5 3.5 L 16.5 6.8 L 6.5 10.5 Z"
            fill={fillColor}
            stroke="#FFF3C4"
            strokeWidth="0.9"
            strokeDasharray={strokeDash}
          />
          {!compact && (
            <text
              x="9.6"
              y="8.4"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="5.2"
              fontWeight="800"
              fontFamily="'Noto Serif TC', sans-serif"
            >
              {mortgaged ? '押' : ownerInitial}
            </text>
          )}
        </svg>
      </motion.div>
    );
  }

  // Helper to render a single isometric prism at (cx, baseY) with half-width hw, depth d, height h
  const renderPrism = (
    cx: number,
    baseY: number,
    hw: number,
    d: number,
    h: number,
    opts?: { goldRoof?: boolean; windows?: number; key?: string }
  ) => {
    const topY = baseY - h;
    // Diamond top: (cx, topY - d), (cx + hw, topY), (cx, topY + d), (cx - hw, topY)
    const topPts = `${cx},${topY - d} ${cx + hw},${topY} ${cx},${topY + d} ${cx - hw},${topY}`;
    const leftPts = `${cx - hw},${topY} ${cx},${topY + d} ${cx},${baseY + d} ${cx - hw},${baseY}`;
    const rightPts = `${cx},${topY + d} ${cx + hw},${topY} ${cx + hw},${baseY} ${cx},${baseY + d}`;

    const winCount = opts?.windows ?? 0;

    return (
      <g key={opts?.key}>
        {/* Left lit face */}
        <polygon
          points={leftPts}
          fill={fillColor}
          stroke="rgba(5,16,12,0.8)"
          strokeWidth="0.7"
          strokeDasharray={strokeDash}
        />
        {/* Right shaded face */}
        <polygon
          points={rightPts}
          fill={fillColor}
          stroke="rgba(5,16,12,0.8)"
          strokeWidth="0.7"
          strokeDasharray={strokeDash}
        />
        <polygon points={rightPts} fill="rgba(0,0,0,0.34)" />

        {/* Top lit roof face */}
        <polygon
          points={topPts}
          fill={opts?.goldRoof ? '#F6D77E' : fillColor}
          stroke="#FCEBB6"
          strokeWidth="0.8"
          strokeDasharray={strokeDash}
        />
        {!opts?.goldRoof && <polygon points={topPts} fill="rgba(255,255,255,0.28)" />}

        {/* Illuminated gold windows */}
        {!mortgaged &&
          winCount > 0 &&
          Array.from({ length: winCount }).map((_, idx) => {
            const wy = topY + d + 2.2 + idx * 3.1;
            if (wy + 1.4 > baseY + d - 1) return null;
            return (
              <g key={idx}>
                <line
                  x1={cx - hw + 1.8}
                  y1={wy - 0.6}
                  x2={cx - 1.4}
                  y2={wy + 0.5}
                  stroke="#FFF3C4"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <line
                  x1={cx + 1.4}
                  y1={wy + 0.5}
                  x2={cx + hw - 1.8}
                  y2={wy - 0.6}
                  stroke="#F6D77E"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                  opacity="0.78"
                />
              </g>
            );
          })}
      </g>
    );
  };

  const isHotel = houses >= 5;
  const svgW = compact ? (isHotel ? 18 : 15) : isHotel ? 28 : 24;
  const svgH = compact ? (isHotel ? 24 : 18) : isHotel ? 34 : 26;
  const levelLabel = mortgaged ? '押' : isHotel ? '酒店' : `L${houses}`;

  return (
    <motion.div
      initial={{ scale: 0.3, y: 6, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity }}
      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
      className="pointer-events-none relative flex flex-col items-center"
    >
      <svg
        width={svgW}
        height={svgH}
        viewBox="0 0 32 38"
        className="overflow-visible"
        style={{
          filter: isHotel && !mortgaged
            ? 'drop-shadow(0 0 5px rgba(246,215,126,0.95)) drop-shadow(0 2px 3px rgba(0,0,0,0.85))'
            : 'drop-shadow(0 2px 2.5px rgba(0,0,0,0.85))',
        }}
      >
        {/* Ground shadow plinth */}
        <ellipse cx="16" cy="34.5" rx={isHotel ? 11.5 : 9.5} ry="3.2" fill="rgba(0,0,0,0.58)" />

        {/* Level 1: Single Villa */}
        {houses === 1 && renderPrism(16, 31, 7, 3.2, 9, { windows: 1, key: 'l1' })}

        {/* Level 2: Twin Mid-Rise */}
        {houses === 2 && (
          <>
            {renderPrism(11.5, 30.5, 5.2, 2.4, 10, { windows: 2, key: 'l2a' })}
            {renderPrism(20.5, 31.5, 5.8, 2.7, 13.5, { windows: 3, key: 'l2b' })}
          </>
        )}

        {/* Level 3: Tall Residential Block */}
        {houses === 3 && (
          <>
            {renderPrism(11, 31, 4.8, 2.2, 12, { windows: 2, key: 'l3a' })}
            {renderPrism(18, 31.5, 7, 3.2, 18.5, { windows: 4, key: 'l3b' })}
          </>
        )}

        {/* Level 4: High-Rise Luxury Tower */}
        {houses === 4 && (
          <>
            {renderPrism(10.5, 31, 4.8, 2.2, 15, { windows: 3, key: 'l4a' })}
            {renderPrism(22, 31, 4.6, 2.1, 13, { windows: 3, key: 'l4c' })}
            {renderPrism(16, 32, 6.8, 3.2, 22, { goldRoof: true, windows: 5, key: 'l4b' })}
          </>
        )}

        {/* Level 5: Landmark Skyscraper / Hotel with Crown Spire */}
        {houses >= 5 && (
          <>
            {/* Warm golden halo behind skyscraper */}
            {!mortgaged && (
              <circle cx="16" cy="18" r="13" fill="rgba(246,215,126,0.2)" />
            )}
            {renderPrism(9.5, 31.5, 4.6, 2.1, 15, { windows: 3, key: 'h-l' })}
            {renderPrism(22.5, 31.5, 4.6, 2.1, 15, { windows: 3, key: 'h-r' })}
            {renderPrism(16, 32.5, 7.2, 3.4, 24.5, { goldRoof: true, windows: 6, key: 'h-main' })}
            {/* Golden Crown & Spire */}
            <polygon
              points="16,2.5 19,6.2 16,7.6 13,6.2"
              fill="#FFF3C4"
              stroke="#B8860B"
              strokeWidth="0.6"
            />
            <line x1="16" y1="2.5" x2="16" y2="-1" stroke="#FFF8DC" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="16" cy="-1.2" r="1.4" fill="#FDE68A" />
          </>
        )}
      </svg>

      {/* Compact High-Contrast Level Pill (Zoomed-in only) */}
      {!compact && (
        <span
          className={`-mt-1.5 px-1 py-[0.5px] rounded text-[7px] font-sans-ui tabular-nums font-black leading-none tracking-tight shadow-sm ${
            mortgaged
              ? 'bg-slate-800/95 text-slate-300 border border-slate-400/60'
              : isHotel
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#FCEBB6] text-[#14100A] border border-[#FFF8DC]'
                : 'bg-[#041411]/95 text-[#FCEBB6] border border-[#D4AF37]/75'
          }`}
        >
          {levelLabel}
        </span>
      )}
    </motion.div>
  );
};
