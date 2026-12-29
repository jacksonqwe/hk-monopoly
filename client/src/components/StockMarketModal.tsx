import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart2,
  CheckCircle2,
  Clock,
  Minimize2,
  Newspaper,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import {
  HK_STOCKS,
  STOCK_COLOR_SCHEME,
  WEEKLY_DIVIDEND_RATE,
  getStockDayChange,
} from '@shared/phase2Data';
import {
  MarketNewsEvent,
  MarketSessionState,
  PlayerState,
  StockCandle,
  StockState,
  TurnPhase,
} from '@shared/types';

interface StockMarketModalProps {
  stocks: Record<string, StockState>;
  lastMarketNews: MarketNewsEvent | null;
  player: PlayerState | undefined;
  players: PlayerState[];
  marketSession: MarketSessionState | null;
  dayOfWeek: number;
  phase: TurnPhase;
  isMyTurn: boolean;
  onBuyStock: (code: string, shares: number) => void;
  onSellStock: (code: string, shares: number) => void;
  onShortStock: (code: string, shares: number) => void;
  onCoverShort: (code: string, shares: number) => void;
  onToggleReady: () => void;
  onClose: () => void;
}

const UP_COLOR = STOCK_COLOR_SCHEME === 'HK' ? '#EF4444' : '#10B981';
const DOWN_COLOR = STOCK_COLOR_SCHEME === 'HK' ? '#10B981' : '#EF4444';
const FLAT_COLOR = '#94A3B8';

const DAY_SHORT = ['', '一', '二', '三', '四', '五', '六', '日'];

function formatCandleLabel(c: StockCandle): string {
  const dow = DAY_SHORT[c.dayOfWeek] ?? '一';
  if (c.weekNumber <= 0) return `前·${dow}`;
  return `W${c.weekNumber}·${dow}`;
}

const MiniSparkline: React.FC<{ data: number[]; direction: 'up' | 'down' | 'flat' }> = ({
  data,
  direction,
}) => {
  if (data.length < 2) return null;
  const width = 68;
  const height = 22;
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
  const stroke = direction === 'up' ? UP_COLOR : direction === 'down' ? DOWN_COLOR : FLAT_COLOR;
  const endY = height - 3 - ((data[data.length - 1] - min) / range) * (height - 6);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={width} cy={endY} r="2.2" fill={stroke} />
    </svg>
  );
};

