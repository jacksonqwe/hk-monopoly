import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CardRevealPayload } from '@shared/types';

export type CardAnimBucket =
  | 'parking_ticket'
  | 'fine_bill'
  | 'windfall'
  | 'jail'
  | 'movement'
  | 'weather'
  | 'rare_foil'
  | 'default';

export function resolveCardAnimBucket(card: CardRevealPayload): CardAnimBucket {
  if (card.savedToHand || card.category === 'SKILL') return 'rare_foil';
  const t = `${card.title} ${card.description}`;
  if (/牛肉乾|違例泊車/.test(t)) return 'parking_ticket';
  if (/廉署|坐監|赤柱|監獄/.test(t)) return 'jail';
  if (/風球|訊號故障|颱風|停電/.test(t)) return 'weather';
  if (/紅Van|直達|快線|再擲/.test(t)) return 'movement';
  if (/驗窗|漏水|印花稅|善款|斬倉|回吐|罰/.test(t) || card.tone === 'negative') return 'fine_bill';
  if (/六合彩|消費券|派息|紅利|佣金|紅股|利好|中獎|八達通/.test(t) || card.tone === 'positive') {
    return 'windfall';
  }
  return 'default';
}

export const CardAnimation: React.FC<{ card: CardRevealPayload }> = ({ card }) => {
  const prefersReduced = useReducedMotion();
  const bucket = resolveCardAnimBucket(card);

  if (prefersReduced) {
    if (bucket === 'rare_foil') {
      return (
        <div className="mb-1 flex justify-center">
          <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/25 border border-[#D4AF37] text-[#7C4D3A] text-[9.5px] font-bold">
            公開持有
          </span>
        </div>
      );
    }
    return null;
  }

  switch (bucket) {
    case 'parking_ticket':
      // Slapping tilted cream-and-amber 「牛肉乾」 ticket + crimson 「罰款」 stamp
      return (
        <div className="pointer-events-none relative h-11 flex items-center justify-center my-0.5 overflow-visible">
          <motion.div
            initial={{ scale: 2.1, rotate: -18, y: -24, opacity: 0 }}
            animate={{ scale: 1, rotate: -5, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 18, delay: 0.25 }}
            className="relative px-3.5 py-1 rounded bg-[#FEF3C7] border-2 border-[#D97706] shadow-md flex items-center gap-2"
          >
            <span className="font-serif-hk font-black text-xs text-[#92400E] tracking-widest">
              牛肉乾 · 違例泊車
            </span>
            <motion.span
              initial={{ scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 16, delay: 0.48 }}
              className="px-1.5 py-0.5 rounded border-2 border-[#B91C1C] text-[#B91C1C] font-serif-hk font-black text-[10px] rotate-6"
            >
              罰款
            </motion.span>
          </motion.div>
        </div>
      );

    case 'fine_bill':
      return (
        <div className="pointer-events-none relative h-8 flex items-center justify-center my-0.5">
          <motion.div
            initial={{ y: -18, opacity: 0, scale: 1.25 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.25 }}
            className="px-3 py-0.5 rounded border border-[#B91C1C]/70 bg-[#FEE2E2] text-[#991B1B] font-serif-hk font-black text-[10.5px] tracking-widest"
          >
            繳費通知
          </motion.div>
        </div>
      );

    case 'windfall':
      return (
        <div className="pointer-events-none relative h-8 flex items-center justify-center overflow-hidden">
          {[-42, -20, 0, 20, 42].map((dx, i) => (
            <motion.span
              key={i}
              initial={{ x: 0, y: 12, scale: 0.3, opacity: 0 }}
              animate={{ x: dx, y: -6 - (i % 2) * 5, scale: 1, opacity: [0, 1, 0.85] }}
              transition={{ duration: 0.65, delay: 0.2 + i * 0.05, ease: 'easeOut' }}
              className="absolute w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#D4AF37] border border-[#92400E]/40 shadow-sm"
            />
          ))}
        </div>
      );

    case 'jail':
      return (
        <div className="pointer-events-none relative h-9 mx-4 my-0.5 rounded overflow-hidden border border-[#1E1B18]/40 bg-[#1E1B18]/10">
          <motion.div
            initial={{ y: '-100%' }}
            animate={{ y: '0%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 22, delay: 0.25 }}
            className="absolute inset-0 flex justify-evenly items-stretch"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="w-1.5 bg-gradient-to-b from-[#334155] via-[#0F172A] to-[#D4AF37]" />
            ))}
          </motion.div>
        </div>
      );

    case 'movement':
      return (
        <div className="pointer-events-none relative h-7 mx-3 overflow-hidden flex items-center">
          <motion.div
            initial={{ x: '-30%', opacity: 0 }}
            animate={{ x: '115%', opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.85, delay: 0.2, ease: 'easeInOut' }}
            className="flex items-center gap-1"
          >
            <span className="w-6 h-0.5 bg-[#D4AF37] rounded-full" />
            <span className="w-10 h-2.5 rounded-full bg-[#0E2A22] border border-[#D4AF37]" />
          </motion.div>
        </div>
      );

    case 'weather':
      return (
        <div className="pointer-events-none relative h-8 mx-4 overflow-hidden flex items-center justify-center gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.span
              key={i}
              initial={{ x: 18, y: -12, opacity: 0 }}
              animate={{ x: -18, y: 12, opacity: [0, 0.85, 0] }}
              transition={{ duration: 0.65, delay: 0.15 + i * 0.08, repeat: 1 }}
              className="w-0.5 h-5 bg-[#0284C7] rotate-[22deg] rounded-full"
            />
          ))}
        </div>
      );

    case 'rare_foil':
      return (
        <div className="pointer-events-none relative my-0.5 flex items-center justify-center overflow-hidden">
          <motion.div
            initial={{ x: '-120%' }}
            animate={{ x: '220%' }}
            transition={{ duration: 1.0, delay: 0.2, ease: 'easeInOut' }}
            className="absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-[#FDE68A]/55 to-transparent"
          />
          <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37]/25 border border-[#C5A059] text-[#7C4D3A] text-[9.5px] font-serif-hk font-black tracking-wider">
            公開持有 · 稀有卡
          </span>
        </div>
      );

    default:
      return null;
  }
};
