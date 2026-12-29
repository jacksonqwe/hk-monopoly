import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Gavel, Minimize2, X, XCircle } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_HEX, formatHKD } from '@shared/boardData';
import { AuctionOutcome, AuctionState, PlayerState } from '@shared/types';
import { ChessPawnSvg } from './SvgIcons';

interface AuctionModalProps {
  auction: AuctionState | null;
  lastOutcome: AuctionOutcome | null;
  players: PlayerState[];
  playerId: string | null;
  onPlaceBid: (amount: number) => void;
  onFold: () => void;
  onClose: () => void;
}

export const AuctionModal: React.FC<AuctionModalProps> = ({
  auction,
  lastOutcome,
  players,
  playerId,
  onPlaceBid,
  onFold,
  onClose,
}) => {
  const [remainingMs, setRemainingMs] = useState(10000);

  useEffect(() => {
    if (!auction) return;
    const update = () => {
      setRemainingMs(Math.max(0, auction.expiresAt - Date.now()));
    };
    update();
    const id = setInterval(update, 80);
    return () => clearInterval(id);
  }, [auction?.expiresAt, auction?.id]);

  const me = players.find((p) => p.id === playerId);
  const tile = auction ? BOARD_TILES[auction.tileId] : null;
  const bandColor = tile?.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : '#1F3A68';

  const highestBidder = auction?.highestBidderId
    ? players.find((p) => p.id === auction.highestBidderId)
    : null;

  const isFolded = Boolean(auction && playerId && auction.foldedPlayerIds.includes(playerId));
  const isHighest = Boolean(auction && playerId && auction.highestBidderId === playerId);
  const canBidBase = Boolean(auction && me && !me.isBankrupt && !isFolded);

  const nextMinBid = auction
    ? auction.highestBidderId
      ? auction.currentBid + 100
      : auction.startingBid
    : 0;

  const progressPct = auction ? Math.min(100, (remainingMs / auction.durationMs) * 100) : 0;
  const secondsLeft = (remainingMs / 1000).toFixed(1);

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
        className="w-full max-w-[440px] ivory-paper-bg rounded-xl border-2 border-[#C5A059] text-[#1E1B18] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0E2A22] px-5 py-3.5 border-b border-[#C5A059] flex items-center justify-between text-[#F4EFE6]">
          <div className="flex items-center gap-2.5">
            <Gavel className="w-5 h-5 text-[#C5A059]" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.26em] text-[#C5A059]">
                LIVE PROPERTY AUCTION
              </div>
              <h2 className="font-serif-hk font-black text-lg tracking-wider leading-tight">
                香江拍賣廳
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={auction ? '縮小拍賣廳' : '關閉拍賣廳'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#F4EFE6]/70 hover:text-[#E5C989] hover:bg-white/10 transition-colors cursor-pointer"
          >
            {auction ? <Minimize2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </button>
        </div>

        {auction && tile ? (
          <div className="p-5">
            {/* Property Strip */}
            <div
              className="rounded-lg px-4 py-3 text-[#F4EFE6] flex items-center justify-between shadow-inner"
              style={{ backgroundColor: tile.type === 'property' ? bandColor : '#1E1B18' }}
            >
              <div>
                <div className="text-[10px] tracking-[0.22em] uppercase opacity-80">{tile.englishName}</div>
                <div className="font-serif-hk font-black text-2xl tracking-wide">{tile.name}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] opacity-80">原定地價</div>
                <div className="font-sans-ui tabular-nums font-bold text-base">
                  {formatHKD(tile.price ?? 0)}
                </div>
              </div>
            </div>

            {/* Countdown Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="inline-flex items-center gap-1 text-[#1E1B18]/75 font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#7C4D3A]" />
                  落槌倒數
                </span>
                <span
                  className={`font-sans-ui tabular-nums font-bold text-sm ${
                    remainingMs < 3500 ? 'text-[#C0392B]' : 'text-[#0E2A22]'
                  }`}
                >
                  {secondsLeft}s
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#1E1B18]/12 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: remainingMs < 3500 ? '#C0392B' : '#C5A059',
                  }}
                />
              </div>
            </div>

            {/* Current Highest Bid Box */}
            <div className="mt-4 rounded-lg bg-[#FAF6EE] border border-[#C5A059]/60 p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[#1E1B18]/60">
                  {highestBidder ? '目前最高出價' : '起拍底價（尚無人叫價）'}
                </div>
                <div className="font-sans-ui tabular-nums font-black text-3xl text-[#0E2A22] mt-0.5">
                  {formatHKD(auction.currentBid)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[#1E1B18]/60">領先買家</div>
                {highestBidder ? (
                  <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E2A22] text-[#E5C989] text-xs font-serif-hk font-bold">
                    <ChessPawnSvg
                      emblem={highestBidder.emblem}
                      color={highestBidder.color}
                      className="w-4 h-4"
                    />
                    <span>{highestBidder.name}</span>
                  </div>
                ) : (
                  <div className="mt-1 text-xs font-serif-hk text-[#1E1B18]/45">等待首口叫價</div>
                )}
              </div>
            </div>

            {/* Recent Bid History (max 3 compact lines) */}
            {auction.bids.length > 0 && (
              <div className="mt-3 space-y-1">
                {auction.bids.slice(-3).reverse().map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1 rounded bg-[#1E1B18]/5 text-[#1E1B18]/75"
                  >
                    <span className="font-serif-hk font-semibold">{b.playerName}</span>
                    <span className="font-sans-ui tabular-nums font-bold text-[#0E2A22]">
                      {formatHKD(b.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Bid Controls */}
            <div className="mt-4 pt-3.5 border-t border-[#C5A059]/45">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="text-[#1E1B18]/65">你的可用現金</span>
                <span className="font-sans-ui tabular-nums font-bold text-[#0E2A22]">
                  {me ? formatHKD(me.cash) : '$0'}
                </span>
              </div>

              {isFolded ? (
                <div className="py-2.5 text-center rounded-lg bg-[#1E1B18]/8 text-xs text-[#1E1B18]/60 font-medium">
                  你已退出是次競投，等待拍賣落槌...
                </div>
              ) : (
                <div className="space-y-2">
                  {!highestBidder ? (
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 100, 500].map((inc) => {
                        const target = auction.startingBid + inc;
                        const disabled = !canBidBase || (me?.cash ?? 0) < target;
                        return (
                          <button
                            key={inc}
                            type="button"
                            disabled={disabled}
                            onClick={() => onPlaceBid(target)}
                            className="py-2 px-2 rounded-lg bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-40 text-[#E5C989] border border-[#C5A059] font-sans-ui tabular-nums font-bold text-xs transition-colors cursor-pointer"
                          >
                            {inc === 0 ? `起拍 ${formatHKD(target)}` : `+${formatHKD(inc)} (${formatHKD(target)})`}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {[100, 500, 1000].map((inc) => {
                        const target = auction.currentBid + inc;
                        const disabled = !canBidBase || (me?.cash ?? 0) < target || target < nextMinBid;
                        return (
                          <button
                            key={inc}
                            type="button"
                            disabled={disabled}
                            onClick={() => onPlaceBid(target)}
                            className="py-2 px-2 rounded-lg bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-40 text-[#E5C989] border border-[#C5A059] font-sans-ui tabular-nums font-bold text-xs transition-colors cursor-pointer"
                          >
                            +{formatHKD(inc)}
                            <span className="block text-[10px] font-normal opacity-80">
                              {formatHKD(target)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!canBidBase || isHighest}
                    onClick={onFold}
                    className="w-full py-2 rounded-lg border border-[#1E1B18]/25 text-xs font-medium text-[#1E1B18]/75 hover:bg-[#C0392B]/10 hover:text-[#A93226] hover:border-[#C0392B]/40 disabled:opacity-35 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{isHighest ? '你目前為最高出價者' : '退出競投'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-6 text-center space-y-3">
            <Gavel className="w-10 h-10 text-[#C5A059] mx-auto opacity-80" />
            <div className="font-serif-hk font-bold text-base text-[#1E1B18]">目前未有進行中之拍賣</div>
            <p className="text-xs text-[#1E1B18]/65 leading-relaxed">
              當玩家抵達官地並選擇「放棄／交由拍賣」（或逾時未決定）時，拍賣廳將即時開啟 10 秒公開競投。
            </p>
            {lastOutcome && (
              <div className="mt-3 pt-3 border-t border-[#C5A059]/40 text-xs text-[#1E1B18]/75">
                上次成交：
                <span className="font-serif-hk font-bold text-[#0E2A22] ml-1">
                  {lastOutcome.winnerName
                    ? `${lastOutcome.winnerName} 以 ${formatHKD(lastOutcome.finalPrice)} 投得 ${BOARD_TILES[lastOutcome.tileId]?.name}`
                    : `${BOARD_TILES[lastOutcome.tileId]?.name} 流拍`}
                </span>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
