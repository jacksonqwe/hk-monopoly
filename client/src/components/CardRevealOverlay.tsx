import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Sparkles } from 'lucide-react';
import { CardRevealPayload } from '@shared/types';
import { CardAnimation } from './CardAnimation';
import { TycoonMascot } from './TycoonMascot';

interface CardRevealOverlayProps {
  roomId: string;
  reveals: CardRevealPayload[];
  currentPlayerId: string | null;
  onConfirmCard: () => void;
  onPulsePlayer: (playerId: string) => void;
}

const CardMedallionSvg: React.FC<{ iconKey: string; category: CardRevealPayload['category'] }> = ({
  iconKey,
  category,
}) => {
  const accent =
    category === 'SKILL' ? '#D4AF37' : category === 'CHANCE' ? '#0E5A42' : '#2C3A6B';
  const gold = '#D4AF37';

  return (
    <svg width="104" height="104" viewBox="0 0 104 104" className="drop-shadow-[0_6px_14px_rgba(30,27,24,0.18)]">
      <defs>
        <radialGradient id={`med-bg-${iconKey}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFDF7" />
          <stop offset="100%" stopColor="#EFE4CA" />
        </radialGradient>
      </defs>
      {/* Outer collector medallion ring */}
      <circle cx="52" cy="52" r="48" fill={`url(#med-bg-${iconKey})`} stroke={gold} strokeWidth="2.5" />
      <circle cx="52" cy="52" r="42" fill="none" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.55" />

      {iconKey === 'insider_tip' && (
        <g>
          {/* Sealed envelope + ascending candlestick chart */}
          <rect x="24" y="42" width="56" height="34" rx="4" fill="#162A24" stroke={gold} strokeWidth="2" />
          <path d="M 25 44 L 52 62 L 79 44" fill="none" stroke={gold} strokeWidth="2" />
          {/* Candles rising out */}
          <line x1="38" y1="24" x2="38" y2="42" stroke="#10B981" strokeWidth="2" />
          <rect x="34" y="30" width="8" height="10" rx="1" fill="#10B981" />
          <line x1="52" y1="18" x2="52" y2="40" stroke="#10B981" strokeWidth="2" />
          <rect x="48" y="23" width="8" height="14" rx="1" fill="#10B981" />
          <line x1="66" y1="14" x2="66" y2="38" stroke="#F6D77E" strokeWidth="2" />
          <rect x="62" y="18" width="8" height="16" rx="1" fill={gold} />
          <circle cx="52" cy="61" r="5" fill="#C0392B" stroke="#FCEBB6" strokeWidth="1.2" />
        </g>
      )}

      {iconKey === 'lottery' && (
        <g>
          {/* Mark Six gold lucky balls + star */}
          <circle cx="38" cy="56" r="14" fill="#D4AF37" stroke="#8A661A" strokeWidth="1.5" />
          <text x="38" y="61" textAnchor="middle" fill="#1E1B18" fontSize="13" fontWeight="900">6</text>
          <circle cx="64" cy="48" r="15" fill="#0E5A42" stroke={gold} strokeWidth="2" />
          <text x="64" y="53" textAnchor="middle" fill="#FCEBB6" fontSize="14" fontWeight="900">8</text>
          <path d="M 52 20 L 55 28 L 63 28 L 56 33 L 59 41 L 52 36 L 45 41 L 48 33 L 41 28 L 49 28 Z" fill={gold} />
        </g>
      )}

      {iconKey === 'voucher' && (
        <g>
          {/* HK Consumption Voucher Ticket */}
          <rect x="22" y="34" width="60" height="36" rx="5" fill="#0E5A42" stroke={gold} strokeWidth="2" />
          <circle cx="22" cy="52" r="5" fill="#F5ECD7" />
          <circle cx="82" cy="52" r="5" fill="#F5ECD7" />
          <line x1="36" y1="36" x2="36" y2="68" stroke={gold} strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="58" y="57" textAnchor="middle" fill="#FCEBB6" fontSize="15" fontWeight="900">$500</text>
        </g>
      )}

      {(iconKey === 'express' || iconKey === 'hub') && (
        <g>
          {/* Sleek MTR Express Train Front + Emblem */}
          <rect x="30" y="24" width="44" height="48" rx="12" fill={iconKey === 'express' ? '#00888A' : '#1F3A68'} stroke={gold} strokeWidth="2" />
          <rect x="36" y="32" width="32" height="16" rx="4" fill="#E0F2FE" />
          <circle cx="40" cy="58" r="3.5" fill="#FCEBB6" />
          <circle cx="64" cy="58" r="3.5" fill="#FCEBB6" />
          <line x1="26" y1="80" x2="78" y2="80" stroke={gold} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="34" y1="72" x2="30" y2="80" stroke={accent} strokeWidth="2.5" />
          <line x1="70" y1="72" x2="74" y2="80" stroke={accent} strokeWidth="2.5" />
        </g>
      )}

      {iconKey === 'dividend' && (
        <g>
          {/* Gold Coin Stack + Upward Arrow */}
          <ellipse cx="44" cy="68" rx="18" ry="6" fill="#B8860B" stroke="#FCEBB6" strokeWidth="1" />
          <ellipse cx="44" cy="60" rx="18" ry="6" fill="#D4AF37" stroke="#FCEBB6" strokeWidth="1" />
          <ellipse cx="44" cy="52" rx="18" ry="6" fill="#F6D77E" stroke="#B8860B" strokeWidth="1" />
          <path d="M 60 66 L 60 32 M 52 40 L 60 30 L 68 40" fill="none" stroke="#10B981" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {iconKey === 'minibus' && (
        <g>
          {/* Iconic HK Red Minibus */}
          <rect x="22" y="38" width="60" height="30" rx="7" fill="#FAF3E3" stroke="#1E1B18" strokeWidth="2" />
          <path d="M 22 46 Q 52 30 82 46 Z" fill="#C0392B" />
          <rect x="28" y="47" width="16" height="10" rx="2" fill="#93C5FD" />
          <rect x="48" y="47" width="26" height="10" rx="2" fill="#93C5FD" />
          <circle cx="34" cy="70" r="6" fill="#1E1B18" stroke={gold} strokeWidth="1.5" />
          <circle cx="70" cy="70" r="6" fill="#1E1B18" stroke={gold} strokeWidth="1.5" />
        </g>
      )}

      {iconKey === 'ticket' && (
        <g>
          {/* Parking Fine "Beef Jerky" Ticket */}
          <rect x="30" y="24" width="44" height="56" rx="4" fill="#FFFDF7" stroke="#C0392B" strokeWidth="2.5" />
          <rect x="30" y="24" width="44" height="14" rx="2" fill="#C0392B" />
          <line x1="38" y1="48" x2="66" y2="48" stroke="#1E1B18" strokeWidth="2" opacity="0.5" />
          <line x1="38" y1="57" x2="60" y2="57" stroke="#1E1B18" strokeWidth="2" opacity="0.5" />
          <text x="52" y="72" textAnchor="middle" fill="#C0392B" fontSize="11" fontWeight="900">罰款</text>
        </g>
      )}

      {iconKey === 'typhoon' && (
        <g>
          {/* Signal No. 8 Typhoon Diamond + Hotpot */}
          <polygon points="52,20 74,42 52,64 30,42" fill="#1E2542" stroke={gold} strokeWidth="2.5" />
          <text x="52" y="49" textAnchor="middle" fill="#FCEBB6" fontSize="22" fontWeight="900">8</text>
          <path d="M 32 72 Q 52 84 72 72" fill="none" stroke="#C0392B" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {iconKey === 'milktea' && (
        <g>
          {/* Classic HK Cha Chaan Teng Milk Tea Cup */}
          <path d="M 32 38 L 68 38 L 63 72 Q 50 78 37 72 Z" fill="#C68642" stroke="#5C3A21" strokeWidth="2.2" />
          <path d="M 67 44 Q 78 44 78 54 Q 78 63 65 63" fill="none" stroke="#5C3A21" strokeWidth="3" />
          <path d="M 42 30 Q 45 22 42 18 M 52 28 Q 55 20 52 16 M 62 30 Q 65 22 62 18" fill="none" stroke={gold} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {iconKey === 'jail' && (
        <g>
          {/* ICAC / Stanley Prison Bars */}
          <rect x="26" y="28" width="52" height="48" rx="4" fill="#1E2542" stroke={gold} strokeWidth="2" />
          {[36, 46, 58, 68].map((x) => (
            <line key={x} x1={x} y1="28" x2={x} y2="76" stroke="#CBD5E1" strokeWidth="3" />
          ))}
          <circle cx="52" cy="52" r="10" fill="#C0392B" stroke="#FCEBB6" strokeWidth="1.5" />
          <text x="52" y="56" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="900">囚</text>
        </g>
      )}

      {iconKey === 'shield' && (
        <g>
          {/* Golden Rent Shield */}
          <path d="M 52 20 L 76 30 L 74 56 Q 72 74 52 84 Q 32 74 30 56 L 28 30 Z" fill="#0E3B2E" stroke={gold} strokeWidth="2.8" />
          <path d="M 42 52 L 49 60 L 64 42" fill="none" stroke="#FCEBB6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {iconKey === 'hammer' && (
        <g>
          {/* Golden Free-Build Gavel / Hammer */}
          <rect x="34" y="28" width="36" height="16" rx="3" fill={gold} stroke="#5C4312" strokeWidth="2" transform="rotate(-35 52 36)" />
          <rect x="49" y="38" width="8" height="38" rx="3" fill="#7C4D3A" stroke="#1E1B18" strokeWidth="1.5" transform="rotate(-35 52 57)" />
        </g>
      )}

      {iconKey === 'tax_waiver' && (
        <g>
          {/* Official Tax Waiver Seal */}
          <rect x="28" y="24" width="48" height="56" rx="4" fill="#FFFDF7" stroke={gold} strokeWidth="2.2" />
          <line x1="36" y1="38" x2="68" y2="38" stroke="#1E1B18" strokeWidth="2" opacity="0.45" />
          <line x1="36" y1="48" x2="62" y2="48" stroke="#1E1B18" strokeWidth="2" opacity="0.45" />
          <circle cx="62" cy="64" r="11" fill="#0E5A42" stroke={gold} strokeWidth="1.8" />
          <text x="62" y="68" textAnchor="middle" fill="#FCEBB6" fontSize="10" fontWeight="900">免</text>
        </g>
      )}
    </svg>
  );
};

export const CardRevealOverlay: React.FC<CardRevealOverlayProps> = ({
  roomId,
  reveals,
  currentPlayerId,
  onConfirmCard,
  onPulsePlayer,
}) => {
  const [queue, setQueue] = useState<CardRevealPayload[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(1);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const seededRoomRef = useRef<string | null>(null);
  const activeCard = queue[0] ?? null;

  // Seed existing card reveals on initial mount / room switch so reconnects never replay stale cards
  useEffect(() => {
    if (seededRoomRef.current !== roomId) {
      seededRoomRef.current = roomId;
      seenIdsRef.current.clear();
      for (const r of reveals) seenIdsRef.current.add(r.id);
      setQueue([]);
      return;
    }

    const fresh: CardRevealPayload[] = [];
    for (const r of reveals) {
      if (!seenIdsRef.current.has(r.id)) {
        seenIdsRef.current.add(r.id);
        fresh.push(r);
      }
    }
    if (fresh.length > 0) {
      setQueue((prev) => [...prev, ...fresh]);
    }
  }, [roomId, reveals]);

  const isMeRecipient = Boolean(activeCard && currentPlayerId && activeCard.recipientId === currentPlayerId);

  const dismissCurrent = (triggerConfirm: boolean) => {
    if (!activeCard) return;
    if (triggerConfirm && activeCard.requiresConfirm && isMeRecipient) {
      onConfirmCard();
    }
    onPulsePlayer(activeCard.recipientId);
    setQueue((prev) => prev.slice(1));
  };

  // Deal-in -> 3D flip choreography
  useEffect(() => {
    if (!activeCard) {
      setFlipped(false);
      return;
    }
    setFlipped(false);
    setPaused(false);
    setProgress(1);
    const t = setTimeout(() => setFlipped(true), 260);
    return () => clearTimeout(t);
  }, [activeCard?.id]);

  // Auto-dismiss progress bar: 4.0s for spectators/AI, 12s safety auto-close for non-blocking recipient cards
  const autoCloseMs = !activeCard
    ? 0
    : !isMeRecipient
      ? 4000
      : activeCard.requiresConfirm
        ? 0
        : 12000;

  useEffect(() => {
    if (!activeCard || !flipped || autoCloseMs <= 0) return;
    let remaining = autoCloseMs;
    const interval = setInterval(() => {
      if (paused) return;
      remaining -= 80;
      setProgress(Math.max(0, remaining / autoCloseMs));
      if (remaining <= 0) {
        clearInterval(interval);
        dismissCurrent(false);
      }
    }, 80);
    return () => clearInterval(interval);
  }, [activeCard?.id, flipped, paused, autoCloseMs]);

  // Keyboard Enter/Space confirm for recipient
  useEffect(() => {
    if (!activeCard || !flipped || !isMeRecipient) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dismissCurrent(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCard?.id, flipped, isMeRecipient]);

  if (!activeCard) return null;

  const categoryLabel =
    activeCard.category === 'CHANCE'
      ? '機會'
      : activeCard.category === 'FATE'
        ? '命運'
        : '秘寶';

  const frameBorder =
    activeCard.category === 'SKILL'
      ? 'border-[#D4AF37] bg-[#111614]'
      : activeCard.category === 'CHANCE'
        ? 'border-[#D4AF37] bg-[#0E3B2E]'
        : 'border-[#C5A059] bg-[#1E2542]';

  const glowShadow =
    activeCard.tone === 'negative'
      ? '0 24px 70px rgba(0,0,0,0.75), 0 0 36px rgba(225,29,72,0.35)'
      : activeCard.category === 'SKILL'
        ? '0 24px 70px rgba(0,0,0,0.8), 0 0 42px rgba(212,175,55,0.45)'
        : '0 24px 70px rgba(0,0,0,0.75), 0 0 36px rgba(52,211,153,0.3)';

  const effectBadgeStyle =
    activeCard.tone === 'positive'
      ? 'bg-[#0E5A42] text-[#A7F3D0] border-[#34D399]/70'
      : activeCard.tone === 'negative'
        ? 'bg-[#9F1239] text-[#FFE4E6] border-[#FB7185]/70'
        : 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#14100A] border-[#FFF3C4]';

  return (
    <AnimatePresence>
      <motion.div
        key={activeCard.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
        onClick={() => {
          if (!isMeRecipient) dismissCurrent(false);
        }}
      >
        <motion.div
          initial={{ scale: 0.72, y: 40, opacity: 0 }}
          animate={
            flipped && activeCard.tone === 'negative'
              ? { scale: 1, y: 0, opacity: 1, x: [0, -7, 7, -4, 4, 0] }
              : { scale: 1, y: 0, opacity: 1, x: 0 }
          }
          exit={{ x: -320, y: -40, scale: 0.25, opacity: 0 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onClick={(e) => {
            e.stopPropagation();
            if (!isMeRecipient) dismissCurrent(false);
          }}
          style={{ perspective: '1200px' }}
          className="relative w-[295px] sm:w-[310px] h-[420px] sm:h-[435px] select-none cursor-pointer"
        >
          {/* 3D Flipper Container */}
          <div
            className="relative w-full h-full transition-transform duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transformStyle: 'preserve-3d',
              transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            }}
          >
            {/* ==================== CARD BACK ==================== */}
            <div
              style={{ backfaceVisibility: 'hidden', boxShadow: glowShadow }}
              className="absolute inset-0 rounded-2xl bg-[#07241B] border-[3px] border-[#D4AF37] p-3 flex flex-col items-center justify-between overflow-hidden"
            >
              <div className="w-full h-full rounded-xl border border-[#D4AF37]/60 flex flex-col items-center justify-center relative bg-[radial-gradient(circle_at_50%_45%,rgba(212,175,55,0.16),transparent_65%)]">
                <span className="text-[10px] uppercase tracking-[0.32em] text-[#D4AF37]/80 font-semibold">
                  HONG KONG COLLECTOR&apos;S EDITION
                </span>
                <svg width="110" height="110" viewBox="0 0 110 110" className="my-5">
                  <circle cx="55" cy="55" r="46" fill="none" stroke="#D4AF37" strokeWidth="2" />
                  <circle cx="55" cy="55" r="38" fill="none" stroke="#D4AF37" strokeWidth="1" strokeDasharray="4 4" />
                  <polygon points="55,15 62,48 95,55 62,62 55,95 48,62 15,55 48,48" fill="#D4AF37" fillOpacity="0.22" stroke="#FCEBB6" strokeWidth="1.4" />
                  <circle cx="55" cy="55" r="14" fill="#07241B" stroke="#D4AF37" strokeWidth="2" />
                  <text x="55" y="61" textAnchor="middle" fill="#FCEBB6" fontSize="16" fontWeight="900" fontFamily="'Noto Serif TC', serif">
                    {categoryLabel}
                  </text>
                </svg>
                <div className="font-serif-hk font-black text-2xl tracking-[0.28em] text-[#FCEBB6]">
                  香港大亨
                </div>
              </div>
            </div>

            {/* ==================== CARD FRONT ==================== */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
                boxShadow: glowShadow,
              }}
              className={`absolute inset-0 rounded-2xl border-[3px] p-2.5 flex flex-col overflow-hidden ${frameBorder}`}
            >
              {/* Animated gold foil sheen for SKILL cards */}
              {activeCard.category === 'SKILL' && (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-[#FCEBB6]/15 to-transparent" />
              )}

              {/* Cream Linen Inner Playing Card Face */}
              <div className="relative flex-1 rounded-xl bg-[#FAF3E3] border border-[#D4AF37]/75 px-4 py-3.5 flex flex-col justify-between text-[#1E1B18] overflow-hidden">
                {activeCard.category === 'SKILL' && (
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#14100A] text-[9px] font-black inline-flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5" />
                    稀有
                  </span>
                )}

                {/* 1. Top Ribbon: Category + Source + Recipient */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em]">
                    <span className="px-2 py-0.5 rounded-full bg-[#1E1B18] text-[#FCEBB6]">
                      {categoryLabel}
                    </span>
                    {activeCard.sourceLabel && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#7C4D3A] border border-[#C5A059]/50">
                        {activeCard.sourceLabel}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full bg-[#1E1B18]/[0.06] border border-[#1E1B18]/12 text-[11px] font-serif-hk font-bold">
                    <TycoonMascot
                      playerId={activeCard.recipientId}
                      mascotId={activeCard.recipientMascotId ?? 'tycoon'}
                      accentColor={activeCard.recipientColor}
                      sizePx={20}
                      interactive={false}
                    />
                    <span>{activeCard.recipientName} 獲得</span>
                  </div>
                </div>

                {/* 2. Centerpiece Bespoke Inline SVG Medallion + Themed Hong Kong Micro-Animation */}
                <div className="flex items-center justify-center my-1">
                  <CardMedallionSvg iconKey={activeCard.iconKey} category={activeCard.category} />
                </div>
                <CardAnimation card={activeCard} />

                {/* 3. Title + Gold Divider + Description */}
                <div className="text-center px-1">
                  <h3 className="font-serif-hk font-black text-xl tracking-wide text-[#1E1B18] leading-snug">
                    {activeCard.title}
                  </h3>
                  <div className="my-2 flex items-center justify-center gap-2">
                    <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#C5A059]" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#C5A059]" />
                    <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#C5A059]" />
                  </div>
                  <p className="text-xs text-[#1E1B18]/80 leading-relaxed">
                    {activeCard.description}
                  </p>
                </div>

                {/* 4. Bold Effect Stamp Pill */}
                <div className="flex justify-center mt-2">
                  <span
                    className={`px-4 py-1 rounded-full border font-sans-ui tabular-nums font-black text-sm tracking-wide shadow-sm ${effectBadgeStyle}`}
                  >
                    {activeCard.effectLabel}
                  </span>
                </div>

                {/* 5. Footer Strip + Confirm Button OR Spectator Progress Bar */}
                <div className="mt-2.5 pt-2 border-t border-[#C5A059]/45">
                  <div className="text-center text-[10px] text-[#1E1B18]/60 mb-1.5 font-serif-hk">
                    {activeCard.savedToHand
                      ? `已收入 ${activeCard.recipientName} 的卡袋`
                      : '立即生效'}
                  </div>

                  {isMeRecipient ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissCurrent(true);
                      }}
                      className="w-full py-2 rounded-lg bg-[#0E2A22] hover:bg-[#153D31] text-[#FCEBB6] border border-[#D4AF37] font-serif-hk font-black text-xs tracking-widest flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>收下 / 確認</span>
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#1E1B18]/12 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#D4AF37] to-[#FCEBB6] transition-all duration-75"
                          style={{ width: `${Math.round(progress * 100)}%` }}
                        />
                      </div>
                      <div className="text-center text-[9.5px] text-[#1E1B18]/50">
                        {paused ? '已暫停' : '點擊略過'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
