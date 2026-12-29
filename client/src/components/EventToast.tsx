import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ToastEvent } from '@shared/types';

interface EventToastProps {
  toast: ToastEvent | null;
}

export const EventToast: React.FC<EventToastProps> = ({ toast }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 3600);
    return () => clearTimeout(id);
  }, [toast?.id]);

  const toneClasses: Record<ToastEvent['tone'], string> = {
    neutral: 'border-[#C5A059]/50 text-[#F4EFE6] bg-[#0B221B]/90',
    gold: 'border-[#C5A059] text-[#F5DFA8] bg-[#163127]/95',
    emerald: 'border-[#34D399]/60 text-[#A7F3D0] bg-[#0B2920]/95',
    crimson: 'border-[#F87171]/60 text-[#FECACA] bg-[#2B1215]/95',
  };

  return (
    <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-40">
      <AnimatePresence mode="wait">
        {visible && toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className={`px-4 py-1.5 rounded-full border backdrop-blur-md shadow-xl text-xs sm:text-sm font-medium tracking-wide whitespace-nowrap ${
              toneClasses[toast.tone]
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
