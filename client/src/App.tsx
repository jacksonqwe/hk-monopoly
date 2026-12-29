import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Crown, Star } from 'lucide-react';
import {
  TARGET_STARS_TO_WIN,
  formatHKD,
  getBuildEligibility,
  getTileById,
  resolvePlayerMascotId,
} from '@shared/boardData';
import { BoardTileData, CashDeltaEvent } from '@shared/types';
import { AuctionModal } from './components/AuctionModal';
import { FeedLogEntry, GameBoard, SalonModalId } from './components/GameBoard';
import { Lobby } from './components/Lobby';
import { StockMarketModal } from './components/StockMarketModal';
import { DebtResolutionModal } from './components/DebtResolutionModal';
import { DuelModal } from './components/DuelModal';
import { TitleDeedModal } from './components/TitleDeedModal';
import { TycoonMascot } from './components/TycoonMascot';
import { useSocket } from './hooks/useSocket';
import { useSound } from './hooks/useSound';

function formatTimeLabel(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', { hour12: false });
}

export default function App() {
  const socket = useSocket();
  const sound = useSound();
  const [selectedTile, setSelectedTile] = useState<BoardTileData | null>(null);
  const [activeSalonModal, setActiveSalonModal] = useState<SalonModalId | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [latestDeltaByPlayer, setLatestDeltaByPlayer] = useState<Record<string, CashDeltaEvent>>({});
  const [feedLogs, setFeedLogs] = useState<FeedLogEntry[]>([]);

  const seenDeltaIds = useRef<Set<string>>(new Set());
  const deltaTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const initializedDeltaRoomRef = useRef<string | null>(null);
  const seenToastIds = useRef<Set<string>>(new Set());
  const seenAuctionId = useRef<string | null>(null);
  const seenBidCount = useRef<number>(0);
  const seenAuctionOutcomeId = useRef<string | null>(null);
  const seenMarketSessionEndsAt = useRef<number | null>(null);

  const roomState = socket.roomState;

  // Auto-clear socket error toast after 3.2s
  useEffect(() => {
    if (!socket.error) return;
    const t = setTimeout(() => socket.clearError(), 3200);
    return () => clearTimeout(t);
  }, [socket.error, socket.clearError]);

  // Reset live feed and delta state when entering a brand new room or leaving
  useEffect(() => {
    if (!roomState) {
      setFeedLogs([]);
      setLatestDeltaByPlayer({});
      seenToastIds.current.clear();
      seenDeltaIds.current.clear();
      initializedDeltaRoomRef.current = null;
      for (const t of deltaTimersRef.current.values()) clearTimeout(t);
      deltaTimersRef.current.clear();
    }
  }, [roomState?.roomId]);

  // Append server toast events into the scrollable Live Game Log (即時戰報)
  useEffect(() => {
    const toast = roomState?.lastToast;
    if (!toast || seenToastIds.current.has(toast.id)) return;
    seenToastIds.current.add(toast.id);
    setFeedLogs((prev) => [
      {
        id: toast.id,
        message: toast.message,
        tone: toast.tone,
        timeLabel: formatTimeLabel(toast.timestamp),
      },
      ...prev.slice(0, 79),
    ]);
  }, [roomState?.lastToast]);

  // Trigger single-slot inline cash delta (max 1 per player, 3.0s readable lifetime, deduped on mount/reconnect)
  useEffect(() => {
    if (!roomState) return;
    const deltas = roomState.recentDeltas ?? [];

    // Seed existing deltas on initial room mount/reconnect without replaying stale flashes
    if (initializedDeltaRoomRef.current !== roomState.roomId) {
      initializedDeltaRoomRef.current = roomState.roomId;
      for (const d of deltas) seenDeltaIds.current.add(d.id);
      return;
    }

    const fresh: CashDeltaEvent[] = [];
    for (const d of deltas) {
      if (!seenDeltaIds.current.has(d.id)) {
        seenDeltaIds.current.add(d.id);
        fresh.push(d);
      }
    }
    if (fresh.length === 0) return;

    const hasIncome = fresh.some((d) => d.amount > 0);
    const hasExpense = fresh.some((d) => d.amount < 0);
    if (hasIncome) sound.playCoinChime();
    else if (hasExpense) sound.playRentThud();

    // Keep only the latest delta per player and replace any active timer
    const latestPerPlayer = new Map<string, CashDeltaEvent>();
    for (const d of fresh) {
      latestPerPlayer.set(d.playerId, d);
    }

    setLatestDeltaByPlayer((prev) => {
      const next = { ...prev };
      for (const [pid, ev] of latestPerPlayer.entries()) {
        next[pid] = ev;
      }
      return next;
    });

    for (const [pid, ev] of latestPerPlayer.entries()) {
      const oldTimer = deltaTimersRef.current.get(pid);
      if (oldTimer) clearTimeout(oldTimer);
      const timer = setTimeout(() => {
        deltaTimersRef.current.delete(pid);
        setLatestDeltaByPlayer((prev) => {
          if (prev[pid]?.id !== ev.id) return prev;
          const next = { ...prev };
          delete next[pid];
          return next;
        });
      }, 3000);
      deltaTimersRef.current.set(pid, timer);
    }
  }, [roomState?.roomId, roomState?.recentDeltas, sound]);

  // Phase 2: Auto-open Auction modal when a new auction begins, play bid ticks & gavel strike
  useEffect(() => {
    const auction = roomState?.auction;
    if (auction) {
      if (auction.id !== seenAuctionId.current) {
        seenAuctionId.current = auction.id;
        seenBidCount.current = auction.bids.length;
        setActiveSalonModal('auction');
        sound.playGavelStrike();
      } else if (auction.bids.length > seenBidCount.current) {
        seenBidCount.current = auction.bids.length;
        sound.playBidTick();
      }
    } else if (seenAuctionId.current) {
      seenAuctionId.current = null;
      seenBidCount.current = 0;
      setActiveSalonModal((curr) => (curr === 'auction' ? null : curr));
    }
  }, [roomState?.auction, sound]);

  useEffect(() => {
    const outcome = roomState?.lastAuctionOutcome;
    if (outcome && outcome.id !== seenAuctionOutcomeId.current) {
      seenAuctionOutcomeId.current = outcome.id;
      sound.playGavelStrike();
    }
  }, [roomState?.lastAuctionOutcome, sound]);

  // Auto-open HKEX modal when Monday Collective Market Session starts, auto-close when it ends
  useEffect(() => {
    const ms = roomState?.marketSession;
    if (roomState?.phase === 'MARKET_SESSION' && ms?.active && ms.endsAt) {
      if (ms.endsAt !== seenMarketSessionEndsAt.current) {
        seenMarketSessionEndsAt.current = ms.endsAt;
        setActiveSalonModal('stocks');
      }
    } else if (seenMarketSessionEndsAt.current !== null) {
      seenMarketSessionEndsAt.current = null;
      setActiveSalonModal((curr) => (curr === 'stocks' ? null : curr));
    }
  }, [roomState?.phase, roomState?.marketSession]);

  const propertyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!roomState) return counts;
    for (const prop of Object.values(roomState.properties)) {
      counts[prop.ownerId] = (counts[prop.ownerId] ?? 0) + 1;
    }
    return counts;
  }, [roomState]);

  const netWorthByPlayer = useMemo(() => {
    const map: Record<string, number> = {};
    if (!roomState) return map;
    for (const p of roomState.players) {
      if (typeof p.netWorth === 'number') {
        map[p.id] = p.netWorth;
        continue;
      }
      let total = p.cash;
      for (const prop of Object.values(roomState.properties)) {
        if (prop.ownerId === p.id) {
          const tile = getTileById(prop.tileId);
          total += (tile?.price ?? 0) + prop.houses * (tile?.houseCost ?? 0);
        }
      }
      for (const [code, h] of Object.entries(p.holdings ?? {})) {
        const st = roomState.stocks?.[code];
        if (st && h.shares > 0) {
          total += st.price * h.shares;
        }
      }
      for (const [code, s] of Object.entries(p.shortPositions ?? {})) {
        const st = roomState.stocks?.[code];
        if (st && s.shares > 0) {
          total += Math.max(0, (2 * s.avgEntryPrice - st.price) * s.shares);
        }
      }
      map[p.id] = Math.round(total);
    }
    return map;
  }, [roomState]);

  const selectedBuildEligibility = useMemo(() => {
    if (!roomState || !selectedTile) return null;
    return getBuildEligibility(roomState, socket.playerId, selectedTile.id);
  }, [roomState, selectedTile, socket.playerId]);

  if (!roomState || roomState.phase === 'LOBBY') {
    return (
      <Lobby
        connected={socket.connected}
        roomState={roomState}
        playerId={socket.playerId}
        pendingReconnect={socket.pendingReconnect}
        error={socket.error}
        onCreateRoom={socket.createRoom}
        onJoinRoom={socket.joinRoom}
        onReconnect={socket.rejoinSession}
        onDismissReconnect={socket.dismissReconnect}
        onSelectEmblem={socket.selectEmblem}
        onSelectMascot={socket.selectMascot}
        remoteCursorsRef={socket.remoteCursorsRef}
        onEmitCursorLook={socket.emitCursorLook}
        onAddBot={socket.addBot}
        onKickPlayer={socket.kickPlayer}
        onStartGame={socket.startGame}
        onLeave={socket.leaveSession}
      />
    );
  }

  const activePlayer = roomState.players[roomState.currentTurnIndex];
  const myPlayer = roomState.players.find((p) => p.id === socket.playerId);

  const winner = roomState.winnerId
    ? roomState.players.find((p) => p.id === roomState.winnerId)
    : null;

  const selectedProp = selectedTile ? roomState.properties[selectedTile.id] : undefined;
  const selectedOwner = selectedProp
    ? roomState.players.find((p) => p.id === selectedProp.ownerId)
    : undefined;

  return (
    <>
      <GameBoard
        roomState={roomState}
        playerId={socket.playerId}
        muted={sound.muted}
        propertyCounts={propertyCounts}
        netWorthByPlayer={netWorthByPlayer}
        latestDeltaByPlayer={latestDeltaByPlayer}
        errorToast={socket.error}
        feedLogs={feedLogs}
        activeSalonModal={activeSalonModal}
        selectedTileGroup={selectedTile?.colorGroup ?? null}
        onToggleMute={sound.toggleMute}
        onRequestLeave={() => {
          if (roomState.phase === 'GAME_OVER' || myPlayer?.isBankrupt) {
            socket.leaveSession();
          } else {
            setConfirmLeaveOpen(true);
          }
        }}
        onToggleAutoPlay={socket.toggleAutoPlay}
        onUseItem={(itemId) => socket.useItem(itemId)}
        onMarketReady={socket.marketReady}
        onOpenSalonModal={(id) => setActiveSalonModal((curr) => (curr === id ? null : id))}
        onSelectTile={(tile) => setSelectedTile(tile)}
        onRollDice={socket.rollDice}
        onChoosePath={socket.choosePath}
        onPayBail={socket.payBail}
        onBuyProperty={socket.buyProperty}
        onSkipProperty={socket.skipProperty}
        onConfirmCard={socket.confirmCard}
        onBuildHouse={socket.buildHouse}
        onSkipBuild={socket.skipBuild}
        onRespondCardChoice={socket.respondCardChoice}
        onAdminCommand={socket.adminCommand}
        onPawnTap={sound.playPawnTap}
        onDiceRattle={sound.playDiceRattle}
        remoteCursorsRef={socket.remoteCursorsRef}
        onEmitCursorLook={socket.emitCursorLook}
      />

      {/* Explicit Forfeit & Leave Confirmation Modal */}
      {confirmLeaveOpen && (
        <div
          onClick={() => setConfirmLeaveOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[3px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ivory-paper-bg border-2 border-[#D4AF37] rounded-xl p-6 max-w-xs w-full text-center text-[#1E1B18] shadow-2xl"
          >
            <h3 className="font-serif-hk font-black text-lg text-[#1E1B18]">確定認輸並離開？</h3>
            <p className="text-xs text-[#1E1B18]/75 mt-2 leading-relaxed">
              確認後你將即時出局，名下所有物業將歸還銀行，其他玩家可繼續遊戲。
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="py-2 rounded-lg border border-[#1E1B18]/25 text-xs font-medium text-[#1E1B18]/80 hover:bg-[#1E1B18]/10 transition-colors cursor-pointer"
              >
                繼續對戰
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  socket.leaveSession();
                }}
                className="py-2 rounded-lg bg-[#A93226] hover:bg-[#922B21] text-[#F4EFE6] border border-[#C5A059]/60 text-xs font-serif-hk font-bold transition-colors cursor-pointer"
              >
                認輸並離開
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Salon Modals (Auction & HK Stock Exchange) */}
      <AnimatePresence>
        {activeSalonModal === 'auction' && roomState.auction && (
          <AuctionModal
            auction={roomState.auction}
            lastOutcome={roomState.lastAuctionOutcome}
            players={roomState.players}
            playerId={socket.playerId}
            onPlaceBid={(amt) => socket.placeBid(amt)}
            onFold={socket.foldAuction}
            onClose={() => setActiveSalonModal(null)}
          />
        )}

        {activeSalonModal === 'stocks' && (
          <StockMarketModal
            stocks={roomState.stocks}
            lastMarketNews={roomState.lastMarketNews}
            player={myPlayer}
            players={roomState.players}
            marketSession={roomState.marketSession}
            dayOfWeek={roomState.dayOfWeek ?? 1}
            phase={roomState.phase}
            isMyTurn={activePlayer?.id === socket.playerId}
            onBuyStock={(code, shares) => {
              sound.playStockChime();
              socket.buyStock(code, shares);
            }}
            onSellStock={(code, shares) => {
              sound.playStockChime();
              socket.sellStock(code, shares);
            }}
            onShortStock={(code, shares) => {
              sound.playStockChime();
              socket.shortStock(code, shares);
            }}
            onCoverShort={(code, shares) => {
              sound.playStockChime();
              socket.coverShort(code, shares);
            }}
            onToggleReady={socket.marketReady}
            onClose={() => setActiveSalonModal(null)}
          />
        )}
      </AnimatePresence>

      {/* Mid-Move Encounter Duel Modal */}
      {roomState.activeDuel && (
        <DuelModal
          duel={roomState.activeDuel}
          players={roomState.players}
          currentPlayerId={socket.playerId}
          sound={sound}
          onOfferAction={socket.duelOfferAction}
          onRespond={socket.duelRespond}
          onPracticeReady={socket.duelPracticeReady}
          onSubmitAction={socket.duelSubmitAction}
        />
      )}

      {/* Manual Debt & Liquidation Modal */}
      <DebtResolutionModal
        pendingDebt={roomState.pendingDebt}
        players={roomState.players}
        currentPlayerId={socket.playerId}
        properties={roomState.properties}
        stocks={roomState.stocks}
        onSellStock={(stockId, qty) => socket.debtSellStock(stockId, qty)}
        onCloseShort={(stockId, qty) => socket.debtCloseShort(stockId, qty)}
        onSellHouse={(tileId) => socket.debtSellHouse(tileId)}
        onSellProperty={(tileId) => socket.debtSellProperty(tileId)}
        onSettle={() => socket.debtSettle()}
        onDeclareBankrupt={() => socket.debtDeclareBankrupt()}
      />

      {/* Physical Title Deed Card Modal */}
      <TitleDeedModal
        tile={selectedTile}
        propertyState={selectedProp}
        owner={selectedOwner}
        properties={roomState.properties}
        players={roomState.players}
        isOwnedByMe={Boolean(selectedProp && socket.playerId && selectedProp.ownerId === socket.playerId)}
        buildEligibility={selectedBuildEligibility}
        onBuildHouse={(tileId) => socket.buildHouse(tileId)}
        onSellProperty={(tileId) => socket.sellProperty(tileId)}
        onClose={() => setSelectedTile(null)}
      />

      {/* Game Over Victory Overlay */}
      {roomState.phase === 'GAME_OVER' && winner && (() => {
        const isStarWin = roomState.winReason === 'STARS';
        const targetStars = roomState.targetStarsToWin ?? TARGET_STARS_TO_WIN;
        const rankedPlayers = [...roomState.players].sort((a, b) => {
          if (a.id === winner.id) return -1;
          if (b.id === winner.id) return 1;
          if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
          if (isStarWin && (b.stars ?? 0) !== (a.stars ?? 0)) return (b.stars ?? 0) - (a.stars ?? 0);
          return (netWorthByPlayer[b.id] ?? b.cash) - (netWorthByPlayer[a.id] ?? a.cash);
        });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-md rounded-2xl bg-[#071D17] border-2 border-[#D4AF37] p-1 shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_50px_rgba(212,175,55,0.22)] text-[#F4EFE6]">
              <div className="rounded-xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#0D3528] via-[#071E17] to-[#04120E] px-6 py-6 text-center">
                {/* Victory Badge */}
                <div className="flex items-center justify-center gap-2">
                  {isStarWin ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/25 border border-[#F5D77A] text-[#FFF6DC] text-xs font-serif-hk font-black shadow-[0_0_20px_rgba(245,215,122,0.35)]">
                      <Star className="w-3.5 h-3.5 fill-[#F5D77A] text-[#F5D77A]" />
                      <span>
                        {winner.stars ?? targetStars}/{targetStars} 星
                      </span>
                    </span>
                  ) : (
                    <Crown className="w-9 h-9 text-[#F5D77A] drop-shadow-[0_0_14px_rgba(245,215,122,0.4)]" />
                  )}
                </div>

                <h2 className="font-serif-hk font-black text-2xl text-[#FFF6DC] mt-3">
                  {isStarWin ? '集齊星星 · 奪得香港大亨' : '資金制霸 · 對手全數破產'}
                </h2>

                {/* Winner Mascot Showcase */}
                <div className="mt-4 flex flex-col items-center">
                  <div
                    className="rounded-full p-1"
                    style={{
                      border: `2.5px solid ${winner.color}`,
                      boxShadow: `0 0 22px ${winner.color}66`,
                    }}
                  >
                    <TycoonMascot
                      playerId={winner.id}
                      mascotId={resolvePlayerMascotId(winner.mascotId, winner.seatIndex)}
                      accentColor={winner.color}
                      mood="happy"
                      sizePx={72}
                      interactive={false}
                    />
                  </div>
                  <div className="font-serif-hk font-black text-xl text-[#FCEBB6] mt-2">
                    {winner.name}
                  </div>
                </div>

                {/* Ranked Final Standings */}
                <div className="mt-4 space-y-1.5 text-left">
                  {rankedPlayers.map((p, idx) => {
                    const isWin = p.id === winner.id;
                    const nw = netWorthByPlayer[p.id] ?? p.cash;
                    const propsCount = propertyCounts[p.id] ?? 0;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                          isWin
                            ? 'bg-[#D4AF37]/18 border-[#F5D77A]/70'
                            : 'bg-[#041410]/80 border-[#D4AF37]/20 opacity-85'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-4 text-center font-sans-ui tabular-nums font-bold text-[#D4AF37]">
                            {idx + 1}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-serif-hk font-bold text-[#FAF7F0] truncate">
                            {p.name}
                          </span>
                          {p.isBankrupt && (
                            <span className="text-[9.5px] px-1 rounded bg-[#7F1D1D]/60 text-[#FECACA]">
                              破產
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 font-sans-ui tabular-nums text-[11px] shrink-0">
                          <span className="inline-flex items-center gap-0.5 text-[#F5D77A] font-bold">
                            <Star className="w-3 h-3 fill-[#F5D77A] text-[#F5D77A]" />
                            {p.stars ?? 0}/{targetStars}
                          </span>
                          <span className="text-[#FCEBB6] font-bold" title="總淨值">
                            {formatHKD(nw)}
                          </span>
                          <span className="text-[#34D399]" title="現金">
                            {formatHKD(p.cash)}
                          </span>
                          <span className="text-[#F4EFE6]/65">{propsCount}契</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={socket.leaveSession}
                  className="mt-5 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#E8C663] via-[#D4AF37] to-[#B38928] hover:brightness-110 text-[#14100A] font-serif-hk font-black text-sm tracking-widest cursor-pointer shadow-lg transition-all"
                >
                  返回大廳
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