const InteractiveStockChart: React.FC<{
  stock: StockState;
  chartType: 'kline' | 'line';
  prevClose: number;
  direction: 'up' | 'down' | 'flat';
}> = ({ stock, chartType, prevClose, direction }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const candles: StockCandle[] = useMemo(() => {
    if (stock.candles && stock.candles.length > 0) return stock.candles;
    return stock.history.map((close, idx) => ({
      dayNumber: idx + 1,
      weekNumber: 1,
      dayOfWeek: (idx % 5) + 1,
      open: idx > 0 ? stock.history[idx - 1] : close,
      high: close,
      low: close,
      close,
    }));
  }, [stock]);

  const W = 500;
  const H = 220;
  const padL = 12;
  const padR = 52;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allLows = candles.map((c) => c.low);
  const allHighs = candles.map((c) => c.high);
  const rawMin = Math.min(...allLows, prevClose);
  const rawMax = Math.max(...allHighs, prevClose);
  const margin = Math.max(1, (rawMax - rawMin) * 0.12);
  const minY = Math.max(0, rawMin - margin);
  const maxY = rawMax + margin;
  const rangeY = maxY - minY || 1;

  const toY = (val: number) => padT + plotH - ((val - minY) / rangeY) * plotH;
  const count = candles.length;
  const stepX = count > 1 ? plotW / count : plotW;
  const toX = (idx: number) => padL + stepX * idx + stepX / 2;

  // Compute MA5
  const ma5Points = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < candles.length; i++) {
      const start = Math.max(0, i - 4);
      let sum = 0;
      for (let j = start; j <= i; j++) sum += candles[j].close;
      const avg = sum / (i - start + 1);
      pts.push(`${toX(i).toFixed(1)},${toY(avg).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [candles, minY, rangeY, stepX]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = minY + rangeY * t;
    return { val: Math.round(val), y: toY(val) };
  });

  const hoveredCandle = hoverIdx !== null ? candles[hoverIdx] : null;
  const hoveredPrevClose =
    hoverIdx !== null && hoverIdx > 0
      ? candles[hoverIdx - 1].close
      : hoveredCandle?.open ?? prevClose;
  const hoveredDiff = hoveredCandle ? hoveredCandle.close - hoveredPrevClose : 0;
  const hoveredPct = hoveredPrevClose > 0 ? (hoveredDiff / hoveredPrevClose) * 100 : 0;

  const lineStroke = direction === 'up' ? UP_COLOR : direction === 'down' ? DOWN_COLOR : FLAT_COLOR;
  const closeLinePoints = candles.map((c, i) => `${toX(i).toFixed(1)},${toY(c.close).toFixed(1)}`).join(' ');
  const areaPoints =
    candles.length > 0
      ? `${toX(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${closeLinePoints} ${toX(candles.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';

  const prevCloseY = toY(prevClose);

  return (
    <div className="relative rounded-xl bg-[#041411] border border-[#D4AF37]/30 p-2 select-none">
      {/* Hover Crosshair Tooltip */}
      {hoveredCandle && (
        <div className="pointer-events-none absolute top-2.5 left-3 z-20 rounded-lg bg-[#071E18]/96 border border-[#D4AF37]/55 px-2.5 py-1.5 text-[10px] font-sans-ui tabular-nums text-[#F4EFE6] shadow-xl flex items-center gap-2.5 flex-wrap">
          <span className="font-serif-hk font-bold text-[#FCEBB6]">
            {formatCandleLabel(hoveredCandle)}
          </span>
          <span>開 {formatHKD(hoveredCandle.open)}</span>
          <span>高 {formatHKD(hoveredCandle.high)}</span>
          <span>低 {formatHKD(hoveredCandle.low)}</span>
          <span className="font-bold text-[#FCEBB6]">收 {formatHKD(hoveredCandle.close)}</span>
          <span
            className="font-bold"
            style={{ color: hoveredDiff > 0 ? UP_COLOR : hoveredDiff < 0 ? DOWN_COLOR : FLAT_COLOR }}
          >
            {hoveredDiff > 0 ? '+' : ''}
            {hoveredPct.toFixed(1)}%
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[215px] overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="hkex-line-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineStroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={lineStroke} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Right Y-Axis ticks */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={tick.y}
              x2={W - padR}
              y2={tick.y}
              stroke="rgba(212,175,55,0.12)"
              strokeWidth="1"
            />
            <text
              x={W - padR + 6}
              y={tick.y + 3}
              fill="rgba(244,239,230,0.6)"
              fontSize="9.5"
              fontFamily="Inter, sans-serif"
            >
              ${tick.val}
            </text>
          </g>
        ))}

        {/* Dashed Previous Close Reference Line */}
        <line
          x1={padL}
          y1={prevCloseY}
          x2={W - padR}
          y2={prevCloseY}
          stroke="#D4AF37"
          strokeOpacity="0.55"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <rect
          x={W - padR + 3}
          y={prevCloseY - 7}
          width="46"
          height="14"
          rx="3"
          fill="#D4AF37"
          fillOpacity="0.22"
        />
        <text
          x={W - padR + 6}
          y={prevCloseY + 3}
          fill="#FCEBB6"
          fontSize="9"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
        >
          昨${prevClose}
        </text>

        {/* MA5 Moving Average Overlay */}
        {candles.length >= 2 && (
          <polyline
            fill="none"
            stroke="#F6D77E"
            strokeOpacity="0.65"
            strokeWidth="1.25"
            points={ma5Points}
          />
        )}

        {/* Chart Body: K-Line Candlesticks OR Line Chart */}
        {chartType === 'kline' ? (
          candles.map((c, i) => {
            const cx = toX(i);
            const prevC = i > 0 ? candles[i - 1].close : c.open;
            const isCandleUp = c.close >= prevC;
            const color = c.close === prevC ? FLAT_COLOR : isCandleUp ? UP_COLOR : DOWN_COLOR;
            const yHigh = toY(c.high);
            const yLow = toY(c.low);
            const yOpen = toY(c.open);
            const yClose = toY(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2.5, Math.abs(yClose - yOpen));
            const bodyW = Math.max(5, Math.min(15, stepX * 0.58));

            return (
              <g key={i}>
                {/* High-Low Wick */}
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.4" />
                {/* Candle Body */}
                <rect
                  x={cx - bodyW / 2}
                  y={bodyTop}
                  width={bodyW}
                  height={bodyH}
                  rx="1"
                  fill={color}
                  fillOpacity={hoverIdx === i ? 1 : 0.9}
                  stroke={hoverIdx === i ? '#FFF8DC' : color}
                  strokeWidth={hoverIdx === i ? 1.2 : 0.6}
                />
              </g>
            );
          })
        ) : (
          <>
            {areaPoints && <polygon points={areaPoints} fill="url(#hkex-line-fill)" />}
            <polyline
              fill="none"
              stroke={lineStroke}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={closeLinePoints}
            />
            {candles.map((c, i) => (
              <circle
                key={i}
                cx={toX(i)}
                cy={toY(c.close)}
                r={hoverIdx === i ? 4 : i === candles.length - 1 ? 3 : 0}
                fill={lineStroke}
                stroke="#FFF8DC"
                strokeWidth="1.2"
              />
            ))}
          </>
        )}

        {/* Hover vertical crosshair */}
        {hoverIdx !== null && (
          <line
            x1={toX(hoverIdx)}
            y1={padT}
            x2={toX(hoverIdx)}
            y2={padT + plotH}
            stroke="#FCEBB6"
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* X-Axis Trading Day Labels */}
        {candles.map((c, i) => {
          const showTick =
            count <= 8 || i === 0 || i === count - 1 || i % Math.ceil(count / 6) === 0;
          if (!showTick) return null;
          return (
            <text
              key={`x-${i}`}
              x={toX(i)}
              y={H - 6}
              textAnchor="middle"
              fill="rgba(244,239,230,0.55)"
              fontSize="9"
              fontFamily="'Noto Serif TC', sans-serif"
            >
              {formatCandleLabel(c)}
            </text>
          );
        })}

        {/* Invisible hover hit zones */}
        {candles.map((_, i) => (
          <rect
            key={`hit-${i}`}
            x={padL + stepX * i}
            y={padT}
            width={stepX}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(i)}
          />
        ))}
      </svg>

      {/* Subtle MA5 legend */}
      <div className="flex items-center justify-between px-1 text-[9.5px] text-[#F4EFE6]/55">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-[1.5px] bg-[#F6D77E] inline-block" />
          <span>MA5 五日均線</span>
          <span className="mx-1">·</span>
          <span className="w-3 h-0 border-t border-dashed border-[#D4AF37] inline-block" />
          <span>昨收參考線</span>
        </span>
        <span>滑鼠停駐查看每日 OHLC</span>
      </div>
    </div>
  );
};

export const StockMarketModal: React.FC<StockMarketModalProps> = ({
  stocks,
  lastMarketNews,
  player,
  players,
  marketSession,
  dayOfWeek,
  phase,
  isMyTurn,
  onBuyStock,
  onSellStock,
  onShortStock,
  onCoverShort,
  onToggleReady,
  onClose,
}) => {
  const [selectedCode, setSelectedCode] = useState<string>(HK_STOCKS[0].code);
  const [chartType, setChartType] = useState<'kline' | 'line'>('kline');
  const [tradeMode, setTradeMode] = useState<'long' | 'short'>('long');
  const [lotSize, setLotSize] = useState<number | 'ALL'>(5);
  const [secondsLeft, setSecondsLeft] = useState<number>(75);

  const isCollectiveOpen = Boolean(marketSession?.active);
  const isWeekdayOpen = dayOfWeek >= 1 && dayOfWeek <= 5;
  const isWeekendClosed = dayOfWeek >= 6;

  useEffect(() => {
    if (!marketSession?.active || !marketSession.endsAt) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((marketSession.endsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [marketSession?.active, marketSession?.endsAt]);

  const requiredHumans = players.filter(
    (p) => !p.isBankrupt && !p.isBot && !p.isAutoPlay && p.connected
  );
  const readySet = new Set(marketSession?.readyPlayerIds ?? []);
  const readyCount = requiredHumans.filter((p) => readySet.has(p.id)).length;
  const isMeReady = Boolean(player && readySet.has(player.id));

  const canExecuteTrade = Boolean(
    player &&
      !player.isBankrupt &&
      (isCollectiveOpen
        ? !isMeReady
        : isWeekdayOpen && isMyTurn && phase !== 'AUCTION' && phase !== 'GAME_OVER')
  );

  const holdings = player?.holdings ?? {};
  const shortPositions = player?.shortPositions ?? {};
  let totalMarketVal = 0;
  let totalCostBasis = 0;
  for (const [code, h] of Object.entries(holdings)) {
    const st = stocks[code];
    if (st && h.shares > 0) {
      totalMarketVal += st.price * h.shares;
      totalCostBasis += h.avgCost * h.shares;
    }
  }
  let totalShortEquity = 0;
  let totalShortCollateral = 0;
  for (const [code, s] of Object.entries(shortPositions)) {
    const st = stocks[code];
    if (st && s.shares > 0) {
      totalShortEquity += Math.max(0, (2 * s.avgEntryPrice - st.price) * s.shares);
      totalShortCollateral += s.avgEntryPrice * s.shares;
    }
  }
  const combinedPortfolioVal = Math.round(totalMarketVal + totalShortEquity);
  const combinedCostBasis = totalCostBasis + totalShortCollateral;
  const totalPnl = combinedPortfolioVal - combinedCostBasis;
  const totalPnlPct = combinedCostBasis > 0 ? (totalPnl / combinedCostBasis) * 100 : 0;

  const selectedStock = stocks[selectedCode] ?? stocks[HK_STOCKS[0].code];
  const selectedDay = selectedStock ? getStockDayChange(selectedStock) : null;
  const selectedHolding = selectedStock ? holdings[selectedStock.code] : undefined;
  const selectedShort = selectedStock ? shortPositions[selectedStock.code] : undefined;
  const selectedShortPnl =
    selectedShort && selectedStock
      ? Math.round((selectedShort.avgEntryPrice - selectedStock.price) * selectedShort.shares)
      : 0;
  const selectedShortLiqPrice = selectedShort ? Math.round(selectedShort.avgEntryPrice * 2) : 0;
  const selectedCandle =
    selectedStock?.candles && selectedStock.candles.length > 0
      ? selectedStock.candles[selectedStock.candles.length - 1]
      : null;

  const maxBuyQty =
    player && selectedStock ? Math.floor(player.cash / selectedStock.price) : 0;
  const buyQty = lotSize === 'ALL' ? maxBuyQty : lotSize;
  const sellQty = lotSize === 'ALL' ? selectedHolding?.shares ?? 0 : lotSize;
  const coverQty = lotSize === 'ALL' ? selectedShort?.shares ?? 0 : Math.min(lotSize, selectedShort?.shares ?? 0);
  const canBuySelected = canExecuteTrade && buyQty > 0 && Boolean(player && selectedStock && player.cash >= buyQty * selectedStock.price);
  const canSellSelected = canExecuteTrade && sellQty > 0 && (selectedHolding?.shares ?? 0) >= sellQty;
  const canShortSelected = canExecuteTrade && buyQty > 0 && Boolean(player && selectedStock && player.cash >= buyQty * selectedStock.price);
  const canCoverSelected = canExecuteTrade && coverQty > 0 && (selectedShort?.shares ?? 0) >= coverQty;

  const activeTipCode = player?.insiderTip?.stockCode ?? null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[3px] p-3"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[980px] max-h-[92vh] flex flex-col rounded-2xl bg-[#071D17] border-2 border-[#D4AF37]/75 text-[#F4EFE6] shadow-[0_28px_90px_rgba(0,0,0,0.82)] overflow-hidden"
      >
        {/* Top Terminal Header */}
        <div className="bg-gradient-to-r from-[#0B2B22] via-[#0E3328] to-[#081F19] px-5 py-3 border-b border-[#D4AF37]/35 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <div className="text-[9.5px] uppercase tracking-[0.26em] text-[#D4AF37]">
                HKEX
              </div>
              <h2 className="font-serif-hk font-black text-lg tracking-wider text-[#FCEBB6] leading-tight">
                香港交易所
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            {isCollectiveOpen ? (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-sans-ui tabular-nums font-bold px-3 py-1 rounded-full border ${
                  secondsLeft <= 10
                    ? 'border-[#F87171]/70 bg-[#C0392B]/30 text-[#FECACA]'
                    : 'border-[#34D399]/65 bg-[#34D399]/18 text-[#A7F3D0]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>週一集體開市 · 剩餘 {secondsLeft}s</span>
              </span>
            ) : isWeekendClosed ? (
              <span className="text-[11px] px-3 py-1 rounded-full border border-[#C5A059]/45 bg-white/5 text-[#F4EFE6]/70">
                週末休市看盤中
              </span>
            ) : (
              <span
                className={`text-[11px] px-3 py-1 rounded-full border font-semibold ${
                  isMyTurn
                    ? 'border-[#34D399]/65 bg-[#34D399]/15 text-[#A7F3D0]'
                    : 'border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#FCEBB6]/85'
                }`}
              >
                {isMyTurn ? '開市中 · 可自由交易' : '開市中 · 等待你的回合交易'}
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={isCollectiveOpen ? '縮小港股市場' : '關閉港股市場'}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#F4EFE6]/70 hover:text-[#FCEBB6] hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isCollectiveOpen ? <Minimize2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Portfolio Summary + Market News Strip */}
        <div className="px-5 py-2.5 bg-[#051612] border-b border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-5 flex-wrap">
            <div>
              <div className="text-[10px] text-[#F4EFE6]/55">現金</div>
              <div className="font-sans-ui tabular-nums font-bold text-sm text-[#FCEBB6]">
                {formatHKD(player?.cash ?? 0)}
              </div>
            </div>
            <div>
              <div
                className="text-[10px] text-[#F4EFE6]/55"
                title={`僅多倉計息 · 週一開市前派 ${Math.round(WEEKLY_DIVIDEND_RATE * 100)}% 息`}
              >
                持倉
              </div>
              <div className="font-sans-ui tabular-nums font-bold text-sm text-[#FAF7F0]">
                {formatHKD(combinedPortfolioVal)}
              </div>
            </div>
            {combinedCostBasis > 0 && (
              <div>
                <div className="text-[10px] text-[#F4EFE6]/55">盈虧</div>
                <div
                  className="font-sans-ui tabular-nums font-bold text-sm"
                  style={{ color: totalPnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                >
                  {totalPnl >= 0 ? '+' : ''}
                  {formatHKD(Math.round(totalPnl))} ({totalPnlPct >= 0 ? '+' : ''}
                  {totalPnlPct.toFixed(1)}%)
                </div>
              </div>
            )}
          </div>

          {lastMarketNews && (
            <div className="flex items-center gap-1.5 text-[11px] bg-[#0B261E] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1 max-w-[380px]">
              <Newspaper className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span className="font-medium text-[#FCEBB6] truncate">{lastMarketNews.headline}</span>
            </div>
          )}
        </div>

        {/* Two-Column Trading Terminal Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* LEFT PANE: 5 HK Stocks Watchlist */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#D4AF37]/20 p-3 space-y-1.5 overflow-y-auto">
            <div className="flex items-center justify-between px-1 pb-1 text-[10px] uppercase tracking-[0.18em] text-[#D4AF37]/75">
              <span>恒指成分及焦點股</span>
              <span>日漲跌</span>
            </div>

            {HK_STOCKS.map((def) => {
              const st = stocks[def.code];
              if (!st) return null;
              const day = getStockDayChange(st);
              const holding = holdings[def.code];
              const isSelected = selectedCode === def.code;
              const isTipped = activeTipCode === def.code;
              const dayColor =
                day.direction === 'up' ? UP_COLOR : day.direction === 'down' ? DOWN_COLOR : FLAT_COLOR;
              const posPnl = holding ? (st.price - holding.avgCost) * holding.shares : 0;

              return (
                <button
                  key={def.code}
                  type="button"
                  onClick={() => setSelectedCode(def.code)}
                  className={`w-full text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#10382C] border-[#D4AF37] shadow-[0_0_18px_rgba(212,175,55,0.18)]'
                      : 'bg-[#041411]/75 border-[#D4AF37]/15 hover:border-[#D4AF37]/45 hover:bg-[#09231B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-sans-ui tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#FCEBB6]">
                          {st.code}
                        </span>
                        <span className="font-serif-hk font-bold text-sm text-[#FAF7F0] truncate">
                          {st.name}
                        </span>
                        {isTipped && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#D4AF37] text-[#14100A] text-[9px] font-black shrink-0 animate-pulse">
                            <Sparkles className="w-2.5 h-2.5" />
                            內幕消息
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#F4EFE6]/55 mt-0.5 flex items-center gap-2">
                        <span>{st.sectorLabel}</span>
                        {holding && holding.shares > 0 && (
                          <span className="font-sans-ui tabular-nums text-[#E8C663]">
                            持 {holding.shares} 股 · 均 {formatHKD(Math.round(holding.avgCost))}
                            <span
                              className="ml-1 font-bold"
                              style={{ color: posPnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                            >
                              ({posPnl >= 0 ? '+' : ''}
                              {formatHKD(Math.round(posPnl))})
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <MiniSparkline data={st.history} direction={day.direction} />
                      <div className="text-right min-w-[66px]">
                        <div className="font-sans-ui tabular-nums font-bold text-sm text-[#FAF7F0]">
                          {formatHKD(st.price)}
                        </div>
                        <div
                          className="font-sans-ui tabular-nums text-[11px] font-bold inline-flex items-center justify-end gap-0.5"
                          style={{ color: dayColor }}
                        >
                          {day.direction === 'up' && <TrendingUp className="w-3 h-3" />}
                          {day.direction === 'down' && <TrendingDown className="w-3 h-3" />}
                          <span>
                            {day.diff > 0 ? '+' : ''}
                            {day.pct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* RIGHT PANE: Interactive K-Line / Line Chart + Order Panel */}
          {selectedStock && selectedDay && (
            <div className="lg:col-span-7 p-4 flex flex-col justify-between gap-3 overflow-y-auto">
              {/* Stock Title + Chart Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-sans-ui tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#FCEBB6] border border-[#D4AF37]/40">
                      {selectedStock.code}
                    </span>
                    <h3 className="font-serif-hk font-black text-base text-[#FCEBB6]">
                      {selectedStock.name}
                    </h3>
                    <span className="text-[11px] text-[#F4EFE6]/60">{selectedStock.sectorLabel}</span>
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-1 font-sans-ui tabular-nums">
                    <span className="text-2xl font-black text-[#FAF7F0]">
                      {formatHKD(selectedStock.price)}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{
                        color:
                          selectedDay.direction === 'up'
                            ? UP_COLOR
                            : selectedDay.direction === 'down'
                              ? DOWN_COLOR
                              : FLAT_COLOR,
                      }}
                    >
                      {selectedDay.diff > 0 ? '+' : ''}
                      {formatHKD(selectedDay.diff)} ({selectedDay.diff > 0 ? '+' : ''}
                      {selectedDay.pct.toFixed(2)}%)
                    </span>
                    <span className="text-[10px] text-[#F4EFE6]/50">日漲跌</span>
                  </div>
                </div>

                {/* K-Line vs Line Chart Toggle */}
                <div className="flex items-center rounded-lg bg-[#041411] border border-[#D4AF37]/35 p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartType('kline')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-serif-hk font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      chartType === 'kline'
                        ? 'bg-[#D4AF37] text-[#14100A]'
                        : 'text-[#F4EFE6]/70 hover:text-[#FCEBB6]'
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    <span>K線圖</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('line')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-serif-hk font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      chartType === 'line'
                        ? 'bg-[#D4AF37] text-[#14100A]'
                        : 'text-[#F4EFE6]/70 hover:text-[#FCEBB6]'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>折線圖</span>
                  </button>
                </div>
              </div>

              {/* OHLC Summary Strip */}
              <div className="grid grid-cols-6 gap-1.5 rounded-lg bg-[#041411]/85 border border-[#D4AF37]/20 px-3 py-1.5 text-center font-sans-ui tabular-nums text-[10.5px]">
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">開盤</div>
                  <div className="font-bold text-[#FAF7F0]">{formatHKD(selectedCandle?.open ?? selectedStock.price)}</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">最高</div>
                  <div className="font-bold text-[#34D399]">{formatHKD(selectedCandle?.high ?? selectedStock.price)}</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">最低</div>
                  <div className="font-bold text-[#FB7185]">{formatHKD(selectedCandle?.low ?? selectedStock.price)}</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">收盤</div>
                  <div className="font-bold text-[#FCEBB6]">{formatHKD(selectedStock.price)}</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">昨收</div>
                  <div className="font-bold text-[#F4EFE6]/80">{formatHKD(selectedDay.prevClose)}</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#F4EFE6]/50">持倉均價</div>
                  <div className="font-bold text-[#E8C663]">
                    {selectedHolding ? formatHKD(Math.round(selectedHolding.avgCost)) : '—'}
                  </div>
                </div>
              </div>

              {/* Vector SVG Chart */}
              <InteractiveStockChart
                stock={selectedStock}
                chartType={chartType}
                prevClose={selectedDay.prevClose}
                direction={selectedDay.direction}
              />

              {/* Order Execution Bar */}
              <div className="rounded-xl bg-[#041411]/90 border border-[#D4AF37]/30 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Always-visible 買升 | 買跌 Segmented Toggle */}
                  <div className="inline-flex rounded-lg bg-[#081F19] border border-[#D4AF37]/35 p-0.5">
                    <button
                      type="button"
                      onClick={() => setTradeMode('long')}
                      className={`px-3 py-1 rounded-md text-xs font-serif-hk font-black transition-colors cursor-pointer ${
                        tradeMode === 'long'
                          ? 'bg-[#10B981] text-[#041411]'
                          : 'text-[#F4EFE6]/70 hover:text-[#FCEBB6]'
                      }`}
                    >
                      買升
                    </button>
                    <button
                      type="button"
                      onClick={() => setTradeMode('short')}
                      className={`px-3 py-1 rounded-md text-xs font-serif-hk font-black transition-colors cursor-pointer ${
                        tradeMode === 'short'
                          ? 'bg-[#E11D48] text-white'
                          : 'text-[#F4EFE6]/70 hover:text-[#FECACA]'
                      }`}
                    >
                      買跌
                    </button>
                  </div>

                  {/* Lot Size Picker */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10.5px] text-[#F4EFE6]/60">手數：</span>
                    {([1, 5, 10, 'ALL'] as const).map((lot) => (
                      <button
                        key={String(lot)}
                        type="button"
                        onClick={() => setLotSize(lot)}
                        className={`px-2 py-1 rounded-md text-[11px] font-sans-ui tabular-nums font-bold border transition-colors cursor-pointer ${
                          lotSize === lot
                            ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                            : 'bg-[#081F19] text-[#F4EFE6]/80 border-[#D4AF37]/30 hover:border-[#D4AF37]'
                        }`}
                      >
                        {lot === 'ALL' ? '全倉' : `${lot} 股`}
                      </button>
                    ))}
                  </div>

                  {/* Order Buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-right font-sans-ui tabular-nums text-[10.5px] mr-0.5">
                      <div className="text-[#F4EFE6]/55">小計</div>
                      <div className="font-bold text-[#FCEBB6]">
                        {buyQty > 0 ? formatHKD(buyQty * selectedStock.price) : '$0'}
                      </div>
                    </div>
                    {tradeMode === 'long' ? (
                      <>
                        <button
                          type="button"
                          disabled={!canBuySelected}
                          onClick={() => onBuyStock(selectedStock.code, buyQty)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-serif-hk font-black bg-[#10B981] hover:brightness-110 disabled:opacity-35 text-[#041411] transition-all cursor-pointer disabled:cursor-not-allowed"
                        >
                          買入 {buyQty > 0 ? `${buyQty}股` : ''}
                        </button>
                        <button
                          type="button"
                          disabled={!canSellSelected}
                          onClick={() => onSellStock(selectedStock.code, sellQty)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-serif-hk font-black bg-[#E11D48] hover:brightness-110 disabled:opacity-35 text-white transition-all cursor-pointer disabled:cursor-not-allowed"
                        >
                          賣出 {sellQty > 0 ? `${sellQty}股` : ''}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!canShortSelected}
                          onClick={() => onShortStock(selectedStock.code, buyQty)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-serif-hk font-black bg-[#E11D48] hover:brightness-110 disabled:opacity-35 text-white transition-all cursor-pointer disabled:cursor-not-allowed"
                        >
                          做空 {buyQty > 0 ? `${buyQty}股` : ''}
                        </button>
                        <button
                          type="button"
                          disabled={!canCoverSelected}
                          onClick={() => onCoverShort(selectedStock.code, coverQty)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-serif-hk font-black bg-[#D4AF37] hover:brightness-110 disabled:opacity-35 text-[#14100A] transition-all cursor-pointer disabled:cursor-not-allowed"
                        >
                          平空 {coverQty > 0 ? `${coverQty}股` : ''}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Compact Short Position Stats Strip (shown when holding a short on selected stock) */}
                {selectedShort && selectedShort.shares > 0 && (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-3 text-[11px] font-sans-ui tabular-nums text-[#F4EFE6]/85">
                    <span className="px-2 py-0.5 rounded bg-[#E11D48]/25 border border-[#E11D48]/50 text-[#FECACA] font-bold">
                      空 {selectedShort.shares} 股
                    </span>
                    <span>
                      均價 <strong className="text-[#FCEBB6]">{formatHKD(Math.round(selectedShort.avgEntryPrice))}</strong>
                    </span>
                    <span>
                      盈虧{' '}
                      <strong style={{ color: selectedShortPnl >= 0 ? UP_COLOR : DOWN_COLOR }}>
                        {selectedShortPnl >= 0 ? '+' : ''}
                        {formatHKD(selectedShortPnl)}
                      </strong>
                    </span>
                    <span>
                      爆倉 <strong className="text-[#FB7185]">{formatHKD(selectedShortLiqPrice)}</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Monday Collective Ready Bar OR Tue-Fri/Weekend Hint */}
        {isCollectiveOpen ? (
          <div className="px-5 py-2.5 bg-[#0A251D] border-t border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#34D399]/18 border border-[#34D399]/55 text-[#A7F3D0] font-sans-ui tabular-nums text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                已準備 {readyCount}/{requiredHumans.length}
              </span>
              <span className="text-xs text-[#F4EFE6]/80 font-serif-hk">
                {isMeReady
                  ? '你已完成部署，正等待其他玩家準備開局...'
                  : '全員準備即開局'}
              </span>
            </div>

            {player && !player.isBankrupt && !player.isBot && (
              <button
                type="button"
                onClick={onToggleReady}
                className={`px-4 py-1.5 rounded-lg text-xs font-serif-hk font-black border transition-all cursor-pointer ${
                  isMeReady
                    ? 'bg-transparent text-[#FCEBB6] border-[#D4AF37]/60 hover:bg-white/10'
                    : 'bg-gradient-to-r from-[#E8C663] to-[#C5A059] text-[#14100A] border-[#FFF3C4] hover:brightness-110 shadow-md'
                }`}
              >
                {isMeReady ? '取消準備' : '準備擲骰'}
              </button>
            )}
          </div>
        ) : (
          <div className="px-5 py-2 bg-[#041411] border-t border-[#D4AF37]/20 flex items-center justify-between text-[11px] text-[#F4EFE6]/60 shrink-0">
            <span>
              {isWeekendClosed
                ? '港股週末休市，可隨時查閱 K 線走勢與持倉，星期一將自動開啟集體交易。'
                : '星期二至五開市期間，輪到你的回合時可隨時自由買賣港股。'}
            </span>
            <span className="font-sans-ui tabular-nums text-[#D4AF37]/80">
            <span className="text-[10px] text-[#F4EFE6]/40 tabular-nums">
              {Math.round(WEEKLY_DIVIDEND_RATE * 100)}% 週息
            </span>
            </span>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
