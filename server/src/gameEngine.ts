import {
  BOARD_TILES,
  GO_SALARY,
  HK_CARDS,
  JAIL_BAIL,
  PAWN_PRESETS,
  STARTING_CASH,
  TURN_DURATION_MS,
  formatHKD,
} from '../../shared/boardData';
import {
  AUCTION_DURATION_MS,
  CASINO_STAKES,
  HK_HORSES,
  HK_STOCKS,
  MARKET_NEWS_POOL,
  STOCK_DIVIDEND_RATE,
  createInitialStocks,
} from '../../shared/phase2Data';
import {
  CashDeltaEvent,
  HorseRaceResult,
  PawnEmblem,
  PlayerState,
  PropertyColorGroup,
  RoomState,
  SicBoBetType,
  SicBoResult,
  ToastEvent,
} from '../../shared/types';

const BOT_NAMES = ['李嘉誠 AI', '包玉剛 AI', '何鴻燊 AI', '霍英東 AI'];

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
  private casinoTimer: ReturnType<typeof setTimeout> | null = null;
  private lobbyDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private nextMarketNewsTurn = 4;
  private onBroadcast: (roomId: string, state: RoomState) => void;
  private onRoomEmpty?: (roomId: string) => void;

  constructor(
    roomId: string,
    hostPlayer: { id: string; name: string; emblem: PawnEmblem; socketId: string },
    onBroadcast: (roomId: string, state: RoomState) => void,
    turnDurationMs: number = TURN_DURATION_MS,
    onRoomEmpty?: (roomId: string) => void
  ) {
    this.onBroadcast = onBroadcast;
    this.onRoomEmpty = onRoomEmpty;
    const preset = PAWN_PRESETS.find((p) => p.id === hostPlayer.emblem) ?? PAWN_PRESETS[0];

    this.state = {
      roomId,
      hostId: hostPlayer.id,
      phase: 'LOBBY',
      players: [
        {
          id: hostPlayer.id,
          name: hostPlayer.name.trim() || '地產大亨 1',
          emblem: preset.id,
          color: preset.color,
          cash: STARTING_CASH,
          position: 0,
          inJail: false,
          jailTurns: 0,
          isBankrupt: false,
          isBot: false,
          isAutoPlay: false,
          connected: true,
          seatIndex: 0,
          holdings: {},
        },
      ],
      properties: {},
      currentTurnIndex: 0,
      turnNumber: 0,
      lastDice: null,
      consecutiveDoubles: 0,
      turnExpiresAt: null,
      turnDurationMs,
      pendingAction: null,
      winnerId: null,
      lastMove: null,
      lastToast: null,
      recentDeltas: [],
      // Phase 2
      auction: null,
      lastAuctionOutcome: null,
      stocks: createInitialStocks(),
      lastMarketNews: null,
      casinoUsedThisTurn: false,
      lastCasinoResult: null,
    };

    this.socketByPlayerId.set(hostPlayer.id, hostPlayer.socketId);
  }

  public getPlayerIdBySocket(socketId: string): string | undefined {
    for (const [playerId, sId] of this.socketByPlayerId.entries()) {
      if (sId === socketId) return playerId;
    }
    return undefined;
  }

  public addPlayer(player: { id: string; name: string; emblem?: PawnEmblem; socketId: string }): { ok: boolean; error?: string } {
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

    const newPlayer: PlayerState = {
      id: player.id,
      name: player.name.trim() || `地產大亨 ${this.state.players.length + 1}`,
      emblem: chosenPreset.id,
      color: chosenPreset.color,
      cash: STARTING_CASH,
      position: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isBot: false,
      isAutoPlay: false,
      connected: true,
      seatIndex: this.state.players.length,
      holdings: {},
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
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `香江AI ${this.state.players.length + 1}`;

    const bot: PlayerState = {
      id: randomId('bot'),
      name: botName,
      emblem: preset.id,
      color: preset.color,
      cash: STARTING_CASH,
      position: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isBot: true,
      isAutoPlay: true,
      connected: true,
      seatIndex: this.state.players.length,
      holdings: {},
    };

    this.state.players.push(bot);
    this.setToast(`已加入電腦對手 ${bot.name}`, 'neutral');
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
      this.state.turnExpiresAt = null;
      if (alive[0]) {
        this.setToast(`恭喜 ${alive[0].name} 成為新一代香江大亨！`, 'gold');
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
    player.color = preset.color;
    this.broadcast();
  }

  public reconnectPlayer(playerId: string, socketId: string): boolean {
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
    this.state.consecutiveDoubles = 0;
    this.state.winnerId = null;
    this.state.lastMove = null;
    this.state.recentDeltas = [];
    this.state.auction = null;
    this.state.lastAuctionOutcome = null;
    this.state.stocks = createInitialStocks();
    this.state.lastMarketNews = null;
    this.state.casinoUsedThisTurn = false;
    this.state.lastCasinoResult = null;
    this.nextMarketNewsTurn = 4 + Math.floor(Math.random() * 3);

    this.setToast(`遊戲開始！輪到 ${this.state.players[0].name}`, 'gold');
    this.enterWaitingRoll();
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
    if (this.state.phase !== 'WAITING_ROLL' && this.state.phase !== 'ACTION_REQUIRED' && this.state.phase !== 'END_TURN') {
      return;
    }
    if (active.isBot || active.isAutoPlay || !active.connected) {
      const delay = active.isBot ? 1150 : 1000;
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
    }

    if (this.state.phase === 'END_TURN') {
      this.endTurn(player.id);
    }
  }

  private enterWaitingRoll(): void {
    this.clearAllTimers();
    this.state.phase = 'WAITING_ROLL';
    this.state.pendingAction = null;
    this.armTurnTimer();
    this.broadcast();
    this.scheduleAutoActionIfNeeded();
  }

  private payGoSalaryAndDividends(player: PlayerState): void {
    this.applyCashDelta(player.id, GO_SALARY, '經過起點薪金', 0);
    const portfolioValue = this.getPortfolioValue(player);
    if (portfolioValue > 0) {
      const dividend = Math.max(10, Math.round(portfolioValue * STOCK_DIVIDEND_RATE));
      this.applyCashDelta(player.id, dividend, '港股 5% 股息', 0);
      this.setToast(
        `${player.name} 經過起點領取 ${formatHKD(GO_SALARY)} 及港股派息 ${formatHKD(dividend)}`,
        'emerald'
      );
    } else {
      this.setToast(`${player.name} 經過起點，領取 ${formatHKD(GO_SALARY)}`, 'emerald');
    }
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

    this.applyCashDelta(active.id, -JAIL_BAIL, '保釋金', 10);
    active.inJail = false;
    active.jailTurns = 0;
    this.setToast(`${active.name} 繳付 ${formatHKD(JAIL_BAIL)} 保釋出獄，請擲骰！`, 'gold');
    this.armTurnTimer();
    this.broadcast();
    this.scheduleAutoActionIfNeeded();
    return { ok: true };
  }

  public rollDice(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'WAITING_ROLL') {
      return { ok: false, error: '目前無法擲骰' };
    }

    this.clearAllTimers();

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const isDoubles = d1 === d2;
    const total = d1 + d2;
    this.state.lastDice = [d1, d2];

    if (active.inJail) {
      if (isDoubles) {
        active.inJail = false;
        active.jailTurns = 0;
        this.setToast(`${active.name} 擲出雙骰 (${d1}+${d2})，成功出獄！`, 'emerald');
      } else {
        active.jailTurns += 1;
        if (active.jailTurns >= 3) {
          active.inJail = false;
          active.jailTurns = 0;
          this.applyCashDelta(active.id, -JAIL_BAIL, '監獄保釋金', 10);
          this.setToast(`${active.name} 滿三回合自動繳付 ${formatHKD(JAIL_BAIL)} 出獄`, 'crimson');
          if (this.checkBankruptcy(active)) return { ok: true };
        } else {
          this.setToast(`${active.name} 擲出 ${d1}+${d2}，未能出獄 (${active.jailTurns}/3)`, 'neutral');
          this.state.phase = 'END_TURN';
          this.state.turnExpiresAt = null;
          this.broadcast();
          this.phaseTimer = setTimeout(() => {
            this.advanceToNextPlayer();
          }, 1200);
          return { ok: true };
        }
      }
    } else {
      if (isDoubles) {
        this.state.consecutiveDoubles += 1;
        if (this.state.consecutiveDoubles >= 3) {
          this.state.consecutiveDoubles = 0;
          this.sendToJail(active, `${active.name} 連續三次雙骰，直接送入赤柱監獄！`);
          return { ok: true };
        }
      } else {
        this.state.consecutiveDoubles = 0;
      }
    }

    const from = active.position;
    const path: number[] = [];
    let passedGo = false;
    for (let step = 1; step <= total; step++) {
      const nextPos = (from + step) % 40;
      path.push(nextPos);
      if (nextPos === 0 && step <= total) {
        passedGo = true;
      }
    }
    const to = path[path.length - 1];

    active.position = to;
    this.state.phase = 'MOVING';
    this.state.turnExpiresAt = null;
    this.state.lastMove = {
      id: randomId('mv'),
      playerId: active.id,
      from,
      to,
      path,
      passedGo,
      dice: [d1, d2],
      isDoubles,
      timestamp: Date.now(),
    };

    if (passedGo) {
      this.payGoSalaryAndDividends(active);
    } else {
      this.setToast(`${active.name} 擲出 ${d1} + ${d2} = ${total} 點`, 'neutral');
    }

    this.broadcast();

    const animMs = 950 + total * 185;
    this.phaseTimer = setTimeout(() => {
      this.resolveLanding(active, to, total);
    }, animMs);

    return { ok: true };
  }

  private resolveLanding(player: PlayerState, tileId: number, diceTotal: number): void {
    const tile = BOARD_TILES[tileId];
    if (!tile) return;

    if (tile.type === 'go' || tile.type === 'jail' || tile.type === 'freeParking') {
      if (tile.type === 'freeParking') {
        this.setToast(`${player.name} 抵達維多利亞公園，免費泊車休息`, 'neutral');
      }
      this.finishOrRepeatTurn(player);
      return;
    }

    if (tile.type === 'goToJail') {
      this.sendToJail(player, `${player.name} 誤闖禁區，即時收押赤柱監獄！`);
      return;
    }

    if (tile.type === 'tax') {
      const tax = tile.taxAmount ?? 1000;
      this.applyCashDelta(player.id, -tax, tile.name, tile.id);
      this.setToast(`${player.name} 繳交 ${tile.name} ${formatHKD(tax)}`, 'crimson');
      if (this.checkBankruptcy(player)) return;
      this.finishOrRepeatTurn(player);
      return;
    }

    if (tile.type === 'chance' || tile.type === 'fate') {
      const pool = HK_CARDS.filter((c) => c.deck === tile.type);
      const card = pool[Math.floor(Math.random() * pool.length)];
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'CARD_REVEAL',
        tileId: tile.id,
        card,
      };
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
      this.setToast(`${player.name} 返到自己物業 ${tile.name}`, 'neutral');
      this.finishOrRepeatTurn(player);
      return;
    }

    if (existingProp.mortgaged) {
      this.setToast(`${tile.name} 已按揭，無需繳租`, 'neutral');
      this.finishOrRepeatTurn(player);
      return;
    }

    const owner = this.state.players.find((p) => p.id === existingProp.ownerId);
    if (!owner || owner.isBankrupt) {
      this.finishOrRepeatTurn(player);
      return;
    }

    const rent = this.calculateRent(tile.id, diceTotal);
    this.applyCashDelta(player.id, -rent, `租金 (${tile.name})`, tile.id);
    this.applyCashDelta(owner.id, rent, `收租 (${tile.name})`, tile.id);
    this.setToast(`${player.name} 向 ${owner.name} 繳付 ${tile.name} 租金 ${formatHKD(rent)}`, 'crimson');

    if (this.checkBankruptcy(player)) return;
    this.finishOrRepeatTurn(player);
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
    const tile = BOARD_TILES[action.tileId];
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
      mortgaged: false,
    };
    this.state.pendingAction = null;
    this.setToast(`${active.name} 以 ${formatHKD(price)} 購入 ${tile.name}！`, 'emerald');
    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public skipProperty(playerId: string): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId || this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前無法交由拍賣' };
    }
    const action = this.state.pendingAction;
    if (!action || action.type !== 'BUY_PROPERTY' || action.tileId === undefined) {
      return { ok: false, error: '無效操作' };
    }

    // Phase 2: Declining a property triggers Live Property Auction!
    this.startAuction(action.tileId);
    return { ok: true };
  }

  // =========================================================================
  // PHASE 2 MODULE 1: LIVE PROPERTY AUCTION (拍賣廳)
  // =========================================================================

  private startAuction(tileId: number): void {
    this.clearAllTimers();
    const tile = BOARD_TILES[tileId];
    const price = tile?.price ?? 1000;
    const startingBid = Math.max(100, Math.floor((price * 0.5) / 100) * 100);

    this.state.pendingAction = null;
    this.state.phase = 'AUCTION';
    this.state.turnExpiresAt = null;
    this.state.auction = {
      id: randomId('auc'),
      tileId,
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

  private armAuctionTimer(): void {
    if (this.auctionTimer) clearTimeout(this.auctionTimer);
    if (!this.state.auction) return;
    const ms = Math.max(250, this.state.auction.expiresAt - Date.now());
    this.auctionTimer = setTimeout(() => {
      this.resolveAuction();
    }, ms);
  }

  public placeBid(playerId: string, amount: number): { ok: boolean; error?: string } {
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
    const tile = BOARD_TILES[auction.tileId];
    const marketValue = tile?.price ?? 1000;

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
    const tile = BOARD_TILES[auction.tileId];
    const winner = auction.highestBidderId
      ? this.state.players.find((p) => p.id === auction.highestBidderId)
      : null;

    if (winner && winner.cash >= auction.currentBid) {
      this.applyCashDelta(winner.id, -auction.currentBid, `投得 ${tile.name}`, tile.id);
      this.state.properties[tile.id] = {
        tileId: tile.id,
        ownerId: winner.id,
        houses: 0,
        mortgaged: false,
      };
      this.state.lastAuctionOutcome = {
        id: randomId('auco'),
        tileId: tile.id,
        winnerId: winner.id,
        winnerName: winner.name,
        finalPrice: auction.currentBid,
        timestamp: Date.now(),
      };
      this.setToast(`${winner.name} 以 ${formatHKD(auction.currentBid)} 投得 ${tile.name}`, 'gold');
    } else {
      this.state.lastAuctionOutcome = {
        id: randomId('auco'),
        tileId: tile.id,
        winnerId: null,
        winnerName: null,
        finalPrice: 0,
        timestamp: Date.now(),
      };
      this.setToast(`${tile.name} 無人出價流拍，歸還官地`, 'neutral');
    }

    this.state.auction = null;
    const activeTurnPlayer = this.getActivePlayer();
    if (activeTurnPlayer) {
      this.finishOrRepeatTurn(activeTurnPlayer);
    } else {
      this.advanceToNextPlayer();
    }
  }

  // =========================================================================
  // PHASE 2 MODULE 2: HK STOCK MARKET (港股市場)
  // =========================================================================

  public buyStock(playerId: string, code: string, shares: number): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合買賣港股' };
    }
    if (this.state.phase !== 'WAITING_ROLL' && this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前階段無法交易港股' };
    }
    const stock = this.state.stocks[code];
    if (!stock) return { ok: false, error: '找不到該股票代號' };
    const qty = Math.floor(shares);
    if (qty <= 0) return { ok: false, error: '股數無效' };
    const cost = qty * stock.price;
    if (active.cash < cost) return { ok: false, error: '現金不足' };

    const prev = active.holdings[code] ?? { shares: 0, avgCost: 0 };
    const totalShares = prev.shares + qty;
    const newAvg = (prev.shares * prev.avgCost + cost) / totalShares;
    active.holdings[code] = {
      shares: totalShares,
      avgCost: Math.round(newAvg * 100) / 100,
    };

    this.applyCashDelta(active.id, -cost, `買入 ${code} ×${qty}`);
    this.setToast(`${active.name} 以 ${formatHKD(stock.price)} 買入 ${qty} 股 ${stock.name}`, 'neutral');
    this.broadcast();
    return { ok: true };
  }

  public sellStock(playerId: string, code: string, shares: number): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合買賣港股' };
    }
    if (this.state.phase !== 'WAITING_ROLL' && this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前階段無法交易港股' };
    }
    const stock = this.state.stocks[code];
    if (!stock) return { ok: false, error: '找不到該股票代號' };
    const prev = active.holdings[code];
    const qty = Math.floor(shares);
    if (!prev || qty <= 0 || prev.shares < qty) {
      return { ok: false, error: '持股數量不足' };
    }

    const proceeds = qty * stock.price;
    const remaining = prev.shares - qty;
    if (remaining <= 0) {
      delete active.holdings[code];
    } else {
      active.holdings[code] = { shares: remaining, avgCost: prev.avgCost };
    }

    this.applyCashDelta(active.id, proceeds, `沽出 ${code} ×${qty}`);
    this.setToast(`${active.name} 以 ${formatHKD(stock.price)} 沽出 ${qty} 股 ${stock.name}`, 'emerald');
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
      this.setToast(`港股快訊：${activeNews.headline}`, activeNews.bias >= 0 ? 'emerald' : 'crimson');
    }

    for (const def of HK_STOCKS) {
      const st = this.state.stocks[def.code];
      if (!st) continue;
      st.previousPrice = st.price;

      let pctMove = (Math.random() * 2 - 1) * def.volatility;
      if (activeNews && (activeNews.affectedSector === 'all' || activeNews.affectedSector === def.sector)) {
        pctMove += activeNews.bias;
      }
      // Subtle mean reversion toward initialPrice so stocks stay exciting & bounded
      const meanPull = ((def.initialPrice - st.price) / def.initialPrice) * 0.08;
      let nextPrice = Math.round(st.price * (1 + pctMove + meanPull));
      if (nextPrice === st.price) {
        nextPrice += Math.random() < 0.5 ? 1 : -1;
      }
      nextPrice = Math.max(def.minPrice, Math.min(def.maxPrice, nextPrice));

      st.price = nextPrice;
      st.history = [...st.history.slice(-11), nextPrice];
    }
  }

  // =========================================================================
  // PHASE 2 MODULE 3: HK JOCKEY CLUB & SIC BO (馬會娛樂)
  // =========================================================================

  public betHorseRace(
    playerId: string,
    horseId: string,
    stake: number
  ): { ok: boolean; result?: HorseRaceResult; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合參與馬會娛樂' };
    }
    if (this.state.phase !== 'WAITING_ROLL' && this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前階段無法投注' };
    }
    if (this.state.casinoUsedThisTurn) {
      return { ok: false, error: '每回合限玩一次馬會娛樂' };
    }
    if (!CASINO_STAKES.includes(stake as (typeof CASINO_STAKES)[number])) {
      return { ok: false, error: '注碼無效' };
    }
    if (active.cash < stake) {
      return { ok: false, error: '現金不足' };
    }
    const chosen = HK_HORSES.find((h) => h.id === horseId);
    if (!chosen) return { ok: false, error: '找不到該賽駒' };

    this.state.casinoUsedThisTurn = true;
    this.applyCashDelta(active.id, -stake, `沙田跑馬 (${chosen.name})`);

    // Gently ensure at least 12s remain on turn timer during 3s race animation
    if (this.state.turnExpiresAt && this.state.turnExpiresAt - Date.now() < 12000) {
      this.armTurnTimer(12000);
    }

    // Weighted winner draw
    const r = Math.random();
    let acc = 0;
    let winner = HK_HORSES[0];
    for (const h of HK_HORSES) {
      acc += h.probability;
      if (r <= acc) {
        winner = h;
        break;
      }
    }

    const won = winner.id === chosen.id;
    const payout = won ? Math.round(stake * chosen.multiplier) : 0;
    const profit = payout - stake;

    // Generate 5 smooth checkpoints per horse (winner finishes at 100, others at 84..96)
    const progressCurves: Record<string, number[]> = {};
    for (const h of HK_HORSES) {
      const isWin = h.id === winner.id;
      const p1 = 16 + Math.floor(Math.random() * 14);
      const p2 = p1 + 18 + Math.floor(Math.random() * 16);
      const p3 = p2 + 18 + Math.floor(Math.random() * 16);
      const p4 = isWin ? 100 : Math.min(96, Math.max(82, p3 + 10 + Math.floor(Math.random() * 12)));
      progressCurves[h.id] = [0, p1, Math.min(72, p2), Math.min(89, p3), p4];
    }

    const raceResult: HorseRaceResult = {
      id: randomId('race'),
      kind: 'horse',
      playerId: active.id,
      playerName: active.name,
      chosenHorseId: chosen.id,
      winnerHorseId: winner.id,
      stake,
      payout,
      profit,
      won,
      settled: false,
      progressCurves,
      timestamp: Date.now(),
    };

    this.state.lastCasinoResult = raceResult;
    this.broadcast();

    if (this.casinoTimer) clearTimeout(this.casinoTimer);
    this.casinoTimer = setTimeout(() => {
      if (this.state.lastCasinoResult?.id === raceResult.id && this.state.lastCasinoResult.kind === 'horse') {
        this.state.lastCasinoResult = { ...this.state.lastCasinoResult, settled: true };
      }
      if (won && payout > 0) {
        this.applyCashDelta(active.id, payout, `沙田派彩 (${winner.name})`);
        if (profit >= 2000) {
          this.setToast(`${active.name} 於沙田馬場押中「${winner.name}」，狂贏 +${formatHKD(profit)}！`, 'gold');
        } else {
          this.setToast(`${active.name} 押中「${winner.name}」，獲派彩 ${formatHKD(payout)}`, 'emerald');
        }
      } else {
        this.setToast(`沙田賽事：「${winner.name}」奪冠`, 'neutral');
      }
      this.broadcast();
    }, 3000);

    return { ok: true, result: raceResult };
  }

  public betSicBo(
    playerId: string,
    betType: SicBoBetType,
    stake: number
  ): { ok: boolean; result?: SicBoResult; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合參與馬會娛樂' };
    }
    if (this.state.phase !== 'WAITING_ROLL' && this.state.phase !== 'ACTION_REQUIRED') {
      return { ok: false, error: '目前階段無法投注' };
    }
    if (this.state.casinoUsedThisTurn) {
      return { ok: false, error: '每回合限玩一次馬會娛樂' };
    }
    if (!CASINO_STAKES.includes(stake as (typeof CASINO_STAKES)[number])) {
      return { ok: false, error: '注碼無效' };
    }
    if (active.cash < stake) {
      return { ok: false, error: '現金不足' };
    }

    this.state.casinoUsedThisTurn = true;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const d3 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2 + d3;
    const isTriple = d1 === d2 && d2 === d3;

    let won = false;
    let multiplier = 0;
    if (betType === 'big' && !isTriple && total >= 11 && total <= 17) {
      won = true;
      multiplier = 2;
    } else if (betType === 'small' && !isTriple && total >= 4 && total <= 10) {
      won = true;
      multiplier = 2;
    } else if (betType === 'triple' && isTriple) {
      won = true;
      multiplier = 15;
    }

    const payout = won ? stake * multiplier : 0;
    const profit = payout - stake;
    const label = betType === 'big' ? '買大' : betType === 'small' ? '買細' : '圍骰';

    // Apply net cash change immediately
    this.applyCashDelta(active.id, profit, `澳門骰寶 (${label})`);

    if (profit >= 2000) {
      this.setToast(`${active.name} 澳門骰寶「${label}」開出 ${d1}-${d2}-${d3}，大贏 +${formatHKD(profit)}！`, 'gold');
    } else if (won) {
      this.setToast(`${active.name} 骰寶「${label}」開出 ${total} 點，贏得 +${formatHKD(profit)}`, 'emerald');
    } else {
      this.setToast(`${active.name} 骰寶開出 ${d1}-${d2}-${d3} (${total}點)，未中彩`, 'neutral');
    }

    const sicBoResult: SicBoResult = {
      id: randomId('sb'),
      kind: 'sicbo',
      playerId: active.id,
      playerName: active.name,
      betType,
      dice: [d1, d2, d3],
      total,
      isTriple,
      stake,
      payout,
      profit,
      won,
      timestamp: Date.now(),
    };

    this.state.lastCasinoResult = sicBoResult;
    this.broadcast();
    return { ok: true, result: sicBoResult };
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
      const steps = (to - from + 40) % 40;
      const path: number[] = [];
      let passedGo = false;
      for (let s = 1; s <= steps; s++) {
        const next = (from + s) % 40;
        path.push(next);
        if (next === 0) passedGo = true;
      }
      active.position = to;
      if (passedGo) {
        this.payGoSalaryAndDividends(active);
      }
      this.state.phase = 'MOVING';
      this.state.lastMove = {
        id: randomId('mv'),
        playerId: active.id,
        from,
        to,
        path,
        passedGo,
        dice: this.state.lastDice ?? [1, 1],
        isDoubles: false,
        timestamp: Date.now(),
      };
      this.broadcast();

      const animMs = 400 + Math.min(steps, 12) * 140;
      this.phaseTimer = setTimeout(() => {
        const diceTotal = this.state.lastDice ? this.state.lastDice[0] + this.state.lastDice[1] : 7;
        this.resolveLanding(active, to, diceTotal);
      }, animMs);
      return { ok: true };
    }

    this.finishOrRepeatTurn(active);
    return { ok: true };
  }

  public buildHouse(playerId: string, tileId: number): { ok: boolean; error?: string } {
    const active = this.getActivePlayer();
    if (!active || active.id !== playerId) {
      return { ok: false, error: '只能在自己回合興建洋房' };
    }
    const tile = BOARD_TILES[tileId];
    const prop = this.state.properties[tileId];
    if (!tile || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost || !prop || prop.ownerId !== playerId) {
      return { ok: false, error: '你未擁有此地皮' };
    }
    if (!this.ownsColorGroup(playerId, tile.colorGroup)) {
      return { ok: false, error: '需集齊同色地段方可興建洋房' };
    }
    if (prop.houses >= 5) {
      return { ok: false, error: '已達最高級別（五星酒店）' };
    }
    if (active.cash < tile.houseCost) {
      return { ok: false, error: '現金不足' };
    }

    this.applyCashDelta(active.id, -tile.houseCost, `興建 ${tile.name}`, tile.id);
    prop.houses += 1;
    const label = prop.houses === 5 ? '五星酒店' : `第 ${prop.houses} 棟洋房`;
    this.setToast(`${active.name} 於 ${tile.name} 興建了${label}`, 'gold');
    this.broadcast();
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
    player.position = 10;
    player.inJail = true;
    player.jailTurns = 0;
    this.state.consecutiveDoubles = 0;
    this.state.pendingAction = null;
    this.state.phase = 'END_TURN';
    this.state.turnExpiresAt = null;
    this.setToast(message, 'crimson');
    this.broadcast();

    this.phaseTimer = setTimeout(() => {
      this.advanceToNextPlayer();
    }, 1100);
  }

  private finishOrRepeatTurn(player: PlayerState): void {
    this.clearAllTimers();
    const rolledDoubles =
      this.state.lastDice !== null &&
      this.state.lastDice[0] === this.state.lastDice[1] &&
      !player.inJail &&
      this.state.consecutiveDoubles > 0;

    if (rolledDoubles) {
      this.setToast(`${player.name} 擲出雙骰，獲得額外擲骰機會！`, 'gold');
      this.enterWaitingRoll();
      return;
    }

    this.state.phase = 'END_TURN';
    this.state.turnExpiresAt = null;
    this.broadcast();

    this.phaseTimer = setTimeout(() => {
      this.advanceToNextPlayer();
    }, 750);
  }

  private advanceToNextPlayer(): void {
    this.clearAllTimers();
    const alive = this.state.players.filter((p) => !p.isBankrupt);
    if (alive.length <= 1) {
      this.state.phase = 'GAME_OVER';
      this.state.winnerId = alive[0]?.id ?? null;
      this.state.turnExpiresAt = null;
      if (alive[0]) {
        this.setToast(`恭喜 ${alive[0].name} 成為新一代香江大亨！`, 'gold');
      }
      this.broadcast();
      return;
    }

    const totalPlayers = this.state.players.length;
    let nextIdx = (this.state.currentTurnIndex + 1) % totalPlayers;
    while (this.state.players[nextIdx].isBankrupt) {
      nextIdx = (nextIdx + 1) % totalPlayers;
    }

    this.state.currentTurnIndex = nextIdx;
    this.state.turnNumber += 1;
    this.state.consecutiveDoubles = 0;
    this.state.pendingAction = null;
    this.state.casinoUsedThisTurn = false;

    // Phase 2: Update HK Stock Exchange prices at the end of every turn
    const prevNewsId = this.state.lastMarketNews?.id;
    this.tickStockMarket();
    const newsTriggered = this.state.lastMarketNews?.id !== prevNewsId;

    const nextPlayer = this.state.players[nextIdx];
    if (!newsTriggered) {
      this.setToast(`輪到 ${nextPlayer.name} 的回合`, 'neutral');
    }
    this.enterWaitingRoll();
  }

  private checkBankruptcy(player: PlayerState): boolean {
    if (player.cash >= 0) return false;
    player.isBankrupt = true;
    player.cash = 0;
    player.holdings = {};
    for (const [tileIdStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === player.id) {
        delete this.state.properties[Number(tileIdStr)];
      }
    }
    this.setToast(`${player.name} 資不抵債宣佈破產！`, 'crimson');
    this.advanceToNextPlayer();
    return true;
  }

  private ownsColorGroup(playerId: string, group: PropertyColorGroup): boolean {
    const groupTiles = BOARD_TILES.filter((t) => t.colorGroup === group);
    return groupTiles.every((t) => this.state.properties[t.id]?.ownerId === playerId);
  }

  private calculateRent(tileId: number, diceTotal: number): number {
    const tile = BOARD_TILES[tileId];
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
      if (prop.houses > 0) {
        return tile.rents[Math.min(prop.houses, 5)];
      }
      const hasMonopoly = this.ownsColorGroup(prop.ownerId, tile.colorGroup);
      return hasMonopoly ? tile.rents[0] * 2 : tile.rents[0];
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

  private setToast(message: string, tone: ToastEvent['tone']): void {
    this.state.lastToast = {
      id: randomId('ts'),
      message,
      tone,
      timestamp: Date.now(),
    };
  }

  private broadcast(): void {
    this.onBroadcast(this.state.roomId, this.state);
  }

  public destroy(): void {
    this.clearAllTimers();
    if (this.casinoTimer) clearTimeout(this.casinoTimer);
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
      { id: playerId, name: host.name, emblem: host.emblem, socketId: host.socketId },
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
