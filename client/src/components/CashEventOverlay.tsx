import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Lock, Star, X } from 'lucide-react';
import { TARGET_STARS_TO_WIN, formatHKD } from '@shared/boardData';
import { MONDAY_PAYOUT_DISPLAY_MS } from '@shared/phase2Data';
import type { CashBannerEvent } from '@shared/types';

type MondayPayoutEvent = Extract<CashBannerEvent, { kind: 'monday_payout' }>;

interface CashEventOverlayProps {
  event: CashBannerEvent | null | undefined;
  blockedByDayTransition?: boolean;
}

export const CashEventOverlay: React.FC<CashEventOverlayProps> = ({
  event,
  blockedByDayTransition = false,
}) => {
  const prefersReduced = useReducedMotion();
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  // Local persistent snapshot for Monday weekly payout (7s, hover-pausable, immune to routine room ticks)
  const [pinnedMonday, setPinnedMonday] = useState<MondayPayoutEvent | null>(null);
  const [mondayRemainingMs, setMondayRemainingMs] = useState<number>(0);
  const [mondayHovered, setMondayHovered] = useState<boolean>(false);
  const lastMondayIdRef = useRef<string | null>(null);

  // Capture any incoming monday_payout snapshot locally by ID
  useEffect(() => {
    if (event?.kind === 'monday_payout' && event.id !== lastMondayIdRef.current) {
      lastMondayIdRef.current = event.id;
      setPinnedMonday(event);
      setMondayRemainingMs(MONDAY_PAYOUT_DISPLAY_MS);
      setMondayHovered(false);
    }
  }, [event]);

  // Smooth hover-pausable 7s countdown for pinnedMonday (only ticks once DayTransitionBanner clears)
  useEffect(() => {
    if (!pinnedMonday || blockedByDayTransition || mondayHovered) return;
    let lastTick = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = now - lastTick;
      lastTick = now;
      setMondayRemainingMs((prev) => {
        const next = Math.max(0, prev - dt);
        if (next <= 0) {
          setPinnedMonday(null);
        }
        return next;
      });
    }, 50);
    return () => clearInterval(id);
  }, [pinnedMonday, blockedByDayTransition, mondayHovered]);

  // Brisk timer for ordinary non-Monday cash popups (unchanged ~1.8s)
  useEffect(() => {
    if (!event || event.kind === 'monday_payout') {
      setRemainingMs(0);
      return;
    }
    const update = () => {
      setRemainingMs(Math.max(0, event.endsAt - Date.now()));
    };
    update();
    const id = setInterval(update, 50);
    return () => clearInterval(id);
  }, [event?.id, event?.kind, event?.endsAt]);

  if (typeof document === 'undefined' || blockedByDayTransition) {
    return null;
  }

  // Render non-blocking 7s Monday Weekly Payout Card (bottom-left dock, z-[10060], never occluded by HKEX modal)
  const showMondayCard = Boolean(pinnedMonday && mondayRemainingMs > 0);
  const mondayProgressPct = Math.max(
    0,
    Math.min(100, (mondayRemainingMs / MONDAY_PAYOUT_DISPLAY_MS) * 100)
  );

  // Render ordinary non-Monday centered cash popup if active
  const showStandardOverlay = Boolean(
    event &&
      event.kind !== 'monday_payout' &&
      event.id !== dismissedId &&
      remainingMs > 0
  );

  if (!showMondayCard && !showStandardOverlay) {
    return null;
  }

  const totalDuration =
    event && event.kind !== 'monday_payout' ? Math.max(200, event.endsAt - event.startedAt) : 1800;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalDuration) * 100));

  const borderClass =
    event?.kind === 'rent_paid'
      ? 'border-[#DC2626] bg-[#1D0B0C]'
      : event?.kind === 'rent_waived' || event?.kind === 'rent_owner_jailed'
        ? 'border-[#D4AF37] bg-[#14120D]'
        : 'border-[#D4AF37] bg-[#07241B]';

  return createPortal(
    <>
      {/* 1. Non-blocking Monday Weekly Settlement Card (7s, pause-on-hover, click/X to dismiss) */}
      <AnimatePresence>
        {showMondayCard && pinnedMonday && (
          <div className="fixed inset-0 z-[10060] pointer-events-none flex items-end justify-start p-3 sm:p-4">
            <motion.div
              key={pinnedMonday.id}
              data-monday-payout="card"
              data-paused={mondayHovered ? 'true' : 'false'}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: prefersReduced ? 0.1 : 0.22, ease: 'easeOut' }}
              onMouseEnter={() => setMondayHovered(true)}
              onMouseLeave={() => setMondayHovered(false)}
              onClick={() => setPinnedMonday(null)}
              className="pointer-events-auto relative w-[276px] rounded-2xl border-2 border-[#D4AF37] bg-[#07241B]/98 p-1 shadow-[0_22px_64px_rgba(0,0,0,0.85),0_0_32px_rgba(212,175,55,0.22)] overflow-hidden cursor-pointer select-none"
            >
              <div className="relative rounded-xl border border-[#D4AF37]/40 px-4 py-3.5 bg-gradient-to-b from-[#0D3528]/90 via-[#07241B]/95 to-[#04140F]/98">
                {/* Header + Close Button */}
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-serif-hk font-black tracking-[0.18em] text-[#F5D77A]">
                    W{pinnedMonday.week}·星期一 · 週結算
                  </div>
                  <button
                    type="button"
                    aria-label="關閉週結算"
                    data-monday-payout="close"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedMonday(null);
                    }}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#F4EFE6]/60 hover:text-[#FFF6DC] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Combined Day 8 / Monday Star Spawn Badge (Never Overwritten!) */}
                {pinnedMonday.starSpawnNote && (
                  <div
                    data-monday-payout="star-note"
                    className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F5C542]/20 border border-[#F5C542]/75 text-[11px] font-serif-hk font-bold text-[#FFF6DC] shadow-[0_0_12px_rgba(245,197,66,0.25)]"
                  >
                    <Star className="w-3 h-3 fill-[#F5C542] text-[#F5C542] shrink-0" />
                    <span>{pinnedMonday.starSpawnNote}</span>
                  </div>
                )}

                {/* Scannable Breakdown (Salary + Property Yield + Private Stock Dividend) */}
                <div className="mt-2.5 space-y-1.5 text-xs font-sans-ui tabular-nums">
                  <div className="flex items-center justify-between text-[#F4EFE6]/85">
                    <span className="font-serif-hk">週薪</span>
                    <span className="font-bold text-[#34D399]">+{formatHKD(pinnedMonday.salary)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#F4EFE6]/85">
                    <span className="font-serif-hk">地契週息</span>
                    {pinnedMonday.inJailFrozen ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 border border-[#C5A059]/40 text-[10px] font-serif-hk font-bold text-[#CBD5E1]">
                        <Lock className="w-2.5 h-2.5" />
                        坐監停租
                      </span>
                    ) : (
                      <span
                        className={
                          pinnedMonday.propertyIncome > 0
                            ? 'font-bold text-[#34D399]'
                            : 'text-[#F4EFE6]/40'
                        }
                      >
                        {pinnedMonday.propertyIncome > 0
                          ? `+${formatHKD(pinnedMonday.propertyIncome)}`
                          : '$0'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[#F4EFE6]/85">
                    <span className="font-serif-hk">股票股息</span>
                    <span
                      className={
                        pinnedMonday.dividend > 0
                          ? 'font-bold text-[#34D399]'
                          : 'text-[#F4EFE6]/40'
                      }
                    >
                      {pinnedMonday.dividend > 0 ? `+${formatHKD(pinnedMonday.dividend)}` : '$0'}
                    </span>
                  </div>
                  <div className="border-t border-[#D4AF37]/35 pt-1.5 flex items-center justify-between">
                    <span className="font-serif-hk font-bold text-xs text-[#FCEBB6]">合計</span>
                    <span className="font-black text-lg text-[#F5D77A] leading-none">
                      +{formatHKD(pinnedMonday.total)}
                    </span>
                  </div>
                </div>

                {/* Thin Metallic-Gold Countdown Bar (Pauses on Hover) */}
                <div className="mt-3 w-full h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    data-monday-payout="progress"
                    className={`h-full bg-gradient-to-r from-[#C5A059] via-[#F5D77A] to-[#D4AF37] ${
                      prefersReduced ? '' : 'transition-[width] duration-75 ease-linear'
                    }`}
                    style={{ width: `${mondayProgressPct}%` }}
                  />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Brisk Standard Cash Event Overlay (Non-Monday events only) */}
      <AnimatePresence>
        {showStandardOverlay && event && event.kind !== 'monday_payout' && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.08 : 0.2 }}
            onClick={() => setDismissedId(event.id)}
            className="fixed inset-0 z-[10040] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 cursor-pointer"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 12 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -6 }}
              transition={{ duration: prefersReduced ? 0.1 : 0.2, ease: 'easeOut' }}
              className={`relative min-w-[300px] sm:min-w-[380px] rounded-2xl border-2 ${borderClass} p-1 shadow-[0_28px_80px_rgba(0,0,0,0.8)] overflow-hidden`}
            >
              <div className="relative rounded-xl border border-[#D4AF37]/40 px-7 py-6 text-center bg-gradient-to-b from-white/[0.04] to-black/30">
            {event.kind === 'rent_received' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#34D399]">
                    收租
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/55 text-[#FCEBB6] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#34D399] drop-shadow-[0_0_20px_rgba(52,211,153,0.35)]">
                  +{formatHKD(event.amount)}
                </div>
                <div className="mt-2 text-xs text-[#F4EFE6]/70 font-serif-hk">
                  ← {event.counterpartyName}
                </div>
              </>
            )}

            {event.kind === 'rent_paid' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#F87171]">
                    付租
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#DC2626]/25 border border-[#F87171]/50 text-[#FECACA] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#FCA5A5] drop-shadow-[0_0_20px_rgba(248,113,113,0.3)]">
                  -{formatHKD(event.amount)}
                </div>
                <div className="mt-2 text-xs text-[#F4EFE6]/70 font-serif-hk">
                  → {event.counterpartyName}
                </div>
              </>
            )}

            {event.kind === 'rent_spectator' && (
              <>
                <div className="inline-flex px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[#FCEBB6] text-xs font-serif-hk font-bold">
                  {event.stationName}
                </div>
                <div className="mt-2 text-sm text-[#F4EFE6]/80 font-serif-hk font-bold">
                  {event.payerName} → {event.landlordName}
                </div>
                <div className="mt-1 font-sans-ui tabular-nums font-black text-3xl text-[#F5D77A]">
                  {formatHKD(event.amount)}
                </div>
              </>
            )}

            {event.kind === 'rent_waived' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#F5D77A]">
                    免租金牌
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[#FFF5D6] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#F5D77A]">
                  $0
                </div>
                <div className="mt-2 text-xs text-[#F4EFE6]/75 font-serif-hk">
                  {event.role === 'payer' ? '已豁免' : `${event.payerName} 豁免`}
                </div>
              </>
            )}

            {event.kind === 'rent_owner_jailed' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#CBD5E1]">
                    業主坐監
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/10 border border-[#D4AF37]/45 text-[#FCEBB6] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#E2E8F0]">
                  $0
                </div>
                <div className="mt-2 text-xs text-[#F4EFE6]/70 font-serif-hk">
                  {event.role === 'landlord' ? '對方免付' : '免租通過'}
                </div>
              </>
            )}

            {event.kind === 'bounty_claimed' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#34D399]">
                    目標賞金
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#10B981]/20 border border-[#34D399]/60 text-[#D1FAE5] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#34D399] drop-shadow-[0_0_20px_rgba(52,211,153,0.35)]">
                  +{formatHKD(event.amount)}
                </div>
                <div className="mt-2 text-xs text-[#F4EFE6]/80 font-serif-hk">
                  {event.playerName}
                </div>
              </>
            )}

            {event.kind === 'star_claimed' && (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-serif-hk font-bold tracking-[0.25em] text-[#F5C542]">
                    星星入手
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F5C542]/20 border border-[#F5C542]/70 text-[#FFF6DC] font-serif-hk font-bold">
                    {event.stationName}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-center gap-2 font-sans-ui tabular-nums font-black text-4xl sm:text-5xl text-[#F5C542] drop-shadow-[0_0_22px_rgba(245,197,66,0.4)]">
                  <Star className="w-9 h-9 fill-[#F5C542] text-[#FFF6DC]" />
                  <span>+{event.starsAwarded}</span>
                </div>
                <div className="mt-2 flex items-center justify-center gap-2 text-xs text-[#F4EFE6]/85 font-serif-hk">
                  <span>{event.playerName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/25 border border-[#F5D77A]/70 text-[#FFF6DC] font-sans-ui tabular-nums font-bold text-[11px]">
                    {event.totalStars}/{TARGET_STARS_TO_WIN}
                  </span>
                </div>
              </>
            )}

            {/* Thin Bottom Progress Bar */}
            <div className="mt-5 w-full h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C5A059] via-[#F5D77A] to-[#D4AF37] transition-[width] duration-75 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </motion.div>
      </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
};
