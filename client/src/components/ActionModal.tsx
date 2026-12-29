import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Hammer, HelpCircle, Landmark, Sparkles, X } from 'lucide-react';
import {
  COLOR_GROUP_HEX,
  formatHKD,
  getPassingTollAmount,
  getPropertyRent,
  getTileById,
  getWeeklyPropertyIncome,
} from '@shared/boardData';
import { PendingAction, PropertyState } from '@shared/types';

interface ActionModalProps {
  pendingAction: PendingAction;
  isMyTurn: boolean;
  activePlayerName: string;
  properties?: Record<number, PropertyState>;
  onBuy: () => void;
  onSkip: () => void;
  onConfirmCard: () => void;
  onBuildHouse?: (tileId: number) => void;
  onSkipBuild?: () => void;
  onRespondCardChoice?: (useVoucher: boolean) => void;
}

export const ActionModal: React.FC<ActionModalProps> = ({
  pendingAction,
  isMyTurn,
  activePlayerName,
  properties = {},
  onBuy,
  onSkip,
  onConfirmCard,
  onBuildHouse,
  onSkipBuild,
  onRespondCardChoice,
}) => {
  const [submitting, setSubmitting] = useState(false);

  // Reset in-flight lock whenever a new pending action arrives
  useEffect(() => {
    setSubmitting(false);
  }, [pendingAction.type, pendingAction.tileId, pendingAction.card?.id]);

  const runOnce = (fn: () => void) => {
    if (submitting) return;
    setSubmitting(true);
    fn();
  };

  if (pendingAction.type === 'BUY_PROPERTY' && pendingAction.tileId !== undefined) {
    const tile = getTileById(pendingAction.tileId);
    if (!tile) return null;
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
          <span className="text-[#1E1B18]/70">地價</span>
          <span className="font-sans-ui tabular-nums font-bold text-base text-[#1E1B18]">
            {formatHKD(pendingAction.price ?? tile.price ?? 0)}
          </span>
        </div>

        {/* Compact Key Stats Strip: 租金 | 過路 | 週息 */}
        <div className="mt-2 grid grid-cols-3 gap-1 rounded bg-[#1E1B18]/[0.05] border border-[#C5A059]/35 px-1.5 py-1 text-center font-sans-ui tabular-nums text-[10.5px]">
          <div>
            <div className="text-[9px] text-[#1E1B18]/55">租金</div>
            <div className="font-bold text-[#1E1B18]">
              {tile.type === 'utility'
                ? '×40'
                : tile.type === 'mtr'
                  ? '$250'
                  : formatHKD(getPropertyRent(tile, 0, false))}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#1E1B18]/55">起屋過路</div>
            <div className="font-bold text-[#1E1B18]/75">
              {tile.type === 'property' ? formatHKD(getPassingTollAmount(tile, 1, false)) : '—'}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#1E1B18]/55">週息</div>
            <div className="font-bold text-[#2E7D5B]">
              +{formatHKD(getWeeklyPropertyIncome(tile, 0))}
            </div>
          </div>
        </div>

        {isMyTurn ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(onSkip)}
              className="py-1.5 px-2 rounded border border-[#1E1B18]/25 text-xs font-medium text-[#1E1B18]/80 hover:bg-[#1E1B18]/10 disabled:opacity-45 flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>放棄購買</span>
            </button>
            <button
              type="button"
              disabled={submitting || !pendingAction.canAfford}
              onClick={() => runOnce(onBuy)}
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
              <span className="text-[#D97736]">香港機會</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#1F3A68]" />
              <span className="text-[#1F3A68]">香港命運</span>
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
            disabled={submitting}
            onClick={() => runOnce(onConfirmCard)}
            className="mt-3 w-full py-1.5 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-45 text-[#E5C989] border border-[#C5A059] text-xs font-bold tracking-wider transition-colors cursor-pointer"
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

  if (pendingAction.type === 'RENT_SHIELD_CHOICE' && pendingAction.tileId !== undefined) {
    const tile = getTileById(pendingAction.tileId);
    const rent = pendingAction.price ?? 0;
    const count = pendingAction.voucherCount ?? 1;
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-[320px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_18px_46px_rgba(0,0,0,0.52)]"
      >
        <div className="rounded px-3 py-2 text-center text-[#F4EFE6] bg-[#0E3B2E] border border-[#D4AF37]/60">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[#FCEBB6]">
            免租金牌 · 剩餘 {count} 張
          </div>
          <div className="font-serif-hk font-black text-lg">{tile?.name ?? '物業'}</div>
          <div className="text-[11px] opacity-90">
            地主：{pendingAction.ownerName ?? '對手'} · 租金 {formatHKD(rent)}
          </div>
        </div>
        {isMyTurn ? (
          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(true))}
              className="w-full py-2 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-45 text-[#FCEBB6] border border-[#D4AF37] font-serif-hk font-bold text-xs cursor-pointer"
            >
              使用「免租金牌」（省下 {formatHKD(rent)}）
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(false))}
              className="w-full py-1.5 rounded border border-[#1E1B18]/25 hover:bg-[#1E1B18]/10 text-[#1E1B18]/85 text-xs font-medium cursor-pointer"
            >
              保留金牌，照付租金（-{formatHKD(rent)}）
            </button>
          </div>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/65">
            等待 {activePlayerName} 決定是否使用免租金牌...
          </div>
        )}
      </motion.div>
    );
  }

  if (pendingAction.type === 'TAX_WAIVER_CHOICE' && pendingAction.tileId !== undefined) {
    const tile = getTileById(pendingAction.tileId);
    const tax = pendingAction.price ?? 1000;
    const count = pendingAction.voucherCount ?? 1;
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-[320px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_18px_46px_rgba(0,0,0,0.52)]"
      >
        <div className="rounded px-3 py-2 text-center text-[#F4EFE6] bg-[#1E2542] border border-[#D4AF37]/60">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[#FCEBB6]">
            差餉豁免書 · 剩餘 {count} 張
          </div>
          <div className="font-serif-hk font-black text-lg">{tile?.name ?? '稅項'}</div>
          <div className="text-[11px] opacity-90">應繳稅項：{formatHKD(tax)}</div>
        </div>
        {isMyTurn ? (
          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(true))}
              className="w-full py-2 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-45 text-[#FCEBB6] border border-[#D4AF37] font-serif-hk font-bold text-xs cursor-pointer"
            >
              使用「差餉豁免書」（免繳 {formatHKD(tax)}）
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(false))}
              className="w-full py-1.5 rounded border border-[#1E1B18]/25 hover:bg-[#1E1B18]/10 text-[#1E1B18]/85 text-xs font-medium cursor-pointer"
            >
              保留豁免書，照繳稅項（-{formatHKD(tax)}）
            </button>
          </div>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/65">
            等待 {activePlayerName} 決定是否使用差餉豁免書...
          </div>
        )}
      </motion.div>
    );
  }

  if (pendingAction.type === 'SUPPLY_CHOICE' && pendingAction.tileId !== undefined) {
    const tile = getTileById(pendingAction.tileId);
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-[320px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_18px_46px_rgba(0,0,0,0.52)]"
      >
        <div className="rounded px-3 py-2 text-center text-[#F4EFE6] bg-[#0E5A42] border border-[#D4AF37]/60">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[#FCEBB6]">
            休憩補給站
          </div>
          <div className="font-serif-hk font-black text-lg">{tile?.name ?? '補給站'}</div>
          <div className="text-[11px] opacity-90">二選一補給獎勵</div>
        </div>
        {isMyTurn ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(false))}
              className="py-2 px-2 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-45 text-[#FCEBB6] border border-[#D4AF37] font-serif-hk font-bold text-xs cursor-pointer"
            >
              領取 $400 現金
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => runOnce(() => onRespondCardChoice?.(true))}
              className="py-2 px-2 rounded bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 disabled:opacity-45 text-[#14100A] border border-[#FFF3C4] font-serif-hk font-black text-xs cursor-pointer"
            >
              抽 1 張機會卡
            </button>
          </div>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/65">
            等待 {activePlayerName} 選擇補給獎勵...
          </div>
        )}
      </motion.div>
    );
  }

  if (pendingAction.type === 'BUILD_OR_END' && pendingAction.tileId !== undefined) {
    const tile = getTileById(pendingAction.tileId);
    if (!tile) return null;
    const prop = properties[tile.id];
    const currentHouses = prop?.houses ?? 0;
    const isHotelNext = currentHouses === 4;
    const cost = pendingAction.price ?? tile.houseCost ?? 500;
    const bandColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : '#1E1B18';

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-[300px] ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_18px_46px_rgba(0,0,0,0.52)]"
      >
        <div
          className="rounded px-3 py-2 text-center text-[#F4EFE6]"
          style={{ backgroundColor: bandColor }}
        >
          <div className="text-[10px] tracking-[0.22em] uppercase opacity-85">
            {isHotelNext ? 'HOTEL UPGRADE · 升級酒店' : 'PROPERTY UPGRADE · 加建洋房'}
          </div>
          <div className="font-serif-hk font-black text-xl">{tile.name}</div>
          <div className="text-[10.5px] opacity-90 font-sans-ui tabular-nums">
            現時 Lv.{currentHouses} → {isHotelNext ? '五星酒店' : `Lv.${currentHouses + 1}`}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs px-1">
          <span className="text-[#1E1B18]/70">加建費用</span>
          <span className="font-sans-ui tabular-nums font-bold text-base text-[#1E1B18]">
            {formatHKD(cost)}
          </span>
        </div>

        {isMyTurn ? (
          <div className="mt-3 space-y-1.5">
            {pendingAction.hasFreeBuildVoucher && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => runOnce(() => onRespondCardChoice?.(true))}
                className="w-full py-2 px-2.5 rounded bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 disabled:opacity-45 text-[#14100A] border border-[#FFF3C4] font-serif-hk font-black text-xs flex items-center justify-center gap-1 shadow-md cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5 shrink-0" />
                <span>用「免費加建券」升級（$0 · 剩餘 {pendingAction.voucherCount ?? 1}）</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!pendingAction.canAfford || submitting}
                onClick={() => runOnce(() => onBuildHouse?.(tile.id))}
                className="py-1.5 px-2.5 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-40 text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Hammer className="w-3.5 h-3.5 shrink-0" />
                <span>{pendingAction.canAfford ? (isHotelNext ? '現金升酒店' : `現金加建`) : '現金不足'}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => runOnce(() => onSkipBuild?.())}
                className="py-1.5 px-2.5 rounded bg-transparent hover:bg-[#1E1B18]/10 disabled:opacity-45 text-[#1E1B18]/80 border border-[#1E1B18]/25 font-medium text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>暫不加建</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2.5 text-center text-[11px] text-[#1E1B18]/65">
            等待 {activePlayerName} 決定是否加建洋房...
          </div>
        )}
      </motion.div>
    );
  }

  return null;
};
