import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ToastEvent } from '@shared/types';

interface EventToastProps {
  toast: ToastEvent | null;
}

interface QueuedToast extends ToastEvent {
  durationMs: number;
  remainingMs: number;
  paused: boolean;
}

const IMPORTANT_PATTERN = /週薪|股息|租金|繳交|拍賣|監獄|出獄|破產|第\s*\d+\s*週|星期/;

function resolveToastDuration(toast: ToastEvent): number {
  if (toast.id.startsWith('err-')) return 5500;
  if (toast.tone === 'gold' || toast.tone === 'crimson' || IMPORTANT_PATTERN.test(toast.message)) {
    return 6000;
  }
  return 4800;
}

const TONE_CLASSES: Record<ToastEvent['tone'], string> = {
  neutral: 'border-[#C5A059]/55 text-[#F4EFE6] bg-[#0B221B]/95',
  gold: 'border-[#D4AF37] text-[#FCEBB6] bg-[#163127]/96 shadow-[0_8px_28px_rgba(212,175,55,0.22)]',
  emerald: 'border-[#34D399]/65 text-[#A7F3D0] bg-[#0B2920]/95',
  crimson: 'border-[#F87171]/70 text-[#FECACA] bg-[#2B1215]/96',
};

export const EventToast: React.FC<EventToastProps> = ({ toast }) => {
  const [queue, setQueue] = useState<QueuedToast[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Enqueue unique toasts (max 3 visible at once, never instantly wiping active ones)
  useEffect(() => {
    if (!toast || seenIdsRef.current.has(toast.id)) return;
    seenIdsRef.current.add(toast.id);
    const durationMs = resolveToastDuration(toast);
    setQueue((prev) => {
      const next: QueuedToast[] = [
        ...prev,
        {
          ...toast,
          durationMs,
          remainingMs: durationMs,
          paused: false,
        },
      ];
      return next.slice(-3);
    });
  }, [toast?.id]);

  // Smooth countdown tick (pauses individually on hover)
  useEffect(() => {
    if (queue.length === 0) return;
    const interval = setInterval(() => {
      setQueue((prev) => {
        let changed = false;
        const updated: QueuedToast[] = [];
        for (const item of prev) {
          if (item.paused) {
            updated.push(item);
            continue;
          }
          const nextRem = item.remainingMs - 100;
          changed = true;
          if (nextRem > 0) {
            updated.push({ ...item, remainingMs: nextRem });
          }
        }
        return changed ? updated : prev;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [queue.length > 0]);

  const dismiss = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const setPaused = (id: string, paused: boolean) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, paused } : item))
    );
  };

  return (
    <div className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5 max-w-[min(92vw,580px)]">
      <AnimatePresence initial={false}>
        {queue.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            layout
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.24 }}
            onMouseEnter={() => setPaused(item.id, true)}
            onMouseLeave={() => setPaused(item.id, false)}
            onClick={() => dismiss(item.id)}
            title="滑鼠停駐可暫停消失，點擊立即關閉"
            className={`pointer-events-auto group flex items-center gap-2 px-4 py-1.5 rounded-full border backdrop-blur-md shadow-xl text-xs sm:text-[13px] font-medium tracking-wide text-left cursor-pointer transition-colors ${
              TONE_CLASSES[item.tone]
            }`}
          >
            <span className="leading-snug">{item.message}</span>
            <X className="w-3.5 h-3.5 opacity-45 group-hover:opacity-100 shrink-0 transition-opacity" />
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
};
