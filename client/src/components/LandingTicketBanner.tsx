import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, Ticket } from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import { LandingFeedbackPayload } from '@shared/types';

interface LandingTicketBannerProps {
  roomId: string;
  feedback: LandingFeedbackPayload | null;
  onPulsePlayer?: (playerId: string) => void;
}

/**
 * Compact horizontal "MTR Ticket" landing stamp distinct from the vertical draw card.
 * Appears briefly (~3.3s) non-blocking when landing on rent/tax/safe/bonus stations.
 */
export const LandingTicketBanner: React.FC<LandingTicketBannerProps> = ({
  roomId,
  feedback,
  onPulsePlayer,
}) => {
  const [active, setActive] = useState<LandingFeedbackPayload | null>(null);
  const seededRoomRef = useRef<string | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (seededRoomRef.current !== roomId) {
      seededRoomRef.current = roomId;
      lastSeenIdRef.current = feedback?.id ?? null;
      setActive(null);
      return;
    }
    if (!feedback || feedback.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = feedback.id;
    setActive(feedback);

    if (feedback.kind === 'rent' && feedback.ownerId) {
      onPulsePlayer?.(feedback.ownerId);
    }

    const t = setTimeout(() => {
      setActive((cur) => (cur?.id === feedback.id ? null : cur));
    }, 3300);
    return () => clearTimeout(t);
  }, [roomId, feedback?.id]);

  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-[45]">
      <AnimatePresence mode="wait">
        {active && (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="flex items-center overflow-hidden rounded-xl bg-[#FAF3E3] border-2 border-[#D4AF37] shadow-[0_14px_38px_rgba(0,0,0,0.68)] text-[#1E1B18]"
          >
            {/* Left MTR Line Color Strip */}
            <div
              className="w-2.5 self-stretch shrink-0"
              style={{ backgroundColor: active.lineColor }}
            />

            {/* Ticket Body */}
            <div className="px-3.5 py-2 flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {active.kind === 'shield' ? (
                  <ShieldCheck className="w-4 h-4 text-[#0E5A42] shrink-0" />
                ) : (
                  <Ticket className="w-4 h-4 text-[#B8860B] shrink-0" />
                )}
                <div>
                  <div className="text-[9.5px] text-[#1E1B18]/60 leading-none">
                    {active.playerName} 抵達車站
                  </div>
                  <div className="font-serif-hk font-black text-sm text-[#1E1B18] leading-tight">
                    {active.tileName}
                  </div>
                </div>
              </div>

              <div className="h-7 w-[1px] border-l border-dashed border-[#C5A059]/70" />

              {/* Bold Stamped Outcome */}
              <div className="flex items-center gap-2">
                {active.kind === 'rent' && active.amount !== undefined && (
                  <span className="px-2.5 py-1 rounded-md bg-[#9F1239] text-[#FFE4E6] font-sans-ui tabular-nums font-black text-xs tracking-wide whitespace-nowrap">
                    繳付租金 {formatHKD(active.amount)} → {active.ownerName}
                  </span>
                )}
                {active.kind === 'tax' && active.amount !== undefined && (
                  <span className="px-2.5 py-1 rounded-md bg-[#9F1239] text-[#FFE4E6] font-sans-ui tabular-nums font-black text-xs tracking-wide whitespace-nowrap">
                    繳納費用 {formatHKD(active.amount)}
                  </span>
                )}
                {active.kind === 'bonus' && active.amount !== undefined && (
                  <span className="px-2.5 py-1 rounded-md bg-[#0E5A42] text-[#A7F3D0] font-sans-ui tabular-nums font-black text-xs tracking-wide whitespace-nowrap">
                    {active.summary} +{formatHKD(active.amount)}
                  </span>
                )}
                {active.kind === 'shield' && (
                  <span className="px-2.5 py-1 rounded-md bg-[#0E5A42] text-[#A7F3D0] font-serif-hk font-bold text-xs whitespace-nowrap">
                    {active.summary}
                  </span>
                )}
                {(active.kind === 'safe' || active.kind === 'jail') && (
                  <span
                    className={`px-2.5 py-1 rounded-md font-serif-hk font-bold text-xs whitespace-nowrap ${
                      active.kind === 'jail'
                        ? 'bg-[#1E2542] text-[#FECACA]'
                        : 'bg-[#D4AF37]/25 text-[#5C4312]'
                    }`}
                  >
                    {active.summary}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
