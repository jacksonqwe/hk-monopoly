import {
  BOARD_TILES,
  COLOR_GROUP_NAMES,
  HK_CARDS,
  JAIL_BAIL,
  JAIL_TILE_ID,
  MTR_LINE_META,
  OBJECTIVE_SEPARATION_DISTANCE,
  PAWN_PRESETS,
  STARTING_CASH,
  START_TILE_ID,
  STAR_FIRST_SPAWN_DAY,
  STAR_MIN_PREV_DISTANCE,
  STAR_RESPAWN_COOLDOWN_DAYS,
  TARGET_BASE_REWARD,
  TARGET_DAILY_ROLLOVER,
  TARGET_MAX_REWARD,
  TARGET_MIN_BFS_DISTANCE,
  TARGET_STARS_TO_WIN,
  TURN_DURATION_MS,
  WEEKLY_SALARY,
  formatHKD,
  getFullGroupBaseRent,
  getPassingTollAmount,
  getPropertyRent,
  getPropertyResaleValue,
  getTileById,
  getWeeklyPropertyIncome,
  isRemoteStation,
  isValidDuelGameId,
  isValidMascotId,
  normalizeAccentColor,
  pickAvailableMascotCombo,
  resolveEdgeLineCode,
  resolvePlayerMascotId,
} from '../../shared/boardData';
import {
  ANTIQUE_APPRAISER_NOTES,
  ANTIQUE_CLUES,
  ANTIQUE_LOTS,
  ANTIQUE_TIER_CONFIG,
  ANTIQUE_TIER_LABELS,
  AUCTION_DURATION_MS,
  CASH_BANNER_DURATION_MS,
  CHANCE_RARE_WEIGHTS,
  DAY_NAMES_HK,
  DAY_TRANSITION_PAUSE_MS,
  HK_STOCKS,
  MARKET_NEWS_POOL,
  MARKET_SESSION_DURATION_MS,
  MONDAY_PAYOUT_DISPLAY_MS,
  SPECIAL_ITEMS,
  WEEKLY_DIVIDEND_RATE,
  buildCandle,
  createInitialStocks,
  getDayScheduleInfo,
  getNextTradingDayTarget,
} from '../../shared/phase2Data';
import { DuelController } from './duelController';
import {
  AdminActionType,
  AntiqueClue,
  AntiqueRevealPayload,
  AntiqueTier,
  AuctionItem,
  CardRevealPayload,
  CashBannerEvent,
  CashDeltaEvent,
  DuelGameId,
  HKCard,
  LandingFeedbackPayload,
  PawnEmblem,
  PlayerState,
  PropertyColorGroup,
  RoomState,
  SpecialItemType,
  ToastEvent,
} from '../../shared/types';

