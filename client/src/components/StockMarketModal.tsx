import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Newspaper, TrendingDown, TrendingUp, X } from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import { HK_STOCKS } from '@shared/phase2Data';
import { MarketNewsEvent, PlayerState, StockState } from '@shared/types';

interface StockMarketModalProps {
  stocks: Record<string, StockState>;
  lastMarketNews: MarketNewsEvent | null;
  player: PlayerState | undefined;
  canTrade: boolean;
  onBuyStock: (code: string, shares: number) => void;
  onSellStock: (code: string, shares: number) => void;
  onClose: () => void;
}

const Sparkline: React.FC<{ data: number[]; isUp: boolean }> = ({ data, isUp }) => {
  if (data.length < 2) return null;
  const width = 96;
  const height = 28;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - 3 - ((v - min) / range) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const stroke = isUp ? '#2E7D5B' : '#C0392B';

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {/* Latest dot */}
      {(() => {
        const last = data[data.length - 1];
        const y = height - 3 - ((last - min) / range) * (height - 6);
        return <circle cx={width} cy={y} r="2.4" fill={stroke} />;
      })()}
    </svg>
  );
};

export const StockMarketModal: React.FC<StockMarketModalProps> = ({
  stocks,
  lastMarketNews,
  player,
  canTrade,
  onBuyStock,
  onSellStock,
  onClose,
}) => {
  const [lotSize, setLotSize] = useState<number | 'ALL'>(5);

  const holdings = player?.holdings ?? {};
  let totalMarketVal = 0;
  let totalCostBasis = 0;
  for (const [code, h] of Object.entries(holdings)) {
    const st = stocks[code];
    if (st && h.shares > 0) {
      totalMarketVal += st.price * h.shares;
      totalCostBasis += h.avgCost * h.shares;
    }
  }
  const totalPnl = totalMarketVal - totalCostBasis;
  const totalPnlPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[3px] p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[660px] ivory-paper-bg rounded-xl border-2 border-[#C5A059] text-[#1E1B18] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0E2A22] px-5 py-3.5 border-b border-[#C5A059] flex items-center justify-between text-[#F4EFE6]">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-[#C5A059]" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.26em] text-[#C5A059]">
                HONG KONG STOCK EXCHANGE · HKEX
              </div>
              <h2 className="font-serif-hk font-black text-lg tracking-wider leading-tight">
                香江股票交易所
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                canTrade
                  ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#A7F3D0]'
                  : 'border-[#C5A059]/40 bg-white/5 text-[#F4EFE6]/65'
              }`}
            >
              {canTrade ? '本回合可交易' : '觀望模式（輪到你時可交易）'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉港股市場"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#F4EFE6]/70 hover:text-[#E5C989] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Top Portfolio Summary & Lot Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF6EE] border border-[#C5A059]/55 rounded-lg px-4 py-2.5">
            <div className="flex items-center gap-5">
              <div>
                <div className="text-[10px] text-[#1E1B18]/60">可用現金</div>
                <div className="font-sans-ui tabular-nums font-bold text-sm text-[#0E2A22]">
                  {formatHKD(player?.cash ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#1E1B18]/60">持股總值（過起點派 5% 息）</div>
                <div className="font-sans-ui tabular-nums font-bold text-sm text-[#1E1B18]">
                  {formatHKD(totalMarketVal)}
                </div>
              </div>
              {totalCostBasis > 0 && (
                <div>
                  <div className="text-[10px] text-[#1E1B18]/60">未實現盈虧</div>
                  <div
                    className={`font-sans-ui tabular-nums font-bold text-sm ${
                      totalPnl >= 0 ? 'text-[#2E7D5B]' : 'text-[#C0392B]'
                    }`}
                  >
                    {totalPnl >= 0 ? '+' : ''}
                    {formatHKD(Math.round(totalPnl))} ({totalPnlPct >= 0 ? '+' : ''}
                    {totalPnlPct.toFixed(1)}%)
                  </div>
                </div>
              )}
            </div>

            {/* Lot Selector */}
            <div className="flex items-center gap-1">
              {([1, 5, 10, 'ALL'] as const).map((lot) => (
                <button
                  key={String(lot)}
                  type="button"
                  onClick={() => setLotSize(lot)}
                  className={`px-2.5 py-1 rounded text-xs font-sans-ui tabular-nums font-semibold border transition-colors cursor-pointer ${
                    lotSize === lot
                      ? 'bg-[#0E2A22] text-[#E5C989] border-[#C5A059]'
                      : 'bg-white/70 text-[#1E1B18]/75 border-[#C5A059]/40 hover:border-[#C5A059]'
                  }`}
                >
                  {lot === 'ALL' ? '全倉/全沽' : `${lot}股`}
                </button>
              ))}
            </div>
          </div>

          {/* Latest Market Headline */}
          {lastMarketNews && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0E2A22]/8 border border-[#C5A059]/50 text-xs text-[#1E1B18]">
              <Newspaper className="w-4 h-4 text-[#7C4D3A] shrink-0" />
              <span className="font-serif-hk font-bold text-[#7C4D3A] shrink-0">財經快訊</span>
              <span className="truncate">{lastMarketNews.headline}</span>
            </div>
          )}

          {/* 5 HK Stocks Table */}
          <div className="space-y-2">
            {HK_STOCKS.map((def) => {
              const st = stocks[def.code];
              if (!st) return null;
              const diff = st.price - st.previousPrice;
              const pct = st.previousPrice > 0 ? (diff / st.previousPrice) * 100 : 0;
              const isUp = diff >= 0;

              const holding = holdings[def.code];
              const ownedShares = holding?.shares ?? 0;
              const holdingPnlPct =
                holding && holding.avgCost > 0
                  ? ((st.price - holding.avgCost) / holding.avgCost) * 100
                  : 0;

              const buyQty =
                lotSize === 'ALL'
                  ? Math.floor((player?.cash ?? 0) / st.price)
                  : lotSize;
              const sellQty = lotSize === 'ALL' ? ownedShares : lotSize;

              const canBuy = canTrade && buyQty > 0 && (player?.cash ?? 0) >= buyQty * st.price;
              const canSell = canTrade && sellQty > 0 && ownedShares >= sellQty;

              return (
                <div
                  key={def.code}
                  className="grid grid-cols-[1.35fr_0.9fr_1fr_1.15fr] items-center gap-2 bg-[#FAF6EE] border border-[#C5A059]/45 rounded-lg px-3.5 py-2.5"
                >
                  {/* Name & Code */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-sans-ui tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#1E1B18]/8 text-[#1E1B18]/80">
                        {st.code}
                      </span>
                      <span className="font-serif-hk font-bold text-sm text-[#1E1B18] truncate">
                        {st.name}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#1E1B18]/60 mt-1 flex items-center gap-2">
                      <span>{st.sectorLabel}</span>
                      {ownedShares > 0 && (
                        <span
                          className={`font-sans-ui tabular-nums font-semibold ${
                            holdingPnlPct >= 0 ? 'text-[#2E7D5B]' : 'text-[#C0392B]'
                          }`}
                        >
                          持 {ownedShares} 股 ({holdingPnlPct >= 0 ? '+' : ''}
                          {holdingPnlPct.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price & Change */}
                  <div className="text-right">
                    <div className="font-sans-ui tabular-nums font-bold text-base text-[#1E1B18]">
                      {formatHKD(st.price)}
                    </div>
                    <div
                      className={`inline-flex items-center gap-0.5 font-sans-ui tabular-nums text-[11px] font-semibold ${
                        isUp ? 'text-[#2E7D5B]' : 'text-[#C0392B]'
                      }`}
                    >
                      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      <span>
                        {isUp ? '+' : ''}
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Minimalist SVG Sparkline */}
                  <div className="flex items-center justify-center">
                    <Sparkline data={st.history} isUp={isUp} />
                  </div>

                  {/* Trade Buttons */}
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuyStock(st.code, buyQty)}
                      className="px-2.5 py-1.5 rounded bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-35 text-[#E5C989] border border-[#C5A059] text-xs font-bold transition-colors cursor-pointer"
                    >
                      買入
                    </button>
                    <button
                      type="button"
                      disabled={!canSell}
                      onClick={() => onSellStock(st.code, sellQty)}
                      className="px-2.5 py-1.5 rounded bg-[#FAF6EE] hover:bg-[#C0392B]/12 disabled:opacity-35 text-[#A93226] border border-[#C0392B]/50 text-xs font-bold transition-colors cursor-pointer"
                    >
                      沽出
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
