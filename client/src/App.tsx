import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Crown, LogOut, Volume2, VolumeX } from 'lucide-react';
import { BOARD_TILES } from '@shared/boardData';
import { BoardTileData, CashDeltaEvent } from '@shared/types';
import { AuctionModal } from './components/AuctionModal';
import { Board } from './components/Board';
import { CasinoModal } from './components/CasinoModal';
import { CornerHUD } from './components/CornerHUD';
import { EventToast } from './components/EventToast';
import { Lobby } from './components/Lobby';
import { Phase2Dock, Phase2ModalId } from './components/Phase2Dock';
import { StockMarketModal } from './components/StockMarketModal';
import { TitleDeedModal } from './components/TitleDeedModal';
import { useSocket } from './hooks/useSocket';
import { useSound } from './hooks/useSound';

const CORNER_POSITIONS = [
  'top-3 left-3',
  'top-3 right-3',
  'bottom-3 left-3',
  'bottom-3 right-3',
];

export default function App() {
  const socket = useSocket();
  const sound = useSound();
  const [selectedTile, setSelectedTile] = useState<BoardTileData | null>(null);
  const [activePhase2Modal, setActivePhase2Modal] = useState<Phase2ModalId | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [visibleDeltas, setVisibleDeltas] = useState<CashDeltaEvent[]>([]);
  const seenDeltaIds = useRef<Set<string>>(new Set());
  const seenAuctionId = useRef<string | null>(null);
  const seenBidCount = useRef<number>(0);
  const seenAuctionOutcomeId = useRef<string | null>(null);
  const seenCasinoWinId = useRef<string | null>(null);

  const roomState = socket.roomState;

  // Trigger floating delta animations & SFX when new server cash deltas arrive
  useEffect(() => {
    const deltas = roomState?.recentDeltas ?? [];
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

    setVisibleDeltas((prev) => [...prev, ...fresh]);
    const ids = new Set(fresh.map((d) => d.id));
    const t = setTimeout(() => {
      setVisibleDeltas((prev) => prev.filter((d) => !ids.has(d.id)));
    }, 1500);
    return () => clearTimeout(t);
  }, [roomState?.recentDeltas, sound]);

  // Phase 2: Auto-open Auction modal when a new auction begins, play bid ticks & gavel strike
  useEffect(() => {
    const auction = roomState?.auction;
    if (auction) {
      if (auction.id !== seenAuctionId.current) {
        seenAuctionId.current = auction.id;
        seenBidCount.current = auction.bids.length;
        setActivePhase2Modal('auction');
        sound.playGavelStrike();
      } else if (auction.bids.length > seenBidCount.current) {
        seenBidCount.current = auction.bids.length;
        sound.playBidTick();
      }
    } else if (seenAuctionId.current) {
      seenAuctionId.current = null;
      seenBidCount.current = 0;
      setActivePhase2Modal((curr) => (curr === 'auction' ? null : curr));
    }
  }, [roomState?.auction, sound]);

  useEffect(() => {
    const outcome = roomState?.lastAuctionOutcome;
    if (outcome && outcome.id !== seenAuctionOutcomeId.current) {
      seenAuctionOutcomeId.current = outcome.id;
      sound.playGavelStrike();
    }
  }, [roomState?.lastAuctionOutcome, sound]);

  // Phase 2: Casino win fanfare
  useEffect(() => {
    const res = roomState?.lastCasinoResult;
    if (!res) return;
    const isSettledWin =
      (res.kind === 'horse' && res.settled && res.won) ||
      (res.kind === 'sicbo' && res.won);
    if (isSettledWin && res.id !== seenCasinoWinId.current) {
      seenCasinoWinId.current = res.id;
      sound.playRaceFanfare();
    }
  }, [roomState?.lastCasinoResult, sound]);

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
      let total = p.cash;
      // Add owned properties value (purchase price + houses cost)
      for (const prop of Object.values(roomState.properties)) {
        if (prop.ownerId === p.id) {
          const tile = BOARD_TILES[prop.tileId];
          total += (tile?.price ?? 0) + prop.houses * (tile?.houseCost ?? 0);
        }
      }
      // Add HK stock holdings market value
      for (const [code, h] of Object.entries(p.holdings ?? {})) {
        const st = roomState.stocks?.[code];
        if (st && h.shares > 0) {
          total += st.price * h.shares;
        }
      }
      map[p.id] = total;
    }
    return map;
  }, [roomState]);

  const canBuildOnSelected = useMemo(() => {
    if (!roomState || !selectedTile || !socket.playerId) return false;
    const active = roomState.players[roomState.currentTurnIndex];
    if (!active || active.id !== socket.playerId) return false;
    if (selectedTile.type !== 'property' || !selectedTile.colorGroup || !selectedTile.houseCost) return false;
    const prop = roomState.properties[selectedTile.id];
    if (!prop || prop.ownerId !== socket.playerId || prop.houses >= 5) return false;
    if (active.cash < selectedTile.houseCost) return false;
    const groupTiles = BOARD_TILES.filter((t) => t.colorGroup === selectedTile.colorGroup);
    return groupTiles.every((t) => roomState.properties[t.id]?.ownerId === socket.playerId);
  }, [roomState, selectedTile, socket.playerId]);

  if (!roomState || roomState.phase === 'LOBBY') {
    return (
      <Lobby
        connected={socket.connected}
        roomState={roomState}
        playerId={socket.playerId}
        error={socket.error}
        onCreateRoom={socket.createRoom}
        onJoinRoom={socket.joinRoom}
        onSelectEmblem={socket.selectEmblem}
        onAddBot={socket.addBot}
        onKickPlayer={socket.kickPlayer}
        onStartGame={socket.startGame}
        onLeave={socket.leaveSession}
      />
    );
  }

  const activePlayer = roomState.players[roomState.currentTurnIndex];
  const myPlayer = roomState.players.find((p) => p.id === socket.playerId);
  const isMyTurn = activePlayer?.id === socket.playerId;
  const canTradeOrBetPhase =
    isMyTurn && (roomState.phase === 'WAITING_ROLL' || roomState.phase === 'ACTION_REQUIRED');

  const winner = roomState.winnerId
    ? roomState.players.find((p) => p.id === roomState.winnerId)
    : null;

  const selectedProp = selectedTile ? roomState.properties[selectedTile.id] : undefined;
  const selectedOwner = selectedProp
    ? roomState.players.find((p) => p.id === selectedProp.ownerId)
    : undefined;

  return (
    <div className="relative h-screen w-screen overflow-hidden emerald-felt-bg flex items-center justify-center">
      {/* Top-Center Minimal Auto-Fading Toast */}
      <EventToast toast={roomState.lastToast} />

      {/* Subtle Audio Mute & Leave Utility Controls */}
      <div className="fixed top-3 left-1/2 translate-x-[230px] sm:translate-x-[280px] z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={sound.toggleMute}
          title={sound.muted ? '開啟音效' : '靜音'}
          className="w-8 h-8 rounded-full bg-[#0B221B]/85 border border-[#C5A059]/45 text-[#E5C989] hover:border-[#C5A059] flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
        >
          {sound.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            if (roomState.phase === 'GAME_OVER' || myPlayer?.isBankrupt) {
              socket.leaveSession();
            } else {
              setConfirmLeaveOpen(true);
            }
          }}
          title="認輸並離開"
          className="h-8 px-2.5 rounded-full bg-[#0B221B]/85 border border-[#C5A059]/45 text-[#F4EFE6]/80 hover:text-[#FECACA] hover:border-[#F87171]/65 flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer text-[11px] font-serif-hk"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {roomState.phase === 'GAME_OVER' || myPlayer?.isBankrupt ? '離開房間' : '認輸並離開'}
          </span>
        </button>
      </div>

      {/* Explicit Forfeit & Leave Confirmation Modal */}
      {confirmLeaveOpen && (
        <div
          onClick={() => setConfirmLeaveOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ivory-paper-bg border-2 border-[#C5A059] rounded-xl p-6 max-w-xs w-full text-center text-[#1E1B18] shadow-2xl"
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

      {/* 4-Corner Compact Player HUDs */}
      {roomState.players.map((player, idx) => (
        <CornerHUD
          key={player.id}
          player={player}
          positionClass={CORNER_POSITIONS[idx % 4]}
          isActive={activePlayer?.id === player.id && roomState.phase !== 'GAME_OVER'}
          isSelf={player.id === socket.playerId}
          propertyCount={propertyCounts[player.id] ?? 0}
          netWorth={netWorthByPlayer[player.id] ?? player.cash}
          turnExpiresAt={roomState.turnExpiresAt}
          turnDurationMs={roomState.turnDurationMs}
          deltas={visibleDeltas.filter((d) => d.playerId === player.id)}
          onToggleAutoPlay={socket.toggleAutoPlay}
        />
      ))}

      {/* Central Square Hong Kong Monopoly Board (Fits 100vh cleanly) */}
      <div className="relative z-10 -mt-3">
        <Board
          roomState={roomState}
          playerId={socket.playerId}
          onSelectTile={(tile) => setSelectedTile(tile)}
          onRollDice={socket.rollDice}
          onPayBail={socket.payBail}
          onBuyProperty={socket.buyProperty}
          onSkipProperty={socket.skipProperty}
          onConfirmCard={socket.confirmCard}
          onPawnTap={sound.playPawnTap}
          onDiceRattle={sound.playDiceRattle}
        />
      </div>

      {/* Bottom Floating Phase 2 Glass/Gold Dock (Unlocked!) */}
      <Phase2Dock
        activeModal={activePhase2Modal}
        hasLiveAuction={Boolean(roomState.auction)}
        canUseCasino={canTradeOrBetPhase && !roomState.casinoUsedThisTurn}
        onOpenModal={(id) => setActivePhase2Modal((curr) => (curr === id ? null : id))}
      />

      {/* Phase 2 Modals */}
      <AnimatePresence>
        {activePhase2Modal === 'auction' && (
          <AuctionModal
            auction={roomState.auction}
            lastOutcome={roomState.lastAuctionOutcome}
            players={roomState.players}
            playerId={socket.playerId}
            onPlaceBid={(amt) => {
              socket.placeBid(amt);
            }}
            onFold={socket.foldAuction}
            onClose={() => setActivePhase2Modal(null)}
          />
        )}

        {activePhase2Modal === 'stocks' && (
          <StockMarketModal
            stocks={roomState.stocks}
            lastMarketNews={roomState.lastMarketNews}
            player={myPlayer}
            canTrade={canTradeOrBetPhase}
            onBuyStock={(code, shares) => {
              sound.playStockChime();
              socket.buyStock(code, shares);
            }}
            onSellStock={(code, shares) => {
              sound.playStockChime();
              socket.sellStock(code, shares);
            }}
            onClose={() => setActivePhase2Modal(null)}
          />
        )}

        {activePhase2Modal === 'casino' && (
          <CasinoModal
            player={myPlayer}
            canPlay={canTradeOrBetPhase}
            casinoUsedThisTurn={roomState.casinoUsedThisTurn}
            lastCasinoResult={roomState.lastCasinoResult}
            onBetHorse={(horseId, stake) => {
              sound.playBidTick();
              socket.betHorseRace(horseId, stake);
            }}
            onBetSicBo={(betType, stake) => {
              sound.playDiceRattle();
              socket.betSicBo(betType, stake);
            }}
            onClose={() => setActivePhase2Modal(null)}
          />
        )}
      </AnimatePresence>

      {/* Physical Title Deed Card Modal */}
      <TitleDeedModal
        tile={selectedTile}
        propertyState={selectedProp}
        owner={selectedOwner}
        canBuild={canBuildOnSelected}
        onBuildHouse={(tileId) => socket.buildHouse(tileId)}
        onClose={() => setSelectedTile(null)}
      />

      {/* Game Over Victory Overlay */}
      {roomState.phase === 'GAME_OVER' && winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="ivory-paper-bg border-2 border-[#C5A059] rounded-xl p-8 max-w-sm w-full text-center text-[#1E1B18] shadow-2xl">
            <Crown className="w-12 h-12 text-[#C5A059] mx-auto" />
            <div className="text-xs uppercase tracking-[0.28em] text-[#7C4D3A] mt-3">VICTORY</div>
            <h2 className="font-serif-hk font-black text-3xl mt-1">新一代香江大亨</h2>
            <p className="font-serif-hk font-bold text-xl text-[#0E2A22] mt-3">{winner.name}</p>
            <button
              type="button"
              onClick={socket.leaveSession}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#0E2A22] text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-sm tracking-widest cursor-pointer"
            >
              返回大廳
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
