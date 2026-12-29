import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bot,
  Building2,
  Calendar,
  Crown,
  Eye,
  Gavel,
  Hammer,
  Lock,
  LogOut,
  Receipt,
  Shield,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { PAWN_PRESETS, TARGET_STARS_TO_WIN, formatHKD, resolvePlayerMascotId } from '@shared/boardData';
import { HK_STOCKS, SPECIAL_ITEMS, getDayScheduleInfo, getStockPeriodChange } from '@shared/phase2Data';
import { AdminActionType, BoardTileData, CashDeltaEvent, PlayerState, PropertyColorGroup, RoomState, SpecialItemType, ToastEvent } from '@shared/types';
import { AdminPanel } from './AdminPanel';
import { Board } from './Board';
import { CardRevealOverlay } from './CardRevealOverlay';
import { AntiqueRevealOverlay } from './AntiqueRevealOverlay';
import { DayTransitionBanner } from './DayTransitionBanner';
import { CashEventOverlay } from './CashEventOverlay';
import { MascotMood, RemoteCursorMapRef, TycoonMascot } from './TycoonMascot';
import { EventToast } from './EventToast';
import { LandingTicketBanner } from './LandingTicketBanner';
import { PlayerPortfolioModal } from './PlayerPortfolioModal';
import { ChessPawnSvg } from './SvgIcons';

export type SalonModalId = 'stocks' | 'auction';

export interface FeedLogEntry {
  id: string;
  message: string;
  tone: ToastEvent['tone'];
  timeLabel: string;
}

interface GameBoardProps {
  roomState: RoomState;
  playerId: string | null;
  muted: boolean;
  propertyCounts: Record<string, number>;
  netWorthByPlayer: Record<string, number>;
  latestDeltaByPlayer: Record<string, CashDeltaEvent>;
  errorToast: string | null;
  feedLogs: FeedLogEntry[];
  activeSalonModal: SalonModalId | null;
  selectedTileGroup?: PropertyColorGroup | null;
  onToggleMute: () => void;
  onRequestLeave: () => void;
  onToggleAutoPlay: () => void;
  onUseItem: (itemId: string) => void;
  onMarketReady: () => void;
  onOpenSalonModal: (id: SalonModalId) => void;
  onSelectTile: (tile: BoardTileData) => void;
  onRollDice: () => void;
  onChoosePath: (nextTileId: number) => void;
  onPayBail: () => void;
  onBuyProperty: () => void;
  onSkipProperty: () => void;
  onConfirmCard: () => void;
  onBuildHouse: (tileId: number) => void;
  onSkipBuild: () => void;
  onRespondCardChoice: (useVoucher: boolean) => void;
  onAdminCommand: (action: AdminActionType, payload?: Record<string, unknown>) => void;
  onPawnTap: () => void;
  onDiceRattle: () => void;
  remoteCursorsRef?: RemoteCursorMapRef;
  onEmitCursorLook?: (nx: number, ny: number) => void;
}

