import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Building2, CheckCircle2, Clock, TrendingDown } from 'lucide-react';
import { formatHKD, getPropertyResaleValue, getTileById } from '@shared/boardData';
import type { PendingDebtState, PlayerState, PropertyState, StockState } from '@shared/types';

interface DebtResolutionModalProps {
  pendingDebt: PendingDebtState | null | undefined;
  players: PlayerState[];
  currentPlayerId: string | null;
  properties: Record<number, PropertyState>;
  stocks: Record<string, StockState>;
  onSellStock: (stockCode: string, qty: number) => void;
  onCloseShort: (stockCode: string, qty: number) => void;
  onSellHouse: (tileId: number) => void;
  onSellProperty: (tileId: number) => void;
  onSettle: () => void;
  onDeclareBankrupt: () => void;
}

export const DebtResolutionModal: React.FC<DebtResolutionModalProps> = ({
  pendingDebt,
  players,
  currentPlayerId,
  properties,
  stocks,
  onSellStock,
  onCloseShort,
  onSellHouse,
  onSellProperty,
  onSettle,
  onDeclareBankrupt,
}) => {
  const [tab, setTab] = useState<'stocks' | 'properties'>('properties');
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [remainingSec, setRemainingSec] = useState(90);

  useEffect(() => {
    if (!pendingDebt) {
      setConfirmSurrender(false);
      return;
    }
    const update = () => {
      setRemainingSec(Math.max(0, Math.ceil((pendingDebt.deadlineAt - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [pendingDebt?.deadlineAt]);

  if (!pendingDebt || typeof document === 'undefined') return null;

  const debtor = players.find((p) => p.id === pendingDebt.debtorId);
  if (!debtor) return null;

  const isDebtor = currentPlayerId === pendingDebt.debtorId;
  const shortfall = Math.max(0, pendingDebt.amountOwed - debtor.cash);
  const isCovered = debtor.cash >= pendingDebt.amountOwed;

  // Compact non-blocking spectator pill for other players
  if (!isDebtor) {
    return createPortal(
      <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-[9500]">
        <div className="px-4 py-1.5 rounded-full bg-[#1C0B0B]/92 border border-[#DC2626]/70 text-[#FECACA] text-xs font-bold flex items-center gap-2 shadow-lg backdrop-blur-md tabular-nums">
          <AlertTriangle className="w-3.5 h-3.5 text-[#F87171]" />
          <span>{debtor.name} 籌資中</span>
          <span>·</span>
          <span>{isCovered ? '已補足' : `差 ${formatHKD(shortfall)}`}</span>
          <span>·</span>
          <span>{remainingSec}s</span>
        </div>
      </div>,
      document.body
    );
  }

  const heldStocks = Object.entries(debtor.holdings ?? {}).filter(([, h]) => (h?.shares ?? 0) > 0);
  const heldShorts = Object.entries(debtor.shortPositions ?? {}).filter(([, s]) => (s?.shares ?? 0) > 0);
  const totalStockPositions = heldStocks.length + heldShorts.length;
  const ownedProps = Object.values(properties).filter((p) => p.ownerId === debtor.id);

  return createPortal(
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/70 backdrop-blur-[3px] p-4">
      <div className="w-full max-w-[440px] rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#13352B] via-[#0D261F] to-[#081712] text-[#F4EFE6] shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#D4AF37]/35 bg-[#091A15]/90 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F87171]" />
            <h2 className="font-serif-hk font-black text-lg tracking-wider text-[#FFF5D6]">
              籌資清償
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#DC2626]/25 border border-[#DC2626]/50 text-[#FECACA] font-bold">
              {pendingDebt.reason}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs font-mono tabular-nums text-[#F5D77A]">
            <Clock className="w-3.5 h-3.5" />
            <span>{remainingSec}s</span>
          </div>
        </div>

        {/* Status Strip */}
        <div className="px-5 py-2.5 bg-[#091A15]/60 border-b border-white/10 flex items-center justify-between text-xs tabular-nums">
          <span>
            現金 <strong className="text-[#F4EFE6]">{formatHKD(debtor.cash)}</strong>
          </span>
          <span>
            應付 <strong className="text-[#F5D77A]">{formatHKD(pendingDebt.amountOwed)}</strong>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-bold ${
              isCovered
                ? 'bg-[#065F46] text-[#A7F3D0]'
                : 'bg-[#7F1D1D] text-[#FECACA]'
            }`}
          >
            {isCovered ? '已補足' : `差 ${formatHKD(shortfall)}`}
          </span>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex gap-2">
          {totalStockPositions > 0 && (
            <button
              type="button"
              onClick={() => setTab('stocks')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'stocks'
                  ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                  : 'bg-[#091A15]/70 text-[#F4EFE6]/75 border-white/15'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>股票 ({totalStockPositions})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('properties')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'properties' || totalStockPositions === 0
                ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                : 'bg-[#091A15]/70 text-[#F4EFE6]/75 border-white/15'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>物業 ({ownedProps.length})</span>
          </button>
        </div>

        {/* Asset List */}
        <div className="p-4 max-h-[260px] overflow-y-auto space-y-2">
          {tab === 'stocks' && totalStockPositions > 0 ? (
            <>
              {heldStocks.map(([code, holding]) => {
                const qty = holding.shares;
                const st = stocks[code];
                const unitPrice = st?.price ?? 0;
                return (
                  <div
                    key={`long-${code}`}
                    className="rounded-lg bg-[#091A15]/80 border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#FFF5D6] flex items-center gap-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#A7F3D0]">買升</span>
                        <span>{code} {st?.name ?? ''}</span>
                      </div>
                      <div className="text-[10px] text-[#F4EFE6]/60 tabular-nums mt-0.5">
                        持 {qty} 股 · 現價 {formatHKD(unitPrice)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isCovered}
                        onClick={() => onSellStock(code, 1)}
                        className="px-2.5 py-1 rounded bg-[#DC2626]/80 hover:bg-[#DC2626] disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer"
                      >
                        賣1
                      </button>
                      <button
                        type="button"
                        disabled={isCovered}
                        onClick={() => onSellStock(code, qty)}
                        className="px-2.5 py-1 rounded bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer"
                      >
                        全賣
                      </button>
                    </div>
                  </div>
                );
              })}
              {heldShorts.map(([code, pos]) => {
                const qty = pos.shares;
                const st = stocks[code];
                const unitRefund = Math.max(0, Math.round(2 * pos.avgEntryPrice - (st?.price ?? pos.avgEntryPrice)));
                return (
                  <div
                    key={`short-${code}`}
                    className="rounded-lg bg-[#091A15]/80 border border-[#E11D48]/35 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#FFF5D6] flex items-center gap-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E11D48]/25 text-[#FECACA]">空</span>
                        <span>{code} {st?.name ?? ''}</span>
                      </div>
                      <div className="text-[10px] text-[#F4EFE6]/60 tabular-nums mt-0.5">
                        空 {qty} 股 · 退 {formatHKD(unitRefund)}/股
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isCovered}
                        onClick={() => onCloseShort(code, 1)}
                        className="px-2.5 py-1 rounded bg-[#D4AF37] hover:brightness-110 disabled:opacity-35 text-[#14100A] font-bold text-[11px] cursor-pointer"
                      >
                        平1
                      </button>
                      <button
                        type="button"
                        disabled={isCovered}
                        onClick={() => onCloseShort(code, qty)}
                        className="px-2.5 py-1 rounded bg-[#B8860B] hover:brightness-110 disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer"
                      >
                        全平
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          ) : ownedProps.length > 0 ? (
            ownedProps.map((prop) => {
              const tile = getTileById(prop.tileId);
              const houseRefund = Math.round(((tile?.houseCost ?? 500) * 0.5) / 10) * 10;
              const resaleVal = getPropertyResaleValue(tile, prop.houses);
              return (
                <div
                  key={prop.tileId}
                  className="rounded-lg bg-[#091A15]/80 border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-[#FFF5D6]">
                      {tile?.name ?? `#${prop.tileId}`}
                    </div>
                    <div className="text-[10px] text-[#F4EFE6]/60 tabular-nums">
                      Lv.{prop.houses}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {prop.houses > 0 && (
                      <button
                        type="button"
                        disabled={isCovered}
                        onClick={() => onSellHouse(prop.tileId)}
                        className="px-2.5 py-1 rounded bg-[#D97736] hover:brightness-110 disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer tabular-nums"
                      >
                        拆樓 +{formatHKD(houseRefund)}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isCovered}
                      onClick={() => onSellProperty(prop.tileId)}
                      className="px-2.5 py-1 rounded bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer tabular-nums"
                    >
                      賣地 +{formatHKD(resaleVal)}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-6 text-xs text-[#F4EFE6]/50">無可變現資產</div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#091A15]/90 flex items-center gap-2.5">
          {confirmSurrender ? (
            <button
              type="button"
              onClick={onDeclareBankrupt}
              className="flex-1 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs cursor-pointer"
            >
              確認破產
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmSurrender(true)}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-[#FECACA] font-bold text-xs cursor-pointer"
            >
              宣告破產
            </button>
          )}
          <button
            type="button"
            disabled={!isCovered}
            onClick={onSettle}
            className="flex-1 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C989] disabled:opacity-35 text-[#14100A] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>清償繼續</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
