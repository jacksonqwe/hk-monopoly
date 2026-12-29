import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import type { AntiqueIconKey, AntiqueRevealPayload, AntiqueTier } from '@shared/types';

export const AntiqueIconSvg: React.FC<{ iconKey: AntiqueIconKey; className?: string }> = ({
  iconKey,
  className = 'w-12 h-12',
}) => {
  switch (iconKey) {
    case 'vase':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M24 10h16l-2 8c6 5 11 12 11 21 0 10-7 17-17 17s-17-7-17-17c0-9 5-16 11-21l-2-8Z" stroke="#E5C989" strokeWidth="2.2" fill="#173A32" />
          <path d="M21 10h22" stroke="#D4AF37" strokeWidth="3" strokeLinecap="round" />
          <path d="M20 34c4-3 8 3 12 0s8 3 12 0" stroke="#7CC6FE" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 43c4-2 6 2 10 0s6 2 10 0" stroke="#7CC6FE" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
          <circle cx="32" cy="27" r="2.2" fill="#E5C989" />
        </svg>
      );
    case 'jade_cup':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M18 22h28l-3 22c-1 6-5 10-11 10s-10-4-11-10l-3-22Z" stroke="#E5C989" strokeWidth="2.2" fill="#2A5E4E" />
          <path d="M16 22c0-3 7-5 16-5s16 2 16 5-7 5-16 5-16-2-16-5Z" stroke="#A7F3D0" strokeWidth="2" fill="#3B7A66" />
          <path d="M46 28c6 0 9 3 9 7s-3 7-10 7" stroke="#E5C989" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="52" cy="34" r="1.8" fill="#E5C989" />
        </svg>
      );
    case 'jade_pendant':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M32 8v10" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="18" r="3" stroke="#E5C989" strokeWidth="2" />
          <ellipse cx="32" cy="39" rx="14" ry="18" stroke="#E5C989" strokeWidth="2.4" fill="#1E7B5A" />
          <ellipse cx="32" cy="39" rx="9" ry="12" stroke="#6EE7B7" strokeWidth="1.5" opacity="0.7" />
          <path d="M27 40c2-6 8-6 10 0" stroke="#ECFDF5" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="32" cy="31" r="2.5" fill="#ECFDF5" />
        </svg>
      );
    case 'teapot':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M18 28h28l-2 20H20l-2-20Z" stroke="#E5C989" strokeWidth="2.2" fill="#6E3B2B" />
          <path d="M22 28c0-6 4-9 10-9s10 3 10 9" stroke="#E5C989" strokeWidth="2.2" fill="#8C4F3A" />
          <circle cx="32" cy="16" r="2.6" fill="#D4AF37" />
          <path d="M18 33l-8-4v10l9 4" stroke="#E5C989" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M46 31c6 0 9 3 9 7s-3 7-10 7" stroke="#E5C989" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'celadon_bowl':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M10 26c0 14 10 22 22 22s22-8 22-22H10Z" stroke="#E5C989" strokeWidth="2.2" fill="#4D7C72" />
          <ellipse cx="32" cy="26" rx="22" ry="6" stroke="#A7F3D0" strokeWidth="2" fill="#67A395" />
          <path d="M24 48h16v4H24z" stroke="#E5C989" strokeWidth="2" fill="#365952" />
          <path d="M22 33c3 6 7 8 10 8s7-2 10-8" stroke="#D1FAE5" strokeWidth="1.5" opacity="0.65" />
        </svg>
      );
    case 'scroll':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="14" y="16" width="36" height="32" rx="2" stroke="#E5C989" strokeWidth="2.2" fill="#EFE4CC" />
          <rect x="9" y="14" width="6" height="36" rx="3" stroke="#D4AF37" strokeWidth="2" fill="#5A3E2B" />
          <rect x="49" y="14" width="6" height="36" rx="3" stroke="#D4AF37" strokeWidth="2" fill="#5A3E2B" />
          <path d="M18 40l8-11 7 8 6-6 7 9" stroke="#2D3A34" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="40" cy="24" r="3" fill="#B84A39" />
        </svg>
      );
    case 'pocket_watch':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M26 12h12" stroke="#D4AF37" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="14" r="4" stroke="#E5C989" strokeWidth="2" />
          <circle cx="32" cy="36" r="18" stroke="#D4AF37" strokeWidth="3" fill="#1E1B18" />
          <circle cx="32" cy="36" r="14" stroke="#E5C989" strokeWidth="1.5" fill="#F4EFE6" />
          <path d="M32 36v-8M32 36l6 4" stroke="#1E1B18" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="36" r="2" fill="#D4AF37" />
        </svg>
      );
    case 'censer':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M16 28h32l-3 15c-1 5-6 8-13 8s-12-3-13-8l-3-15Z" stroke="#E5C989" strokeWidth="2.2" fill="#7D5C2B" />
          <path d="M12 31c-3 0-4 3-2 6 1 2 4 3 7 3" stroke="#E5C989" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M52 31c3 0 4 3 2 6-1 2-4 3-7 3" stroke="#E5C989" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M23 50l-2 6M41 50l2 6M32 51v5" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M26 20c0-4 4-6 4-10M36 22c0-4 4-6 4-10" stroke="#F6E2A8" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
  }
};