const LeaderboardPlayerCard: React.FC<{
  player: PlayerState;
  rank: number;
  isActive: boolean;
  isSelf: boolean;
  isTerritoryPinned: boolean;
  isPulsing: boolean;
  propertyCount: number;
  netWorth: number;
  turnExpiresAt: number | null;
  turnDurationMs: number;
  latestDelta: CashDeltaEvent | null;
  onHoverTerritory: (playerId: string | null) => void;
  onTogglePinTerritory: (playerId: string) => void;
  onOpenPortfolio: (playerId: string) => void;
  onToggleAutoPlay: () => void;
  onUseItem: (itemId: string) => void;
  mood: MascotMood;
  mascotSizePx: number;
  remoteCursorsRef?: RemoteCursorMapRef;
  onEmitCursorLook?: (nx: number, ny: number) => void;
}> = ({
  player,
  rank,
  isActive,
  isSelf,
  isTerritoryPinned,
  isPulsing,
  propertyCount,
  netWorth,
  turnExpiresAt,
  turnDurationMs,
  latestDelta,
  onHoverTerritory,
  onTogglePinTerritory,
  onOpenPortfolio,
  onToggleAutoPlay,
  onUseItem,
  mood,
  mascotSizePx,
  remoteCursorsRef,
  onEmitCursorLook,
}) => {
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (!isActive || !turnExpiresAt) {
      setProgress(1);
      return;
    }
    const update = () => {
      const remaining = Math.max(0, turnExpiresAt - Date.now());
      setProgress(Math.min(1, remaining / turnDurationMs));
    };
    update();
    const id = setInterval(update, 100);
    return () => clearInterval(id);
  }, [isActive, turnExpiresAt, turnDurationMs]);

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const ringColor = progress < 0.25 ? '#F87171' : '#D4AF37';

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        if (!player.isBankrupt) onHoverTerritory(player.id);
      }}
      onMouseLeave={() => onHoverTerritory(null)}
    >
      <div
        onClick={() => {
          if (!player.isBankrupt) onTogglePinTerritory(player.id);
        }}
        className={`relative rounded-xl p-3 border transition-all duration-200 overflow-hidden cursor-pointer ${
          player.isBankrupt
            ? 'bg-[#0A1814]/50 border-white/10 opacity-50 grayscale cursor-default'
            : isTerritoryPinned
              ? 'bg-gradient-to-br from-[#164234]/95 to-[#0B251D]/95 border-[#FFF3C4] shadow-[0_0_24px_rgba(255,243,196,0.3)]'
              : isActive
                ? 'bg-gradient-to-br from-[#143C30]/95 to-[#0A221B]/95 border-[#D4AF37] shadow-[0_0_24px_rgba(212,175,55,0.26)]'
                : 'bg-[#071A14]/75 border-[#D4AF37]/25 hover:border-[#D4AF37]/55'
        }`}
        style={
          isPulsing && !player.isBankrupt
            ? { boxShadow: `0 0 0 2px #FCEBB6, 0 0 28px ${player.color}` }
            : isTerritoryPinned && !player.isBankrupt
              ? { boxShadow: `0 0 0 1.5px ${player.color}, 0 0 22px ${player.color}55` }
              : undefined
        }
      >
        <div className="flex items-center gap-2.5">
          {/* Embedded Live Cursor-Tracking Tycoon Mascot + Turn-Timer Ring */}
          <div
            className="relative shrink-0 flex items-center justify-center"
            style={{ width: mascotSizePx + 8, height: mascotSizePx + 8 }}
          >
            <svg
              className="absolute inset-0 w-full h-full -rotate-90"
              viewBox="0 0 48 48"
            >
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="rgba(212, 175, 55, 0.2)"
                strokeWidth="2.5"
              />
              {isActive && turnExpiresAt && (
                <circle
                  cx="24"
                  cy="24"
                  r={radius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 100ms linear, stroke 200ms ease' }}
                />
              )}
            </svg>
            <TycoonMascot
              playerId={player.id}
              mascotId={resolvePlayerMascotId(player.mascotId, player.seatIndex)}
              accentColor={player.color}
              mood={mood}
              isSelf={isSelf}
              isBot={player.isBot}
              isActive={isActive}
              sizePx={mascotSizePx}
              remoteCursorsRef={remoteCursorsRef}
              onEmitCursorLook={isSelf ? onEmitCursorLook : undefined}
            />
            {/* Rank badge */}
            <span className="absolute -top-0.5 -left-0.5 w-4 h-4 rounded-full bg-[#061511] border border-[#D4AF37]/80 text-[9px] font-sans-ui tabular-nums font-bold text-[#FCEBB6] flex items-center justify-center shadow">
              {rank}
            </span>
          </div>

          {/* Wealth Details */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span
                title={`棋子：${PAWN_PRESETS.find((x) => x.id === player.emblem)?.label ?? '皇冠'}`}
                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#061813] border border-[#D4AF37]/45 shrink-0"
              >
                <ChessPawnSvg emblem={player.emblem} color={player.color} className="w-3 h-3" />
              </span>
              <span className="font-serif-hk font-bold text-xs sm:text-sm text-[#F4EFE6] truncate">
                {player.name}
              </span>
              {isSelf && (
                <span className="text-[9px] px-1 rounded bg-[#D4AF37]/25 text-[#FCEBB6] border border-[#D4AF37]/45 shrink-0">
                  你
                </span>
              )}
              {!player.connected && !player.isBot && (
                <WifiOff className="w-3 h-3 text-[#F87171] shrink-0" />
              )}
            </div>

            <div className="flex items-baseline gap-1.5 mt-0.5 min-w-0 overflow-hidden">
              <span className="font-sans-ui tabular-nums font-bold text-base text-[#FCEBB6] leading-tight shrink-0">
                {formatHKD(player.cash)}
              </span>
              <AnimatePresence mode="wait">
                {latestDelta && (
                  <motion.span
                    key={latestDelta.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.22 }}
                    className={`font-sans-ui tabular-nums font-bold text-[11px] leading-none truncate ${
                      latestDelta.amount >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                    }`}
                  >
                    {latestDelta.amount >= 0
                      ? `+${formatHKD(latestDelta.amount)}`
                      : formatHKD(latestDelta.amount)}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="font-sans-ui tabular-nums text-[10px] text-[#F4EFE6]/60 mt-0.5">
              總淨值 {formatHKD(netWorth)}
            </div>
          </div>
        </div>

        {/* Bottom Status & Auto-Play Row */}
        <div className="mt-2 pt-2 border-t border-[#D4AF37]/15 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-[10px] text-[#F4EFE6]/70 tabular-nums flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPortfolio(player.id);
              }}
              title="查看物業清單並定位至車站"
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D4AF37]/15 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/35 text-[#FCEBB6] transition-colors cursor-pointer"
            >
              <Building2 className="w-3 h-3 text-[#D4AF37]" />
              <span>{propertyCount} 地契</span>
            </button>
            {(() => {
              const stars = player.stars ?? 0;
              const isMatchPoint = !player.isBankrupt && stars >= TARGET_STARS_TO_WIN - 1;
              return (
                <span
                  title={`已集齊 ${stars}/${TARGET_STARS_TO_WIN} 粒星`}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border font-sans-ui tabular-nums font-bold text-[10px] ${
                    isMatchPoint
                      ? 'bg-[#D4AF37]/28 border-[#F5D77A] text-[#FFF6DC] shadow-[0_0_10px_rgba(245,215,122,0.4)] animate-pulse'
                      : 'bg-[#D4AF37]/12 border-[#D4AF37]/35 text-[#FCEBB6]'
                  }`}
                >
                  <Star className="w-2.5 h-2.5 fill-[#F5D77A] text-[#F5D77A]" />
                  <span>
                    {stars}/{TARGET_STARS_TO_WIN}
                  </span>
                  {isMatchPoint && (
                    <span className="ml-0.5 px-1 rounded bg-[#D4AF37] text-[#14100A] text-[8.5px] font-serif-hk font-black leading-tight">
                      聽牌
                    </span>
                  )}
                </span>
              );
            })()}
            {!player.isBankrupt && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinTerritory(player.id);
                }}
                title="於地圖高亮顯示此玩家的所有物業"
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-medium transition-colors cursor-pointer ${
                  isTerritoryPinned
                    ? 'text-[#041411] font-bold border-white/70'
                    : 'bg-white/[0.04] hover:bg-white/[0.12] border-[#D4AF37]/30 text-[#F4EFE6]/80'
                }`}
                style={isTerritoryPinned ? { backgroundColor: player.color } : undefined}
              >
                <Eye className="w-2.5 h-2.5" />
                <span>{isTerritoryPinned ? '領地中' : '睇領地'}</span>
              </button>
            )}
            {player.inJail && !player.isBankrupt && (
              <span className="inline-flex items-center gap-0.5 text-[#F87171]">
                <Lock className="w-2.5 h-2.5" />
                赤柱
              </span>
            )}
            {player.isBot && !player.isBankrupt && (
              <span className="inline-flex items-center gap-0.5 text-[#D4AF37]">
                <Bot className="w-2.5 h-2.5" />
                AI
              </span>
            )}
            {!player.connected && !player.isBot && !player.isBankrupt && (
              <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-[#C0392B]/25 border border-[#F87171]/45 text-[#FECACA] text-[9px] font-medium whitespace-nowrap">
                已離線 · 托管中
              </span>
            )}
            {player.isBankrupt && (
              <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-white/10 text-[#F4EFE6]/65 text-[9px]">
                已出局
              </span>
            )}
          </div>

          {isSelf && !player.isBankrupt && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAutoPlay();
              }}
              className={`text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer shrink-0 ${
                player.isAutoPlay
                  ? 'bg-[#D4AF37] text-[#14100A] border-[#D4AF37] font-bold'
                  : 'bg-transparent text-[#F4EFE6]/75 border-[#D4AF37]/40 hover:border-[#D4AF37]'
              }`}
            >
              {player.isAutoPlay ? '托管中' : '自動托管'}
            </button>
          )}
        </div>

        {/* Player Special Inventory Badges & Secret Insider Tip */}
        {((player.inventory && player.inventory.length > 0) || (isSelf && player.insiderTip)) && (
          <div className="mt-2 pt-1.5 border-t border-[#D4AF37]/15 flex flex-wrap gap-1">
            {(player.inventory ?? []).map((item) => {
              const def = SPECIAL_ITEMS[item.type as SpecialItemType];
              const isManual = !def?.autoTrigger;
              const Icon =
                item.type === 'RENT_SHIELD'
                  ? Shield
                  : item.type === 'FREE_BUILD'
                    ? Hammer
                    : item.type === 'TAX_WAIVER'
                      ? Receipt
                      : Sparkles;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isSelf || !isManual || player.isBankrupt}
                  onClick={() => isSelf && isManual && onUseItem(item.id)}
                  title={`${item.name}：${item.description}${isSelf && isManual ? '（點擊立即使用）' : ''}`}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-serif-hk font-bold border transition-colors ${
                    isSelf && isManual
                      ? 'bg-[#D4AF37]/20 text-[#FCEBB6] border-[#D4AF37]/75 hover:bg-[#D4AF37] hover:text-[#14100A] cursor-pointer'
                      : 'bg-[#061511]/85 text-[#FCEBB6]/85 border-[#D4AF37]/35 cursor-default'
                  }`}
                >
                  <Icon className="w-2.5 h-2.5 shrink-0" />
                  <span>{item.name}</span>
                </button>
              );
            })}

            {isSelf && player.insiderTip && (
              <span
                title={`內幕消息：${player.insiderTip.stockCode} ${player.insiderTip.stockName} 下個交易日必升`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-sans-ui tabular-nums font-bold bg-[#2E7D5B]/25 text-[#6EE7B7] border border-[#34D399]/50"
              >
                <Sparkles className="w-2.5 h-2.5" />
                <span>
                  內幕 {player.insiderTip.stockCode} {player.insiderTip.stockName} 看升
                </span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const GameBoard: React.FC<GameBoardProps> = ({
  roomState,
  playerId,
  muted,
  propertyCounts,
  netWorthByPlayer,
  latestDeltaByPlayer,
  errorToast,
  feedLogs,
  activeSalonModal,
  selectedTileGroup = null,
  onToggleMute,
  onRequestLeave,
  onToggleAutoPlay,
  onUseItem,
  onMarketReady,
  onOpenSalonModal,
  onSelectTile,
  onRollDice,
  onChoosePath,
  onPayBail,
  onBuyProperty,
  onSkipProperty,
  onConfirmCard,
  onBuildHouse,
  onSkipBuild,
  onRespondCardChoice,
  onAdminCommand,
  onPawnTap,
  onDiceRattle,
  remoteCursorsRef,
  onEmitCursorLook,
}) => {
  const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);
  const [pinnedPlayerId, setPinnedPlayerId] = useState<string | null>(null);
  const [pulsedPlayerId, setPulsedPlayerId] = useState<string | null>(null);
  const [portfolioPlayerId, setPortfolioPlayerId] = useState<string | null>(null);
  const [focusTileRequest, setFocusTileRequest] = useState<{ tileId: number; nonce: number } | null>(null);
  const [dismissedAntiqueId, setDismissedAntiqueId] = useState<string | null>(null);

  // Gated Admin / QA Panel state (F9 hotkey)
  const [adminOpen, setAdminOpen] = useState(false);
  const [lastClickedTileId, setLastClickedTileId] = useState<number | null>(null);
  const [clickToTeleport, setClickToTeleport] = useState(false);
  const [clickToTeleportLanding, setClickToTeleportLanding] = useState(true);
  const [teleportTargetId, setTeleportTargetId] = useState<string>(
    playerId ?? roomState.players[0]?.id ?? ''
  );

  useEffect(() => {
    if (!roomState.adminEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setAdminOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roomState.adminEnabled]);

  const triggerPlayerPulse = (pid: string) => {
    setPulsedPlayerId(pid);
    setTimeout(() => {
      setPulsedPlayerId((cur) => (cur === pid ? null : cur));
    }, 1500);
  };

  const highlightedPlayerId = pinnedPlayerId ?? hoveredPlayerId;
  const portfolioPlayer = useMemo(
    () => roomState.players.find((p) => p.id === portfolioPlayerId) ?? null,
    [roomState.players, portfolioPlayerId]
  );

  const activePlayer = roomState.players[roomState.currentTurnIndex];
  const myPlayer = roomState.players.find((p) => p.id === playerId);
  const schedule = getDayScheduleInfo(roomState.dayOfWeek ?? 1);
  const isMarketSessionActive = Boolean(
    roomState.phase === 'MARKET_SESSION' && roomState.marketSession?.active
  );
  const isMeMarketReady = Boolean(
    playerId && roomState.marketSession?.readyPlayerIds.includes(playerId)
  );

  // Sort leaderboard by Net Worth descending (bankrupt at bottom)
  const rankedPlayers = useMemo(() => {
    return [...roomState.players].sort((a, b) => {
      if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
      return (netWorthByPlayer[b.id] ?? b.cash) - (netWorthByPlayer[a.id] ?? a.cash);
    });
  }, [roomState.players, netWorthByPlayer]);

  const toneDot: Record<ToastEvent['tone'], string> = {
    neutral: 'bg-[#F4EFE6]/45',
    gold: 'bg-[#D4AF37]',
    emerald: 'bg-[#34D399]',
    crimson: 'bg-[#F87171]',
  };

  const toneText: Record<ToastEvent['tone'], string> = {
    neutral: 'text-[#F4EFE6]/80',
    gold: 'text-[#FCEBB6]',
    emerald: 'text-[#A7F3D0]',
    crimson: 'text-[#FECACA]',
  };

  const latestFlash = roomState.stockFlashes?.[0] ?? null;
  const activeToast: ToastEvent | null = errorToast
    ? { id: `err-${errorToast}`, message: errorToast, tone: 'crimson', timestamp: Date.now() }
    : latestFlash
      ? {
          id: latestFlash.id,
          message: `股價快訊 · ${latestFlash.headline}`,
          tone: latestFlash.tone,
          timestamp: latestFlash.timestamp,
        }
      : null;

  return (
    <div className="h-screen w-screen overflow-hidden salon-velvet-bg flex">
      {/* Top-Center Floating Event / Error Toast */}
      <EventToast toast={activeToast} />

      {/* Compact Horizontal MTR-Ticket Landing Feedback Stamp */}
      <LandingTicketBanner
        roomId={roomState.roomId}
        feedback={roomState.lastLandingFeedback}
        onPulsePlayer={triggerPlayerPulse}
      />

      {/* Center-Screen 3D Flip Playing Card Reveal (FIFO Queue — Visible to All Players) */}
      <CardRevealOverlay
        roomId={roomState.roomId}
        reveals={roomState.recentCardReveals ?? []}
        currentPlayerId={playerId}
        onConfirmCard={onConfirmCard}
        onPulsePlayer={triggerPlayerPulse}
      />

      {/* Centered Luxury 1.8s New-Day Transition Card */}
      <DayTransitionBanner dayTransition={roomState.dayTransition} />

      {/* Centered Cash-Event Banner (Rent Paid/Received/Waived & Private Monday Payout) */}
      <CashEventOverlay
        event={roomState.cashBannerEvent}
        blockedByDayTransition={Boolean(roomState.dayTransition)}
      />

      {/* Center-Screen Antique Blind-Appraisal Certificate Reveal */}
      <AntiqueRevealOverlay
        reveal={(() => {
          const latest = roomState.recentAntiqueReveals?.length
            ? roomState.recentAntiqueReveals[roomState.recentAntiqueReveals.length - 1]
            : null;
          if (!latest || latest.id === dismissedAntiqueId) return null;
          return latest;
        })()}
        playerId={playerId}
        onDismiss={() => {
          const latest = roomState.recentAntiqueReveals?.[roomState.recentAntiqueReveals.length - 1];
          if (latest) {
            setDismissedAntiqueId(latest.id);
          }
        }}
      />

      {/* =====================================================================
          LEFT SIDEBAR (18% width, min 240px): Player Wealth Leaderboard
          ===================================================================== */}
      <aside className="w-[18%] min-w-[240px] max-w-[300px] h-full glass-emerald border-y-0 border-l-0 border-r border-[#D4AF37]/30 flex flex-col p-3.5 z-20">
        <div className="flex items-center justify-between pb-3 border-b border-[#D4AF37]/25">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#D4AF37]" />
            <div>
              <div className="text-[9px] uppercase tracking-[0.26em] text-[#D4AF37]/80 font-semibold hidden">
                WEALTH RANKING
              </div>
              <h2 className="font-serif-hk font-black text-sm text-[#F4EFE6] tracking-wider">
                財富排行榜
              </h2>
            </div>
          </div>
          <span className="font-sans-ui tabular-nums text-[10px] px-2 py-0.5 rounded-full bg-[#061511] border border-[#D4AF37]/35 text-[#FCEBB6]">
            {roomState.players.filter((p) => !p.isBankrupt).length}/{roomState.players.length}
          </span>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto luxury-scroll space-y-2.5 pr-0.5">
          {rankedPlayers.map((player, idx) => {
            const isPlayerActive = activePlayer?.id === player.id && roomState.phase !== 'GAME_OVER';
            const delta = latestDeltaByPlayer[player.id] ?? null;
            let pMood: MascotMood = 'idle';
            if (player.inJail) {
              pMood = 'jailed';
            } else if (roomState.pendingDebt?.debtorId === player.id) {
              pMood = 'shocked';
            } else if (delta && delta.amount > 0) {
              pMood = 'happy';
            } else if (delta && delta.amount < 0) {
              pMood = 'shocked';
            } else if (isPlayerActive && roomState.phase === 'CHOOSING_PATH') {
              pMood = 'focused';
            }
            const mascotSizePx = rankedPlayers.length <= 2 ? 58 : 48;

            return (
              <LeaderboardPlayerCard
                key={player.id}
                player={player}
                rank={idx + 1}
                isActive={isPlayerActive}
                isSelf={player.id === playerId}
                isTerritoryPinned={pinnedPlayerId === player.id}
                isPulsing={pulsedPlayerId === player.id}
                propertyCount={propertyCounts[player.id] ?? 0}
                netWorth={netWorthByPlayer[player.id] ?? player.cash}
                turnExpiresAt={roomState.turnExpiresAt}
                turnDurationMs={roomState.turnDurationMs}
                latestDelta={delta}
                mood={pMood}
                mascotSizePx={mascotSizePx}
                remoteCursorsRef={remoteCursorsRef}
                onEmitCursorLook={onEmitCursorLook}
                onHoverTerritory={setHoveredPlayerId}
                onTogglePinTerritory={(pid) =>
                  setPinnedPlayerId((cur) => (cur === pid ? null : pid))
                }
                onOpenPortfolio={(pid) => setPortfolioPlayerId(pid)}
                onToggleAutoPlay={onToggleAutoPlay}
                onUseItem={onUseItem}
              />
            );
          })}
        </div>
      </aside>

      {/* =====================================================================
          CENTER STAGE (62% width, flex-1): Top Bar + 3D Perspective Board
          ===================================================================== */}
      <main className="flex-1 min-w-0 h-full flex flex-col relative z-10">
        {/* Sleek Top Control Strip with Luxury Daily Calendar Badge */}
        <header className="h-12 shrink-0 px-4 flex items-center justify-between border-b border-[#D4AF37]/15 bg-[#051410]/45 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="font-serif-hk font-black tracking-[0.16em] text-gold-metallic text-sm shrink-0">
              香港大亨
            </span>
            <span className="text-[#D4AF37]/30 shrink-0">|</span>
            {/* Luxury Calendar Badge: 第 X 週 · 星期X + Today's Event Pill */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A221B]/95 border border-[#D4AF37]/55 shadow-sm shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="font-serif-hk font-bold text-[11px] text-[#FCEBB6] tabular-nums">
                第 {roomState.weekNumber ?? 1} 週 · {schedule.dayLabel}
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-serif-hk font-bold ${
                  schedule.isAuctionDay
                    ? 'bg-[#D4AF37] text-[#14100A]'
                    : schedule.isStockOpen
                      ? 'bg-[#2E7D5B]/45 text-[#A7F3D0]'
                      : 'bg-white/10 text-[#F4EFE6]/70'
                }`}
              >
                {schedule.eventPill}
              </span>
            </div>
            <span className="hidden xl:inline-flex font-sans-ui tabular-nums text-[10px] px-2 py-0.5 rounded bg-[#0B221B] border border-[#D4AF37]/30 text-[#F4EFE6]/70 shrink-0">
              房號 {roomState.roomId}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {roomState.adminEnabled && (
              <button
                type="button"
                onClick={() => setAdminOpen((o) => !o)}
                title="管理員測試面板（快捷鍵 F9）"
                className={`h-8 px-2.5 rounded-full border text-[10.5px] font-sans-ui font-black flex items-center gap-1 transition-all cursor-pointer ${
                  adminOpen
                    ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                    : 'bg-[#0A221B]/90 border-[#D4AF37]/45 text-[#FCEBB6] hover:border-[#D4AF37]'
                }`}
              >
                <Wrench className="w-3 h-3" />
                <span>QA</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? '開啟音效' : '靜音'}
              className="w-8 h-8 rounded-full bg-[#0A221B]/90 border border-[#D4AF37]/40 text-[#FCEBB6] hover:border-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onRequestLeave}
              title="認輸並離開"
              className="h-8 px-2.5 rounded-full bg-[#0A221B]/90 border border-[#D4AF37]/40 text-[#F4EFE6]/80 hover:text-[#FECACA] hover:border-[#F87171]/65 flex items-center gap-1.5 transition-colors cursor-pointer text-[11px] font-serif-hk"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>
                {roomState.phase === 'GAME_OVER' || myPlayer?.isBankrupt ? '離開房間' : '認輸並離開'}
              </span>
            </button>
          </div>
        </header>

        {/* Dedicated Non-Overlapping Monday Collective Market Strip (Between Header and Map) */}
        {isMarketSessionActive && activeSalonModal !== 'stocks' && (
          <div className="shrink-0 px-4 py-1.5 bg-[#072119]/95 border-b border-[#D4AF37]/45 flex items-center justify-center gap-3 z-30">
            <span className="w-2 h-2 rounded-full bg-[#34D399] animate-ping shrink-0" />
            <span className="font-serif-hk font-bold text-xs text-[#FCEBB6] whitespace-nowrap">
              週一港股集體開市進行中
            </span>
            <button
              type="button"
              onClick={() => onOpenSalonModal('stocks')}
              className="px-3 py-0.5 rounded-full bg-[#D4AF37] text-[#14100A] font-serif-hk font-black text-xs hover:brightness-110 transition-all cursor-pointer"
            >
              返回交易所
            </button>
            {!isMeMarketReady && (
              <button
                type="button"
                onClick={onMarketReady}
                className="px-3 py-0.5 rounded-full bg-[#2E7D5B] text-[#F4EFE6] font-serif-hk font-bold text-xs hover:brightness-110 transition-all cursor-pointer"
              >
                直接準備
              </button>
            )}
          </div>
        )}

        {/* Warm Chandelier Spotlight + Flat 2D Board Tabletop */}
        <div className="flex-1 min-h-0 flex items-center justify-center relative overflow-hidden">

          <Board
            roomState={roomState}
            playerId={playerId}
            highlightedPlayerId={highlightedPlayerId}
            selectedTileGroup={selectedTileGroup}
            onClearPlayerHighlight={() => {
              setPinnedPlayerId(null);
              setHoveredPlayerId(null);
            }}
            focusTileRequest={focusTileRequest}
            onSelectTile={(tile) => {
              setLastClickedTileId(tile.id);
              if (roomState.adminEnabled && adminOpen && clickToTeleport) {
                onAdminCommand('TELEPORT', {
                  targetPlayerId: teleportTargetId || playerId || roomState.players[0]?.id,
                  tileId: tile.id,
                  triggerLanding: clickToTeleportLanding,
                });
              } else {
                onSelectTile(tile);
              }
            }}
            onRollDice={onRollDice}
            onChoosePath={onChoosePath}
            onPayBail={onPayBail}
            onBuyProperty={onBuyProperty}
            onSkipProperty={onSkipProperty}
            onConfirmCard={onConfirmCard}
            onBuildHouse={onBuildHouse}
            onSkipBuild={onSkipBuild}
            onRespondCardChoice={onRespondCardChoice}
            onPawnTap={onPawnTap}
            onDiceRattle={onDiceRattle}
          />
        </div>
      </main>

      {/* =====================================================================
          RIGHT SIDEBAR (20% width, min 260px): Market Ticker, Modules & Live Feed
          ===================================================================== */}
      <aside className="w-[20%] min-w-[260px] max-w-[340px] h-full glass-emerald border-y-0 border-r-0 border-l border-[#D4AF37]/30 flex flex-col p-3.5 z-20">
        {/* Top: Quick-Launch Phase 2 Modules */}
        <div className="pb-3 border-b border-[#D4AF37]/25">
          <div className="text-[9px] uppercase tracking-[0.26em] text-[#D4AF37]/80 font-semibold mb-2">
            <span className="text-[10px] text-[#D4AF37] font-bold tracking-wider">服務</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: 'stocks',
                  label: '港股市場',
                  icon: TrendingUp,
                  statusText: isMarketSessionActive
                    ? '集體開市中'
                    : schedule.isStockOpen
                      ? '開市中'
                      : '週末休市',
                  statusOpen: isMarketSessionActive || schedule.isStockOpen,
                },
                {
                  id: 'auction',
                  label: '拍賣廳',
                  icon: Gavel,
                  statusText: roomState.auction ? '進行中' : '週六開拍',
                  statusOpen: Boolean(roomState.auction),
                },
              ] as const
            ).map(({ id, label, icon: Icon, statusText, statusOpen }) => {
              const isSelected = activeSalonModal === id;
              const isLiveAuction = id === 'auction' && Boolean(roomState.auction);
              const isAuctionDisabled = id === 'auction' && !roomState.auction;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={isAuctionDisabled}
                  onClick={() => onOpenSalonModal(id)}
                  className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-serif-hk font-bold transition-all ${
                    isAuctionDisabled
                      ? 'bg-[#071A14]/50 text-[#F4EFE6]/45 border-[#D4AF37]/15 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FCEBB6] shadow-md cursor-pointer'
                        : isLiveAuction
                          ? 'bg-[#D4AF37]/20 text-[#FCEBB6] border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.28)] cursor-pointer'
                          : 'bg-[#071A14]/85 text-[#F4EFE6]/85 border-[#D4AF37]/30 hover:border-[#D4AF37]/75 hover:text-[#FCEBB6] cursor-pointer'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-[#14100A]' : 'text-[#D4AF37]'}`} />
                  <span>{label}</span>
                  <span
                    className={`text-[9.5px] font-sans-ui font-semibold px-2 py-[1px] rounded-full whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#14100A]/15 text-[#14100A]'
                        : statusOpen
                          ? 'bg-[#2E7D5B]/35 text-[#6EE7B7]'
                          : 'bg-white/5 text-[#F4EFE6]/45'
                    }`}
                  >
                    {statusText}
                  </span>

                  {isLiveAuction && (
                    <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FCEBB6] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D4AF37]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Middle: Compact Live 港股指數 Mini Ticker */}
        <div className="py-3 border-b border-[#D4AF37]/25">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-serif-hk font-bold text-[#FCEBB6] tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#D4AF37]" />
              即時報價
            </span>
            <button
              type="button"
              onClick={() => onOpenSalonModal('stocks')}
              className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer"
            >
              交易大堂
            </button>
          </div>
          <div className="space-y-1.5">
            {HK_STOCKS.map((def) => {
              const st = roomState.stocks?.[def.code];
              if (!st) return null;
              const { pct, isUp } = getStockPeriodChange(st);

              return (
                <button
                  key={def.code}
                  type="button"
                  onClick={() => onOpenSalonModal('stocks')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#061611]/85 border border-[#D4AF37]/15 hover:border-[#D4AF37]/45 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-sans-ui tabular-nums text-[10px] font-bold text-[#D4AF37]/85">
                      {st.code}
                    </span>
                    <span className="font-serif-hk text-xs text-[#F4EFE6]/90 truncate">{st.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-sans-ui tabular-nums">
                    <span className="text-xs font-bold text-[#F4EFE6]">{formatHKD(st.price)}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-semibold w-12 justify-end ${
                        isUp ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                      {isUp ? '+' : ''}
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom: Compact Public 股價快訊 (Stock Price Flash News ONLY) */}
        <div className="pt-3 flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-serif-hk font-bold text-[#FCEBB6] tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#D4AF37]" />
              股價快訊
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto luxury-scroll space-y-1.5 pr-1">
            {!roomState.stockFlashes || roomState.stockFlashes.length === 0 ? (
              <div className="text-center text-[11px] text-[#F4EFE6]/35 py-4">
                暫無快訊
              </div>
            ) : (
              roomState.stockFlashes.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-[#061611]/75 border border-[#D4AF37]/15 px-2.5 py-1.5 text-[11px] leading-snug"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${toneDot[entry.tone]}`} />
                    <div className={`min-w-0 flex-1 truncate font-sans-ui tabular-nums ${toneText[entry.tone]}`}>
                      {entry.headline}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </aside>

      {/* Player Property Portfolio Modal (Click X 地契 badge to open, upgrade & jump to station) */}
      <PlayerPortfolioModal
        player={portfolioPlayer}
        roomState={roomState}
        currentPlayerId={playerId}
        onBuildHouse={onBuildHouse}
        onJumpToTile={(tileId) => {
          setFocusTileRequest({ tileId, nonce: Date.now() });
        }}
        onClose={() => setPortfolioPlayerId(null)}
      />

      {/* Gated Admin / QA Testing Drawer (F9 or top-bar QA pill) */}
      {roomState.adminEnabled && (
        <AdminPanel
          open={adminOpen}
          roomState={roomState}
          currentPlayerId={playerId}
          lastClickedTileId={lastClickedTileId}
          clickToTeleport={clickToTeleport}
          clickToTeleportTriggerLanding={clickToTeleportLanding}
          onToggleClickToTeleport={setClickToTeleport}
          onToggleClickToTeleportLanding={setClickToTeleportLanding}
          teleportTargetPlayerId={teleportTargetId || playerId || roomState.players[0]?.id || ''}
          onSelectTeleportTarget={setTeleportTargetId}
          onExecute={onAdminCommand}
          onClose={() => setAdminOpen(false)}
        />
      )}
    </div>
  );
};