const BOT_NAMES = ['李嘉誠 AI', '包玉剛 AI', '何鴻燊 AI', '霍英東 AI'];
export const CHANCE_INSIDER_TIP_PROBABILITY = 0.12; // 12% chance to draw INSIDER_TIP from 機會 deck

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class GameRoom {
  public state: RoomState;
  private socketByPlayerId = new Map<string, string>();
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private phaseTimer: ReturnType<typeof setTimeout> | null = null;
  private autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
  private auctionTimer: ReturnType<typeof setTimeout> | null = null;
  private botAuctionTimer: ReturnType<typeof setTimeout> | null = null;
  private marketSessionTimer: ReturnType<typeof setTimeout> | null = null;
  private debtTimer: ReturnType<typeof setTimeout> | null = null;
  private dayTransitionTimer: ReturnType<typeof setTimeout> | null = null;
  private cashBannerTimer: ReturnType<typeof setTimeout> | null = null;
  public duelController: DuelController;
  private duelUsedThisTurn = false;
  private declinedOpponentIdsThisTurn = new Set<string>();
  private pendingDuelResume: {
    playerId: string;
    tileId: number;
    remainingSteps: number;
    dice: number;
    prevTileId: number | null;
    isFinalStep: boolean;
  } | null = null;
  private cashBannerByPlayer = new Map<string, CashBannerEvent>();
  private publicCashBanner: CashBannerEvent | null = null;
  private moveAccumulatedTolls = new Map<string, { amount: number; stations: string[] }>();
  private marketAiSettled = false;
  private lastWeeklyPayoutWeek = 1;
  private lobbyDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private nextMarketNewsTurn = 4;
  private pendingSurgeStockCode: string | null = null;
  private pendingSurgeTargetDay: number | null = null;
  private saturdayAuctionPool: number[] = [];
  // Strictly server-side secret for live antique blind-appraisal auctions (NEVER serialized into RoomState)
  private pendingAntiqueSecret: {
    auctionId: string;
    tier: AntiqueTier;
    trueValue: number;
    appraiserNote: string;
  } | null = null;
  private onBroadcast: (roomId: string, state: RoomState) => void;
  private onRoomEmpty?: (roomId: string) => void;

  constructor(
    roomId: string,
    hostPlayer: {
      id: string;
      name: string;
      emblem: PawnEmblem;
      mascotId?: unknown;
      accentColor?: unknown;
      socketId: string;
    },
    onBroadcast: (roomId: string, state: RoomState) => void,
    turnDurationMs: number = TURN_DURATION_MS,
    onRoomEmpty?: (roomId: string) => void
  ) {
    this.onBroadcast = onBroadcast;
    this.onRoomEmpty = onRoomEmpty;
    const preset = PAWN_PRESETS.find((p) => p.id === hostPlayer.emblem) ?? PAWN_PRESETS[0];
    const mascotCombo = pickAvailableMascotCombo([], {
      mascotId: hostPlayer.mascotId,
      accentColor: hostPlayer.accentColor ?? preset.color,
    });

    this.state = {
      roomId,
      hostId: hostPlayer.id,
      phase: 'LOBBY',
      players: [
        {
          id: hostPlayer.id,
          name: hostPlayer.name.trim() || '地產大亨 1',
          emblem: preset.id,
          color: mascotCombo.accentColor,
          mascotId: mascotCombo.mascotId,
          cash: STARTING_CASH,
          position: START_TILE_ID,
          lastTileId: null,
          stepsTowardSalary: 0,
          inJail: false,
          jailTurns: 0,
          isBankrupt: false,
          isBot: false,
          isAutoPlay: false,
          connected: true,
          seatIndex: 0,
          holdings: {},
          stars: 0,
          inventory: [],
          insiderTip: null,
        },
      ],
      properties: {},
      currentTurnIndex: 0,
      turnNumber: 0,
      lastDice: null,
      turnExpiresAt: null,
      turnDurationMs,
      pendingAction: null,
      pendingPathChoice: null,
      pendingDebt: null,
      upgradedThisLanding: false,
      winnerId: null,
      winReason: null,
      targetStarsToWin: TARGET_STARS_TO_WIN,
      lastMove: null,
      lastToast: null,
      recentDeltas: [],
      recentCardReveals: [],
      recentAntiqueReveals: [],
      lastLandingFeedback: null,
      adminEnabled: process.env.NODE_ENV !== 'production',
      forcedNextRoll: null,
      // Phase 2
      auction: null,
      lastAuctionOutcome: null,
      stocks: createInitialStocks(),
      lastMarketNews: null,
      stockFlashes: [],
      marketSession: null,
      // Daily Calendar
      dayNumber: 1,
      weekNumber: 1,
      dayOfWeek: 1,
      dayTransition: null,
      starStation: null,
      starRespawnDay: STAR_FIRST_SPAWN_DAY,
      lastStarTileId: null,
      targetStation: null,
      activeDuel: null,
    };

    this.duelController = new DuelController({
      getPlayer: (pid) => this.state.players.find((p) => p.id === pid),
      onBroadcast: () => this.broadcast(),
      onTransferCash: (winnerId, loserId, amount, tileId) => {
        const w = this.state.players.find((p) => p.id === winnerId);
        const l = this.state.players.find((p) => p.id === loserId);
        if (!w || !l || amount <= 0) return;
        this.applyCashDelta(loserId, -amount, `決鬥敗於 ${w.name}`, tileId);
        this.applyCashDelta(winnerId, amount, `決鬥勝 ${l.name}`, tileId);
      },
      onDuelConcluded: (reason, declinedOpponentId) => {
        if (reason === 'DECLINED' && declinedOpponentId) {
          this.declinedOpponentIdsThisTurn.add(declinedOpponentId);
        }
        if (reason === 'FINISHED') {
          this.duelUsedThisTurn = true;
        }
        const resume = this.pendingDuelResume;
        this.pendingDuelResume = null;
        if (!resume) return;
        const mover = this.state.players.find((p) => p.id === resume.playerId && !p.isBankrupt);
        if (!mover) {
          this.advanceToNextPlayer();
          return;
        }
        if (resume.remainingSteps > 0) {
          this.stepAlongGraph(
            mover,
            resume.remainingSteps,
            resume.dice,
            [],
            false,
            resume.prevTileId
          );
        } else {
          this.finishMoveSettlement(mover, resume.tileId, resume.dice);
        }
      },
    });

    this.state.starStation = null;
    this.state.starRespawnDay = STAR_FIRST_SPAWN_DAY;
    this.state.lastStarTileId = null;
    this.state.targetStation = this.pickNextTargetStation(undefined, false, undefined);

    this.socketByPlayerId.set(hostPlayer.id, hostPlayer.socketId);
  }

  public getPlayerIdBySocket(socketId: string): string | undefined {
    for (const [playerId, sId] of this.socketByPlayerId.entries()) {
      if (sId === socketId) return playerId;
    }
    return undefined;
  }

  public addPlayer(player: {
    id: string;
    name: string;
    emblem?: PawnEmblem;
    mascotId?: unknown;
    accentColor?: unknown;
    socketId: string;
  }): { ok: boolean; error?: string } {
    if (this.state.phase !== 'LOBBY') {
      return { ok: false, error: '遊戲經已開始，無法加入新玩家' };
    }
    if (this.state.players.length >= 4) {
      return { ok: false, error: '房間已滿（最多 4 位玩家）' };
    }

    const usedEmblems = new Set(this.state.players.map((p) => p.emblem));
    const chosenPreset =
      (player.emblem && !usedEmblems.has(player.emblem)
        ? PAWN_PRESETS.find((p) => p.id === player.emblem)
        : PAWN_PRESETS.find((p) => !usedEmblems.has(p.id))) ?? PAWN_PRESETS[this.state.players.length % 4];
    const mascotCombo = pickAvailableMascotCombo(this.state.players, {
      mascotId: player.mascotId,
      accentColor: player.accentColor,
    });

    const newPlayer: PlayerState = {
      id: player.id,
      name: player.name.trim() || `地產大亨 ${this.state.players.length + 1}`,
      emblem: chosenPreset.id,
      color: mascotCombo.accentColor,
      mascotId: mascotCombo.mascotId,
      cash: STARTING_CASH,
      position: START_TILE_ID,
      lastTileId: null,
      stepsTowardSalary: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isBot: false,
      isAutoPlay: false,
      connected: true,
      seatIndex: this.state.players.length,
      holdings: {},
      stars: 0,
      inventory: [],
      insiderTip: null,
    };

    this.state.players.push(newPlayer);
    this.socketByPlayerId.set(newPlayer.id, player.socketId);
    this.setToast(`${newPlayer.name} 加入房間`, 'gold');
    this.broadcast();
    return { ok: true };
  }

  public addBot(requesterId: string): { ok: boolean; error?: string } {
    if (requesterId !== this.state.hostId) {
      return { ok: false, error: '只有房主可以加入電腦對手' };
    }
    if (this.state.phase !== 'LOBBY') {
      return { ok: false, error: '遊戲經已開始' };
    }
    if (this.state.players.length >= 4) {
      return { ok: false, error: '房間已滿' };
    }

    const usedEmblems = new Set(this.state.players.map((p) => p.emblem));
    const preset = PAWN_PRESETS.find((p) => !usedEmblems.has(p.id)) ?? PAWN_PRESETS[0];
    const usedNames = new Set(this.state.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `香港AI ${this.state.players.length + 1}`;
    const mascotCombo = pickAvailableMascotCombo(this.state.players);

    const bot: PlayerState = {
      id: randomId('bot'),
      name: botName,
      emblem: preset.id,
      color: mascotCombo.accentColor,
      mascotId: mascotCombo.mascotId,
      cash: STARTING_CASH,
      position: START_TILE_ID,
      lastTileId: null,
      stepsTowardSalary: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isBot: true,
      isAutoPlay: true,
      connected: true,
      seatIndex: this.state.players.length,
      holdings: {},
      stars: 0,
      inventory: [],
      insiderTip: null,
    };

    this.state.players.push(bot);
    this.setToast(`加入 ${bot.name}`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public getSocketIdByPlayer(playerId: string): string | undefined {
    return this.socketByPlayerId.get(playerId);
  }

  public removeBot(requesterId: string, botId: string): { ok: boolean; error?: string } {
    return this.kickPlayer(requesterId, botId);
  }

  public kickPlayer(
    requesterId: string,
    targetId: string
  ): { ok: boolean; kickedSocketId?: string; error?: string } {
    if (requesterId !== this.state.hostId || this.state.phase !== 'LOBBY') {
      return { ok: false, error: '只有房主可在大廳移除玩家' };
    }
    if (targetId === requesterId) {
      return { ok: false, error: '無法移除自己' };
    }
    const idx = this.state.players.findIndex((p) => p.id === targetId);
    if (idx === -1) return { ok: false, error: '找不到該玩家' };

    const target = this.state.players[idx];
    const kickedSocketId = this.socketByPlayerId.get(targetId);
    this.clearLobbyDisconnectTimer(targetId);
    this.socketByPlayerId.delete(targetId);
    this.state.players.splice(idx, 1);
    this.state.players.forEach((p, i) => (p.seatIndex = i));
    this.setToast(`房主已將 ${target.name} 移出房間`, 'neutral');
    this.broadcast();
    return { ok: true, kickedSocketId };
  }

  public leaveRoom(playerId: string): { ok: boolean; roomDeleted?: boolean; error?: string } {
    const idx = this.state.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return { ok: false, error: '找不到玩家' };

    const player = this.state.players[idx];
    this.clearLobbyDisconnectTimer(playerId);
    this.socketByPlayerId.delete(playerId);

    // Case 1: Leaving while in LOBBY
    if (this.state.phase === 'LOBBY') {
      const deleted = this.removeLobbyPlayer(playerId, `${player.name} 已離開房間`);
      return { ok: true, roomDeleted: deleted };
    }

    // Case 2: Leaving after GAME_OVER
    if (this.state.phase === 'GAME_OVER') {
      player.connected = false;
      const anyHumanConnected = this.state.players.some((p) => !p.isBot && p.connected);
      if (!anyHumanConnected) {
        this.destroy();
        this.onRoomEmpty?.(this.state.roomId);
        return { ok: true, roomDeleted: true };
      }
      this.broadcast();
      return { ok: true };
    }

    // Case 3: Explicit forfeit & leave during active match (認輸並離開)
    if (player.isBankrupt) {
      player.connected = false;
      this.broadcast();
      return { ok: true };
    }

    const wasActiveTurn = this.getActivePlayer()?.id === playerId;
    player.isBankrupt = true;
    player.connected = false;
    player.isAutoPlay = false;
    player.cash = 0;
    player.holdings = {};

    // Liquidate / return all owned properties to the bank
    for (const [tileIdStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === playerId) {
        delete this.state.properties[Number(tileIdStr)];
      }
    }

    this.setToast(`${player.name} 認輸並離開遊戲，名下物業已歸還銀行`, 'crimson');

    // Check if only <= 1 solvent player remains -> immediate Game Over
    const alive = this.state.players.filter((p) => !p.isBankrupt);
    if (alive.length <= 1) {
      this.clearAllTimers();
      this.state.auction = null;
      this.state.pendingAction = null;
      this.state.phase = 'GAME_OVER';
      this.state.winnerId = alive[0]?.id ?? null;
      this.state.winReason = 'BANKRUPTCY';
      this.state.turnExpiresAt = null;
      if (alive[0]) {
        this.setToast(`恭喜 ${alive[0].name} 成為新一代香港大亨！`, 'gold');
      }
      this.broadcast();
      return { ok: true };
    }

    // Handle active auction cleanly if the forfeiting player was in it
    if (this.state.phase === 'AUCTION' && this.state.auction) {
      if (this.state.auction.highestBidderId === playerId) {
        // Clear their invalid winning bid so remaining players can bid or auction resolves cleanly
        this.state.auction.highestBidderId = null;
        this.state.auction.currentBid = this.state.auction.startingBid;
      }
      if (!this.state.auction.foldedPlayerIds.includes(playerId)) {
        this.state.auction.foldedPlayerIds.push(playerId);
      }
      const activeBidders = this.state.players.filter(
        (p) => !p.isBankrupt && !this.state.auction!.foldedPlayerIds.includes(p.id)
      );
      if (
        activeBidders.length === 0 ||
        (activeBidders.length === 1 && this.state.auction.highestBidderId === activeBidders[0].id)
      ) {
        this.resolveAuction();
        return { ok: true };
      }
      this.broadcast();
      return { ok: true };
    }

    // Handle active MARKET_SESSION cleanly if forfeiting player left
    if (this.state.phase === 'MARKET_SESSION' && this.state.marketSession?.active) {
      this.state.marketSession.readyPlayerIds = this.state.marketSession.readyPlayerIds.filter(
        (id) => id !== playerId
      );
      this.broadcast();
      this.checkMarketSessionReady();
      return { ok: true };
    }

    if (wasActiveTurn) {
      this.advanceToNextPlayer();
    } else {
      this.broadcast();
    }
    return { ok: true };
  }

  private removeLobbyPlayer(playerId: string, toastMessage: string): boolean {
    const idx = this.state.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return false;

    this.clearLobbyDisconnectTimer(playerId);
    this.socketByPlayerId.delete(playerId);
    this.state.players.splice(idx, 1);
    this.state.players.forEach((p, i) => (p.seatIndex = i));

    const remainingHumans = this.state.players.filter((p) => !p.isBot);
    if (remainingHumans.length === 0) {
      this.destroy();
      this.onRoomEmpty?.(this.state.roomId);
      return true;
    }

    if (this.state.hostId === playerId) {
      this.state.hostId = remainingHumans[0].id;
      this.setToast(`${toastMessage}，房主已移交予 ${remainingHumans[0].name}`, 'gold');
    } else {
      this.setToast(toastMessage, 'neutral');
    }

    this.broadcast();
    return false;
  }

  private clearLobbyDisconnectTimer(playerId: string): void {
    const t = this.lobbyDisconnectTimers.get(playerId);
    if (t) {
      clearTimeout(t);
      this.lobbyDisconnectTimers.delete(playerId);
    }
  }

  public selectEmblem(playerId: string, emblem: PawnEmblem): void {
    if (this.state.phase !== 'LOBBY') return;
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    const taken = this.state.players.some((p) => p.id !== playerId && p.emblem === emblem);
    if (taken) return;
    const preset = PAWN_PRESETS.find((p) => p.id === emblem);
    if (!preset) return;
    player.emblem = preset.id;
    this.broadcast();
  }

  public selectMascot(
    requesterId: string,
    options: { targetPlayerId?: string; mascotId?: unknown; accentColor?: unknown }
  ): { ok: boolean; error?: string } {
    if (this.state.phase !== 'LOBBY') {
      return { ok: false, error: '遊戲已開始，無法更改外觀' };
    }
    const targetId =
      typeof options.targetPlayerId === 'string' && options.targetPlayerId.trim().length > 0
        ? options.targetPlayerId.trim()
        : requesterId;
    const target = this.state.players.find((p) => p.id === targetId);
    if (!target) {
      return { ok: false, error: '找不到玩家' };
    }
    if (target.id !== requesterId) {
      if (requesterId !== this.state.hostId || !target.isBot) {
        return { ok: false, error: '無權修改其他玩家外觀' };
      }
    }

    let changed = false;

    if (options.mascotId !== undefined) {
      if (!isValidMascotId(options.mascotId)) {
        return { ok: false, error: '無效大亨外觀' };
      }
      target.mascotId = options.mascotId;
      changed = true;
    }

    if (options.accentColor !== undefined) {
      const normalized = normalizeAccentColor(options.accentColor);
      if (!normalized) {
        return { ok: false, error: '無效配色' };
      }
      const takenByOther = this.state.players.some(
        (p) => p.id !== target.id && normalizeAccentColor(p.color) === normalized
      );
      if (takenByOther) {
        return { ok: false, error: '此配色已被其他玩家選用' };
      }
      target.color = normalized;
      changed = true;
    }

    if (changed) {
      this.broadcast();
    }
    return { ok: true };
  }

  public hasValidSession(playerId: string): boolean {
    if (this.state.phase === 'GAME_OVER') return false;
    const player = this.state.players.find((p) => p.id === playerId && !p.isBot);
    if (!player || player.isBankrupt) return false;
    return true;
  }

  public reconnectPlayer(playerId: string, socketId: string): boolean {
    if (!this.hasValidSession(playerId)) return false;
    const player = this.state.players.find((p) => p.id === playerId && !p.isBot);
    if (!player) return false;
    this.clearLobbyDisconnectTimer(playerId);
    this.socketByPlayerId.set(playerId, socketId);
    player.connected = true;
    this.setToast(`${player.name} 重新連線`, 'emerald');
    this.broadcast();
    return true;
  }

  public handleDisconnect(socketId: string): void {
    const playerId = this.getPlayerIdBySocket(socketId);
    if (!playerId) return;
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    player.connected = false;

    // In LOBBY: 10-second grace period for accidental refresh, then auto-remove
    if (this.state.phase === 'LOBBY') {
      this.setToast(`${player.name} 暫時斷線，10 秒後將自動移出大廳`, 'neutral');
      this.broadcast();
      this.clearLobbyDisconnectTimer(playerId);
      const timer = setTimeout(() => {
        this.lobbyDisconnectTimers.delete(playerId);
        const current = this.state.players.find((p) => p.id === playerId);
        if (this.state.phase === 'LOBBY' && current && !current.connected) {
          this.removeLobbyPlayer(playerId, `${current.name} 斷線逾時，已自動移出大廳`);
        }
      }, 10000);
      this.lobbyDisconnectTimers.set(playerId, timer);
      return;
    }

    if (this.state.phase === 'GAME_OVER' || player.isBankrupt) {
      this.broadcast();
      return;
    }

    // In PLAYING: keep seat for reconnection and enable Auto-Play
    player.isAutoPlay = true;
    this.setToast(`${player.name} 已離線，自動啟用托管模式`, 'neutral');
    this.broadcast();

    if (this.state.phase === 'MARKET_SESSION') {
      this.broadcast();
      this.checkMarketSessionReady();
      return;
    }

    if (this.state.phase === 'AUCTION') {
      this.scheduleBotAuctionDecisions();
      return;
    }

    const active = this.getActivePlayer();
    if (active && active.id === player.id) {
      this.scheduleAutoActionIfNeeded();
    }
  }

  public toggleAutoPlay(playerId: string, enabled?: boolean): void {
    const player = this.state.players.find((p) => p.id === playerId && !p.isBot);
    if (!player) return;
    player.isAutoPlay = enabled !== undefined ? enabled : !player.isAutoPlay;
    this.setToast(
      player.isAutoPlay ? `${player.name} 開啟自動托管` : `${player.name} 取消自動托管`,
      'neutral'
    );
    this.broadcast();

    if (this.state.phase === 'MARKET_SESSION' && player.isAutoPlay) {
      this.checkMarketSessionReady();
      return;
    }

    if (this.state.phase === 'AUCTION' && player.isAutoPlay) {
      this.scheduleBotAuctionDecisions();
      return;
    }

    const active = this.getActivePlayer();
    if (active && active.id === player.id && player.isAutoPlay) {
      this.scheduleAutoActionIfNeeded();
    } else if (active && active.id === player.id && !player.isAutoPlay) {
      if (this.autoPlayTimer) {
        clearTimeout(this.autoPlayTimer);
        this.autoPlayTimer = null;
      }
    }
  }

  public startGame(requesterId: string): { ok: boolean; error?: string } {
    if (requesterId !== this.state.hostId) {
      return { ok: false, error: '只有房主可以開始遊戲' };
    }
    if (this.state.phase !== 'LOBBY') {
      return { ok: false, error: '遊戲經已開始' };
    }
    if (this.state.players.length < 2) {
      return { ok: false, error: '最少需要 2 位玩家（可先加入 AI 對手）' };
    }

    this.state.currentTurnIndex = 0;
    this.state.turnNumber = 1;
    this.state.properties = {};
    this.state.lastDice = null;
    this.state.winnerId = null;
    this.state.winReason = null;
    this.state.targetStarsToWin = TARGET_STARS_TO_WIN;
    this.state.lastMove = null;
    this.state.recentDeltas = [];
    this.state.recentCardReveals = [];
    this.state.lastLandingFeedback = null;
    this.state.forcedNextRoll = null;
    this.state.auction = null;
    this.state.lastAuctionOutcome = null;
    this.state.stocks = createInitialStocks();
    this.state.lastMarketNews = null;
    this.state.marketSession = null;
    this.state.upgradedThisLanding = false;
    this.duelController.reset();
    this.pendingDuelResume = null;
    this.duelUsedThisTurn = false;
    this.declinedOpponentIdsThisTurn.clear();
    this.duelController.qaAiOverride = 'AUTO';
    this.state.dayNumber = 1;
    this.state.weekNumber = 1;
    this.state.dayOfWeek = 1;
    this.state.starStation = null;
    this.state.starRespawnDay = STAR_FIRST_SPAWN_DAY;
    this.state.lastStarTileId = null;
    this.state.targetStation = this.pickNextTargetStation(undefined, false, undefined);
    this.lastWeeklyPayoutWeek = 1;
    this.pendingSurgeStockCode = null;
    this.pendingSurgeTargetDay = null;
    this.saturdayAuctionPool = [];
    this.nextMarketNewsTurn = 4 + Math.floor(Math.random() * 3);
    for (const p of this.state.players) {
      p.position = START_TILE_ID;
      p.lastTileId = null;
      p.stepsTowardSalary = 0;
      p.holdings = {};
      p.stars = 0;
      p.inventory = [];
      p.insiderTip = null;
    }

    // Week 1 Monday starts with the Collective Market Open Phase
    this.startMarketSession();
    return { ok: true };
  }

  public getActivePlayer(): PlayerState | undefined {
    return this.state.players[this.state.currentTurnIndex];
  }

  private clearAllTimers(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
    if (this.auctionTimer) {
      clearTimeout(this.auctionTimer);
      this.auctionTimer = null;
    }
    if (this.botAuctionTimer) {
      clearTimeout(this.botAuctionTimer);
      this.botAuctionTimer = null;
    }
    if (this.marketSessionTimer) {
      clearTimeout(this.marketSessionTimer);
      this.marketSessionTimer = null;
    }
  }

  private armTurnTimer(customMs?: number): void {
    if (this.turnTimer) clearTimeout(this.turnTimer);
    const ms = customMs ?? this.state.turnDurationMs;
    this.state.turnExpiresAt = Date.now() + ms;
    this.turnTimer = setTimeout(() => {
      this.handleTimerExpired();
    }, ms);
  }

  private scheduleAutoActionIfNeeded(): void {
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
    const active = this.getActivePlayer();
    if (!active) return;
    if (
      this.state.phase !== 'WAITING_ROLL' &&
      this.state.phase !== 'CHOOSING_PATH' &&
      this.state.phase !== 'ACTION_REQUIRED' &&
      this.state.phase !== 'END_TURN'
    ) {
      return;
    }
    if (active.isBot || active.isAutoPlay || !active.connected) {
      const isCardReveal =
        this.state.phase === 'ACTION_REQUIRED' &&
        this.state.pendingAction?.type === 'CARD_REVEAL';
      const delay = isCardReveal
        ? 4200
        : this.state.phase === 'CHOOSING_PATH'
          ? 1100
          : active.isBot
            ? 1300
            : 1150;
      this.autoPlayTimer = setTimeout(() => {
        this.performAutoAction(active, false);
      }, delay);
    }
  }

  private handleTimerExpired(): void {
    const active = this.getActivePlayer();
    if (!active || this.state.phase === 'GAME_OVER' || this.state.phase === 'LOBBY' || this.state.phase === 'AUCTION') {
      return;
    }
    this.setToast(`${active.name} 逾時，系統自動代為操作`, 'neutral');
    this.performAutoAction(active, true);
  }

  private performAutoAction(player: PlayerState, isTimeout: boolean): void {
    const active = this.getActivePlayer();
    if (!active || active.id !== player.id) return;

    if (this.state.phase === 'WAITING_ROLL') {
      if (player.inJail && player.cash >= JAIL_BAIL * 3 && player.isBot) {
        this.payBail(player.id);
      } else {
        this.rollDice(player.id);
      }
      return;
    }

    if (this.state.phase === 'CHOOSING_PATH' && this.state.pendingPathChoice) {
      const chosen = this.pickSmartBranch(
        player,
        this.state.pendingPathChoice.options,
        this.state.pendingPathChoice.remainingSteps
      );
      this.choosePath(player.id, chosen);
      return;
    }

    if (this.state.phase === 'ACTION_REQUIRED' && this.state.pendingAction) {
      const action = this.state.pendingAction;
      if (action.type === 'BUY_PROPERTY') {
        const price = action.price ?? 0;
        if (player.isBot && !isTimeout && player.cash > price * 3 && action.canAfford) {
          this.buyProperty(player.id);
        } else {
          // Phase 2: declining or timing out on purchase triggers Live Auction!
          this.skipProperty(player.id);
        }
        return;
      }
      if (action.type === 'CARD_REVEAL') {
        this.confirmCard(player.id);
        return;
      }
      if (action.type === 'RENT_SHIELD_CHOICE') {
        const rent = action.price ?? 0;
        const shouldUse = rent >= 800 || rent > player.cash * 0.25;
        this.respondCardChoice(player.id, shouldUse);
        return;
      }
      if (action.type === 'TAX_WAIVER_CHOICE') {
        const tax = action.price ?? 1000;
        const shouldUse = player.cash < 5000 || tax >= 1000;
        this.respondCardChoice(player.id, shouldUse);
        return;
      }
      if (action.type === 'SUPPLY_CHOICE') {
        // AI draws a Chance card if cash is comfortable, otherwise takes $400
        this.respondCardChoice(player.id, player.cash >= 3000);
        return;
      }
      if (action.type === 'BUILD_OR_END') {
        const cost = action.price ?? 0;
        if (player.isBot && !isTimeout && action.tileId !== undefined) {
          if (action.hasFreeBuildVoucher && (cost >= 1000 || player.cash < cost * 2.5)) {
            this.respondCardChoice(player.id, true);
            return;
          }
          if (action.canAfford && player.cash >= cost * 2.5) {
            this.buildHouse(player.id, action.tileId);
            return;
          }
        }
        this.skipBuild(player.id);
        return;
      }
    }

    if (this.state.phase === 'END_TURN') {
      this.endTurn(player.id);
    }
  }

  private enterWaitingRoll(): void {
    this.clearAllTimers();
    this.state.phase = 'WAITING_ROLL';
    this.state.pendingAction = null;
    this.state.pendingPathChoice = null;
    this.state.upgradedThisLanding = false;
    this.armTurnTimer();
    this.broadcast();
    this.scheduleAutoActionIfNeeded();
  }

  private computeBfsDistances(startTileId: number): Map<number, number> {
    const dist = new Map<number, number>();
    dist.set(startTileId, 0);
    const queue: number[] = [startTileId];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const d = dist.get(cur) ?? 0;
      const tile = getTileById(cur);
      if (!tile) continue;
      for (const nxt of tile.neighbors) {
        if (!dist.has(nxt)) {
          dist.set(nxt, d + 1);
          queue.push(nxt);
        }
      }
    }
    return dist;
  }

  private pickFromDistFiltered<T extends { id: number; zone: string }>(
    candidates: T[],
    excludeTileId?: number,
    avoidOtherTileId?: number,
    minPrevDist: number = STAR_MIN_PREV_DISTANCE,
    minOtherDist: number = OBJECTIVE_SEPARATION_DISTANCE
  ): T | null {
    if (candidates.length === 0) return null;
    const prevDistMap = excludeTileId !== undefined ? this.computeBfsDistances(excludeTileId) : null;
    const otherDistMap = avoidOtherTileId !== undefined ? this.computeBfsDistances(avoidOtherTileId) : null;
    const prevZone = excludeTileId !== undefined ? getTileById(excludeTileId)?.zone : undefined;

    const okOther = (t: T) =>
      !otherDistMap || (otherDistMap.get(t.id) ?? 99) >= minOtherDist;
    const okPrev = (t: T, minD: number) =>
      !prevDistMap || (prevDistMap.get(t.id) ?? 99) >= minD;

    const buckets: T[][] = [
      // 1. Different region + full prev distance + full objective separation
      candidates.filter((t) => (!prevZone || t.zone !== prevZone) && okPrev(t, minPrevDist) && okOther(t)),
      // 2. Full prev distance + full objective separation
      candidates.filter((t) => okPrev(t, minPrevDist) && okOther(t)),
      // 3. Relaxed prev distance (>= 6) + full objective separation
      candidates.filter((t) => okPrev(t, 6) && okOther(t)),
      // 4. Objective separation only
      candidates.filter((t) => okOther(t)),
      // 5. Fallback to any candidate in tier
      candidates,
    ];

    for (const bucket of buckets) {
      if (bucket.length > 0) {
        return bucket[Math.floor(Math.random() * bucket.length)];
      }
    }
    return null;
  }

  private checkAndSpawnStarForDay(): string | undefined {
    if (
      !this.state.starStation &&
      this.state.starRespawnDay != null &&
      this.state.dayNumber >= this.state.starRespawnDay
    ) {
      const nextStar = this.pickNextStarStation(
        this.state.lastStarTileId ?? undefined,
        this.state.targetStation?.tileId
      );
      this.state.starStation = nextStar;
      this.state.starRespawnDay = null;
      const starTile = getTileById(nextStar.tileId);
      return starTile ? `星星登場 · ${starTile.name}` : '星星登場';
    }
    return undefined;
  }

  public pickNextStarStation(
    excludeTileId?: number,
    avoidOtherTileId?: number
  ): { tileId: number } {
    const hardEligible = BOARD_TILES.filter(
      (t) =>
        t.id !== START_TILE_ID &&
        t.type !== 'jail' &&
        t.type !== 'goToJail' &&
        t.type !== 'tax' &&
        t.id !== excludeTileId &&
        t.id !== avoidOtherTileId
    );
    const eligible =
      hardEligible.length > 0
        ? hardEligible
        : BOARD_TILES.filter((t) => t.id !== START_TILE_ID && t.id !== excludeTileId);

    // Fairness Tier 1: Unowned property/utility OR non-ownable public/event station
    const tier1 = eligible.filter((t) => {
      const isOwnable = t.type === 'property' || t.type === 'utility' || t.type === 'mtr';
      if (!isOwnable) return true;
      return !this.state.properties[t.id];
    });

    // Fairness Tier 2: Owned Lv.0 (no houses) property NOT part of a completed monopoly
    const tier2 = eligible.filter((t) => {
      const prop = this.state.properties[t.id];
      if (!prop || t.type !== 'property') return false;
      if (prop.houses > 0) return false;
      const isMono = Boolean(t.colorGroup && this.ownsColorGroup(prop.ownerId, t.colorGroup));
      return !isMono;
    });

    // Fairness Tier 3: Owned Lv.1-Lv.2 non-monopoly property
    const tier3 = eligible.filter((t) => {
      const prop = this.state.properties[t.id];
      if (!prop || t.type !== 'property') return false;
      if (prop.houses < 1 || prop.houses > 2) return false;
      const isMono = Boolean(t.colorGroup && this.ownsColorGroup(prop.ownerId, t.colorGroup));
      return !isMono;
    });

    for (const tier of [tier1, tier2, tier3]) {
      const picked = this.pickFromDistFiltered(
        tier,
        excludeTileId,
        avoidOtherTileId,
        STAR_MIN_PREV_DISTANCE,
        OBJECTIVE_SEPARATION_DISTANCE
      );
      if (picked) return { tileId: picked.id };
    }

    // Fairness Tier 4 (Ultimate late-game fallback): lowest current rent
    const scored = eligible.map((t) => ({
      tile: t,
      rent: this.state.properties[t.id] ? this.calculateRent(t.id, 7) : 0,
    }));
    const minRent = Math.min(...scored.map((s) => s.rent));
    const lowestTier = scored.filter((s) => s.rent === minRent).map((s) => s.tile);
    const fallback =
      this.pickFromDistFiltered(
        lowestTier,
        excludeTileId,
        avoidOtherTileId,
        STAR_MIN_PREV_DISTANCE,
        OBJECTIVE_SEPARATION_DISTANCE
      ) ?? eligible[0];
    return { tileId: fallback.id };
  }

  public pickNextTargetStation(
    excludeTileId?: number,
    claimedToday: boolean = false,
    avoidOtherTileId?: number
  ): {
    tileId: number;
    reward: number;
    unclaimedDays: number;
    claimedToday: boolean;
  } {
    const baseCandidates = BOARD_TILES.filter(
      (t) =>
        isRemoteStation(t) &&
        t.id !== START_TILE_ID &&
        t.type !== 'jail' &&
        t.type !== 'goToJail' &&
        t.id !== excludeTileId &&
        t.id !== avoidOtherTileId
    );
    const allEligible = BOARD_TILES.filter(
      (t) =>
        t.id !== START_TILE_ID &&
        t.type !== 'jail' &&
        t.type !== 'goToJail' &&
        t.id !== excludeTileId &&
        t.id !== avoidOtherTileId
    );
    const pool = baseCandidates.length > 0 ? baseCandidates : allEligible;
    const chosen =
      this.pickFromDistFiltered(
        pool,
        excludeTileId,
        avoidOtherTileId,
        TARGET_MIN_BFS_DISTANCE,
        OBJECTIVE_SEPARATION_DISTANCE
      ) ??
      this.pickFromDistFiltered(
        allEligible,
        excludeTileId,
        avoidOtherTileId,
        6,
        OBJECTIVE_SEPARATION_DISTANCE
      ) ??
      allEligible[0];

    return {
      tileId: chosen.id,
      reward: TARGET_BASE_REWARD,
      unclaimedDays: 0,
      claimedToday,
    };
  }

  private rolloverTargetStationForDays(daysAdvanced: number): string | undefined {
    const target = this.state.targetStation;
    if (!target || daysAdvanced <= 0) return undefined;

    const prevReward = target.reward;
    let remainingDays = daysAdvanced;

    // First day boundary: if someone already claimed a bounty during the finishing day,
    // reset claimedToday cleanly without prematurely bumping the freshly assigned target.
    if (target.claimedToday) {
      target.claimedToday = false;
      remainingDays -= 1;
    }

    if (remainingDays > 0) {
      target.unclaimedDays = (target.unclaimedDays ?? 0) + remainingDays;
      target.reward = Math.min(
        TARGET_MAX_REWARD,
        target.reward + remainingDays * TARGET_DAILY_ROLLOVER
      );
    }

    if (target.reward > prevReward) {
      const tName = getTileById(target.tileId)?.name ?? '目標站';
      return target.reward >= TARGET_MAX_REWARD
        ? `目標賞金滿額 · ${tName} ${formatHKD(target.reward)}`
        : `目標賞金加碼 · ${tName} ${formatHKD(target.reward)}`;
    }
    return undefined;
  }

  public computeMondayPropertyIncome(player: PlayerState): number {
    // Jail Revenue Freeze: jailed players earn $0 passive property income on Monday
    if (player.inJail) return 0;
    let total = 0;
    for (const prop of Object.values(this.state.properties)) {
      if (prop.ownerId !== player.id) continue;
      const tile = getTileById(prop.tileId);
      if (!tile || !tile.price) continue;
      total += getWeeklyPropertyIncome(tile, prop.houses);
    }
    return total;
  }

  private runWeeklyMondayPayout(): Array<{
    playerId: string;
    week: number;
    salary: number;
    propertyIncome: number;
    dividend: number;
    total: number;
    inJailFrozen: boolean;
  }> {
    // Only pay starting Week 2 Monday, guarded against double-payout for the same week
    if (
      this.state.dayOfWeek !== 1 ||
      this.state.weekNumber < 2 ||
      this.lastWeeklyPayoutWeek >= this.state.weekNumber
    ) {
      return [];
    }

    this.lastWeeklyPayoutWeek = this.state.weekNumber;
    const dividendPct = Math.round(WEEKLY_DIVIDEND_RATE * 100);
    const payouts: Array<{
      playerId: string;
      week: number;
      salary: number;
      propertyIncome: number;
      dividend: number;
      total: number;
      inJailFrozen: boolean;
    }> = [];

    for (const p of this.state.players) {
      if (p.isBankrupt) continue;
      this.applyCashDelta(p.id, WEEKLY_SALARY, '週一週薪', START_TILE_ID);

      // Passive property rental yield (8% urban/mid, 12% remote + $50/house)
      const propertyIncome = this.computeMondayPropertyIncome(p);
      if (propertyIncome > 0) {
        this.applyCashDelta(p.id, propertyIncome, '週一物業收息', START_TILE_ID);
      }

      // Long holdings ONLY (shortPositions never receive dividends)
      const portfolioValue = this.getPortfolioValue(p);
      const dividend = portfolioValue > 0 ? Math.round(portfolioValue * WEEKLY_DIVIDEND_RATE) : 0;
      if (dividend > 0) {
        this.applyCashDelta(p.id, dividend, `週一股息 ${dividendPct}%`, START_TILE_ID);
      }
      const total = WEEKLY_SALARY + propertyIncome + dividend;
      if (total > 0) {
        payouts.push({
          playerId: p.id,
          week: this.state.weekNumber,
          salary: WEEKLY_SALARY,
          propertyIncome,
          dividend,
          total,
          inJailFrozen: Boolean(p.inJail),
        });
      }
    }

    return payouts;
  }

  private clearCashBanners(): void {
    if (this.cashBannerTimer) {
      clearTimeout(this.cashBannerTimer);
      this.cashBannerTimer = null;
    }
    this.cashBannerByPlayer.clear();
    this.publicCashBanner = null;
  }

  private showMondayPayoutBanners(
    payouts: Array<{
      playerId: string;
      week: number;
      salary: number;
      propertyIncome: number;
      dividend: number;
      total: number;
      inJailFrozen?: boolean;
    }>,
    onComplete: () => void,
    starSpawnNote?: string
  ): void {
    this.clearCashBanners();
    if (payouts.length === 0) {
      onComplete();
      return;
    }
    const now = Date.now();
    const endsAt = now + MONDAY_PAYOUT_DISPLAY_MS;
    // STRICTLY per-socket private: NEVER set publicCashBanner for monday_payout
    for (const entry of payouts) {
      this.cashBannerByPlayer.set(entry.playerId, {
        id: randomId('cb'),
        kind: 'monday_payout',
        week: entry.week,
        salary: entry.salary,
        propertyIncome: entry.propertyIncome,
        dividend: entry.dividend,
        total: entry.total,
        inJailFrozen: entry.inJailFrozen,
        starSpawnNote,
        startedAt: now,
        endsAt,
      });
    }
    // Open Monday Market Session immediately while keeping the private 7s payout card visible
    try {
      onComplete();
    } catch {
      this.enterWaitingRoll();
    }
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      this.broadcast();
    }, MONDAY_PAYOUT_DISPLAY_MS);
  }

  private showBountyClaimedBanner(player: PlayerState, stationName: string, amount: number): void {
    this.clearCashBanners();
    const now = Date.now();
    const endsAt = now + CASH_BANNER_DURATION_MS;
    this.publicCashBanner = {
      id: randomId('cb'),
      kind: 'bounty_claimed',
      stationName,
      playerName: player.name,
      amount,
      startedAt: now,
      endsAt,
    };
    this.broadcast();
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      this.broadcast();
    }, CASH_BANNER_DURATION_MS);
  }

  private showStarClaimedBanner(
    player: PlayerState,
    stationName: string,
    starsAwarded: number,
    totalStars: number
  ): void {
    this.clearCashBanners();
    const now = Date.now();
    const endsAt = now + CASH_BANNER_DURATION_MS;
    this.publicCashBanner = {
      id: randomId('cb'),
      kind: 'star_claimed',
      stationName,
      playerName: player.name,
      starsAwarded,
      totalStars,
      startedAt: now,
      endsAt,
    };
    this.broadcast();
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      this.broadcast();
    }, CASH_BANNER_DURATION_MS);
  }

  private showRentCashBanner(
    payer: PlayerState,
    landlord: PlayerState | null,
    stationName: string,
    amount: number,
    onComplete?: () => void
  ): void {
    if (amount <= 0) {
      onComplete?.();
      return;
    }
    this.clearCashBanners();
    const now = Date.now();
    const endsAt = now + CASH_BANNER_DURATION_MS;
    const landlordName = landlord?.name ?? '業主';
    this.cashBannerByPlayer.set(payer.id, {
      id: randomId('cb'),
      kind: 'rent_paid',
      stationName,
      counterpartyName: landlordName,
      amount,
      startedAt: now,
      endsAt,
    });
    if (landlord) {
      this.cashBannerByPlayer.set(landlord.id, {
        id: randomId('cb'),
        kind: 'rent_received',
        stationName,
        counterpartyName: payer.name,
        amount,
        startedAt: now,
        endsAt,
      });
    }
    this.publicCashBanner = {
      id: randomId('cb'),
      kind: 'rent_spectator',
      stationName,
      payerName: payer.name,
      landlordName,
      amount,
      startedAt: now,
      endsAt,
    };
    this.broadcast();
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      try {
        if (onComplete) onComplete();
        else this.broadcast();
      } catch {
        this.enterWaitingRoll();
      }
    }, CASH_BANNER_DURATION_MS);
  }

  private showRentOwnerJailedBanner(
    payer: PlayerState,
    landlord: PlayerState,
    stationName: string,
    onComplete?: () => void
  ): void {
    this.clearCashBanners();
    const now = Date.now();
    const endsAt = now + CASH_BANNER_DURATION_MS;
    this.cashBannerByPlayer.set(payer.id, {
      id: randomId('cb'),
      kind: 'rent_owner_jailed',
      stationName,
      payerName: payer.name,
      landlordName: landlord.name,
      role: 'payer',
      startedAt: now,
      endsAt,
    });
    this.cashBannerByPlayer.set(landlord.id, {
      id: randomId('cb'),
      kind: 'rent_owner_jailed',
      stationName,
      payerName: payer.name,
      landlordName: landlord.name,
      role: 'landlord',
      startedAt: now,
      endsAt,
    });
    this.publicCashBanner = {
      id: randomId('cb'),
      kind: 'rent_owner_jailed',
      stationName,
      payerName: payer.name,
      landlordName: landlord.name,
      role: 'spectator',
      startedAt: now,
      endsAt,
    };
    this.broadcast();
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      try {
        if (onComplete) onComplete();
        else this.broadcast();
      } catch {
        this.enterWaitingRoll();
      }
    }, CASH_BANNER_DURATION_MS);
  }

  private showRentWaivedBanner(
    payer: PlayerState,
    landlord: PlayerState | null,
    stationName: string,
    onComplete?: () => void
  ): void {
    this.clearCashBanners();
    const now = Date.now();
    const endsAt = now + CASH_BANNER_DURATION_MS;
    const landlordName = landlord?.name ?? '業主';
    this.cashBannerByPlayer.set(payer.id, {
      id: randomId('cb'),
      kind: 'rent_waived',
      stationName,
      payerName: payer.name,
      landlordName,
      role: 'payer',
      startedAt: now,
      endsAt,
    });
    if (landlord) {
      this.cashBannerByPlayer.set(landlord.id, {
        id: randomId('cb'),
        kind: 'rent_waived',
        stationName,
        payerName: payer.name,
        landlordName,
        role: 'landlord',
        startedAt: now,
        endsAt,
      });
    }
    this.publicCashBanner = {
      id: randomId('cb'),
      kind: 'rent_waived',
      stationName,
      payerName: payer.name,
      landlordName,
      role: 'spectator',
      startedAt: now,
      endsAt,
    };
    this.broadcast();
    this.cashBannerTimer = setTimeout(() => {
      this.clearCashBanners();
      try {
        if (onComplete) onComplete();
        else this.broadcast();
      } catch {
        this.enterWaitingRoll();
      }
    }, CASH_BANNER_DURATION_MS);
  }

  private getPortfolioValue(player: PlayerState): number {
    let total = 0;
    for (const [code, holding] of Object.entries(player.holdings)) {
      const stock = this.state.stocks[code];
      if (stock && holding.shares > 0) {
        total += stock.price * holding.shares;
      }
    }
    return total;
  }

  public payBail(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'WAITING_ROLL') {
      return { ok: false, error: '目前並非你的回合' };
    }
    if (!active.inJail) {
      return { ok: false, error: '你不在赤柱監獄中' };
    }
    if (active.cash < JAIL_BAIL) {
      return { ok: false, error: '現金不足以繳付保釋金' };
    }

    this.applyCashDelta(active.id, -JAIL_BAIL, '保釋金', JAIL_TILE_ID);
    active.inJail = false;
    active.jailTurns = 0;
    this.setToast(`${active.name} 繳付 ${formatHKD(JAIL_BAIL)} 保釋出獄，請擲骰！`, 'gold');
    this.armTurnTimer();
    this.broadcast();
    this.scheduleAutoActionIfNeeded();
    return { ok: true };
  }

  public rollDice(playerId: string): { ok: boolean; error?: string } {
    if (this.isDayTransitionActive() || this.state.pendingDebt) {
      return { ok: false, error: '請稍候' };
    }
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'WAITING_ROLL') {
      return { ok: false, error: '目前無法擲骰' };
    }

    this.clearAllTimers();
    this.state.upgradedThisLanding = false;

    let roll =
      this.state.forcedNextRoll && this.state.forcedNextRoll >= 1 && this.state.forcedNextRoll <= 12
        ? this.state.forcedNextRoll
        : Math.floor(Math.random() * 6) + 1 + (Math.floor(Math.random() * 6) + 1);
    this.state.forcedNextRoll = null;
    if (active.maxNextRoll && active.maxNextRoll > 0) {
      roll = Math.min(roll, active.maxNextRoll);
      active.maxNextRoll = undefined;
    }
    this.state.lastDice = roll;
    this.moveAccumulatedTolls.clear();

    if (active.inJail) {
      if (roll >= 10) {
        active.inJail = false;
        active.jailTurns = 0;
      } else {
        active.jailTurns += 1;
        if (active.jailTurns >= 3) {
          active.inJail = false;
          active.jailTurns = 0;
          // Route forced 3rd-turn bail cleanly through pendingDebt if cash < JAIL_BAIL ($0 cash stays alive)
          if (this.chargePlayerOrEnterDebt(active, JAIL_BAIL, null, '保釋金', JAIL_TILE_ID, 'resume_turn')) {
            return { ok: true };
          }
        } else {
          this.state.phase = 'END_TURN';
          this.state.turnExpiresAt = null;
          this.broadcast();
          this.phaseTimer = setTimeout(() => {
            this.advanceToNextPlayer();
          }, 1200);
          return { ok: true };
        }
      }
    }

    // Bidirectional step through the 104-station MTR graph with terminus turnaround (exact 1..6 steps)
    this.stepAlongGraph(
      active,
      roll,
      roll,
      [],
      true,
      active.lastTileId
    );
    return { ok: true };
  }

  private pickSmartBranch(player: PlayerState, options: number[], remainingSteps: number = 2): number {
    const starId = this.state.starStation?.tileId;
    const targetId = this.state.targetStation?.tileId;
    const starDists = starId !== undefined ? this.computeBfsDistances(starId) : null;
    const targetDists = targetId !== undefined ? this.computeBfsDistances(targetId) : null;
    const curStarDist = starDists?.get(player.position) ?? 99;
    const curTargetDist = targetDists?.get(player.position) ?? 99;

    const myStars = player.stars ?? 0;
    const maxOpponentStars = Math.max(
      0,
      ...this.state.players
        .filter((p) => p.id !== player.id && !p.isBankrupt)
        .map((p) => p.stars ?? 0)
    );
    const urgentStarRace =
      myStars >= 3 ||
      maxOpponentStars >= 3 ||
      maxOpponentStars - myStars >= 1;
    const cashTight = player.cash < 3000;
    const bountyReward = this.state.targetStation?.reward ?? TARGET_BASE_REWARD;

    const starStepWeight = urgentStarRace ? 46 : !cashTight ? 24 : 14;
    const starExactLandBonus = urgentStarRace ? 140 : 85;
    const bountyStepWeight = cashTight ? 26 : bountyReward >= 1800 ? 18 : 10;
    const bountyExactLandBonus = cashTight ? 85 : bountyReward >= 2100 ? 70 : 40;

    const scored = options.map((optId) => {
      const tile = getTileById(optId);
      const prop = this.state.properties[optId];
      let score = Math.random() * 10;

      // Objective 1: Star Station pursuit (exact landing only!)
      if (starDists && starId !== undefined) {
        const optStarDist = starDists.get(optId) ?? 99;
        if (optId === starId && remainingSteps === 1) {
          score += starExactLandBonus;
        } else if (optId !== starId) {
          score += (curStarDist - optStarDist) * starStepWeight;
        }
      }

      // Objective 2: Rollover Cash Bounty pursuit (exact landing only!)
      if (targetDists && targetId !== undefined) {
        const optTargetDist = targetDists.get(optId) ?? 99;
        if (optId === targetId && remainingSteps === 1) {
          score += bountyExactLandBonus;
        } else if (optId !== targetId) {
          score += (curTargetDist - optTargetDist) * bountyStepWeight;
        }
      }

      if (!prop && tile?.price && player.cash >= tile.price) score += 18;
      if (prop && prop.ownerId !== player.id) {
        const owner = this.state.players.find((p) => p.id === prop.ownerId && !p.isBankrupt);
        if (owner && !owner.inJail) {
          const estRent = this.calculateRent(optId, 7);
          const severeRisk = estRent >= player.cash * 0.35;
          score -= severeRisk ? 90 : 24;
        }
      }
      if (optId === START_TILE_ID) score += 8;
      return { optId, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.optId ?? options[0];
  }

  private enterChoosingPath(
    player: PlayerState,
    fromTileId: number,
    options: number[],
    remainingSteps: number,
    diceTotal: number
  ): void {
    this.clearAllTimers();
    const hub = getTileById(fromTileId);
    const pathOptions = options.map((optId) => {
      const target = getTileById(optId);
      const lineCode = resolveEdgeLineCode(fromTileId, optId);
      const meta = MTR_LINE_META[lineCode];
      return {
        tileId: optId,
        name: target?.name ?? `站 ${optId}`,
        lineCode,
        lineLabel: meta.label,
        lineColor: meta.color,
      };
    });

    this.state.phase = 'CHOOSING_PATH';
    this.state.pendingPathChoice = {
      fromTileId,
      options,
      pathOptions,
      remainingSteps,
      diceTotal,
    };
    this.setToast(
      `${player.name} 抵達轉車站「${hub?.name ?? ''}」，請選擇前進路線（剩餘 ${remainingSteps} 步）`,
      'gold'
    );
    this.armTurnTimer();
    this.broadcast();
    this.scheduleAutoActionIfNeeded();
  }

  private stepAlongGraph(
    player: PlayerState,
    stepsRemaining: number,
    dice: number,
    initialPath: number[],
    isInitialRoll: boolean,
    initialPrevTileId: number | null
  ): void {
    if (isInitialRoll) {
      this.duelUsedThisTurn = false;
      this.declinedOpponentIdsThisTurn.clear();
    }

    const from = player.position;
    const path: number[] = [...initialPath];
    let curr = path.length > 0 ? path[path.length - 1] : from;
    let prev = path.length > 0 ? from : initialPrevTileId;
    let remaining = stepsRemaining;
    let branchOptions: number[] | null = null;
    let encounterOpponents: string[] = [];

    const findEligibleOpponentsAt = (tileId: number): string[] => {
      if (this.duelUsedThisTurn || this.duelController.state) return [];
      return this.state.players
        .filter(
          (p) =>
            p.id !== player.id &&
            !p.isBankrupt &&
            !p.inJail &&
            p.position === tileId &&
            !this.declinedOpponentIdsThisTurn.has(p.id)
        )
        .map((p) => p.id);
    };

    if (path.length > 0) {
      encounterOpponents = findEligibleOpponentsAt(curr);
    }

    while (remaining > 0 && encounterOpponents.length === 0) {
      const tile = getTileById(curr);
      if (!tile || tile.neighbors.length === 0) break;

      // Exclude the station we just arrived from; if at a Terminus, reverse direction cleanly
      let candidates = tile.neighbors.filter((n) => n !== prev);
      if (candidates.length === 0) {
        candidates = [...tile.neighbors];
      }

      if (candidates.length >= 2) {
        branchOptions = candidates;
        break;
      }

      const nextId = candidates[0];
      prev = curr;
      curr = nextId;
      path.push(curr);
      remaining -= 1;

      const found = findEligibleOpponentsAt(curr);
      if (found.length > 0) {
        encounterOpponents = found;
        break;
      }
    }

    player.position = curr;
    player.lastTileId = prev;
    this.state.phase = 'MOVING';
    this.state.turnExpiresAt = null;
    this.state.pendingPathChoice = null;
    this.state.lastMove = {
      id: randomId('mv'),
      playerId: player.id,
      from,
      to: curr,
      path,
      movePath: [from, ...path],
      isInitialRoll,
      passedGo: false,
      dice,
      timestamp: Date.now(),
    };

    if (isInitialRoll) {
      this.setToast(`${player.name} 擲出 ${dice} 點`, 'neutral');
    }

    this.broadcast();

    // Note: starStation & targetStation trigger on EXACT LANDING ONLY (inside resolveLanding).
    // Passing tolls (過路費) remain on intermediate steps only (NOT final landing tile).
    const isIntermediatePause =
      (branchOptions && remaining > 0) || (encounterOpponents.length > 0 && remaining > 0);
    const intermediateSteps = isIntermediatePause ? path : path.slice(0, -1);
    for (const midTileId of intermediateSteps) {
      const prop = this.state.properties[midTileId];
      if (!prop || prop.ownerId === player.id || prop.houses < 1) continue;
      const owner = this.state.players.find((p) => p.id === prop.ownerId && !p.isBankrupt);
      // Jail Revenue Freeze: skip passing tolls when owner is in jail
      if (!owner || owner.inJail) continue;
      const midTile = getTileById(midTileId);
      const hasMidMonopoly = Boolean(
        midTile?.colorGroup && this.ownsColorGroup(owner.id, midTile.colorGroup)
      );
      const toll = getPassingTollAmount(midTile, prop.houses, hasMidMonopoly);
      if (toll <= 0) continue;
      const existing = this.moveAccumulatedTolls.get(owner.id) ?? { amount: 0, stations: [] };
      existing.amount += toll;
      const stName = getTileById(midTileId)?.name;
      if (stName && !existing.stations.includes(stName)) existing.stations.push(stName);
      this.moveAccumulatedTolls.set(owner.id, existing);
    }

    const baseDelay = isInitialRoll ? 720 : 80;
    const animMs = baseDelay + path.length * 175 + 120;

    if (encounterOpponents.length > 0) {
      const encOps = encounterOpponents;
      const rem = remaining;
      const prevSnap = prev;
      this.phaseTimer = setTimeout(() => {
        this.pendingDuelResume = {
          playerId: player.id,
          tileId: curr,
          remainingSteps: rem,
          dice,
          prevTileId: prevSnap,
          isFinalStep: rem === 0,
        };
        this.duelController.startOffer({
          challengerId: player.id,
          eligibleOpponentIds: encOps,
          tileId: curr,
          remainingSteps: rem,
          isFinalStep: rem === 0,
        });
      }, animMs);
    } else if (branchOptions && remaining > 0) {
      const opts = branchOptions;
      const rem = remaining;
      this.phaseTimer = setTimeout(() => {
        this.enterChoosingPath(player, curr, opts, rem, dice);
      }, animMs);
    } else {
      this.phaseTimer = setTimeout(() => {
        this.finishMoveSettlement(player, curr, dice);
      }, animMs);
    }
  }

  private finishMoveSettlement(player: PlayerState, curr: number, dice: number): void {
    // Settle aggregated Passing Tolls once before landing actions (debt-safe)
    if (this.moveAccumulatedTolls.size > 0) {
      const tolls = Array.from(this.moveAccumulatedTolls.entries());
      this.moveAccumulatedTolls.clear();
      let totalToll = 0;
      let primaryLandlord: PlayerState | null = null;
      let stationSummary = '過路費';
      for (const [landlordId, info] of tolls) {
        totalToll += info.amount;
        const lPlayer = this.state.players.find((p) => p.id === landlordId && !p.isBankrupt) ?? null;
        if (!primaryLandlord) {
          primaryLandlord = lPlayer;
          stationSummary = info.stations[0] ?? '過路費';
        }
      }
      if (player.cash < totalToll) {
        this.chargePlayerOrEnterDebt(
          player,
          totalToll,
          primaryLandlord?.id ?? null,
          '過路費',
          curr,
          'advance_turn'
        );
        return;
      }
      for (const [landlordId, info] of tolls) {
        this.applyCashDelta(player.id, -info.amount, `過路費 (${info.stations.join('、')})`, curr);
        this.applyCashDelta(landlordId, info.amount, `過路費 (${info.stations.join('、')})`, curr);
      }
      this.showRentCashBanner(player, primaryLandlord, `過路 · ${stationSummary}`, totalToll, () => {
        this.resolveLanding(player, curr, dice);
      });
      return;
    }
    this.resolveLanding(player, curr, dice);
  }

  public duelOfferAction(
    playerId: string,
    payload: {
      action: 'CHALLENGE' | 'SKIP';
      opponentId?: string;
      gameId?: DuelGameId | 'RANDOM';
      stake?: number;
    }
  ): { ok: boolean; error?: string } {
    return this.duelController.handleOfferAction(playerId, payload);
  }

  public duelRespond(playerId: string, accept: boolean): { ok: boolean; error?: string } {
    const res = this.duelController.handleRespond(playerId, accept);
    if (res.ok && accept) {
      this.duelUsedThisTurn = true;
    }
    return res;
  }

  public duelPracticeReady(playerId: string, ready: boolean): { ok: boolean; error?: string } {
    return this.duelController.handlePracticeReady(playerId, ready);
  }

  public duelSubmitAction(
    playerId: string,
    payload: Record<string, unknown>
  ): { ok: boolean; error?: string } {
    return this.duelController.handleSubmitAction(playerId, payload);
  }

  public choosePath(playerId: string, nextTileId: number): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'CHOOSING_PATH' || !this.state.pendingPathChoice) {
      return { ok: false, error: '目前無需選擇路線' };
    }
    const choice = this.state.pendingPathChoice;
    if (!choice.options.includes(nextTileId)) {
      return { ok: false, error: '無效的轉車路線' };
    }

    this.clearAllTimers();
    this.state.pendingPathChoice = null;
    const dice = this.state.lastDice ?? choice.diceTotal;
    const nextName = getTileById(nextTileId)?.name ?? '';
    this.setToast(`${active.name} 轉乘往「${nextName}」方向`, 'neutral');

    this.stepAlongGraph(
      active,
      choice.remainingSteps - 1,
      dice,
      [nextTileId],
      false,
      active.position
    );
    return { ok: true };
  }

  private pushCardReveal(payload: Omit<CardRevealPayload, 'id' | 'timestamp'>): void {
    const recipient = this.state.players.find((p) => p.id === payload.recipientId);
    const entry: CardRevealPayload = {
      ...payload,
      recipientMascotId:
        payload.recipientMascotId ??
        (recipient ? resolvePlayerMascotId(recipient.mascotId, recipient.seatIndex) : undefined),
      id: randomId('crd'),
      timestamp: Date.now(),
    };
    this.state.recentCardReveals = [...this.state.recentCardReveals.slice(-7), entry];
  }

  private setLandingFeedback(payload: Omit<LandingFeedbackPayload, 'id' | 'timestamp'>): void {
    this.state.lastLandingFeedback = {
      ...payload,
      id: randomId('lnd'),
      timestamp: Date.now(),
    };
  }

  private mapHkCardVisual(card: HKCard): {
    iconKey: string;
    effectLabel: string;
    tone: 'positive' | 'negative' | 'special';
  } {
    const iconById: Record<string, string> = {
      'ch-1': 'lottery',
      'ch-2': 'voucher',
      'ch-3': 'express',
      'ch-4': 'dividend',
      'ch-5': 'dividend',
      'ch-6': 'hammer',
      'ch-7': 'voucher',
      'ch-8': 'dividend',
      'ch-9': 'insider_tip',
      'ch-10': 'express',
      'ch-11': 'hub',
      'fa-1': 'minibus',
      'fa-2': 'ticket',
      'fa-3': 'typhoon',
      'fa-4': 'milktea',
      'fa-5': 'hub',
      'fa-6': 'jail',
      'fa-7': 'ticket',
      'fa-8': 'typhoon',
      'fa-9': 'ticket',
      'fa-10': 'ticket',
      'fa-11': 'hammer',
      'fa-12': 'voucher',
      'fa-13': 'tax_waiver',
      'fa-14': 'shield',
      'fa-15': 'milktea',
    };
    const iconKey = iconById[card.id] ?? (card.deck === 'chance' ? 'lottery' : 'ticket');
    if (card.customEffect) {
      const labelMap: Record<string, { label: string; tone: 'positive' | 'negative' | 'special' }> = {
        RENT_BONUS: { label: '物業收租紅利', tone: 'positive' },
        HOUSE_BONUS: { label: '樓盤轉售佣金', tone: 'positive' },
        VOUCHER_ALL: { label: '自己 +$800 / 他人 +$300', tone: 'positive' },
        MTR_SHARES: { label: '獲贈 0066 ×2 股', tone: 'positive' },
        BLUECHIP_UP: { label: '藍籌股 +8%', tone: 'positive' },
        EXTRA_ROLL: { label: '再擲一次', tone: 'special' },
        JUMP_UNOWNED: { label: '飛往最近無主站', tone: 'special' },
        SLOW_NEXT_ROLL: { label: '下次限擲 1–3 點', tone: 'negative' },
        TYPHOON_ALL_DOWN: { label: '全線港股 -5%', tone: 'negative' },
        PENNY_DOWN: { label: '8888 暴跌 -12%', tone: 'negative' },
        TECH_DOWN: { label: '0700 回吐 -8%', tone: 'negative' },
        WINDOW_INSPECT: { label: '每級洋房 -$200', tone: 'negative' },
        LEAK_PAY_ALL: { label: '每人賠償 -$200', tone: 'negative' },
        STAMP_DUTY: { label: '現金 10% 印花稅', tone: 'negative' },
        CHARITY_LOWEST: { label: '捐贈最低現金玩家 $400', tone: 'negative' },
      };
      const meta = labelMap[card.customEffect];
      return {
        iconKey,
        effectLabel: meta?.label ?? '特別事件',
        tone: meta?.tone ?? 'special',
      };
    }
    if (card.cashDelta !== undefined) {
      return {
        iconKey,
        effectLabel: card.cashDelta >= 0 ? `+${formatHKD(card.cashDelta)}` : formatHKD(card.cashDelta),
        tone: card.cashDelta >= 0 ? 'positive' : 'negative',
      };
    }
    if (card.goToJail) {
      return { iconKey, effectLabel: '前往 赤柱監獄', tone: 'negative' };
    }
    if (card.moveTo !== undefined) {
      const destName = getTileById(card.moveTo)?.name ?? '指定車站';
      return { iconKey, effectLabel: `直達 ${destName}`, tone: 'special' };
    }
    return { iconKey, effectLabel: '特別事件', tone: 'special' };
  }

  private mapSkillVisual(type: SpecialItemType): { iconKey: string; effectLabel: string } {
    switch (type) {
      case 'RENT_SHIELD':
        return { iconKey: 'shield', effectLabel: '豁免 1 次全額租金' };
      case 'FREE_BUILD':
        return { iconKey: 'hammer', effectLabel: '免費升級 1 級物業' };
      case 'TAX_WAIVER':
        return { iconKey: 'tax_waiver', effectLabel: '豁免 1 次庫房稅項' };
      case 'INSIDER_TIP':
        return { iconKey: 'insider_tip', effectLabel: '鎖定下個交易日急升股' };
    }
  }

  private resolveLanding(player: PlayerState, tileId: number, diceTotal: number): void {
    const tile = getTileById(tileId);
    if (!tile) return;
    const lineColor = MTR_LINE_META[tile.line]?.color ?? '#D4AF37';

    // Exact-Landing-Only Objective Claims (停正先計，經過唔計):
    // Evaluated here so pass-through steps NEVER claim stars or target bounties,
    // while landing rent/tax/pendingDebt still settle cleanly before STARS victory is checked.
    const star = this.state.starStation;
    if (star && tileId === star.tileId) {
      player.stars = (player.stars ?? 0) + 1;
      this.state.lastStarTileId = tileId;
      this.state.starStation = null;
      this.state.starRespawnDay = this.state.dayNumber + STAR_RESPAWN_COOLDOWN_DAYS;
      this.showStarClaimedBanner(player, tile.name, 1, player.stars);
    }

    const target = this.state.targetStation;
    if (target && tileId === target.tileId) {
      this.applyCashDelta(player.id, target.reward, `打卡 ${tile.name}`, tileId);
      this.state.targetStation = this.pickNextTargetStation(
        tileId,
        true,
        this.state.starStation?.tileId
      );
      this.showBountyClaimedBanner(player, tile.name, target.reward);
    }

    if (tile.type === 'go' || tile.type === 'jail' || tile.type === 'freeParking') {
      if (tile.type === 'freeParking') {
        this.setLandingFeedback({
          playerId: player.id,
          playerName: player.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          kind: 'safe',
          summary: '免費泊車休息',
        });
        this.setToast(`${player.name} 抵達維多利亞公園，免費泊車休息`, 'neutral');
      } else if (tile.type === 'jail') {
        this.setLandingFeedback({
          playerId: player.id,
          playerName: player.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          kind: 'safe',
          summary: '路過赤柱探監',
        });
      }
      this.finishOrRepeatTurn(player);
      return;
    }

    if (tile.type === 'goToJail') {
      this.setLandingFeedback({
        playerId: player.id,
        playerName: player.name,
        tileId: tile.id,
        tileName: tile.name,
        lineColor,
        kind: 'jail',
        summary: '即時移送赤柱監獄',
      });
      this.sendToJail(player, `${player.name} 誤闖禁區，即時收押赤柱監獄！`);
      return;
    }

    if (tile.type === 'dividend_boost') {
      const portfolioVal = this.getPortfolioValue(player);
      const payout = Math.max(200, Math.min(1200, Math.round(portfolioVal * 0.02)));
      this.applyCashDelta(player.id, payout, `股息快閃 (${tile.name})`, tile.id);
      this.setLandingFeedback({
        playerId: player.id,
        playerName: player.name,
        tileId: tile.id,
        tileName: tile.name,
        lineColor,
        amount: payout,
        kind: 'bonus',
        summary: '股息快閃派息',
      });
      this.setToast(`${player.name} 抵達股息快閃站「${tile.name}」，獲派特別股息 +${formatHKD(payout)}！`, 'emerald');
      this.finishOrRepeatTurn(player);
      return;
    }

    if (tile.type === 'mini_auction') {
      const unowned = BOARD_TILES.filter(
        (t) => t.type === 'property' && !this.state.properties[t.id]
      );
      if (unowned.length === 0) {
        this.applyCashDelta(player.id, 400, `迷你拍賣津貼 (${tile.name})`, tile.id);
        this.setLandingFeedback({
          playerId: player.id,
          playerName: player.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          amount: 400,
          kind: 'bonus',
          summary: '全場售罄改派津貼',
        });
        this.setToast(`${player.name} 抵達迷你拍賣站「${tile.name}」，全場物業已售罄，改發 +$400！`, 'emerald');
        this.finishOrRepeatTurn(player);
        return;
      }
      const pick = unowned[Math.floor(Math.random() * unowned.length)];
      this.startAuction(pick.id);
      return;
    }

    if (tile.type === 'supply_choice') {
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'SUPPLY_CHOICE',
        tileId: tile.id,
        price: 400,
      };
      this.setToast(`${player.name} 抵達休憩補給站「${tile.name}」，可選擇領取 $400 或抽 1 張機會卡`, 'gold');
      this.armTurnTimer();
      this.broadcast();
      this.scheduleAutoActionIfNeeded();
      return;
    }

    if (tile.type === 'tax') {
      const tax = tile.taxAmount ?? 1000;
      const waiverCount = player.inventory.filter((it) => it.type === 'TAX_WAIVER').length;
      if (waiverCount > 0) {
        this.state.phase = 'ACTION_REQUIRED';
        this.state.pendingAction = {
          type: 'TAX_WAIVER_CHOICE',
          tileId: tile.id,
          price: tax,
          voucherCount: waiverCount,
        };
        this.setToast(
          `${player.name} 抵達 ${tile.name}（須繳 ${formatHKD(tax)}），可選擇是否使用「差餉豁免書」`,
          'gold'
        );
        this.armTurnTimer();
        this.broadcast();
        this.scheduleAutoActionIfNeeded();
        return;
      }
      if (this.chargePlayerOrEnterDebt(player, tax, null, '稅項', tile.id, 'advance_turn')) {
        return;
      }
      this.setLandingFeedback({
        playerId: player.id,
        playerName: player.name,
        tileId: tile.id,
        tileName: tile.name,
        lineColor,
        amount: -tax,
        kind: 'tax',
        summary: '繳納庫房稅項',
      });
      this.setToast(`${player.name} 繳交 ${tile.name} ${formatHKD(tax)}`, 'crimson');
      this.finishOrRepeatTurn(player);
      return;
    }

    if (tile.type === 'chance' || tile.type === 'fate') {
      // Unified Chance deck includes 4 rare cards at balanced lower probabilities (total 30%)
      if (tile.type === 'chance') {
        const roll = Math.random();
        let acc = 0;
        let rarePicked: SpecialItemType | null = null;
        for (const key of ['INSIDER_TIP', 'RENT_SHIELD', 'FREE_BUILD', 'TAX_WAIVER'] as SpecialItemType[]) {
          acc += CHANCE_RARE_WEIGHTS[key];
          if (roll < acc) {
            rarePicked = key;
            break;
          }
        }
        if (rarePicked) {
          const def = SPECIAL_ITEMS[rarePicked];
          const vis = this.mapSkillVisual(rarePicked);
          if (rarePicked === 'INSIDER_TIP') {
            const target = getNextTradingDayTarget(this.state.dayNumber, this.state.dayOfWeek);
            const chosenStock = HK_STOCKS[Math.floor(Math.random() * HK_STOCKS.length)];
            this.pendingSurgeStockCode = chosenStock.code;
            this.pendingSurgeTargetDay = target.targetDay;
            player.insiderTip = {
              stockCode: chosenStock.code,
              stockName: chosenStock.name,
              targetDay: target.targetDay,
            };
            this.pushCardReveal({
              recipientId: player.id,
              recipientName: player.name,
              recipientColor: player.color,
              category: 'CHANCE',
              title: def.name,
              description: `機密消息指 ${target.label} ${chosenStock.code} ${chosenStock.name} 將大幅抽升！`,
              effectLabel: `鎖定 ${target.label} ${chosenStock.code}`,
              tone: 'special',
              iconKey: vis.iconKey,
              savedToHand: false,
              sourceLabel: '機會格 · 稀有',
              requiresConfirm: false,
            });
            this.setToast(
              `${player.name} 於機會格抽中稀有「內幕貼士」！（鎖定 ${target.label} 焦點股）`,
              'gold'
            );
          } else {
            player.inventory.push({
              id: randomId('item'),
              type: def.type,
              name: def.name,
              description: def.description,
            });
            this.pushCardReveal({
              recipientId: player.id,
              recipientName: player.name,
              recipientColor: player.color,
              category: 'CHANCE',
              title: def.name,
              description: def.description,
              effectLabel: vis.effectLabel,
              tone: 'special',
              iconKey: vis.iconKey,
              savedToHand: true,
              sourceLabel: '機會格 · 稀有',
              requiresConfirm: false,
            });
            this.setToast(
              `${player.name} 於機會格抽中稀有「${def.name}」並已收入卡袋！`,
              'gold'
            );
          }
          this.finishOrRepeatTurn(player);
          return;
        }
      }

      const pool = HK_CARDS.filter((c) => c.deck === tile.type);
      const card = pool[Math.floor(Math.random() * pool.length)];
      const vis = this.mapHkCardVisual(card);
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'CARD_REVEAL',
        tileId: tile.id,
        card,
      };
      this.pushCardReveal({
        recipientId: player.id,
        recipientName: player.name,
        recipientColor: player.color,
        category: tile.type === 'chance' ? 'CHANCE' : 'FATE',
        title: card.title,
        description: card.description,
        effectLabel: vis.effectLabel,
        tone: vis.tone,
        iconKey: vis.iconKey,
        savedToHand: false,
        sourceLabel: tile.type === 'chance' ? '機會格' : '命運格',
        requiresConfirm: true,
      });
      this.setToast(`${player.name} 抽取${tile.type === 'chance' ? '機會' : '命運'}卡：${card.title}`, 'gold');
      this.armTurnTimer();
      this.broadcast();
      this.scheduleAutoActionIfNeeded();
      return;
    }

    const existingProp = this.state.properties[tile.id];
    if (!existingProp) {
      const price = tile.price ?? 1000;
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'BUY_PROPERTY',
        tileId: tile.id,
        price,
        canAfford: player.cash >= price,
      };
      this.armTurnTimer();
      this.broadcast();
      this.scheduleAutoActionIfNeeded();
      return;
    }

    if (existingProp.ownerId === player.id) {
      if (
        tile.type === 'property' &&
        tile.houseCost &&
        existingProp.houses < 5 &&
        !this.state.upgradedThisLanding
      ) {
        const freeBuildCount = player.inventory.filter((it) => it.type === 'FREE_BUILD').length;
        this.state.phase = 'ACTION_REQUIRED';
        this.state.pendingAction = {
          type: 'BUILD_OR_END',
          tileId: tile.id,
          price: tile.houseCost,
          canAfford: player.cash >= tile.houseCost,
          hasFreeBuildVoucher: freeBuildCount > 0,
          voucherCount: freeBuildCount,
        };
        this.setToast(
          `${player.name} 返到自己物業 ${tile.name}，可選擇加建升級（${formatHKD(tile.houseCost)}）`,
          'gold'
        );
        this.armTurnTimer();
        this.broadcast();
        this.scheduleAutoActionIfNeeded();
        return;
      }
      this.setToast(`${player.name} 返到自己物業 ${tile.name}`, 'neutral');
      this.finishOrRepeatTurn(player);
      return;
    }

    const owner = this.state.players.find((p) => p.id === existingProp.ownerId);
    if (!owner || owner.isBankrupt) {
      this.finishOrRepeatTurn(player);
      return;
    }

    // Jail Revenue Freeze: check owner.inJail BEFORE rent, BEFORE 免租金牌, and BEFORE pendingDebt
    if (owner.inJail) {
      this.setLandingFeedback({
        playerId: player.id,
        playerName: player.name,
        tileId: tile.id,
        tileName: tile.name,
        lineColor,
        ownerId: owner.id,
        ownerName: owner.name,
        amount: 0,
        kind: 'safe',
        summary: '業主坐監停租',
      });
      this.showRentOwnerJailedBanner(player, owner, tile.name, () => {
        this.finishOrRepeatTurn(player);
      });
      return;
    }

    const rent = this.calculateRent(tile.id, diceTotal);
    const shieldCount = player.inventory.filter((it) => it.type === 'RENT_SHIELD').length;
    if (shieldCount > 0 && rent > 0) {
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'RENT_SHIELD_CHOICE',
        tileId: tile.id,
        price: rent,
        ownerId: owner.id,
        ownerName: owner.name,
        voucherCount: shieldCount,
      };
      this.setToast(
        `${player.name} 抵達 ${owner.name} 的 ${tile.name}（租金 ${formatHKD(rent)}），可選擇是否使用「免租金牌」`,
        'gold'
      );
      this.armTurnTimer();
      this.broadcast();
      this.scheduleAutoActionIfNeeded();
      return;
    }

    if (this.chargePlayerOrEnterDebt(player, rent, owner.id, '租金', tile.id, 'advance_turn')) {
      return;
    }
    this.setLandingFeedback({
      playerId: player.id,
      playerName: player.name,
      tileId: tile.id,
      tileName: tile.name,
      lineColor,
      ownerId: owner.id,
      ownerName: owner.name,
      amount: -rent,
      kind: 'rent',
      summary: '繳付租金',
    });
    this.showRentCashBanner(player, owner, tile.name, rent, () => {
      this.finishOrRepeatTurn(player);
    });
  }

  public buyProperty(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前無法購買物業' };
    }
    const action = this.state.pendingAction;
    if (!action || action.type !== 'BUY_PROPERTY' || action.tileId === undefined) {
      return { ok: false, error: '沒有可購買的物業' };
    }
    const tile = getTileById(action.tileId);
    if (!tile) return { ok: false, error: '找不到該物業' };
    const price = tile.price ?? 0;
    if (active.cash < price) {
      return { ok: false, error: '現金不足' };
    }

    this.clearAllTimers();
    this.applyCashDelta(active.id, -price, `購入 ${tile.name}`, tile.id);
    this.state.properties[tile.id] = {
      tileId: tile.id,
      ownerId: active.id,
      houses: 0,
    };
    this.state.pendingAction = null;
    if (tile.colorGroup && this.ownsColorGroup(active.id, tile.colorGroup)) {
      this.setToast(
        `${active.name} 集齊「${COLOR_GROUP_NAMES[tile.colorGroup]}」！同組基礎租金加倍生效！`,
        'gold'
      );
    } else {
      this.setToast(`${active.name} 以 ${formatHKD(price)} 購入 ${tile.name}！`, 'emerald');
    }
    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public skipProperty(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前無法放棄購買' };
    }
    const action = this.state.pendingAction;
    if (!action || action.type !== 'BUY_PROPERTY' || action.tileId === undefined) {
      return { ok: false, error: '無效操作' };
    }

    const tile = getTileById(action.tileId);
    this.clearAllTimers();
    this.state.pendingAction = null;

    // Queue declined property into Saturday's auction priority pool without triggering an immediate auction
    if (!this.state.properties[action.tileId] && !this.saturdayAuctionPool.includes(action.tileId)) {
      this.saturdayAuctionPool.push(action.tileId);
    }

    this.setToast(`${active.name} 放棄購買 ${tile?.name ?? '物業'}`, 'neutral');
    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  // =========================================================================
  // PHASE 2 MODULE 1: LIVE PROPERTY AUCTION (拍賣廳)
  // =========================================================================

  private startAuction(tileId: number): void {
    this.clearAllTimers();
    const tile = getTileById(tileId);
    if (!tile) return;
    const price = tile?.price ?? 1000;
    const startingBid = Math.max(100, Math.floor((price * 0.5) / 100) * 100);
    const item: AuctionItem = { kind: 'property', tileId };

    this.state.pendingAction = null;
    this.state.phase = 'AUCTION';
    this.state.turnExpiresAt = null;
    this.state.auction = {
      id: randomId('auc'),
      item,
      tileId,
      isScheduledSaturday: false,
      startingBid,
      currentBid: startingBid,
      highestBidderId: null,
      foldedPlayerIds: [],
      expiresAt: Date.now() + AUCTION_DURATION_MS,
      durationMs: AUCTION_DURATION_MS,
      bids: [],
    };

    this.setToast(`${tile.name} 進入拍賣廳！起拍價 ${formatHKD(startingBid)}`, 'gold');
    this.armAuctionTimer();
    this.broadcast();
    this.scheduleBotAuctionDecisions();
  }

  private pickAntiqueClues(): AntiqueClue[] {
    const pool = [...ANTIQUE_CLUES];
    const count = Math.random() < 0.5 ? 1 : 2;
    const picked: AntiqueClue[] = [];
    while (picked.length < count && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  private rollAntiqueTier(clues: AntiqueClue[], forceTier?: AntiqueTier | 'RANDOM'): AntiqueTier {
    if (forceTier && forceTier !== 'RANDOM' && forceTier in ANTIQUE_TIER_CONFIG) {
      return forceTier;
    }
    const posCount = clues.filter((c) => c.sentiment === 'positive').length;
    const riskyCount = clues.filter((c) => c.sentiment === 'risky').length;
    const weights: Record<AntiqueTier, number> = {
      FAKE: Math.max(5, ANTIQUE_TIER_CONFIG.FAKE.baseWeight + riskyCount * 8 - posCount * 6),
      COMMON: Math.max(10, ANTIQUE_TIER_CONFIG.COMMON.baseWeight + riskyCount * 4 - posCount * 3),
      GENUINE: Math.max(10, ANTIQUE_TIER_CONFIG.GENUINE.baseWeight + posCount * 6 - riskyCount * 5),
      TREASURE: Math.max(4, ANTIQUE_TIER_CONFIG.TREASURE.baseWeight + posCount * 4 - riskyCount * 3),
    };
    const total = weights.FAKE + weights.COMMON + weights.GENUINE + weights.TREASURE;
    let roll = Math.random() * total;
    for (const tier of ['FAKE', 'COMMON', 'GENUINE', 'TREASURE'] as AntiqueTier[]) {
      roll -= weights[tier];
      if (roll <= 0) return tier;
    }
    return 'COMMON';
  }

  private pushAntiqueReveal(payload: Omit<AntiqueRevealPayload, 'id' | 'timestamp'>): void {
    const entry: AntiqueRevealPayload = {
      ...payload,
      id: randomId('antrev'),
      timestamp: Date.now(),
    };
    this.state.recentAntiqueReveals = [...this.state.recentAntiqueReveals.slice(-9), entry];
  }

  public startAntiqueAuction(
    antiqueId?: string,
    forceTier?: AntiqueTier | 'RANDOM',
    isScheduledSaturday = false
  ): { ok: boolean; name?: string; error?: string } {
    const def =
      (antiqueId ? ANTIQUE_LOTS.find((a) => a.id === antiqueId) : undefined) ??
      ANTIQUE_LOTS[Math.floor(Math.random() * ANTIQUE_LOTS.length)];
    if (!def) {
      return { ok: false, error: '找不到指定古董拍品' };
    }

    this.clearAllTimers();
    const clues = this.pickAntiqueClues();
    const tier = this.rollAntiqueTier(clues, forceTier);
    const tierCfg = ANTIQUE_TIER_CONFIG[tier];
    const midpoint = (def.baseEstimateMin + def.baseEstimateMax) / 2;
    const mult = tierCfg.minMultiplier + Math.random() * (tierCfg.maxMultiplier - tierCfg.minMultiplier);
    const trueValue = Math.max(100, Math.round((midpoint * mult) / 50) * 50);
    const notePool = ANTIQUE_APPRAISER_NOTES[tier];
    const appraiserNote = notePool[Math.floor(Math.random() * notePool.length)];

    const auctionId = randomId('auc');
    // Store hidden true value strictly server-side — NEVER inside RoomState
    this.pendingAntiqueSecret = {
      auctionId,
      tier,
      trueValue,
      appraiserNote,
    };

    const item: AuctionItem = {
      kind: 'antique',
      antiqueId: def.id,
      name: def.name,
      eraLabel: def.eraLabel,
      iconKey: def.iconKey,
      description: def.description,
      estimateMin: def.baseEstimateMin,
      estimateMax: def.baseEstimateMax,
      clues,
    };

    this.state.pendingAction = null;
    this.state.phase = 'AUCTION';
    this.state.turnExpiresAt = null;
    this.state.auction = {
      id: auctionId,
      item,
      isScheduledSaturday,
      startingBid: def.startingBid,
      currentBid: def.startingBid,
      highestBidderId: null,
      foldedPlayerIds: [],
      expiresAt: Date.now() + AUCTION_DURATION_MS,
      durationMs: AUCTION_DURATION_MS,
      bids: [],
    };

    const prefix = isScheduledSaturday
      ? `第 ${this.state.weekNumber} 週 · 星期六 — 古董專場開拍！`
      : '[QA] 古董專場開拍！';
    this.setToast(
      `${prefix}${def.name}（估價 ${formatHKD(def.baseEstimateMin)}–${formatHKD(def.baseEstimateMax)}，起拍 ${formatHKD(def.startingBid)}）`,
      'gold'
    );
    this.armAuctionTimer();
    this.broadcast();
    this.scheduleBotAuctionDecisions();
    return { ok: true, name: def.name };
  }

  private startScheduledSaturdayAuction(): void {
    this.clearAllTimers();
    // Prune already-owned tiles from Saturday priority pool
    this.saturdayAuctionPool = this.saturdayAuctionPool.filter((id) => !this.state.properties[id]);
    const unownedTiles = BOARD_TILES.filter(
      (t) => (t.type === 'property' || t.type === 'mtr' || t.type === 'utility') && !this.state.properties[t.id]
    );

    // 50% antique blind-appraisal auction, or guaranteed antique if all properties are owned
    if (unownedTiles.length === 0 || Math.random() < 0.5) {
      this.startAntiqueAuction(undefined, 'RANDOM', true);
      return;
    }

    const pickProperty = Math.random() < 0.5;
    let item: AuctionItem;
    let startingBid: number;
    let lotTitle: string;
    let tileId: number | undefined;

    if (pickProperty) {
      const priorityTileId = this.saturdayAuctionPool.shift();
      const tile =
        (priorityTileId !== undefined ? getTileById(priorityTileId) : undefined) ??
        unownedTiles[Math.floor(Math.random() * unownedTiles.length)];
      tileId = tile.id;
      item = { kind: 'property', tileId: tile.id };
      startingBid = Math.max(100, Math.floor(((tile.price ?? 1000) * 0.4) / 100) * 100);
      lotTitle = `官地特價拍賣：${tile.name}`;
    } else {
      const itemTypes: SpecialItemType[] = ['RENT_SHIELD', 'FREE_BUILD', 'TAX_WAIVER', 'INSIDER_TIP'];
      const chosenType = itemTypes[Math.floor(Math.random() * itemTypes.length)];
      const def = SPECIAL_ITEMS[chosenType];
      item = {
        kind: 'special',
        itemType: def.type,
        name: def.name,
        description: def.description,
      };
      startingBid = def.baseBid;
      lotTitle = `稀世珍品：${def.name}`;
    }

    this.pendingAntiqueSecret = null;
    this.state.pendingAction = null;
    this.state.phase = 'AUCTION';
    this.state.turnExpiresAt = null;
    this.state.auction = {
      id: randomId('auc'),
      item,
      tileId,
      isScheduledSaturday: true,
      startingBid,
      currentBid: startingBid,
      highestBidderId: null,
      foldedPlayerIds: [],
      expiresAt: Date.now() + AUCTION_DURATION_MS,
      durationMs: AUCTION_DURATION_MS,
      bids: [],
    };

    this.setToast(
      `第 ${this.state.weekNumber} 週 · 星期六 — 香港週六拍賣會開拍！${lotTitle}（起拍 ${formatHKD(startingBid)}）`,
      'gold'
    );
    this.armAuctionTimer();
    this.broadcast();
    this.scheduleBotAuctionDecisions();
  }

  private armAuctionTimer(): void {
    if (this.auctionTimer) clearTimeout(this.auctionTimer);
    if (!this.state.auction) return;
    const ms = Math.max(250, this.state.auction.expiresAt - Date.now());
    this.auctionTimer = setTimeout(() => {
      this.resolveAuction();
    }, ms);
  }

  public placeBid(playerId: string, amount: number): { ok: boolean; error?: string } {
    if (this.isDayTransitionActive()) {
      return { ok: false, error: '換日過場中' };
    }
    if (this.state.phase !== 'AUCTION' || !this.state.auction) {
      return { ok: false, error: '目前沒有進行中的拍賣' };
    }
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) {
      return { ok: false, error: '玩家無法參與競投' };
    }
    const auction = this.state.auction;
    if (auction.foldedPlayerIds.includes(playerId)) {
      return { ok: false, error: '你已退出是次競投' };
    }
    const minRequired = auction.highestBidderId ? auction.currentBid + 100 : auction.startingBid;
    if (amount < minRequired) {
      return { ok: false, error: `最低出價為 ${formatHKD(minRequired)}` };
    }
    if (player.cash < amount) {
      return { ok: false, error: '現金不足以支付此出價' };
    }

    auction.currentBid = amount;
    auction.highestBidderId = player.id;
    auction.bids = [
      ...auction.bids.slice(-7),
      {
        id: randomId('bid'),
        playerId: player.id,
        playerName: player.name,
        amount,
        timestamp: Date.now(),
      },
    ];
    // Reset countdown to 10s so sniping is fair
    auction.expiresAt = Date.now() + AUCTION_DURATION_MS;
    this.armAuctionTimer();
    this.broadcast();

    // If everyone else already folded, settle immediately
    const activeBidders = this.state.players.filter(
      (p) => !p.isBankrupt && !auction.foldedPlayerIds.includes(p.id)
    );
    if (activeBidders.length <= 1) {
      this.resolveAuction();
      return { ok: true };
    }

    this.scheduleBotAuctionDecisions();
    return { ok: true };
  }

  public foldAuction(playerId: string): { ok: boolean; error?: string } {
    if (this.state.phase !== 'AUCTION' || !this.state.auction) {
      return { ok: false, error: '目前沒有進行中的拍賣' };
    }
    const auction = this.state.auction;
    if (auction.highestBidderId === playerId) {
      return { ok: false, error: '你目前為最高出價者，無法退出' };
    }
    if (!auction.foldedPlayerIds.includes(playerId)) {
      auction.foldedPlayerIds.push(playerId);
    }

    const activeBidders = this.state.players.filter(
      (p) => !p.isBankrupt && !auction.foldedPlayerIds.includes(p.id)
    );

    if (
      activeBidders.length === 0 ||
      (activeBidders.length === 1 && auction.highestBidderId === activeBidders[0].id)
    ) {
      this.resolveAuction();
      return { ok: true };
    }

    this.broadcast();
    return { ok: true };
  }

  private scheduleBotAuctionDecisions(): void {
    if (this.botAuctionTimer) clearTimeout(this.botAuctionTimer);
    if (this.state.phase !== 'AUCTION' || !this.state.auction) return;

    const auction = this.state.auction;
    let marketValue = 1000;
    if (auction.item.kind === 'property') {
      marketValue = getTileById(auction.item.tileId)?.price ?? 1000;
    } else if (auction.item.kind === 'antique') {
      // AI evaluates STRICTLY from public estimate range & clue sentiment (never peeks at pendingAntiqueSecret)
      const midpoint = (auction.item.estimateMin + auction.item.estimateMax) / 2;
      const clueBias = auction.item.clues.reduce((acc, c) => {
        if (c.sentiment === 'positive') return acc + 0.1;
        if (c.sentiment === 'risky') return acc - 0.15;
        return acc;
      }, 0);
      const riskFactor = 0.75 + Math.random() * 0.25;
      marketValue = Math.round(midpoint * Math.max(0.45, riskFactor + clueBias));
    } else {
      marketValue = Math.round(auction.startingBid * 1.6);
    }

    const eligibleAutoPlayers = this.state.players.filter(
      (p) =>
        !p.isBankrupt &&
        (p.isBot || p.isAutoPlay || !p.connected) &&
        !auction.foldedPlayerIds.includes(p.id) &&
        auction.highestBidderId !== p.id
    );

    if (eligibleAutoPlayers.length === 0) return;

    this.botAuctionTimer = setTimeout(() => {
      if (this.state.phase !== 'AUCTION' || !this.state.auction) return;
      const candidate = eligibleAutoPlayers[0];
      const nextBid = this.state.auction.highestBidderId
        ? this.state.auction.currentBid + 100
        : this.state.auction.startingBid;
      const maxWilling = Math.floor(marketValue * 0.85);

      if (candidate.isBot && nextBid <= maxWilling && candidate.cash >= nextBid * 2) {
        this.placeBid(candidate.id, nextBid);
      } else {
        this.foldAuction(candidate.id);
        this.scheduleBotAuctionDecisions();
      }
    }, 1500);
  }

  private resolveAuction(): void {
    if (!this.state.auction) return;
    if (this.auctionTimer) {
      clearTimeout(this.auctionTimer);
      this.auctionTimer = null;
    }
    if (this.botAuctionTimer) {
      clearTimeout(this.botAuctionTimer);
      this.botAuctionTimer = null;
    }

    const auction = this.state.auction;
    const isScheduledSaturday = Boolean(auction.isScheduledSaturday);
    const lotName =
      auction.item.kind === 'property'
        ? getTileById(auction.item.tileId)?.name ?? '物業'
        : auction.item.name;
    const winner = auction.highestBidderId
      ? this.state.players.find((p) => p.id === auction.highestBidderId)
      : null;

    if (winner && winner.cash >= auction.currentBid) {
      if (auction.item.kind === 'antique') {
        const secret =
          this.pendingAntiqueSecret && this.pendingAntiqueSecret.auctionId === auction.id
            ? this.pendingAntiqueSecret
            : null;
        this.pendingAntiqueSecret = null;
        const trueValue = secret?.trueValue ?? Math.round((auction.item.estimateMin + auction.item.estimateMax) / 2);
        const tier: AntiqueTier = secret?.tier ?? 'COMMON';
        const appraiserNote = secret?.appraiserNote ?? '專家完成鑑定。';
        const netProfit = trueValue - auction.currentBid;

        this.applyCashDelta(winner.id, -auction.currentBid, `投得古董「${lotName}」`, auction.tileId);
        this.applyCashDelta(winner.id, trueValue, `古董鑑定估值（${ANTIQUE_TIER_LABELS[tier]}）`, auction.tileId);

        this.pushAntiqueReveal({
          auctionId: auction.id,
          antiqueId: auction.item.antiqueId,
          name: auction.item.name,
          eraLabel: auction.item.eraLabel,
          iconKey: auction.item.iconKey,
          tier,
          tierLabel: ANTIQUE_TIER_LABELS[tier],
          estimateMin: auction.item.estimateMin,
          estimateMax: auction.item.estimateMax,
          clues: auction.item.clues,
          winnerId: winner.id,
          winnerName: winner.name,
          winnerColor: winner.color,
          hammerPrice: auction.currentBid,
          trueValue,
          netProfit,
          unsold: false,
          appraiserNote,
        });

        this.state.lastAuctionOutcome = {
          id: randomId('auco'),
          item: auction.item,
          tileId: auction.tileId,
          winnerId: winner.id,
          winnerName: winner.name,
          finalPrice: auction.currentBid,
          timestamp: Date.now(),
        };
        const profitStr = netProfit >= 0 ? `賺 ${formatHKD(netProfit)}` : `蝕 ${formatHKD(Math.abs(netProfit))}`;
        this.setToast(
          `${winner.name} 以 ${formatHKD(auction.currentBid)} 投得「${lotName}」→ 鑑定為「${ANTIQUE_TIER_LABELS[tier]}」（估值 ${formatHKD(trueValue)}，${profitStr}）`,
          netProfit >= 0 ? 'gold' : 'crimson'
        );
      } else {
        this.applyCashDelta(winner.id, -auction.currentBid, `投得 ${lotName}`, auction.tileId);
        if (auction.item.kind === 'property') {
          this.state.properties[auction.item.tileId] = {
            tileId: auction.item.tileId,
            ownerId: winner.id,
            houses: 0,
          };
        } else {
          const vis = this.mapSkillVisual(auction.item.itemType);
          winner.inventory.push({
            id: randomId('item'),
            type: auction.item.itemType,
            name: auction.item.name,
            description: auction.item.description,
          });
          this.pushCardReveal({
            recipientId: winner.id,
            recipientName: winner.name,
            recipientColor: winner.color,
            category: 'SKILL',
            title: auction.item.name,
            description: auction.item.description,
            effectLabel: vis.effectLabel,
            tone: 'special',
            iconKey: vis.iconKey,
            savedToHand: true,
            sourceLabel: '週六拍賣',
            requiresConfirm: false,
          });
        }
        this.state.lastAuctionOutcome = {
          id: randomId('auco'),
          item: auction.item,
          tileId: auction.tileId,
          winnerId: winner.id,
          winnerName: winner.name,
          finalPrice: auction.currentBid,
          timestamp: Date.now(),
        };
        const wonTile =
          auction.item.kind === 'property' ? getTileById(auction.item.tileId) : undefined;
        if (wonTile?.colorGroup && this.ownsColorGroup(winner.id, wonTile.colorGroup)) {
          this.setToast(
            `${winner.name} 投得「${lotName}」並集齊「${COLOR_GROUP_NAMES[wonTile.colorGroup]}」！同組基礎租金加倍生效！`,
            'gold'
          );
        } else {
          this.setToast(`${winner.name} 以 ${formatHKD(auction.currentBid)} 投得「${lotName}」`, 'gold');
        }
      }
    } else {
      if (auction.item.kind === 'antique') {
        const secret =
          this.pendingAntiqueSecret && this.pendingAntiqueSecret.auctionId === auction.id
            ? this.pendingAntiqueSecret
            : null;
        this.pendingAntiqueSecret = null;
        const trueValue = secret?.trueValue ?? Math.round((auction.item.estimateMin + auction.item.estimateMax) / 2);
        const tier: AntiqueTier = secret?.tier ?? 'COMMON';
        const appraiserNote = secret?.appraiserNote ?? '拍品無人競投流拍。';
        this.pushAntiqueReveal({
          auctionId: auction.id,
          antiqueId: auction.item.antiqueId,
          name: auction.item.name,
          eraLabel: auction.item.eraLabel,
          iconKey: auction.item.iconKey,
          tier,
          tierLabel: ANTIQUE_TIER_LABELS[tier],
          estimateMin: auction.item.estimateMin,
          estimateMax: auction.item.estimateMax,
          clues: auction.item.clues,
          winnerId: null,
          winnerName: null,
          hammerPrice: 0,
          trueValue,
          netProfit: 0,
          unsold: true,
          appraiserNote,
        });
      }
      this.state.lastAuctionOutcome = {
        id: randomId('auco'),
        item: auction.item,
        tileId: auction.tileId,
        winnerId: null,
        winnerName: null,
        finalPrice: 0,
        timestamp: Date.now(),
      };
      this.setToast(`「${lotName}」無人出價流拍`, 'neutral');
    }

    this.state.auction = null;
    if (isScheduledSaturday) {
      // Resume Saturday's first player's normal roll right after the Saturday auction
      this.enterWaitingRoll();
      return;
    }
    const activeTurnPlayer = this.getActivePlayer();
    if (activeTurnPlayer) {
      this.finishOrRepeatTurn(activeTurnPlayer);
    } else {
      this.advanceToNextPlayer();
    }
  }

  // =========================================================================
  // PHASE 2 MODULE 2: MONDAY COLLECTIVE HK STOCK MARKET (港股集體開市)
  // =========================================================================

  private startMarketSession(customToast?: string): void {
    this.clearAllTimers();
    this.marketAiSettled = false;
    this.state.phase = 'MARKET_SESSION';
    this.state.turnExpiresAt = null; // Pause 30s dice timer during collective market open
    this.state.pendingAction = null;
    this.state.pendingPathChoice = null;
    this.state.marketSession = {
      active: true,
      durationMs: MARKET_SESSION_DURATION_MS,
      endsAt: Date.now() + MARKET_SESSION_DURATION_MS,
      readyPlayerIds: [],
    };

    this.setToast(
      customToast ??
        `W${this.state.weekNumber} 週一開市 · ${Math.round(
          MARKET_SESSION_DURATION_MS / 1000
        )} 秒）`,
      'gold'
    );
    this.broadcast();

    this.marketSessionTimer = setTimeout(() => {
      this.closeMarketSession('timeout');
    }, MARKET_SESSION_DURATION_MS);

    // If no connected non-autoPlay humans exist, settle immediately
    this.checkMarketSessionReady();
  }

  public toggleMarketReady(playerId: string): { ok: boolean; error?: string } {
    if (this.state.phase !== 'MARKET_SESSION' || !this.state.marketSession?.active) {
      return { ok: false, error: '目前並非星期一集體開市時段' };
    }
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt && !p.isBot);
    if (!player) return { ok: false, error: '玩家無效' };

    const readyList = this.state.marketSession.readyPlayerIds;
    const idx = readyList.indexOf(playerId);
    if (idx === -1) {
      readyList.push(playerId);
    } else {
      readyList.splice(idx, 1);
    }

    this.broadcast();
    this.checkMarketSessionReady();
    return { ok: true };
  }

  private checkMarketSessionReady(): void {
    if (this.state.phase !== 'MARKET_SESSION' || !this.state.marketSession?.active) return;

    const requiredHumans = this.state.players.filter(
      (p) => !p.isBankrupt && !p.isBot && !p.isAutoPlay && p.connected
    );
    const readySet = new Set(this.state.marketSession.readyPlayerIds);
    const allReady = requiredHumans.every((p) => readySet.has(p.id));

    if (allReady) {
      this.closeMarketSession('all_ready');
    }
  }

  private runAiWeeklyStockTrades(): number {
    if (this.marketAiSettled) return 0;
    this.marketAiSettled = true;

    let tradeCount = 0;
    const autoTraders = this.state.players.filter(
      (p) => !p.isBankrupt && (p.isBot || p.isAutoPlay || !p.connected)
    );

    for (const trader of autoTraders) {
      // Take profit on any holding up >= 12%
      for (const [code, h] of Object.entries({ ...trader.holdings })) {
        const st = this.state.stocks[code];
        if (!st || h.shares <= 0) continue;
        if (st.price >= h.avgCost * 1.12) {
          const sellQty = Math.max(1, Math.floor(h.shares / 2));
          const proceeds = sellQty * st.price;
          const remaining = h.shares - sellQty;
          if (remaining <= 0) delete trader.holdings[code];
          else trader.holdings[code] = { shares: remaining, avgCost: h.avgCost };
          this.applyCashDelta(trader.id, proceeds, '股票交易');
          tradeCount++;
        }
      }

      // Cover profitable AI shorts (>= 10% drop)
      for (const [code, s] of Object.entries({ ...(trader.shortPositions ?? {}) })) {
        const st = this.state.stocks[code];
        if (!st || s.shares <= 0) continue;
        if (st.price <= s.avgEntryPrice * 0.9) {
          const payout = Math.max(0, Math.round((2 * s.avgEntryPrice - st.price) * s.shares));
          delete trader.shortPositions![code];
          this.applyCashDelta(trader.id, payout, '股票交易');
          tradeCount++;
        }
      }

      // Light AI shorting on sharp spikes (+8%+) for volatile stocks (8888, 0700, 1810)
      if (trader.cash > 7000) {
        const volatileCodes = ['8888', '0700', '1810'];
        const spiked = volatileCodes
          .map((c) => this.state.stocks[c])
          .find((st) => st && st.previousPrice > 0 && (st.price - st.previousPrice) / st.previousPrice >= 0.08);
        if (spiked && Math.random() < 0.45) {
          const budget = Math.min(1200, Math.floor(trader.cash * 0.1));
          const qty = Math.floor(budget / spiked.price);
          if (qty > 0) {
            const collateral = qty * spiked.price;
            if (!trader.shortPositions) trader.shortPositions = {};
            const prev = trader.shortPositions[spiked.code];
            if (prev && prev.shares > 0) {
              const nextShares = prev.shares + qty;
              const nextAvg = (prev.shares * prev.avgEntryPrice + collateral) / nextShares;
              trader.shortPositions[spiked.code] = { shares: nextShares, avgEntryPrice: nextAvg };
            } else {
              trader.shortPositions[spiked.code] = { shares: qty, avgEntryPrice: spiked.price };
            }
            this.applyCashDelta(trader.id, -collateral, '股票交易');
            tradeCount++;
          }
        }
      }

      // Buy a modest position if ample cash (> $6,000)
      if (trader.cash > 6000) {
        const candidate = HK_STOCKS[Math.floor(Math.random() * HK_STOCKS.length)];
        const st = this.state.stocks[candidate.code];
        if (st && st.price > 0) {
          const budget = Math.min(1800, Math.floor(trader.cash * 0.14));
          const qty = Math.floor(budget / st.price);
          if (qty > 0) {
            const cost = qty * st.price;
            const prev = trader.holdings[st.code] ?? { shares: 0, avgCost: 0 };
            const totalShares = prev.shares + qty;
            const newAvg = (prev.shares * prev.avgCost + cost) / totalShares;
            trader.holdings[st.code] = {
              shares: totalShares,
              avgCost: Math.round(newAvg * 100) / 100,
            };
            this.applyCashDelta(trader.id, -cost, '股票交易');
            tradeCount++;
          }
        }
      }
    }

    return tradeCount;
  }

  private closeMarketSession(reason: 'all_ready' | 'timeout'): void {
    if (this.state.phase !== 'MARKET_SESSION' || !this.state.marketSession?.active) return;

    if (this.marketSessionTimer) {
      clearTimeout(this.marketSessionTimer);
      this.marketSessionTimer = null;
    }

    const aiTrades = this.runAiWeeklyStockTrades();
    this.state.marketSession = null;

    const activePlayer = this.getActivePlayer();
    const summary =
      reason === 'all_ready'
        ? `開市結束${aiTrades > 0 ? `（AI ${aiTrades} 筆）` : ''} · ${activePlayer?.name ?? ''} 回合`
        : `開市結束 · ${activePlayer?.name ?? ''} 回合`;

    this.setToast(summary, 'gold');
    this.enterWaitingRoll();
  }

  // =========================================================================
  // 100% Cash-Collateralized Short Selling (做空 / 買跌 / 平空)
  // =========================================================================

  public computeNetWorth(player: PlayerState): number {
    let total = player.cash;
    for (const prop of Object.values(this.state.properties)) {
      if (prop.ownerId === player.id) {
        const tile = getTileById(prop.tileId);
        total += (tile?.price ?? 0) + prop.houses * (tile?.houseCost ?? 0);
      }
    }
    for (const [code, h] of Object.entries(player.holdings ?? {})) {
      const st = this.state.stocks[code];
      if (st && h.shares > 0) {
        total += st.price * h.shares;
      }
    }
    total += this.getShortEquity(player);
    if (this.state.pendingDebt?.debtorId === player.id) {
      total -= this.state.pendingDebt.amountOwed;
    }
    return Math.round(total);
  }

  public getStateForPlayer(viewerPlayerId?: string): RoomState {
    const stockLeakRegex = /(買入|沽出|賣出|買升|買跌|做空|平空|爆倉|股息|0005|0001|0066|0700|1810|8888)/;
    const rawBanner =
      (viewerPlayerId ? this.cashBannerByPlayer.get(viewerPlayerId) : null) ?? this.publicCashBanner;
    const cashBannerEvent = rawBanner && Date.now() < rawBanner.endsAt ? rawBanner : null;
    return {
      ...this.state,
      cashBannerEvent,
      activeDuel: this.duelController.getMaskedForViewer(viewerPlayerId),
      players: this.state.players.map((p) => {
        const netWorth = this.computeNetWorth(p);
        if (viewerPlayerId && p.id === viewerPlayerId) {
          return { ...p, netWorth };
        }
        // Strip opponents' stock holdings, short positions, and insider tip for strict privacy
        return {
          ...p,
          holdings: {},
          shortPositions: {},
          insiderTip: null,
          netWorth,
        };
      }),
      recentDeltas: this.state.recentDeltas.map((d) => {
        if (viewerPlayerId && d.playerId === viewerPlayerId) return d;
        if (stockLeakRegex.test(d.reason)) {
          return { ...d, reason: '股票交易' };
        }
        return d;
      }),
    };
  }

  public getSocketEntries(): Array<[string, string]> {
    return Array.from(this.socketByPlayerId.entries());
  }

  public getShortEquity(player: PlayerState): number {
    let total = 0;
    for (const [code, pos] of Object.entries(player.shortPositions ?? {})) {
      if (!pos || pos.shares <= 0) continue;
      const curPrice = this.state.stocks[code]?.price ?? pos.avgEntryPrice;
      const equity = Math.max(0, (2 * pos.avgEntryPrice - curPrice) * pos.shares);
      total += equity;
    }
    return total;
  }

  public openShort(playerId: string, stockCode: string, qty: number): { ok: boolean; error?: string } {
    const access = this.validateStockTradeAccess(playerId);
    if (!access.ok || !access.player) return { ok: false, error: access.error };
    const player = access.player;
    const stock = this.state.stocks[stockCode];
    if (!stock) return { ok: false, error: '找不到股票' };
    const shares = Math.floor(qty);
    if (!Number.isInteger(shares) || shares <= 0) return { ok: false, error: '股數無效' };

    const collateral = stock.price * shares;
    if (player.cash < collateral) {
      return { ok: false, error: '現金不足以鎖定保證金' };
    }

    player.cash -= collateral;
    if (!player.shortPositions) player.shortPositions = {};
    const existing = player.shortPositions[stockCode];
    if (existing && existing.shares > 0) {
      const nextShares = existing.shares + shares;
      const nextAvg = (existing.shares * existing.avgEntryPrice + shares * stock.price) / nextShares;
      player.shortPositions[stockCode] = { shares: nextShares, avgEntryPrice: nextAvg };
    } else {
      player.shortPositions[stockCode] = { shares, avgEntryPrice: stock.price };
    }

    this.broadcast();
    return { ok: true };
  }

  public closeShort(playerId: string, stockCode: string, qty: number): { ok: boolean; error?: string } {
    const access = this.validateStockTradeAccess(playerId);
    if (!access.ok || !access.player) return { ok: false, error: access.error };
    const player = access.player;
    const stock = this.state.stocks[stockCode];
    if (!stock) return { ok: false, error: '找不到股票' };
    const pos = player.shortPositions?.[stockCode];
    if (!pos || pos.shares <= 0) return { ok: false, error: '無持倉可平' };

    const closeQty = Math.min(pos.shares, Math.floor(qty));
    if (closeQty <= 0) return { ok: false, error: '股數無效' };

    const payout = Math.max(0, (2 * pos.avgEntryPrice - stock.price) * closeQty);
    player.cash += Math.round(payout);

    const remaining = pos.shares - closeQty;
    if (remaining <= 0 && player.shortPositions) {
      delete player.shortPositions[stockCode];
    } else if (player.shortPositions) {
      player.shortPositions[stockCode] = { shares: remaining, avgEntryPrice: pos.avgEntryPrice };
    }

    this.broadcast();
    return { ok: true };
  }

  public autoLiquidateShorts(): void {
    for (const player of this.state.players) {
      if (player.isBankrupt || !player.shortPositions) continue;
      for (const [code, pos] of Object.entries(player.shortPositions)) {
        if (!pos || pos.shares <= 0) continue;
        const curPrice = this.state.stocks[code]?.price ?? pos.avgEntryPrice;
        if (curPrice >= 2 * pos.avgEntryPrice) {
          delete player.shortPositions[code];
        }
      }
    }
  }

  private isDayTransitionActive(): boolean {
    return Boolean(this.state.dayTransition && Date.now() < this.state.dayTransition.endsAt);
  }

  private triggerDayTransitionPause(onComplete: () => void, subNote?: string): void {
    if (this.dayTransitionTimer) {
      clearTimeout(this.dayTransitionTimer);
      this.dayTransitionTimer = null;
    }
    this.clearAllTimers();
    this.state.turnExpiresAt = null;
    const now = Date.now();
    const dow = this.state.dayOfWeek;
    const tag =
      dow === 1 ? '集體開市' : dow >= 2 && dow <= 5 ? '開市中' : dow === 6 ? '拍賣日' : '休市';

    this.state.dayTransition = {
      id: randomId('dayt'),
      week: this.state.weekNumber,
      dayOfWeek: dow,
      label: DAY_NAMES_HK[dow] ?? `星期${dow}`,
      tag,
      subNote,
      startedAt: now,
      endsAt: now + DAY_TRANSITION_PAUSE_MS,
    };
    this.broadcast();

    this.dayTransitionTimer = setTimeout(() => {
      this.dayTransitionTimer = null;
      this.state.dayTransition = null;
      try {
        onComplete();
      } catch {
        this.enterWaitingRoll();
      }
    }, DAY_TRANSITION_PAUSE_MS);
  }

  private validateStockTradeAccess(playerId: string): { ok: boolean; player?: PlayerState; error?: string } {
    if (this.isDayTransitionActive()) {
      return { ok: false, error: '換日過場中' };
    }
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) {
      return { ok: false, error: '玩家無法交易港股' };
    }
    if (this.state.pendingDebt) {
      return { ok: false, error: '籌資清償進行中，暫停一般港股交易' };
    }
    const isCollectiveOpen =
      this.state.phase === 'MARKET_SESSION' && Boolean(this.state.marketSession?.active);
    if (isCollectiveOpen) {
      return { ok: true, player };
    }

    // Sat-Sun: market closed (read-only)
    if (this.state.dayOfWeek >= 6) {
      return { ok: false, error: '港股週末休市，逢星期一至五開市交易' };
    }
    if (this.state.phase === 'AUCTION') {
      return { ok: false, error: '拍賣進行中，暫停港股交易' };
    }
    if (this.state.phase === 'GAME_OVER' || this.state.phase === 'LOBBY') {
      return { ok: false, error: '目前無法交易港股' };
    }
    // Tue-Fri (and Mon post-session): open during the player's own turn
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '星期二至五請於自己回合內交易港股' };
    }
    return { ok: true, player };
  }

  public buyStock(playerId: string, code: string, shares: number): { ok: boolean; error?: string } {
    const access = this.validateStockTradeAccess(playerId);
    if (!access.ok || !access.player) {
      return { ok: false, error: access.error };
    }
    const player = access.player;
    const stock = this.state.stocks[code];
    if (!stock) return { ok: false, error: '找不到該股票代號' };
    const qty = Math.floor(shares);
    if (qty <= 0) return { ok: false, error: '股數無效' };
    const cost = qty * stock.price;
    if (player.cash < cost) return { ok: false, error: '現金不足' };

    const prev = player.holdings[code] ?? { shares: 0, avgCost: 0 };
    const totalShares = prev.shares + qty;
    const newAvg = (prev.shares * prev.avgCost + cost) / totalShares;
    player.holdings[code] = {
      shares: totalShares,
      avgCost: Math.round(newAvg * 100) / 100,
    };

    this.applyCashDelta(player.id, -cost, `買升 ${code} ${qty}股`);
    this.setToast(`${player.name} 已操作股票`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public sellStock(playerId: string, code: string, shares: number): { ok: boolean; error?: string } {
    const access = this.validateStockTradeAccess(playerId);
    if (!access.ok || !access.player) {
      return { ok: false, error: access.error };
    }
    const player = access.player;
    const stock = this.state.stocks[code];
    if (!stock) return { ok: false, error: '找不到該股票代號' };
    const prev = player.holdings[code];
    const qty = Math.floor(shares);
    if (!prev || qty <= 0 || prev.shares < qty) {
      return { ok: false, error: '持股數量不足' };
    }

    const proceeds = qty * stock.price;
    const remaining = prev.shares - qty;
    if (remaining <= 0) {
      delete player.holdings[code];
    } else {
      player.holdings[code] = { shares: remaining, avgCost: prev.avgCost };
    }

    this.applyCashDelta(player.id, proceeds, `賣出 ${code} ${qty}股`);
    this.setToast(`${player.name} 已操作股票`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  private tickStockMarket(): void {
    let activeNews: (typeof MARKET_NEWS_POOL)[number] | null = null;
    if (this.state.turnNumber >= this.nextMarketNewsTurn) {
      activeNews = MARKET_NEWS_POOL[Math.floor(Math.random() * MARKET_NEWS_POOL.length)];
      this.nextMarketNewsTurn = this.state.turnNumber + 4 + Math.floor(Math.random() * 3);
      this.state.lastMarketNews = {
        id: randomId('news'),
        headline: activeNews.headline,
        affectedSector: activeNews.affectedSector,
        bias: activeNews.bias,
        timestamp: Date.now(),
      };
      this.pushStockFlash(activeNews.headline, activeNews.bias >= 0 ? 'emerald' : 'crimson');
    }

    // Apply primed INSIDER_TIP surge on its exact target trading day (Mon-Fri)
    const shouldApplySurge =
      this.pendingSurgeStockCode !== null &&
      (this.pendingSurgeTargetDay === null || this.state.dayNumber >= this.pendingSurgeTargetDay);
    const surgeCode = shouldApplySurge ? this.pendingSurgeStockCode : null;
    if (shouldApplySurge) {
      this.pendingSurgeStockCode = null;
      this.pendingSurgeTargetDay = null;
    }

    for (const def of HK_STOCKS) {
      const st = this.state.stocks[def.code];
      if (!st) continue;
      const prevClose = st.price;
      st.previousPrice = prevClose;

      let pctMove = (Math.random() * 2 - 1) * def.volatility;
      if (surgeCode && def.code === surgeCode) {
        // Insider tip guaranteed surge (+16% to +24%)
        pctMove = 0.16 + Math.random() * 0.08;
      } else if (activeNews && (activeNews.affectedSector === 'all' || activeNews.affectedSector === def.sector)) {
        pctMove += activeNews.bias;
      }
      const meanPull = ((def.initialPrice - prevClose) / def.initialPrice) * 0.08;
      let nextPrice = Math.round(prevClose * (1 + pctMove + (surgeCode === def.code ? 0 : meanPull)));
      if (nextPrice === prevClose) {
        nextPrice += surgeCode === def.code ? 2 : Math.random() < 0.5 ? 1 : -1;
      }
      nextPrice = Math.max(def.minPrice, Math.min(def.maxPrice, nextPrice));

      const candle = buildCandle(
        def,
        prevClose,
        nextPrice,
        this.state.dayNumber,
        this.state.weekNumber,
        this.state.dayOfWeek
      );
      st.price = candle.close;
      st.candles = [...(st.candles ?? []).slice(-23), candle];
      st.history = st.candles.map((c) => c.close);

      // Emit public 股價快訊 for notable >= 6% daily moves (no player names, no INSIDER_TIP leak)
      if (prevClose > 0) {
        const realPct = (st.price - prevClose) / prevClose;
        if (Math.abs(realPct) >= 0.06) {
          const pctLabel = `${realPct >= 0 ? '+' : ''}${Math.round(realPct * 100)}%`;
          this.pushStockFlash(
            `${st.code} ${pctLabel} ${realPct >= 0 ? '急升' : '急挫'}`,
            realPct >= 0 ? 'emerald' : 'crimson'
          );
        }
      }
    }
    this.autoLiquidateShorts();
  }

  private pushStockFlash(headline: string, tone: 'emerald' | 'crimson' | 'gold'): void {
    const entry = {
      id: randomId('fl'),
      headline,
      tone,
      timestamp: Date.now(),
    };
    this.state.stockFlashes = [entry, ...(this.state.stockFlashes ?? [])].slice(0, 5);
    this.state.lastMarketNews = {
      id: entry.id,
      headline,
      affectedSector: 'all',
      bias: tone === 'crimson' ? -0.08 : 0.08,
      timestamp: entry.timestamp,
    };
  }

  // =========================================================================
  // SPECIAL INVENTORY ITEMS (稀世道具)
  // =========================================================================

  public useItem(
    playerId: string,
    itemId: string,
    tileId?: number
  ): { ok: boolean; message?: string; error?: string } {
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    const idx = player.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return { ok: false, error: '背包中沒有此道具' };

    const item = player.inventory[idx];

    if (item.type === 'RENT_SHIELD' || item.type === 'TAX_WAIVER') {
      return { ok: false, error: '此道具為被動護盾，遇上租金或稅項時將自動觸發' };
    }

    if (item.type === 'FREE_BUILD') {
      const ownedProps = Object.values(this.state.properties).filter((prop) => {
        const t = getTileById(prop.tileId);
        return prop.ownerId === playerId && t?.type === 'property' && prop.houses < 5;
      });
      const targetProp =
        (tileId !== undefined ? ownedProps.find((p) => p.tileId === tileId) : ownedProps[0]) ??
        ownedProps[0];

      if (!targetProp) {
        return { ok: false, error: '你目前沒有可免費加建的物業' };
      }

      player.inventory.splice(idx, 1);
      targetProp.houses += 1;
      const tileName = getTileById(targetProp.tileId)?.name ?? '物業';
      const grade = targetProp.houses === 5 ? '五星酒店' : `第 ${targetProp.houses} 棟洋房`;
      this.setToast(`${player.name} 使用「免費加建券」，於 ${tileName} 免費建成${grade}！`, 'gold');
      this.broadcast();
      return { ok: true, message: `已於 ${tileName} 免費加建${grade}` };
    }

    if (item.type === 'INSIDER_TIP') {
      player.inventory.splice(idx, 1);
      const target = getNextTradingDayTarget(this.state.dayNumber, this.state.dayOfWeek);
      if (!this.pendingSurgeStockCode) {
        const chosen = HK_STOCKS[Math.floor(Math.random() * HK_STOCKS.length)];
        this.pendingSurgeStockCode = chosen.code;
      }
      this.pendingSurgeTargetDay = target.targetDay;
      const stock = this.state.stocks[this.pendingSurgeStockCode];
      player.insiderTip = {
        stockCode: stock.code,
        stockName: stock.name,
        targetDay: target.targetDay,
      };
      this.pushCardReveal({
        recipientId: player.id,
        recipientName: player.name,
        recipientColor: player.color,
        category: 'SKILL',
        title: '內幕貼士啟動',
        description: `機密消息指 ${target.label} 焦點股將大幅抽升，請把握交易時段部署。`,
        effectLabel: `鎖定 ${target.label} 急升股`,
        tone: 'special',
        iconKey: 'insider_tip',
        savedToHand: false,
        sourceLabel: '道具啟用',
        requiresConfirm: false,
      });
      this.setToast(
        `${player.name} 啟用了「內幕貼士」，已掌握 ${target.label} 急升焦點股！`,
        'gold'
      );
      this.broadcast();
      return { ok: true, message: `內幕消息：${target.label} ${stock.code} ${stock.name} 勢必急升！` };
    }

    return { ok: false, error: '無法使用此道具' };
  }

  private nudgeSingleStockWithCandle(code: string, pct: number): void {
    const def = HK_STOCKS.find((s) => s.code === code);
    const st = this.state.stocks[code];
    if (!def || !st) return;
    const prevClose = st.price;
    st.previousPrice = prevClose;
    let nextPrice = Math.round(prevClose * (1 + pct));
    if (nextPrice === prevClose) nextPrice += pct >= 0 ? 1 : -1;
    nextPrice = Math.max(def.minPrice, Math.min(def.maxPrice, nextPrice));
    const candle = buildCandle(
      def,
      prevClose,
      nextPrice,
      this.state.dayNumber,
      this.state.weekNumber,
      this.state.dayOfWeek
    );
    st.price = candle.close;
    st.candles = [...(st.candles ?? []).slice(-23), candle];
    st.history = st.candles.map((c) => c.close);
    const shockPct = prevClose > 0 ? Math.round(((st.price - prevClose) / prevClose) * 100) : Math.round(pct * 100);
    this.pushStockFlash(
      `${st.code} ${shockPct >= 0 ? '+' : ''}${shockPct}% ${shockPct >= 0 ? '拉升' : '回吐'}`,
      shockPct >= 0 ? 'emerald' : 'crimson'
    );
    this.autoLiquidateShorts();
  }

  private findNearestUnownedProperty(fromTileId: number): number | null {
    const visited = new Set<number>([fromTileId]);
    const queue = [fromTileId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const tile = getTileById(cur);
      if (!tile) continue;
      if (cur !== fromTileId && tile.type === 'property' && !this.state.properties[cur]) {
        return cur;
      }
      for (const nb of tile.neighbors) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    return null;
  }

  private applyCustomCardEffect(active: PlayerState, card: HKCard): boolean {
    const effect = card.customEffect;
    if (!effect) return false;
    switch (effect) {
      case 'RENT_BONUS': {
        const count = Object.values(this.state.properties).filter(
          (p) => p.ownerId === active.id
        ).length;
        const amt = Math.max(300, Math.min(1500, count * 150));
        this.applyCashDelta(active.id, amt, card.title, active.position);
        this.setToast(`${active.name}：${card.title} +${formatHKD(amt)}`, 'emerald');
        return false;
      }
      case 'HOUSE_BONUS': {
        const lvls = Object.values(this.state.properties)
          .filter((p) => p.ownerId === active.id)
          .reduce((s, p) => s + p.houses, 0);
        const amt = Math.max(300, Math.min(1600, lvls * 200));
        this.applyCashDelta(active.id, amt, card.title, active.position);
        this.setToast(`${active.name}：${card.title} +${formatHKD(amt)}`, 'emerald');
        return false;
      }
      case 'VOUCHER_ALL': {
        for (const p of this.state.players) {
          if (p.isBankrupt) continue;
          const amt = p.id === active.id ? 800 : 300;
          this.applyCashDelta(p.id, amt, card.title);
        }
        this.setToast(`${active.name}：全民派消費券！全員 +$300，${active.name} 共得 +$800`, 'emerald');
        return false;
      }
      case 'MTR_SHARES': {
        const st = this.state.stocks['0066'];
        if (st) {
          const prev = active.holdings['0066'] ?? { shares: 0, avgCost: 0 };
          const totalShares = prev.shares + 2;
          const newAvg = (prev.shares * prev.avgCost + st.price * 2) / totalShares;
          active.holdings['0066'] = {
            shares: totalShares,
            avgCost: Math.round(newAvg * 100) / 100,
          };
          this.setToast(`${active.name} 獲贈 2 股 0066 港鐵公司！`, 'emerald');
        }
        return false;
      }
      case 'BLUECHIP_UP': {
        const pool = ['0005', '0001', '0066'];
        const code = pool[Math.floor(Math.random() * pool.length)];
        this.nudgeSingleStockWithCandle(code, 0.08);
        this.setToast(`藍籌重磅利好：${code} 即時急升 +8%！`, 'emerald');
        return false;
      }
      case 'EXTRA_ROLL': {
        this.state.pendingExtraRoll = true;
        this.setToast(`${active.name}：順風再擲一次！`, 'gold');
        return false;
      }
      case 'JUMP_UNOWNED': {
        const dest = this.findNearestUnownedProperty(active.position);
        if (dest === null) {
          this.applyCashDelta(active.id, 500, card.title, active.position);
          this.setToast(`${active.name}：全場物業已售罄，改發 +$500`, 'emerald');
          return false;
        }
        const from = active.position;
        active.position = dest;
        active.lastTileId = null;
        this.state.phase = 'MOVING';
        this.state.lastMove = {
          id: randomId('mv'),
          playerId: active.id,
          from,
          to: dest,
          path: [dest],
          movePath: [from, dest],
          isInitialRoll: false,
          passedGo: false,
          dice: this.state.lastDice ?? 1,
          timestamp: Date.now(),
        };
        this.broadcast();
        this.phaseTimer = setTimeout(() => {
          this.resolveLanding(active, dest, this.state.lastDice ?? 3);
        }, 650);
        return true; // handled async transition
      }
      case 'SLOW_NEXT_ROLL': {
        active.maxNextRoll = 3;
        this.setToast(`${active.name}：訊號故障延誤，下一次擲骰限 1–3 點`, 'crimson');
        return false;
      }
      case 'TYPHOON_ALL_DOWN': {
        for (const def of HK_STOCKS) {
          this.nudgeSingleStockWithCandle(def.code, -0.05);
        }
        this.setToast(`十號風球懸掛：全線港股即時下跌 -5%！`, 'crimson');
        return false;
      }
      case 'PENNY_DOWN': {
        this.nudgeSingleStockWithCandle('8888', -0.12);
        this.setToast(`細價股斬倉潮：8888 旺角細價股急瀉 -12%！`, 'crimson');
        return false;
      }
      case 'TECH_DOWN': {
        this.nudgeSingleStockWithCandle('0700', -0.08);
        this.setToast(`科技板塊回吐：0700 騰訊控股下跌 -8%！`, 'crimson');
        return false;
      }
      case 'WINDOW_INSPECT': {
        const lvls = Object.values(this.state.properties)
          .filter((p) => p.ownerId === active.id)
          .reduce((s, p) => s + p.houses, 0);
        const amt = Math.max(200, Math.min(2000, lvls * 200));
        this.applyCashDelta(active.id, -amt, card.title, active.position);
        this.setToast(`${active.name}：${card.title} -${formatHKD(amt)}`, 'crimson');
        return this.checkBankruptcy(active);
      }
      case 'LEAK_PAY_ALL': {
        const others = this.state.players.filter((p) => !p.isBankrupt && p.id !== active.id);
        const total = others.length * 200;
        if (total > 0) {
          this.applyCashDelta(active.id, -total, card.title, active.position);
          for (const o of others) this.applyCashDelta(o.id, 200, card.title);
          this.setToast(`${active.name}：${card.title}，共賠付 -${formatHKD(total)}`, 'crimson');
        }
        return this.checkBankruptcy(active);
      }
      case 'STAMP_DUTY': {
        const amt = Math.max(300, Math.min(1500, Math.round(active.cash * 0.1)));
        this.applyCashDelta(active.id, -amt, card.title, active.position);
        this.setToast(`${active.name}：${card.title} -${formatHKD(amt)}`, 'crimson');
        return this.checkBankruptcy(active);
      }
      case 'CHARITY_LOWEST': {
        const alive = this.state.players.filter((p) => !p.isBankrupt);
        if (alive.length <= 1) return false;
        const minCash = Math.min(...alive.map((p) => p.cash));
        const receiver = alive.find((p) => p.cash === minCash && p.id !== active.id);
        if (!receiver) {
          this.setToast(`${active.name} 已是現金最少玩家，免捐善款`, 'neutral');
          return false;
        }
        this.applyCashDelta(active.id, -400, card.title, active.position);
        this.applyCashDelta(receiver.id, 400, card.title);
        this.setToast(`${active.name} 向 ${receiver.name} 捐贈 $400 善款`, 'crimson');
        return this.checkBankruptcy(active);
      }
    }
  }

  public confirmCard(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '無效操作' };
    }
    const action = this.state.pendingAction;
    if (!action || action.type !== 'CARD_REVEAL' || !action.card) {
      return { ok: false, error: '沒有待確認的卡片' };
    }

    this.clearAllTimers();
    const card = action.card;
    this.state.pendingAction = null;

    if (card.customEffect) {
      const handled = this.applyCustomCardEffect(active, card);
      if (handled) return { ok: true };
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    if (card.cashDelta) {
      this.applyCashDelta(active.id, card.cashDelta, card.title, active.position);
      this.setToast(
        `${active.name}：${card.title} (${card.cashDelta > 0 ? '+' : ''}${formatHKD(card.cashDelta)})`,
        card.cashDelta > 0 ? 'emerald' : 'crimson'
      );
      if (this.checkBankruptcy(active)) return { ok: true };
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    if (card.goToJail) {
      this.sendToJail(active, `${active.name}：${card.title}，直接進入赤柱監獄！`);
      return { ok: true };
    }

    if (card.moveTo !== undefined) {
      const from = active.position;
      const to = card.moveTo;
      active.position = to;
      active.lastTileId = null;
      this.state.phase = 'MOVING';
      this.state.lastMove = {
        id: randomId('mv'),
        playerId: active.id,
        from,
        to,
        path: [to],
        movePath: [from, to],
        isInitialRoll: false,
        passedGo: false,
        dice: this.state.lastDice ?? 1,
        timestamp: Date.now(),
      };
      this.broadcast();

      this.phaseTimer = setTimeout(() => {
        const diceTotal = this.state.lastDice ?? 4;
        this.resolveLanding(active, to, diceTotal);
      }, 650);
      return { ok: true };
    }

    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public buildHouse(playerId: string, tileId: number): { ok: boolean; error?: string } {
    if (this.state.phase === 'MARKET_SESSION') {
      return { ok: false, error: '週一集體開市中，請於正常回合興建洋房' };
    }
    if (this.state.phase === 'AUCTION') {
      return { ok: false, error: '拍賣進行中，請稍後再興建洋房' };
    }
    if (this.state.phase === 'GAME_OVER') {
      return { ok: false, error: '遊戲已結束' };
    }
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合興建洋房' };
    }
    const tile = getTileById(tileId);
    const prop = this.state.properties[tileId];
    if (!tile || tile.type !== 'property' || !tile.houseCost || !prop || prop.ownerId !== playerId) {
      return { ok: false, error: '你未擁有此地皮' };
    }
    if (active.position !== tileId) {
      return { ok: false, error: '需踩返此格先可加建洋房' };
    }
    if (this.state.upgradedThisLanding) {
      return { ok: false, error: '本次停留已加建過一次' };
    }
    if (prop.houses >= 5) {
      return { ok: false, error: '已達最高級別（五星酒店）' };
    }
    if (active.cash < tile.houseCost) {
      return { ok: false, error: '現金不足' };
    }

    this.applyCashDelta(active.id, -tile.houseCost, `興建 ${tile.name}`, tile.id);
    prop.houses += 1;
    this.state.upgradedThisLanding = true;
    const label = prop.houses === 5 ? '五星酒店' : `第 ${prop.houses} 棟洋房`;
    this.setToast(`${active.name} 於 ${tile.name} 興建了${label}`, 'gold');

    if (this.state.phase === 'ACTION_REQUIRED' && this.state.pendingAction?.type === 'BUILD_OR_END') {
      this.clearAllTimers();
      this.state.pendingAction = null;
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    this.broadcast();
    return { ok: true };
  }

  public respondCardChoice(playerId: string, useVoucher: boolean): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前沒有待決定的卡片選擇' };
    }
    const action = this.state.pendingAction;
    if (!action || action.tileId === undefined) {
      return { ok: false, error: '無效操作' };
    }
    const tile = getTileById(action.tileId);
    if (!tile) return { ok: false, error: '找不到車站' };
    const lineColor = MTR_LINE_META[tile.line]?.color ?? '#D4AF37';

    this.clearAllTimers();
    this.state.pendingAction = null;

    if (action.type === 'RENT_SHIELD_CHOICE') {
      const rent = action.price ?? 0;
      const owner = this.state.players.find((p) => p.id === action.ownerId);
      if (useVoucher) {
        const idx = active.inventory.findIndex((it) => it.type === 'RENT_SHIELD');
        if (idx === -1) return { ok: false, error: '卡袋中沒有免租金牌' };
        active.inventory.splice(idx, 1);
        this.setLandingFeedback({
          playerId: active.id,
          playerName: active.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          ownerId: owner?.id,
          ownerName: owner?.name,
          amount: 0,
          kind: 'shield',
          summary: '已使用免租金牌',
        });
        this.showRentWaivedBanner(active, owner ?? null, tile.name, () => {
          this.finishOrRepeatTurn(active);
        });
        return { ok: true };
      } else {
        if (this.chargePlayerOrEnterDebt(active, rent, owner?.id ?? null, '租金', tile.id, 'advance_turn')) {
          return { ok: true };
        }
        this.setLandingFeedback({
          playerId: active.id,
          playerName: active.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          ownerId: owner?.id,
          ownerName: owner?.name,
          amount: -rent,
          kind: 'rent',
          summary: '繳付租金',
        });
        this.showRentCashBanner(active, owner ?? null, tile.name, rent, () => {
          this.finishOrRepeatTurn(active);
        });
        return { ok: true };
      }
    }

    if (action.type === 'TAX_WAIVER_CHOICE') {
      const tax = action.price ?? 1000;
      if (useVoucher) {
        const idx = active.inventory.findIndex((it) => it.type === 'TAX_WAIVER');
        if (idx === -1) return { ok: false, error: '卡袋中沒有差餉豁免書' };
        active.inventory.splice(idx, 1);
        this.setLandingFeedback({
          playerId: active.id,
          playerName: active.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          amount: 0,
          kind: 'shield',
          summary: '已使用差餉豁免書',
        });
        this.setToast(`${active.name} 使用「差餉豁免書」，免繳 ${tile.name} ${formatHKD(tax)}！`, 'emerald');
      } else {
        if (this.chargePlayerOrEnterDebt(active, tax, null, '稅項', tile.id, 'advance_turn')) {
          return { ok: true };
        }
        this.setLandingFeedback({
          playerId: active.id,
          playerName: active.name,
          tileId: tile.id,
          tileName: tile.name,
          lineColor,
          amount: -tax,
          kind: 'tax',
          summary: '繳納庫房稅項',
        });
        this.setToast(`${active.name} 保留豁免書，照繳 ${tile.name} ${formatHKD(tax)}`, 'crimson');
      }
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    if (action.type === 'SUPPLY_CHOICE') {
      if (useVoucher) {
        // Draw 1 Chance card
        const pool = HK_CARDS.filter((c) => c.deck === 'chance');
        const card = pool[Math.floor(Math.random() * pool.length)];
        const vis = this.mapHkCardVisual(card);
        this.state.phase = 'ACTION_REQUIRED';
        this.state.pendingAction = {
          type: 'CARD_REVEAL',
          tileId: tile.id,
          card,
        };
        this.pushCardReveal({
          recipientId: active.id,
          recipientName: active.name,
          recipientColor: active.color,
          category: 'CHANCE',
          title: card.title,
          description: card.description,
          effectLabel: vis.effectLabel,
          tone: vis.tone,
          iconKey: vis.iconKey,
          savedToHand: false,
          sourceLabel: '休憩補給站',
          requiresConfirm: true,
        });
        this.setToast(`${active.name} 於補給站選擇抽取機會卡：${card.title}`, 'gold');
        this.armTurnTimer();
        this.broadcast();
        this.scheduleAutoActionIfNeeded();
        return { ok: true };
      }
      this.applyCashDelta(active.id, 400, `休憩補給 (${tile.name})`, tile.id);
      this.setLandingFeedback({
        playerId: active.id,
        playerName: active.name,
        tileId: tile.id,
        tileName: tile.name,
        lineColor,
        amount: 400,
        kind: 'bonus',
        summary: '補給現金獎勵',
      });
      this.setToast(`${active.name} 於休憩補給站領取 $400 現金！`, 'emerald');
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    if (action.type === 'BUILD_OR_END') {
      const prop = this.state.properties[tile.id];
      if (!useVoucher || !prop || prop.ownerId !== active.id || prop.houses >= 5 || this.state.upgradedThisLanding) {
        this.finishOrRepeatTurn(active);
        return { ok: true };
      }
      const idx = active.inventory.findIndex((it) => it.type === 'FREE_BUILD');
      if (idx === -1) return { ok: false, error: '卡袋中沒有免費加建券' };
      active.inventory.splice(idx, 1);
      prop.houses += 1;
      this.state.upgradedThisLanding = true;
      const grade = prop.houses === 5 ? '五星酒店' : `第 ${prop.houses} 棟洋房`;
      this.setToast(`${active.name} 使用「免費加建券」，於 ${tile.name} 免費升級${grade}！`, 'gold');
      this.finishOrRepeatTurn(active);
      return { ok: true };
    }

    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public skipBuild(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前無需跳過加建' };
    }
    if (this.state.pendingAction?.type !== 'BUILD_OR_END') {
      return { ok: false, error: '無效操作' };
    }
    this.clearAllTimers();
    this.state.pendingAction = null;
    this.setToast(`${active.name} 暫不加建洋房`, 'neutral');
    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public endTurn(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'END_TURN') {
      return { ok: false, error: '目前無法結束回合' };
    }
    this.advanceToNextPlayer();
    return { ok: true };
  }

  private sendToJail(player: PlayerState, message: string): void {
    this.clearAllTimers();
    player.position = JAIL_TILE_ID;
    player.lastTileId = null;
    player.inJail = true;
    player.jailTurns = 0;
    this.state.pendingAction = null;
    this.state.phase = 'END_TURN';
    this.state.turnExpiresAt = null;
    this.setToast(message, 'crimson');
    this.broadcast();

    this.phaseTimer = setTimeout(() => {
      this.advanceToNextPlayer();
    }, 1100);
  }

  private checkStarVictory(): boolean {
    if (this.state.phase === 'GAME_OVER' || this.state.pendingDebt) return false;
    const starWinner = this.state.players.find(
      (p) => !p.isBankrupt && (p.stars ?? 0) >= TARGET_STARS_TO_WIN
    );
    if (!starWinner) return false;

    this.clearAllTimers();
    this.state.pendingAction = null;
    this.state.pendingPathChoice = null;
    this.state.auction = null;
    this.state.marketSession = null;
    this.state.phase = 'GAME_OVER';
    this.state.winnerId = starWinner.id;
    this.state.winReason = 'STARS';
    this.state.starStation = null;
    this.state.starRespawnDay = null;
    this.state.turnExpiresAt = null;
    this.broadcast();
    return true;
  }

  private finishOrRepeatTurn(_player: PlayerState): void {
    this.clearAllTimers();
    if (this.checkStarVictory()) return;
    if (this.state.pendingExtraRoll) {
      this.state.pendingExtraRoll = false;
      this.enterWaitingRoll();
      return;
    }
    this.state.phase = 'END_TURN';
    this.state.turnExpiresAt = null;
    this.broadcast();

    this.phaseTimer = setTimeout(() => {
      this.advanceToNextPlayer();
    }, 1100);
  }

  private advanceToNextPlayer(): void {
    this.clearAllTimers();
    const alive = this.state.players.filter((p) => !p.isBankrupt);
    if (alive.length <= 1) {
      this.state.phase = 'GAME_OVER';
      this.state.winnerId = alive[0]?.id ?? null;
      this.state.winReason = 'BANKRUPTCY';
      this.state.turnExpiresAt = null;
      if (alive[0]) {
        this.setToast(`恭喜 ${alive[0].name} 成為新一代香港大亨！`, 'gold');
      }
      this.broadcast();
      return;
    }
    if (this.checkStarVictory()) return;

    const totalPlayers = this.state.players.length;
    const prevIdx = this.state.currentTurnIndex;
    let nextIdx = (prevIdx + 1) % totalPlayers;
    while (this.state.players[nextIdx].isBankrupt) {
      nextIdx = (nextIdx + 1) % totalPlayers;
    }

    const completedFullRound = nextIdx <= prevIdx;

    this.state.currentTurnIndex = nextIdx;
    this.state.turnNumber += 1;
    this.state.pendingAction = null;

    const nextPlayer = this.state.players[nextIdx];

    if (completedFullRound) {
      // 1. Advance Calendar by 1 Day + Target Station Daily Rollover
      this.state.dayNumber += 1;
      this.state.weekNumber = Math.floor((this.state.dayNumber - 1) / 7) + 1;
      this.state.dayOfWeek = ((this.state.dayNumber - 1) % 7) + 1;
      const rolloverNote = this.rolloverTargetStationForDays(1);
      const starSpawnNote = this.checkAndSpawnStarForDay();
      const daySubNote = [starSpawnNote, rolloverNote].filter(Boolean).join('｜') || undefined;

      // Clear expired insider tips
      for (const p of this.state.players) {
        if (p.insiderTip && p.insiderTip.targetDay < this.state.dayNumber) {
          p.insiderTip = null;
        }
      }

      const sched = getDayScheduleInfo(this.state.dayOfWeek);

      // 2. Stock Market ticks daily across Mon-Fri
      if (sched.isStockOpen) {
        this.tickStockMarket();
      }

      // 3. Monday Pre-Market Payout (Week 2+ only) + Collective Market Open Phase
      // Strict sequence: DayTransitionBanner (1.8s) -> private monday_payout (1.8s) -> MARKET_SESSION (75s)
      if (sched.isMondayMarketDay) {
        const payouts = this.runWeeklyMondayPayout();
        this.triggerDayTransitionPause(() => {
          this.showMondayPayoutBanners(
            payouts,
            () => {
              this.startMarketSession();
            },
            starSpawnNote
          );
        }, daySubNote);
        return;
      }

      // 4. Scheduled Saturday Auction Day
      if (sched.isAuctionDay) {
        this.triggerDayTransitionPause(() => {
          this.startScheduledSaturdayAuction();
        }, daySubNote);
        return;
      }

      // Broadcast Daily Banner Event after 1.8s pause
      this.triggerDayTransitionPause(() => {
        if (this.state.dayOfWeek === 7) {
          this.setToast(`W${this.state.weekNumber} 週日 · 休市`, 'neutral');
        } else {
          this.setToast(`W${this.state.weekNumber} ${sched.dayLabel} · 港股更新`, 'neutral');
        }
        this.enterWaitingRoll();
      }, daySubNote);
      return;
    } else {
      this.setToast(`輪到 ${nextPlayer.name} 的回合`, 'neutral');
    }

    this.enterWaitingRoll();
  }

  // =========================================================================
  // MANUAL DEBT & LIQUIDATION FLOW (pendingDebt / DEBT_RESOLUTION)
  // =========================================================================

  public chargePlayerOrEnterDebt(
    player: PlayerState,
    amount: number,
    creditorId: string | null,
    reason: string,
    tileId?: number,
    continueAction: 'advance_turn' | 'resume_turn' = 'advance_turn'
  ): boolean {
    if (amount <= 0) return false;
    if (player.cash >= amount) {
      this.applyCashDelta(player.id, -amount, reason, tileId);
      if (creditorId) {
        this.applyCashDelta(creditorId, amount, `收取${reason}`, tileId);
      }
      return false;
    }

    const maxLiq = this.getMaxLiquidationValue(player);
    if (player.cash + maxLiq < amount) {
      // Truly insolvent: liquidate everything, transfer capped actualAvailableCash to creditor (no phantom cash)
      this.executeBankruptcy(player, creditorId);
      return true;
    }

    // Solvent after liquidation: enter manual pendingDebt without pushing cash negative or paying creditor yet
    this.clearAllTimers();
    this.state.pendingAction = null;
    this.state.pendingPathChoice = null;
    this.state.turnExpiresAt = null;
    this.state.pendingDebt = {
      debtorId: player.id,
      amountOwed: amount,
      creditorId,
      reason,
      deadlineAt: Date.now() + 90_000,
      raisedCash: 0,
      continueAction,
    };
    this.setToast(`${player.name} 需籌資 ${formatHKD(amount)}（${reason}）`, 'crimson');
    this.armDebtTimer();
    this.broadcast();
    return true;
  }

  private armDebtTimer(): void {
    if (this.debtTimer) {
      clearTimeout(this.debtTimer);
      this.debtTimer = null;
    }
    const debt = this.state.pendingDebt;
    if (!debt) return;
    const debtor = this.state.players.find((p) => p.id === debt.debtorId);
    const delay =
      !debtor || debtor.isBot || debtor.isAutoPlay || !debtor.connected
        ? 900
        : Math.max(500, debt.deadlineAt - Date.now());
    this.debtTimer = setTimeout(() => {
      this.autoResolveDebtFallback();
    }, delay);
  }

  public executeBankruptcy(player: PlayerState, creditorId: string | null): void {
    if (this.debtTimer) {
      clearTimeout(this.debtTimer);
      this.debtTimer = null;
    }
    const actualAvailableCash = Math.max(0, Math.round(player.cash + this.getMaxLiquidationValue(player)));
    if (creditorId && actualAvailableCash > 0) {
      const creditor = this.state.players.find((p) => p.id === creditorId && !p.isBankrupt);
      if (creditor) {
        this.applyCashDelta(creditor.id, actualAvailableCash, '破產清算受償');
      }
    }
    player.isBankrupt = true;
    player.cash = 0;
    player.holdings = {};
    player.shortPositions = {};
    for (const [tileIdStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === player.id) {
        delete this.state.properties[Number(tileIdStr)];
      }
    }
    this.state.pendingDebt = null;
    this.state.pendingAction = null;
    this.state.pendingPathChoice = null;
    this.setToast(`${player.name} 破產出局`, 'crimson');
    this.advanceToNextPlayer();
  }

  public debtSellStock(playerId: string, stockCode: string, qty: number): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無需籌資' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    if (player.cash >= debt.amountOwed) return { ok: false, error: '現金已補足，請按清償繼續' };

    const holding = player.holdings[stockCode];
    const stock = this.state.stocks[stockCode];
    if (!holding || !stock || holding.shares <= 0) return { ok: false, error: '無持股可賣' };
    const sellQty = Math.min(holding.shares, Math.max(1, Math.floor(qty)));
    const proceeds = Math.round(sellQty * stock.price);

    if (holding.shares - sellQty <= 0) delete player.holdings[stockCode];
    else player.holdings[stockCode] = { shares: holding.shares - sellQty, avgCost: holding.avgCost };

    debt.raisedCash += proceeds;
    this.applyCashDelta(player.id, proceeds, `賣出 ${stockCode} ${sellQty}股`);
    this.setToast(`${player.name} 籌資 +${formatHKD(proceeds)}`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public debtCloseShort(playerId: string, stockCode: string, qty: number): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無需籌資' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    if (player.cash >= debt.amountOwed) return { ok: false, error: '現金已補足，請按清償繼續' };

    const pos = player.shortPositions?.[stockCode];
    const stock = this.state.stocks[stockCode];
    if (!pos || !stock || pos.shares <= 0) return { ok: false, error: '無空倉可平' };
    const closeQty = Math.min(pos.shares, Math.max(1, Math.floor(qty)));
    const payout = Math.max(0, Math.round((2 * pos.avgEntryPrice - stock.price) * closeQty));

    if (pos.shares - closeQty <= 0 && player.shortPositions) delete player.shortPositions[stockCode];
    else if (player.shortPositions) {
      player.shortPositions[stockCode] = { shares: pos.shares - closeQty, avgEntryPrice: pos.avgEntryPrice };
    }

    debt.raisedCash += payout;
    this.applyCashDelta(player.id, payout, `平空 ${stockCode} ${closeQty}股`);
    this.setToast(`${player.name} 籌資 +${formatHKD(payout)}`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public debtSellHouse(playerId: string, tileId: number): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無需籌資' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    if (player.cash >= debt.amountOwed) return { ok: false, error: '現金已補足，請按清償繼續' };

    const prop = this.state.properties[tileId];
    const tile = getTileById(tileId);
    if (!prop || prop.ownerId !== playerId || prop.houses <= 0 || !tile) {
      return { ok: false, error: '無可拆除洋房' };
    }
    prop.houses -= 1;
    const refund = Math.floor((tile.houseCost ?? 500) * 0.5);
    debt.raisedCash += refund;
    this.applyCashDelta(player.id, refund, `拆樓 ${tile.name}`, tileId);
    this.setToast(`${player.name} 拆樓 ${tile.name} +${formatHKD(refund)}`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public sellProperty(playerId: string, tileId: number): { ok: boolean; error?: string } {
    if (this.isDayTransitionActive()) return { ok: false, error: '換日過場中' };
    if (this.state.phase === 'AUCTION' || this.state.phase === 'GAME_OVER' || this.state.phase === 'LOBBY') {
      return { ok: false, error: '目前無法賣地' };
    }
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };

    // If in pendingDebt for this player, delegate to debtSellProperty (enforces exploit lock)
    if (this.state.pendingDebt) {
      if (this.state.pendingDebt.debtorId === playerId) {
        return this.debtSellProperty(playerId, tileId);
      }
      return { ok: false, error: '籌資清償進行中' };
    }

    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '非本回合' };
    }

    const prop = this.state.properties[tileId];
    const tile = getTileById(tileId);
    if (!prop || prop.ownerId !== playerId || !tile) {
      return { ok: false, error: '你未持有此物業' };
    }

    const payout = getPropertyResaleValue(tile, prop.houses);
    delete this.state.properties[tileId];
    this.applyCashDelta(player.id, payout, `賣回 ${tile.name}`, tileId);
    this.broadcast();
    return { ok: true };
  }

  public debtSellProperty(playerId: string, tileId: number): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無需籌資' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    if (player.cash >= debt.amountOwed) return { ok: false, error: '現金已補足，請按清償繼續' };

    const prop = this.state.properties[tileId];
    const tile = getTileById(tileId);
    if (!prop || prop.ownerId !== playerId || !tile) {
      return { ok: false, error: '無法賣回此物業' };
    }

    const val = getPropertyResaleValue(tile, prop.houses);
    delete this.state.properties[tileId];
    debt.raisedCash += val;
    this.applyCashDelta(player.id, val, `賣回 ${tile.name}`, tileId);
    this.broadcast();
    return { ok: true };
  }

  public debtSettle(playerId: string): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無需清償' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    if (player.cash < debt.amountOwed) return { ok: false, error: '現金尚未補足' };

    if (this.debtTimer) {
      clearTimeout(this.debtTimer);
      this.debtTimer = null;
    }
    this.applyCashDelta(player.id, -debt.amountOwed, `清償${debt.reason}`);
    const creditor = debt.creditorId
      ? this.state.players.find((p) => p.id === debt.creditorId) ?? null
      : null;
    if (creditor) {
      this.applyCashDelta(creditor.id, debt.amountOwed, `收取${debt.reason}`);
    }
    const continueAction = debt.continueAction;
    this.state.pendingDebt = null;

    const resume = () => {
      if (continueAction === 'resume_turn') {
        this.enterWaitingRoll();
      } else {
        this.finishOrRepeatTurn(player);
      }
    };

    if (creditor) {
      this.showRentCashBanner(player, creditor, debt.reason, debt.amountOwed, resume);
    } else {
      resume();
    }
    return { ok: true };
  }

  public debtDeclareBankrupt(playerId: string): { ok: boolean; error?: string } {
    const debt = this.state.pendingDebt;
    if (!debt || debt.debtorId !== playerId) return { ok: false, error: '目前無進行中的籌資' };
    const player = this.state.players.find((p) => p.id === playerId && !p.isBankrupt);
    if (!player) return { ok: false, error: '找不到玩家' };
    this.executeBankruptcy(player, debt.creditorId);
    return { ok: true };
  }

  public autoResolveDebtFallback(): void {
    const debt = this.state.pendingDebt;
    if (!debt) return;
    const player = this.state.players.find((p) => p.id === debt.debtorId && !p.isBankrupt);
    if (!player) {
      this.state.pendingDebt = null;
      return;
    }

    // Waterfall: 1) long stocks -> 2) short positions -> 3) houses -> 4) sell whole property back to bank
    for (const [code, h] of Object.entries({ ...player.holdings })) {
      if (player.cash >= debt.amountOwed) break;
      if (h.shares > 0) this.debtSellStock(player.id, code, h.shares);
    }
    for (const [code, s] of Object.entries({ ...(player.shortPositions ?? {}) })) {
      if (player.cash >= debt.amountOwed) break;
      if (s.shares > 0) this.debtCloseShort(player.id, code, s.shares);
    }
    for (const prop of Object.values(this.state.properties)) {
      if (player.cash >= debt.amountOwed) break;
      while (prop.ownerId === player.id && prop.houses > 0 && player.cash < debt.amountOwed) {
        this.debtSellHouse(player.id, prop.tileId);
      }
    }
    for (const prop of Object.values({ ...this.state.properties })) {
      if (player.cash >= debt.amountOwed) break;
      if (prop.ownerId === player.id) {
        this.debtSellProperty(player.id, prop.tileId);
      }
    }

    if (player.cash >= debt.amountOwed) {
      this.debtSettle(player.id);
    } else {
      this.executeBankruptcy(player, debt.creditorId);
    }
  }

  public getMaxLiquidationValue(player: PlayerState): number {
    let total = 0;
    // 1. Long stocks
    for (const [code, h] of Object.entries(player.holdings ?? {})) {
      if (!h || h.shares <= 0) continue;
      const price = this.state.stocks[code]?.price ?? h.avgCost;
      total += Math.round(h.shares * price);
    }
    // 2. Short equity (100% cash-collateralized)
    total += this.getShortEquity(player);
    // 3. Owned properties resale value (land + built houses, no double-counting)
    for (const prop of Object.values(this.state.properties)) {
      if (prop.ownerId !== player.id) continue;
      const tile = getTileById(prop.tileId);
      total += getPropertyResaleValue(tile, prop.houses);
    }
    return total;
  }

  private checkBankruptcy(player: PlayerState): boolean {
    // Exact $0 cash with no unpaid debt is 100% alive
    if (player.cash >= 0) return false;
    // If player still holds liquefiable assets, route into manual pendingDebt instead of instant death
    const shortfall = Math.abs(player.cash);
    const maxLiq = this.getMaxLiquidationValue(player);
    if (maxLiq >= shortfall && !this.state.pendingDebt) {
      player.cash = 0;
      this.state.pendingDebt = {
        debtorId: player.id,
        amountOwed: shortfall,
        creditorId: null,
        reason: '債務',
        deadlineAt: Date.now() + 90_000,
        raisedCash: 0,
        continueAction: 'advance_turn',
      };
      this.setToast(`${player.name} 需籌資 ${formatHKD(shortfall)}`, 'crimson');
      this.broadcast();
      return false;
    }
    player.isBankrupt = true;
    player.cash = 0;
    player.holdings = {};
    player.shortPositions = {};
    for (const [tileIdStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === player.id) {
        delete this.state.properties[Number(tileIdStr)];
      }
    }
    this.state.pendingDebt = null;
    this.setToast(`${player.name} 破產出局`, 'crimson');
    this.advanceToNextPlayer();
    return true;
  }

  private ownsColorGroup(playerId: string, group: PropertyColorGroup): boolean {
    const groupTiles = BOARD_TILES.filter((t) => t.colorGroup === group);
    return groupTiles.every((t) => this.state.properties[t.id]?.ownerId === playerId);
  }

  private calculateRent(tileId: number, diceTotal: number): number {
    const tile = getTileById(tileId);
    const prop = this.state.properties[tileId];
    if (!tile || !prop) return 0;

    if (tile.type === 'mtr') {
      const mtrCount = BOARD_TILES.filter(
        (t) => t.type === 'mtr' && this.state.properties[t.id]?.ownerId === prop.ownerId
      ).length;
      const mtrRents = [0, 250, 500, 1000, 2000];
      return mtrRents[Math.min(mtrCount, 4)];
    }

    if (tile.type === 'utility') {
      const utilCount = BOARD_TILES.filter(
        (t) => t.type === 'utility' && this.state.properties[t.id]?.ownerId === prop.ownerId
      ).length;
      return diceTotal * (utilCount >= 2 ? 100 : 40);
    }

    if (tile.type === 'property' && tile.rents && tile.colorGroup) {
      const hasMonopoly = this.ownsColorGroup(prop.ownerId, tile.colorGroup);
      return getPropertyRent(tile, prop.houses, hasMonopoly);
    }

    return 0;
  }

  private applyCashDelta(playerId: string, amount: number, reason: string, tileId?: number): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    player.cash += amount;

    const event: CashDeltaEvent = {
      id: randomId('dl'),
      playerId,
      amount,
      tileId,
      reason,
      timestamp: Date.now(),
    };
    this.state.recentDeltas = [...this.state.recentDeltas.slice(-9), event];
  }

  private setToast(_message: string, _tone: ToastEvent['tone']): void {
    // Non-stock general toasts & live feed logs disabled; only public 股價快訊 (stockFlashes) are emitted.
    this.state.lastToast = null;
  }

  private broadcast(): void {
    this.onBroadcast(this.state.roomId, this.state);
  }

  // =========================================================================
  // GATED ADMIN / QA TESTING COMMANDS
  // =========================================================================

  public executeAdminCommand(
    action: AdminActionType,
    payload: Record<string, unknown> = {}
  ): { ok: boolean; message?: string; error?: string } {
    if (this.state.phase === 'LOBBY') {
      return { ok: false, error: '請先開始遊戲再使用 QA 測試工具' };
    }

    switch (action) {
      case 'FORCE_ROLL': {
        const val = payload.roll;
        if (val === null || val === undefined) {
          this.state.forcedNextRoll = null;
          this.broadcast();
          return { ok: true, message: '已清除鎖定骰點' };
        }
        const n = Math.floor(Number(val));
        if (!Number.isInteger(n) || n < 1 || n > 12) {
          return { ok: false, error: '骰點必須為 1–12' };
        }
        this.state.forcedNextRoll = n;
        this.broadcast();
        return { ok: true, message: `下一次擲骰已鎖定為 ${n} 點` };
      }

      case 'TELEPORT': {
        const targetId = String(payload.targetPlayerId ?? '');
        const tileId = Number(payload.tileId);
        const triggerLanding = Boolean(payload.triggerLanding);
        const player = this.state.players.find((p) => p.id === targetId && !p.isBankrupt);
        const tile = getTileById(tileId);
        if (!player || !tile) return { ok: false, error: '找不到玩家或車站' };

        this.clearAllTimers();
        const from = player.position;
        player.position = tile.id;
        player.lastTileId = null;
        player.inJail = false;
        player.jailTurns = 0;
        this.state.upgradedThisLanding = false;
        this.state.pendingPathChoice = null;
        this.state.pendingAction = null;
        this.state.lastMove = {
          id: randomId('mv'),
          playerId: player.id,
          from,
          to: tile.id,
          path: [tile.id],
          movePath: [from, tile.id],
          isInitialRoll: false,
          passedGo: false,
          dice: this.state.lastDice ?? 1,
          timestamp: Date.now(),
        };

        if (triggerLanding) {
          const pIdx = this.state.players.findIndex((p) => p.id === player.id);
          if (pIdx !== -1) this.state.currentTurnIndex = pIdx;
          this.resolveLanding(player, tile.id, this.state.lastDice ?? 3);
        } else {
          this.setToast(`[QA] 已將 ${player.name} 傳送至「${tile.name}」`, 'neutral');
          this.broadcast();
        }
        return { ok: true, message: `已傳送 ${player.name} 至 ${tile.name}` };
      }

      case 'JUMP_CALENDAR': {
        const mode = String(payload.mode ?? 'NEXT_DAY');
        this.clearAllTimers();
        this.state.auction = null;
        this.state.marketSession = null;
        this.state.pendingAction = null;
        this.state.pendingPathChoice = null;

        let targetDay = this.state.dayNumber + 1;
        if (mode === 'NEXT_MONDAY') {
          const delta = ((8 - this.state.dayOfWeek) % 7) || 7;
          targetDay = this.state.dayNumber + delta;
        } else if (mode === 'SATURDAY') {
          const delta = ((6 - this.state.dayOfWeek + 7) % 7) || 7;
          targetDay = this.state.dayNumber + delta;
        } else if (mode === 'WEEKDAY') {
          const nextDow = this.state.dayOfWeek >= 2 && this.state.dayOfWeek < 5 ? this.state.dayOfWeek + 1 : 2;
          const delta = ((nextDow - this.state.dayOfWeek + 7) % 7) || 7;
          targetDay = this.state.dayNumber + delta;
        }

        const deltaDays = Math.max(1, targetDay - this.state.dayNumber);
        this.state.dayNumber = targetDay;
        this.state.weekNumber = Math.floor((targetDay - 1) / 7) + 1;
        this.state.dayOfWeek = ((targetDay - 1) % 7) + 1;
        const rolloverNote = this.rolloverTargetStationForDays(deltaDays);
        const starSpawnNote = this.checkAndSpawnStarForDay();
        const daySubNote = [starSpawnNote, rolloverNote].filter(Boolean).join('｜') || undefined;

        for (const p of this.state.players) {
          if (p.insiderTip && p.insiderTip.targetDay < this.state.dayNumber) {
            p.insiderTip = null;
          }
        }

        const sched = getDayScheduleInfo(this.state.dayOfWeek);
        if (sched.isStockOpen) {
          this.tickStockMarket();
        }
        if (sched.isMondayMarketDay) {
          const payouts = this.runWeeklyMondayPayout();
          this.triggerDayTransitionPause(() => {
            this.showMondayPayoutBanners(
              payouts,
              () => {
                this.startMarketSession();
              },
              starSpawnNote
            );
          }, daySubNote);
          return { ok: true, message: `已跳至第 ${this.state.weekNumber} 週 · 星期一（開市）` };
        }
        if (sched.isAuctionDay) {
          this.triggerDayTransitionPause(() => {
            this.startScheduledSaturdayAuction();
          }, daySubNote);
          return { ok: true, message: `已跳至第 ${this.state.weekNumber} 週 · 星期六（拍賣日）` };
        }
        this.triggerDayTransitionPause(() => {
          this.setToast(`[QA] W${this.state.weekNumber} · ${sched.dayLabel}`, 'gold');
          this.enterWaitingRoll();
        }, daySubNote);
        return { ok: true, message: `已跳至第 ${this.state.weekNumber} 週 · ${sched.dayLabel}` };
      }

      case 'TICK_STOCKS': {
        this.tickStockMarket();
        this.setToast('[QA] 已手動觸發一次港股日結更新', 'neutral');
        this.broadcast();
        return { ok: true, message: '港股已更新一個交易日' };
      }

      case 'NUDGE_STOCK': {
        const code = String(payload.code ?? '');
        const pct = Number(payload.pct ?? 0);
        const def = HK_STOCKS.find((s) => s.code === code);
        const st = this.state.stocks[code];
        if (!def || !st || !Number.isFinite(pct) || pct === 0) {
          return { ok: false, error: '無效的股票或漲跌幅' };
        }
        const prevClose = st.price;
        st.previousPrice = prevClose;
        let nextPrice = Math.round(prevClose * (1 + pct));
        if (nextPrice === prevClose) nextPrice += pct > 0 ? 1 : -1;
        nextPrice = Math.max(def.minPrice, Math.min(def.maxPrice, nextPrice));
        const candle = buildCandle(
          def,
          prevClose,
          nextPrice,
          this.state.dayNumber,
          this.state.weekNumber,
          this.state.dayOfWeek
        );
        st.price = candle.close;
        st.candles = [...(st.candles ?? []).slice(-23), candle];
        st.history = st.candles.map((c) => c.close);
        this.autoLiquidateShorts();
        this.setToast(
          `[QA] ${st.code} ${st.name} 調整 ${pct > 0 ? '+' : ''}${Math.round(pct * 100)}% → ${formatHKD(st.price)}`,
          pct > 0 ? 'emerald' : 'crimson'
        );
        this.broadcast();
        return { ok: true, message: `${st.code} → ${formatHKD(st.price)}` };
      }

      case 'GRANT_INSIDER_TIP': {
        const targetId = String(payload.targetPlayerId ?? '');
        const code = String(payload.code ?? HK_STOCKS[0].code);
        const player = this.state.players.find((p) => p.id === targetId && !p.isBankrupt);
        const st = this.state.stocks[code];
        if (!player || !st) return { ok: false, error: '找不到玩家或股票' };
        const target = getNextTradingDayTarget(this.state.dayNumber, this.state.dayOfWeek);
        this.pendingSurgeStockCode = st.code;
        this.pendingSurgeTargetDay = target.targetDay;
        player.insiderTip = {
          stockCode: st.code,
          stockName: st.name,
          targetDay: target.targetDay,
        };
        this.pushCardReveal({
          recipientId: player.id,
          recipientName: player.name,
          recipientColor: player.color,
          category: 'SKILL',
          title: '內幕貼士',
          description: `機密消息指 ${target.label} ${st.code} ${st.name} 將大幅抽升！`,
          effectLabel: `鎖定 ${target.label} ${st.code}`,
          tone: 'special',
          iconKey: 'insider_tip',
          savedToHand: false,
          sourceLabel: 'QA 測試發放',
          requiresConfirm: false,
        });
        this.setToast(`[QA] 已向 ${player.name} 發放 ${st.code} ${st.name} 內幕貼士`, 'gold');
        this.broadcast();
        return { ok: true, message: `已發放 ${st.code} 內幕貼士` };
      }

      case 'TRIGGER_CARD': {
        const targetId = String(payload.targetPlayerId ?? '');
        const kind = String(payload.kind ?? 'CHANCE');
        const specificCardId = typeof payload.cardId === 'string' ? payload.cardId : null;
        const applyEffect = payload.applyEffect !== undefined ? Boolean(payload.applyEffect) : true;
        const player = this.state.players.find((p) => p.id === targetId && !p.isBankrupt);
        if (!player) return { ok: false, error: '找不到玩家' };

        const emitSkillCard = (itemType: SpecialItemType) => {
          const def = SPECIAL_ITEMS[itemType];
          const vis = this.mapSkillVisual(def.type);
          if (applyEffect) {
            if (itemType === 'INSIDER_TIP') {
              const target = getNextTradingDayTarget(this.state.dayNumber, this.state.dayOfWeek);
              const chosenStock = HK_STOCKS[Math.floor(Math.random() * HK_STOCKS.length)];
              this.pendingSurgeStockCode = chosenStock.code;
              this.pendingSurgeTargetDay = target.targetDay;
              player.insiderTip = {
                stockCode: chosenStock.code,
                stockName: chosenStock.name,
                targetDay: target.targetDay,
              };
            } else {
              player.inventory.push({
                id: randomId('item'),
                type: def.type,
                name: def.name,
                description: def.description,
              });
            }
          }
          this.pushCardReveal({
            recipientId: player.id,
            recipientName: player.name,
            recipientColor: player.color,
            category: 'SKILL',
            title: def.name,
            description: def.description,
            effectLabel: vis.effectLabel,
            tone: 'special',
            iconKey: vis.iconKey,
            savedToHand: itemType !== 'INSIDER_TIP',
            sourceLabel: applyEffect ? 'QA 測試發放' : 'QA 純預覽',
            requiresConfirm: false,
          });
          return def.name;
        };

        const emitHkCard = (card: HKCard) => {
          const vis = this.mapHkCardVisual(card);
          if (applyEffect) {
            if (card.cashDelta !== undefined) {
              this.applyCashDelta(player.id, card.cashDelta, `${card.title} (QA)`);
            } else if (card.goToJail) {
              player.position = JAIL_TILE_ID;
              player.lastTileId = null;
              player.inJail = true;
              player.jailTurns = 0;
            } else if (card.moveTo !== undefined) {
              player.position = card.moveTo;
              player.lastTileId = null;
            }
          }
          this.pushCardReveal({
            recipientId: player.id,
            recipientName: player.name,
            recipientColor: player.color,
            category: card.deck === 'chance' ? 'CHANCE' : 'FATE',
            title: card.title,
            description: card.description,
            effectLabel: vis.effectLabel,
            tone: vis.tone,
            iconKey: vis.iconKey,
            savedToHand: false,
            sourceLabel: card.deck === 'chance' ? '機會格 (QA)' : '命運格 (QA)',
            requiresConfirm: false,
          });
          return card.title;
        };

        if (specificCardId) {
          if (specificCardId in SPECIAL_ITEMS) {
            const title = emitSkillCard(specificCardId as SpecialItemType);
            this.setToast(`[QA] 已向 ${player.name} 觸發技能卡「${title}」${applyEffect ? '' : '（純預覽）'}`, 'gold');
            this.broadcast();
            return { ok: true, message: `已觸發「${title}」` };
          }
          const found = HK_CARDS.find((c) => c.id === specificCardId);
          if (!found) return { ok: false, error: '找不到指定卡牌' };
          const title = emitHkCard(found);
          this.setToast(`[QA] 已向 ${player.name} 觸發「${title}」${applyEffect ? '' : '（純預覽）'}`, 'gold');
          this.broadcast();
          return { ok: true, message: `已觸發「${title}」` };
        }

        if (kind === 'DOUBLE_QUEUE') {
          const chPool = HK_CARDS.filter((c) => c.deck === 'chance');
          emitHkCard(chPool[Math.floor(Math.random() * chPool.length)]);
          emitSkillCard('INSIDER_TIP');
          this.setToast(`[QA] 已為 ${player.name} 連續發送 2 張測試卡牌（FIFO 佇列）`, 'gold');
        } else if (kind === 'FATE') {
          const pool = HK_CARDS.filter((c) => c.deck === 'fate');
          emitHkCard(pool[Math.floor(Math.random() * pool.length)]);
          this.setToast(`[QA] 已為 ${player.name} 觸發命運卡展示`, 'gold');
        } else if (kind === 'SKILL') {
          emitSkillCard('INSIDER_TIP');
          this.setToast(`[QA] 已為 ${player.name} 觸發技能卡展示`, 'gold');
        } else {
          const pool = HK_CARDS.filter((c) => c.deck === 'chance');
          emitHkCard(pool[Math.floor(Math.random() * pool.length)]);
          this.setToast(`[QA] 已為 ${player.name} 觸發機會卡展示`, 'gold');
        }
        this.broadcast();
        return { ok: true, message: '已觸發卡牌展示' };
      }

      case 'SET_CASH': {
        const targetId = String(payload.targetPlayerId ?? '');
        const mode = String(payload.mode ?? 'ADD');
        const amount = Math.round(Number(payload.amount ?? 0));
        const player = this.state.players.find((p) => p.id === targetId && !p.isBankrupt);
        if (!player || !Number.isFinite(amount)) return { ok: false, error: '無效的玩家或金額' };

        if (mode === 'SET') {
          const delta = amount - player.cash;
          this.applyCashDelta(player.id, delta, '[QA] 設定現金');
        } else {
          this.applyCashDelta(player.id, amount, '[QA] 調整現金');
        }
        this.setToast(`[QA] ${player.name} 現金已更新為 ${formatHKD(player.cash)}`, 'gold');
        this.broadcast();
        return { ok: true, message: `${player.name} 現金 → ${formatHKD(player.cash)}` };
      }

      case 'EDIT_PROPERTY': {
        const tileId = Number(payload.tileId);
        const tile = getTileById(tileId);
        if (!tile || (tile.type !== 'property' && tile.type !== 'utility')) {
          return { ok: false, error: '此車站非可購置地產' };
        }
        const ownerId = payload.ownerId as string | null | undefined;
        if (ownerId === null) {
          delete this.state.properties[tileId];
          this.setToast(`[QA] 「${tile.name}」已重設為無主官地`, 'neutral');
          this.broadcast();
          return { ok: true, message: `${tile.name} → 無主` };
        }

        const existing = this.state.properties[tileId];
        const nextOwnerId = ownerId ?? existing?.ownerId;
        if (!nextOwnerId) {
          return { ok: false, error: '請先為該站指定業主' };
        }
        const owner = this.state.players.find((p) => p.id === nextOwnerId);
        if (!owner) return { ok: false, error: '找不到指定業主' };

        const nextHouses =
          payload.houses !== undefined
            ? Math.max(0, Math.min(5, Math.floor(Number(payload.houses))))
            : existing?.houses ?? 0;
        this.state.properties[tileId] = {
          tileId,
          ownerId: nextOwnerId,
          houses: tile.type === 'property' ? nextHouses : 0,
        };
        this.broadcast();
        return { ok: true, message: `${tile.name} 已更新` };
      }

      case 'FORCE_NEXT_TURN': {
        this.advanceToNextPlayer();
        return { ok: true, message: '已強制推進至下一位玩家' };
      }

      case 'TRIGGER_AUCTION': {
        const mode = String(payload.mode ?? 'random');
        if (mode === 'property') {
          const tileId = Number(payload.tileId);
          const tile = getTileById(tileId);
          if (!tile || (tile.type !== 'property' && tile.type !== 'utility')) {
            return { ok: false, error: '此車站不可拍賣' };
          }
          if (this.state.properties[tileId]) {
            return { ok: false, error: `「${tile.name}」已有業主` };
          }
          this.startAuction(tileId);
          return { ok: true, message: `已開始拍賣「${tile.name}」` };
        }
        if (mode === 'item') {
          const itemType = String(payload.itemType ?? '') as SpecialItemType;
          const def = SPECIAL_ITEMS[itemType];
          if (!def) return { ok: false, error: '無效的拍賣項目' };
          this.clearAllTimers();
          this.state.pendingAction = null;
          this.state.phase = 'AUCTION';
          this.state.turnExpiresAt = null;
          this.state.auction = {
            id: randomId('auc'),
            item: {
              kind: 'special',
              itemType: def.type,
              name: def.name,
              description: def.description,
            },
            isScheduledSaturday: false,
            startingBid: def.baseBid,
            currentBid: def.baseBid,
            highestBidderId: null,
            foldedPlayerIds: [],
            expiresAt: Date.now() + AUCTION_DURATION_MS,
            durationMs: AUCTION_DURATION_MS,
            bids: [],
          };
          this.setToast(`[QA] 稀世珍品「${def.name}」開拍！（起拍 ${formatHKD(def.baseBid)}）`, 'gold');
          this.armAuctionTimer();
          this.broadcast();
          this.scheduleBotAuctionDecisions();
          return { ok: true, message: `已開始拍賣「${def.name}」` };
        }
        if (mode === 'antique') {
          const antiqueId = payload.antiqueId ? String(payload.antiqueId) : undefined;
          const forceTier = payload.forceTier ? (String(payload.forceTier) as AntiqueTier | 'RANDOM') : 'RANDOM';
          const res = this.startAntiqueAuction(antiqueId, forceTier, false);
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true, message: `已開始古董拍賣「${res.name}」` };
        }
        this.startScheduledSaturdayAuction();
        return { ok: true, message: '已觸發隨機拍賣' };
      }

      case 'END_AUCTION': {
        if (this.state.phase !== 'AUCTION' || !this.state.auction) {
          return { ok: false, error: '目前沒有進行中的拍賣' };
        }
        this.resolveAuction();
        return { ok: true, message: '已強制結算當前拍賣' };
      }

      case 'START_DUEL': {
        const activePlayers = this.state.players.filter((p) => !p.isBankrupt);
        if (activePlayers.length < 2) {
          return { ok: false, error: '至少需要 2 位未破產玩家' };
        }
        const challengerId = String(payload.challengerId ?? activePlayers[0].id);
        const challenger = activePlayers.find((p) => p.id === challengerId) ?? activePlayers[0];
        const opponent =
          activePlayers.find((p) => p.id === String(payload.opponentId ?? '')) ??
          activePlayers.find((p) => p.id !== challenger.id)!;
        const rawGame = payload.gameId;
        const gameId: DuelGameId | 'RANDOM' =
          rawGame === 'RANDOM' || !rawGame
            ? 'RANDOM'
            : isValidDuelGameId(rawGame)
              ? rawGame
              : 'RANDOM';
        const rawStage = String(payload.startStage ?? 'OFFER');
        const startStage = (
          ['OFFER', 'PENDING_RESPONSE', 'ROULETTE', 'PRACTICE', 'PLAYING'].includes(rawStage)
            ? rawStage
            : 'OFFER'
        ) as 'OFFER' | 'PENDING_RESPONSE' | 'ROULETTE' | 'PRACTICE' | 'PLAYING';
        const rawAi = String(payload.aiBehavior ?? 'AUTO');
        const aiBehavior = (
          ['AUTO', 'ACCEPT', 'DECLINE'].includes(rawAi) ? rawAi : 'AUTO'
        ) as 'AUTO' | 'ACCEPT' | 'DECLINE';
        const stake = Number(payload.stake ?? 300);

        this.pendingDuelResume = null;
        this.duelController.qaStartDuel({
          challengerId: challenger.id,
          opponentId: opponent.id,
          tileId: challenger.position,
          gameId,
          stake,
          startStage,
          aiBehavior,
          remainingSteps: 0,
        });
        return { ok: true, message: `已啟動決鬥測試 (${gameId === 'RANDOM' ? '隨機轉盤' : gameId} · ${startStage})` };
      }

      default:
        return { ok: false, error: '未知的 QA 指令' };
    }
  }

  public destroy(): void {
    if (this.dayTransitionTimer) {
      clearTimeout(this.dayTransitionTimer);
      this.dayTransitionTimer = null;
    }
    this.clearCashBanners();
    this.clearAllTimers();
    this.duelController.clearAllTimers();
    for (const t of this.lobbyDisconnectTimers.values()) {
      clearTimeout(t);
    }
    this.lobbyDisconnectTimers.clear();
  }
}

export class RoomManager {
  private rooms = new Map<string, GameRoom>();
  private onBroadcast: (roomId: string, state: RoomState) => void;

  constructor(onBroadcast: (roomId: string, state: RoomState) => void) {
    this.onBroadcast = onBroadcast;
  }

  public createRoom(host: {
    name: string;
    emblem: PawnEmblem;
    mascotId?: unknown;
    accentColor?: unknown;
    socketId: string;
    turnDurationMs?: number;
  }): { room: GameRoom; playerId: string } {
    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }
    const playerId = randomId('p');
    const room = new GameRoom(
      code,
      {
        id: playerId,
        name: host.name,
        emblem: host.emblem,
        mascotId: host.mascotId,
        accentColor: host.accentColor,
        socketId: host.socketId,
      },
      this.onBroadcast,
      host.turnDurationMs ?? TURN_DURATION_MS,
      (emptyRoomId) => {
        this.rooms.delete(emptyRoomId);
      }
    );
    this.rooms.set(code, room);
    return { room, playerId };
  }

  public getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId.toUpperCase());
  }

  public handleSocketDisconnect(socketId: string): void {
    for (const room of this.rooms.values()) {
      if (room.getPlayerIdBySocket(socketId)) {
        room.handleDisconnect(socketId);
      }
    }
  }
}