const TIER_STYLES: Record<
  AntiqueTier,
  { badgeBg: string; badgeText: string; sealBorder: string; accent: string }
> = {
  FAKE: {
    badgeBg: 'bg-[#7F1D1D]',
    badgeText: 'text-[#FEE2E2]',
    sealBorder: 'border-[#DC2626]',
    accent: '#DC2626',
  },
  COMMON: {
    badgeBg: 'bg-[#4B5563]',
    badgeText: 'text-[#F3F4F6]',
    sealBorder: 'border-[#9CA3AF]',
    accent: '#9CA3AF',
  },
  GENUINE: {
    badgeBg: 'bg-[#065F46]',
    badgeText: 'text-[#D1FAE5]',
    sealBorder: 'border-[#10B981]',
    accent: '#10B981',
  },
  TREASURE: {
    badgeBg: 'bg-gradient-to-r from-[#B8860B] via-[#D4AF37] to-[#B8860B]',
    badgeText: 'text-[#1E1B18]',
    sealBorder: 'border-[#F5D77A]',
    accent: '#D4AF37',
  },
};

interface AntiqueRevealOverlayProps {
  reveal: AntiqueRevealPayload | null;
  playerId: string | null;
  onDismiss: () => void;
}

export const AntiqueRevealOverlay: React.FC<AntiqueRevealOverlayProps> = ({
  reveal,
  playerId,
  onDismiss,
}) => {
  const [phase, setPhase] = useState<'appraising' | 'revealed'>('appraising');
  const isWinner = Boolean(reveal && playerId && reveal.winnerId === playerId);
  const autoCloseMs = 5500;

  useEffect(() => {
    if (!reveal) return;
    setPhase('appraising');
    const appraiseTimer = setTimeout(() => {
      setPhase('revealed');
    }, 1200);
    return () => clearTimeout(appraiseTimer);
  }, [reveal?.id]);

  useEffect(() => {
    if (!reveal || phase !== 'revealed' || isWinner) return;
    const dismissTimer = setTimeout(() => {
      onDismiss();
    }, autoCloseMs);
    return () => clearTimeout(dismissTimer);
  }, [reveal?.id, phase, isWinner, onDismiss]);

  if (!reveal || typeof document === 'undefined') return null;
  const style = TIER_STYLES[reveal.tier];

  return createPortal(
    <AnimatePresence>
      <motion.div
        key={reveal.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/65 backdrop-blur-[3px] p-4"
      >
        <motion.div
          initial={{ scale: 0.9, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.92, y: 12, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="relative w-full max-w-[430px] rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#13352B] via-[#0D261F] to-[#081712] text-[#F4EFE6] shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          {/* Top Gold Strip */}
          <div className="px-5 py-3 border-b border-[#D4AF37]/35 bg-[#091A15]/80 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <Award className="w-4 h-4" />
              <span className="text-[11px] font-bold tracking-[0.22em] uppercase">
                古董鑑定書 · {reveal.eraLabel}
              </span>
            </div>
            {reveal.unsold ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-[#F4EFE6]/75">
                流拍揭曉
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F5D77A] font-semibold">
                {reveal.winnerName} 投得
              </span>
            )}
          </div>

          <div className="p-6 text-center">
            <div className="mx-auto w-24 h-24 rounded-2xl bg-[#091A15] border border-[#D4AF37]/45 flex items-center justify-center shadow-inner mb-3">
              <AntiqueIconSvg iconKey={reveal.iconKey} className="w-16 h-16" />
            </div>

            <h2 className="font-serif-hk font-black text-2xl text-[#FFF5D6] tracking-wide">
              {reveal.name}
            </h2>
            <p className="text-[11px] text-[#F4EFE6]/60 mt-1 tabular-nums">
              估價 {formatHKD(reveal.estimateMin)}–{formatHKD(reveal.estimateMax)}
            </p>

            {phase === 'appraising' ? (
              <motion.div
                initial={{ opacity: 0.6 }}
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                className="mt-6 py-6 rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#091A15]/60"
              >
                <Sparkles className="w-6 h-6 text-[#D4AF37] mx-auto mb-2" />
                <div className="font-serif-hk text-lg tracking-widest text-[#F5D77A]">
                  鑑定中…
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                className="mt-4"
              >
                {/* Stamp Seal */}
                <motion.div
                  initial={{ scale: 1.9, rotate: -14, opacity: 0 }}
                  animate={{ scale: 1, rotate: -4, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                  className={`inline-flex items-center justify-center px-5 py-1.5 rounded-lg border-2 ${style.badgeBg} ${style.badgeText} ${style.sealBorder} font-serif-hk font-black text-xl tracking-[0.25em] shadow-lg`}
                >
                  {reveal.tierLabel}
                </motion.div>

                {/* Price Comparison */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-lg bg-[#091A15]/80 border border-white/10 p-3">
                    <div className="text-[10px] text-[#F4EFE6]/60">成交</div>
                    <div className="font-sans-ui tabular-nums font-bold text-lg text-[#F4EFE6]">
                      {reveal.unsold ? '流拍' : formatHKD(reveal.hammerPrice)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#091A15]/80 border border-[#D4AF37]/40 p-3">
                    <div className="text-[10px] text-[#D4AF37]">估值</div>
                    <div className="font-sans-ui tabular-nums font-bold text-lg text-[#F5D77A]">
                      {formatHKD(reveal.trueValue)}
                    </div>
                  </div>
                </div>

                {!reveal.unsold && (
                  <div
                    className={`mt-3 py-2 px-3 rounded-lg font-sans-ui tabular-nums font-black text-base ${
                      reveal.netProfit >= 0
                        ? 'bg-[#065F46]/60 text-[#A7F3D0] border border-[#10B981]/50'
                        : 'bg-[#7F1D1D]/60 text-[#FECACA] border border-[#EF4444]/50'
                    }`}
                  >
                    {reveal.netProfit >= 0
                      ? `賺 +${formatHKD(reveal.netProfit)}`
                      : `蝕 -${formatHKD(Math.abs(reveal.netProfit))}`}
                  </div>
                )}

                <p className="mt-3 text-xs leading-relaxed text-[#F4EFE6]/80 bg-black/25 rounded-lg px-3.5 py-2.5 border border-white/10">
                  「{reveal.appraiserNote}」
                </p>

                <button
                  type="button"
                  onClick={onDismiss}
                  className="mt-4 w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C989] text-[#1E1B18] font-bold text-sm tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isWinner ? '收下' : '關閉'}</span>
                </button>

                {!isWinner && (
                  <div className="mt-2.5 w-full h-1 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      initial={{ width: '100%' }}
                      animate={{ width: '0%' }}
                      transition={{ duration: autoCloseMs / 1000, ease: 'linear' }}
                      className="h-full bg-[#D4AF37]"
                    />
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};
