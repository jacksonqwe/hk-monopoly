import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Star } from 'lucide-react';
import type { DayTransitionState } from '@shared/types';

interface DayTransitionBannerProps {
  dayTransition: DayTransitionState | null | undefined;
}

export const DayTransitionBanner: React.FC<DayTransitionBannerProps> = ({ dayTransition }) => {
  const prefersReduced = useReducedMotion();
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    if (!dayTransition) {
      setRemainingMs(0);
      return;
    }
    const update = () => {
      setRemainingMs(Math.max(0, dayTransition.endsAt - Date.now()));
    };
    update();
    const id = setInterval(update, 50);
    return () => clearInterval(id);
  }, [dayTransition?.id, dayTransition?.endsAt]);

  if (!dayTransition || remainingMs <= 0 || typeof document === 'undefined') return null;

  const totalDuration = Math.max(200, dayTransition.endsAt - dayTransition.startedAt);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalDuration) * 100));

  const tagStyle =
    dayTransition.dayOfWeek === 1
      ? 'bg-gradient-to-r from-[#D4AF37]/25 to-[#10B981]/25 border-[#D4AF37]/70 text-[#FDE68A]'
      : dayTransition.dayOfWeek >= 2 && dayTransition.dayOfWeek <= 5
        ? 'bg-[#10B981]/20 border-[#34D399]/60 text-[#A7F3D0]'
        : dayTransition.dayOfWeek === 6
          ? 'bg-[#D4AF37]/25 border-[#F5D77A]/75 text-[#FEF08A]'
          : 'bg-white/10 border-[#C5A059]/45 text-[#E5E7EB]';

  return createPortal(
    <AnimatePresence>
      <motion.div
        key={dayTransition.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: prefersReduced ? 0.08 : 0.22 }}
        className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/50 backdrop-blur-[2px] pointer-events-auto p-4"
      >
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 10 }}
          animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
          transition={{ duration: prefersReduced ? 0.1 : 0.22, ease: 'easeOut' }}
          className="relative min-w-[300px] sm:min-w-[380px] rounded-2xl bg-[#07241B] border-2 border-[#D4AF37] p-1 shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_50px_rgba(212,175,55,0.2)] overflow-hidden"
        >
          {/* Inner Antique Gold Frame */}
          <div className="relative rounded-xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#0D3528] via-[#07241B] to-[#04140F] px-8 py-7 text-center overflow-hidden">
            {/* Soft Radial Gold Halo */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(212,175,55,0.18),transparent_68%)]" />

            {/* Subtle Diagonal Gold Sheen Sweep */}
            {!prefersReduced && (
              <motion.div
                initial={{ x: '-120%' }}
                animate={{ x: '220%' }}
                transition={{ duration: 1.1, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#F5D77A]/15 to-transparent"
              />
            )}

            {/* Eyebrow: 第 X 週 */}
            <div className="relative text-xs font-serif-hk font-bold tracking-[0.35em] text-[#D4AF37]">
              第 {dayTransition.week} 週
            </div>

            {/* Main Bold Display Heading */}
            <div className="relative mt-2 font-serif-hk font-black text-4xl sm:text-5xl tracking-[0.14em] text-[#FFF6DC] drop-shadow-[0_2px_12px_rgba(212,175,55,0.3)]">
              {dayTransition.label}
            </div>

            {/* Short Status Pill */}
            <div className="relative mt-4 flex flex-col items-center gap-2">
              <span
                className={`inline-flex items-center px-4 py-1 rounded-full border text-xs font-serif-hk font-bold tracking-[0.22em] ${tagStyle}`}
              >
                {dayTransition.tag}
              </span>
              {dayTransition.subNote &&
                dayTransition.subNote
                  .split('｜')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((note, idx) => {
                    const isStarNote = note.startsWith('星星登場');
                    return (
                      <span
                        key={`${idx}-${note}`}
                        className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full border text-[11px] font-serif-hk font-bold tabular-nums tracking-wider ${
                          isStarNote
                            ? 'bg-[#F5C542]/20 border-[#F5C542]/75 text-[#FFF6DC] shadow-[0_0_12px_rgba(245,197,66,0.25)]'
                            : 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#FCEBB6]'
                        }`}
                      >
                        {isStarNote && <Star className="w-3 h-3 fill-[#F5C542] text-[#F5C542] shrink-0" />}
                        <span>{note}</span>
                      </span>
                    );
                  })}
            </div>

            {/* Bottom Progress Bar */}
            <div className="relative mt-6 w-full h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C5A059] via-[#F5D77A] to-[#D4AF37] transition-[width] duration-75 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};
