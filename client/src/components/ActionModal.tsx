import React from 'react';
import { motion } from 'framer-motion';
import { Check, HelpCircle, Landmark, Sparkles, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_HEX, formatHKD } from '@shared/boardData';
import { PendingAction } from '@shared/types';

interface ActionModalProps {
  pendingAction: PendingAction;
  isMyTurn: boolean;
  activePlayerName: string;
  onBuy: () => void;
  onSkip: () => void;
  onConfirmCard: () => void;
}

export const ActionModal: React.FC<ActionModalProps> = ({
  pendingAction,
  isMyTurn,
  activePlayerName,
  onBuy,
  onSkip,
  onConfirmCard,
}) => {
  if (pendingAction.type === 'BUY_PROPERTY' && pendingAction.tileId !== undefined) {
    const tile = BOARD_TILES[pendingAction.tileId];
    const bandColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : '#1E1B18';

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-[270px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3 text-[#1E1B18] shadow-[0_16px_42px_rgba(0,0,0,0.45)]"
      >
        <div
          className="rounded px-3 py-2 text-center text-[#F4EFE6]"
          style={{ backgroundColor: bandColor }}
        >
          <div className="text-[10px] tracking-[0.2em] uppercase opacity-80">地契認購</div>
          <div className="font-serif-hk font-black text-lg leading-tight mt-0.5">{tile.name}</div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs px-1">
          <span className="text-[#1E1B18]/70">認購價</span>
          <span className="font-sans-ui tabular-nums font-bold text-base text-[#1E1B18]">
            {formatHKD(pendingAction.price ?? tile.price ?? 0)}
          </span>
        </div>

        {isMyTurn ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="py-1.5 px-2 rounded border border-[#1E1B18]/25 text-[11px] font-medium text-[#1E1B18]/80 hover:bg-[#1E1B18]/10 flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>放棄／交由拍賣</span>
            </button>
            <button
              type="button"
              disabled={!pendingAction.canAfford}
              onClick={onBuy}
              className="py-1.5 px-2 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-40 text-[#E5C989] border border-[#C5A059] text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              購入地契
            </button>
          </div>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/65 flex items-center justify-center gap-1">
            <Landmark className="w-3.5 h-3.5 text-[#C5A059]" />
            等待 {activePlayerName} 決定...
          </div>
        )}
      </motion.div>
    );
  }

  if (pendingAction.type === 'CARD_REVEAL' && pendingAction.card) {
    const card = pendingAction.card;
    const isChance = card.deck === 'chance';
    return (
      <motion.div
        initial={{ opacity: 0, rotateY: 25, scale: 0.92 }}
        animate={{ opacity: 1, rotateY: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="w-full max-w-[275px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_18px_46px_rgba(0,0,0,0.48)]"
      >
        <div className="flex items-center justify-center gap-1.5 text-xs font-serif-hk font-bold tracking-widest uppercase">
          {isChance ? (
            <>
              <HelpCircle className="w-4 h-4 text-[#D97736]" />
              <span className="text-[#D97736]">香江機會</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#1F3A68]" />
              <span className="text-[#1F3A68]">香江命運</span>
            </>
          )}
        </div>
        <div className="font-serif-hk font-black text-lg text-center mt-1.5 text-[#1E1B18]">
          {card.title}
        </div>
        <p className="text-xs text-center text-[#1E1B18]/80 mt-1.5 leading-relaxed">
          {card.description}
        </p>

        {isMyTurn ? (
          <button
            type="button"
            onClick={onConfirmCard}
            className="mt-3 w-full py-1.5 rounded bg-[#0E2A22] hover:bg-[#163D31] text-[#E5C989] border border-[#C5A059] text-xs font-bold tracking-wider transition-colors cursor-pointer"
          >
            確認執行
          </button>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/60">
            等待 {activePlayerName} 確認...
          </div>
        )}
      </motion.div>
    );
  }

  return null;
};
