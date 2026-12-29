import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Building2, Lock, WifiOff } from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import { CashDeltaEvent, PlayerState } from '@shared/types';
import { ChessPawnSvg } from './SvgIcons';

interface CornerHUDProps {
  player: PlayerState;
  positionClass: string;
  isActive: boolean;
  isSelf: boolean;
  propertyCount: number;
  netWorth: number;
  turnExpiresAt: number | null;
  turnDurationMs: number;
  deltas: CashDeltaEvent[];
  onToggleAutoPlay: () => void;
}

export const CornerHUD: React.FC<CornerHUDProps> = ({
  player,
  positionClass,
  isActive,
  isSelf,
  propertyCount,
  netWorth,
  turnExpiresAt,
  turnDurationMs,
  deltas,
  onToggleAutoPlay,
}) => {
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (!isActive || !turnExpiresAt) {
      setProgress(1);
      return;
    }

    const update = () => {
      const remaining = Math.max(0, turnExpiresAt - Date.now());
      setProgress(Math.min(1, remaining / turnDurationMs));
    };
    update();
    const id = setInterval(update, 100);
    return () => clearInterval(id);
  }, [isActive, turnExpiresAt, turnDurationMs]);

  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const ringColor = progress < 0.25 ? '#C0392B' : '#C5A059';

  return (
    <div className={`fixed z-20 ${positionClass} w-[184px] sm:w-[208px]`}>
      {/* Floating Cash Deltas */}
      <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
        <AnimatePresence>
          {deltas.map((d) => (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, y: 12, scale: 0.85 }}
              animate={{ opacity: 1, y: -26, scale: 1 }}
              exit={{ opacity: 0, y: -44 }}
              transition={{ duration: 1.35, ease: 'easeOut' }}
              className={`font-sans-ui tabular-nums font-bold text-sm px-2 py-0.5 rounded-full shadow-lg border whitespace-nowrap ${
                d.amount >= 0
                  ? 'bg-[#0E2A22]/95 text-[#34D399] border-[#34D399]/50'
                  : 'bg-[#2A1012]/95 text-[#F87171] border-[#F87171]/50'
              }`}
            >
              {d.amount >= 0 ? `+${formatHKD(d.amount)}` : formatHKD(d.amount)}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Compact Vintage Collector HUD Card */}
      <div
        className={`relative rounded-xl px-3 py-2.5 backdrop-blur-md transition-all duration-200 border ${
          player.isBankrupt
            ? 'bg-[#121C19]/70 border-[#C5A059]/20 opacity-50 grayscale'
            : isActive
              ? 'bg-[#13352B]/92 border-[#C5A059] shadow-[0_0_24px_rgba(197,160,89,0.22)]'
              : 'bg-[#0B221B]/82 border-[#C5A059]/35 shadow-lg'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {/* Avatar with animated circular SVG countdown ring */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="absolute inset-0 w-12 h-12 -rotate-90" viewBox="0 0 48 48">
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="rgba(197, 160, 89, 0.2)"
                strokeWidth="2.5"
              />
              {isActive && turnExpiresAt && (
                <circle
                  cx="24"
                  cy="24"
                  r={radius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 100ms linear, stroke 200ms ease' }}
                />
              )}
            </svg>
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[#F4EFE6]/95 border border-[#C5A059]/60 shadow-inner"
            >
              <ChessPawnSvg emblem={player.emblem} color={player.color} className="w-6 h-6" />
            </div>
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="font-serif-hk font-bold text-xs sm:text-sm text-[#F4EFE6] truncate">
                {player.name}
              </span>
              {isSelf && (
                <span className="text-[9px] uppercase tracking-wider px-1 py-0.2 rounded bg-[#C5A059]/20 text-[#E5C989] border border-[#C5A059]/40">
                  你
                </span>
              )}
              {!player.connected && !player.isBot && (
                <WifiOff className="w-3 h-3 text-[#F87171] shrink-0" />
              )}
            </div>

            <div className="font-sans-ui tabular-nums font-bold text-sm sm:text-base text-[#E5C989] leading-tight mt-0.5">
              {formatHKD(player.cash)}
            </div>
            <div className="font-sans-ui tabular-nums text-[10px] text-[#F4EFE6]/60 leading-tight mt-0.5">
              淨值 {formatHKD(netWorth)}
            </div>

            <div className="flex items-center justify-between mt-1 gap-1">
              <div className="flex items-center gap-1.5 text-[10px] text-[#F4EFE6]/70 tabular-nums flex-wrap">
                <span className="inline-flex items-center gap-0.5">
                  <Building2 className="w-3 h-3 text-[#C5A059]" />
                  {propertyCount}
                </span>
                {player.inJail && !player.isBankrupt && (
                  <span className="inline-flex items-center gap-0.5 text-[#F87171]">
                    <Lock className="w-2.5 h-2.5" />
                    赤柱
                  </span>
                )}
                {player.isBot && !player.isBankrupt && (
                  <span className="inline-flex items-center gap-0.5 text-[#C5A059]">
                    <Bot className="w-2.5 h-2.5" />
                    AI
                  </span>
                )}
                {!player.connected && !player.isBot && !player.isBankrupt && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#C0392B]/25 border border-[#F87171]/45 text-[#FECACA] text-[9px] font-medium whitespace-nowrap">
                    已離線 · 托管中
                  </span>
                )}
                {player.isBankrupt && (
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-white/10 text-[#F4EFE6]/70 text-[9px]">
                    已出局
                  </span>
                )}
              </div>

              {isSelf && !player.isBankrupt && (
                <button
                  type="button"
                  onClick={onToggleAutoPlay}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer shrink-0 ${
                    player.isAutoPlay
                      ? 'bg-[#C5A059] text-[#1E1B18] border-[#C5A059] font-semibold'
                      : 'bg-transparent text-[#F4EFE6]/75 border-[#C5A059]/40 hover:border-[#C5A059]'
                  }`}
                >
                  {player.isAutoPlay ? '托管中' : '自動托管'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
