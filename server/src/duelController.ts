import {
  DUEL_GAMES,
  DUEL_ROULETTE_DURATION_MS,
  DUEL_ROULETTE_LOCK_MS,
  DuelGameId,
  DuelState,
  FISH_PRAWN_CRAB_SYMBOLS,
  FishPrawnCrabSymbol,
  RpsChoice,
  clampDuelStake,
} from '../../shared/duel';
import { PlayerState } from '../../shared/types';
import {
  DuelSecrets,
  buildRouletteSequence,
  compareDiceHiLo,
  compareMemoryMatch,
  compareRps,
  countFishPrawnCrabHits,
  createEmptyDuelSecrets,
  dealInBetweenGoalposts,
  evaluateInBetween,
  generateMiniStockSeries,
  generateShuffledMemoryBoard,
  isDiceTriple,
  maskDuelForViewer,
  pickRandomDuelGameId,
  rollFishPrawnCrabDice,
  rollThreeDice,
} from './duelEngine';

export interface DuelHostCallbacks {
  getPlayer: (playerId: string) => PlayerState | undefined;
  onBroadcast: () => void;
  onTransferCash: (winnerId: string, loserId: string, amount: number, tileId: number) => void;
  onDuelConcluded: (reason: 'SKIPPED' | 'DECLINED' | 'FINISHED', declinedOpponentId?: string) => void;
}

function randomDuelId(): string {
  return `duel_${Math.random().toString(36).slice(2, 10)}`;
}

const OFFER_TIMEOUT_MS = 15000;
const RESPONSE_TIMEOUT_MS = 12000;
const PRACTICE_TIMEOUT_MS = 25000;
const ROUND_TIMEOUT_MS = 14000;
const MEMORY_TIMEOUT_MS = 22000;
const REVEAL_DURATION_MS = 1900;
const RESULT_DURATION_MS = 2500;

export class DuelController {
  public state: DuelState | null = null;
  public secrets: DuelSecrets | null = null;
  public lastDuelGameId: DuelGameId | null = null;
  public qaAiOverride: 'AUTO' | 'ACCEPT' | 'DECLINE' = 'AUTO';

  private stageTimer: ReturnType<typeof setTimeout> | null = null;
  private botTimers: ReturnType<typeof setTimeout>[] = [];
  private memTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private host: DuelHostCallbacks;

  constructor(host: DuelHostCallbacks) {
    this.host = host;
  }

  public getMaskedForViewer(viewerPlayerId?: string): DuelState | null {
    return maskDuelForViewer(this.state, this.secrets, viewerPlayerId);
  }

  public clearAllTimers(): void {
    if (this.stageTimer) {
      clearTimeout(this.stageTimer);
      this.stageTimer = null;
    }
    for (const t of this.botTimers) clearTimeout(t);
    this.botTimers = [];
    for (const t of this.memTimers.values()) clearTimeout(t);
    this.memTimers.clear();
  }

  public reset(): void {
    this.clearAllTimers();
    this.state = null;
    this.secrets = null;
    this.lastDuelGameId = null;
  }

  private scheduleBot(fn: () => void, ms: number): void {
    const t = setTimeout(() => {
      this.botTimers = this.botTimers.filter((x) => x !== t);
      fn();
    }, ms);
    this.botTimers.push(t);
  }

  private setStageTimer(fn: () => void, ms: number): void {
    if (this.stageTimer) clearTimeout(this.stageTimer);
    this.stageTimer = setTimeout(() => {
      this.stageTimer = null;
      fn();
    }, ms);
  }

  // =========================================================================
  // 1. OFFER STAGE
  // =========================================================================
  public startOffer(params: {
    challengerId: string;
    eligibleOpponentIds: string[];
    tileId: number;
    remainingSteps: number;
    isFinalStep: boolean;
    defaultGameId?: DuelGameId;
    defaultStake?: number;
  }): void {
    this.clearAllTimers();
    this.secrets = null;
    const now = Date.now();
    const challenger = this.host.getPlayer(params.challengerId);
    const firstOp = this.host.getPlayer(params.eligibleOpponentIds[0]);
    const initialStake = clampDuelStake(
      params.defaultStake ?? 300,
      challenger?.cash ?? 0,
      firstOp?.cash ?? 0
    );

    this.state = {
      id: randomDuelId(),
      stage: 'OFFER',
      tileId: params.tileId,
      challengerId: params.challengerId,
      eligibleOpponentIds: [...params.eligibleOpponentIds],
      opponentId: params.eligibleOpponentIds[0] ?? null,
      gameId: null,
      stake: initialStake,
      remainingSteps: params.remainingSteps,
      isFinalStep: params.isFinalStep,
      stageStartedAt: now,
      stageEndsAt: now + OFFER_TIMEOUT_MS,
      practiceReadyIds: [],
      round: 0,
      maxRounds: 1,
      scores: {},
      submittedIds: [],
      publicData: {},
      winnerId: null,
      payoutAmount: 0,
    };
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (this.state?.stage === 'OFFER') {
        this.skipOffer();
      }
    }, OFFER_TIMEOUT_MS);

    // If challenger is AI/auto-play, decide naturally
    if (challenger && (challenger.isBot || challenger.isAutoPlay)) {
      this.scheduleBot(() => {
        if (this.state?.stage !== 'OFFER') return;
        const shouldChallenge = Math.random() < 0.45 && challenger.cash >= 1000;
        if (shouldChallenge) {
          this.handleOfferAction(challenger.id, {
            action: 'CHALLENGE',
            opponentId: this.state.eligibleOpponentIds[0],
            stake: 300,
          });
        } else {
          this.skipOffer();
        }
      }, 1100);
    }
  }

  public handleOfferAction(
    playerId: string,
    payload: {
      action: 'CHALLENGE' | 'SKIP';
      opponentId?: string;
      stake?: number;
      // Intentionally ignore any spoofed gameId/gameType from normal player clients
      gameId?: unknown;
      gameType?: unknown;
    }
  ): { ok: boolean; error?: string } {
    if (!this.state || this.state.stage !== 'OFFER') {
      return { ok: false, error: '目前沒有決鬥邀請' };
    }
    if (playerId !== this.state.challengerId) {
      return { ok: false, error: '只有發起方可操作' };
    }

    if (payload.action === 'SKIP') {
      this.skipOffer();
      return { ok: true };
    }

    const oppId =
      payload.opponentId && this.state.eligibleOpponentIds.includes(payload.opponentId)
        ? payload.opponentId
        : this.state.eligibleOpponentIds[0];
    const challenger = this.host.getPlayer(this.state.challengerId);
    const opponent = this.host.getPlayer(oppId);
    if (!challenger || !opponent || opponent.isBankrupt) {
      return { ok: false, error: '無效決鬥對手' };
    }

    const stake = clampDuelStake(payload.stake ?? 300, challenger.cash, opponent.cash);

    // Server-authoritative: gameId remains null until opponent accepts and ROULETTE rolls
    this.enterPendingResponse(oppId, stake);
    return { ok: true };
  }

  private skipOffer(): void {
    this.clearAllTimers();
    this.state = null;
    this.secrets = null;
    this.host.onBroadcast();
    this.host.onDuelConcluded('SKIPPED');
  }

  // =========================================================================
  // 2. PENDING_RESPONSE STAGE (Mutual Consent: 應戰 / 拒絕 — No Spoilers!)
  // =========================================================================
  public enterPendingResponse(opponentId: string, stake: number): void {
    if (!this.state) return;
    this.clearAllTimers();
    const now = Date.now();
    this.state.stage = 'PENDING_RESPONSE';
    this.state.opponentId = opponentId;
    this.state.gameId = null;
    this.state.rouletteSequence = undefined;
    this.state.rouletteStartedAt = undefined;
    this.state.rouletteLockAt = undefined;
    this.state.stake = stake;
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + RESPONSE_TIMEOUT_MS;
    this.state.declinedFlash = false;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (this.state?.stage === 'PENDING_RESPONSE') {
        this.declineDuel();
      }
    }, RESPONSE_TIMEOUT_MS);

    const opponent = this.host.getPlayer(opponentId);
    if (opponent && (opponent.isBot || opponent.isAutoPlay)) {
      const delay = 1100 + Math.floor(Math.random() * 650);
      this.scheduleBot(() => {
        if (this.state?.stage !== 'PENDING_RESPONSE') return;
        let accept = true;
        if (this.qaAiOverride === 'ACCEPT') {
          accept = true;
        } else if (this.qaAiOverride === 'DECLINE') {
          accept = false;
        } else {
          const comfort = stake === 0 || opponent.cash >= stake * 3;
          accept = Math.random() < (comfort ? 0.78 : 0.45);
        }
        this.handleRespond(opponent.id, accept);
      }, delay);
    }
  }

  public handleRespond(playerId: string, accept: boolean): { ok: boolean; error?: string } {
    if (!this.state || this.state.stage !== 'PENDING_RESPONSE') {
      return { ok: false, error: '目前不在應戰階段' };
    }
    if (playerId !== this.state.opponentId) {
      return { ok: false, error: '只有被挑戰者可回應' };
    }
    if (!accept) {
      this.declineDuel();
      return { ok: true };
    }
    this.enterRoulette();
    return { ok: true };
  }

  private declineDuel(): void {
    if (!this.state) return;
    this.clearAllTimers();
    const declinedOpId = this.state.opponentId ?? undefined;
    this.state.declinedFlash = true;
    this.state.stageEndsAt = null;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      this.state = null;
      this.secrets = null;
      this.host.onBroadcast();
      this.host.onDuelConcluded('DECLINED', declinedOpId);
    }, 900);
  }

  // =========================================================================
  // 2.5. ROULETTE STAGE (Post-Accept Server-Authoritative Random Draw)
  // =========================================================================
  public enterRoulette(forcedGameId?: DuelGameId): void {
    if (!this.state || !this.state.opponentId) return;
    this.clearAllTimers();
    this.secrets = null;

    const selectedGame = forcedGameId ?? pickRandomDuelGameId(this.lastDuelGameId);
    this.lastDuelGameId = selectedGame;
    const sequence = buildRouletteSequence(selectedGame, 20);
    const now = Date.now();

    this.state.stage = 'ROULETTE';
    this.state.gameId = selectedGame;
    this.state.rouletteSequence = sequence;
    this.state.rouletteStartedAt = now;
    this.state.rouletteLockAt = now + DUEL_ROULETTE_LOCK_MS;
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + DUEL_ROULETTE_DURATION_MS;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (this.state?.stage === 'ROULETTE') {
        this.enterPractice();
      }
    }, DUEL_ROULETTE_DURATION_MS);
  }

  // =========================================================================
  // 3. PRACTICE STAGE (Isolated Local 試玩 Sandbox — ZERO real secrets generated!)
  // =========================================================================
  public enterPractice(): void {
    if (!this.state || !this.state.opponentId || !this.state.gameId) return;
    this.clearAllTimers();
    // Strictly null secrets during PRACTICE so zero real match data exists yet
    this.secrets = null;
    const now = Date.now();
    this.state.stage = 'PRACTICE';
    this.state.rouletteSequence = undefined;
    this.state.rouletteStartedAt = undefined;
    this.state.rouletteLockAt = undefined;
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + PRACTICE_TIMEOUT_MS;
    this.state.practiceReadyIds = [];
    this.state.publicData = {};
    this.state.submittedIds = [];
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (this.state?.stage === 'PRACTICE') {
        this.enterCountdown();
      }
    }, PRACTICE_TIMEOUT_MS);

    // AI participants auto-ready after ~2.8-3.6s
    const ids = [this.state.challengerId, this.state.opponentId];
    for (const pid of ids) {
      const p = this.host.getPlayer(pid);
      if (p && (p.isBot || p.isAutoPlay)) {
        this.scheduleBot(() => {
          if (this.state?.stage === 'PRACTICE') {
            this.handlePracticeReady(pid, true);
          }
        }, 2800 + Math.floor(Math.random() * 800));
      }
    }
  }

  public handlePracticeReady(playerId: string, ready: boolean): { ok: boolean; error?: string } {
    if (!this.state || this.state.stage !== 'PRACTICE' || !this.state.opponentId) {
      return { ok: false, error: '目前不在試玩階段' };
    }
    if (playerId !== this.state.challengerId && playerId !== this.state.opponentId) {
      return { ok: false, error: '非決鬥參與者' };
    }

    const set = new Set(this.state.practiceReadyIds);
    if (ready) set.add(playerId);
    else set.delete(playerId);
    this.state.practiceReadyIds = Array.from(set);
    this.host.onBroadcast();

    // If human clicked ready and the other player is AI, let AI ready quickly (~350ms) so nobody waits
    const otherId = playerId === this.state.challengerId ? this.state.opponentId : this.state.challengerId;
    const otherPlayer = this.host.getPlayer(otherId);
    if (ready && otherPlayer && (otherPlayer.isBot || otherPlayer.isAutoPlay) && !set.has(otherId)) {
      this.scheduleBot(() => {
        if (this.state?.stage === 'PRACTICE') {
          this.handlePracticeReady(otherId, true);
        }
      }, 350);
      return { ok: true };
    }

    if (set.has(this.state.challengerId) && set.has(this.state.opponentId)) {
      this.enterCountdown();
    }
    return { ok: true };
  }

  // =========================================================================
  // 4. COUNTDOWN STAGE (3 -> 2 -> 1 -> 開始！)
  // =========================================================================
  public enterCountdown(): void {
    if (!this.state || !this.state.opponentId || !this.state.gameId) return;
    this.clearAllTimers();
    this.secrets = null; // still no real secrets until real PLAYING starts
    const now = Date.now();
    this.state.stage = 'COUNTDOWN';
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + 2600;
    this.state.countdownValue = 3;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (!this.state || this.state.stage !== 'COUNTDOWN') return;
      this.state.countdownValue = 2;
      this.host.onBroadcast();
      this.setStageTimer(() => {
        if (!this.state || this.state.stage !== 'COUNTDOWN') return;
        this.state.countdownValue = 1;
        this.host.onBroadcast();
        this.setStageTimer(() => {
          if (!this.state || this.state.stage !== 'COUNTDOWN') return;
          this.state.countdownValue = 'GO';
          this.host.onBroadcast();
          this.setStageTimer(() => {
            if (!this.state || this.state.stage !== 'COUNTDOWN') return;
            this.startRealMatch();
          }, 550);
        }, 680);
      }, 680);
    }, 680);
  }

  // =========================================================================
  // 5. PLAYING STAGE (Fresh Server-Authoritative Real Match for all 8 Games)
  // =========================================================================
  public startRealMatch(): void {
    if (!this.state || !this.state.opponentId || !this.state.gameId) return;
    this.clearAllTimers();
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;
    this.secrets = createEmptyDuelSecrets();
    this.state.round = 1;
    this.state.scores = { [p1]: 0, [p2]: 0 };
    this.state.winnerId = null;
    this.state.isDraw = false;
    this.state.summaryStamp = undefined;

    switch (this.state.gameId) {
      case 'FIFTEEN_TWENTY':
        this.state.maxRounds = 5;
        break;
      case 'RPS':
        this.state.maxRounds = 6;
        break;
      case 'IN_BETWEEN':
        this.state.maxRounds = 2;
        break;
      default:
        this.state.maxRounds = 1;
        break;
    }

    this.beginPlayingRound();
  }

  private beginPlayingRound(): void {
    if (!this.state || !this.secrets || !this.state.opponentId || !this.state.gameId) return;
    this.clearAllTimers();
    const now = Date.now();
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;
    const gameId = this.state.gameId;

    this.state.stage = 'PLAYING';
    this.state.stageStartedAt = now;
    this.state.submittedIds = [];
    this.state.publicData = {};

    const duration = gameId === 'MEMORY_MATCH' ? MEMORY_TIMEOUT_MS : ROUND_TIMEOUT_MS;
    this.state.stageEndsAt = now + duration;

    // Reset per-round secrets
    this.secrets.diceRolls = {};
    this.secrets.ftHands = {};
    this.secrets.ftCall = null;
    this.secrets.rpsChoices = {};
    this.secrets.stopwatchResults = {};
    this.secrets.stockGuesses = {};
    this.secrets.fpcPicks = {};
    this.secrets.ibChoices = {};

    if (gameId === 'FIFTEEN_TWENTY') {
      const prevCaller = this.state.publicData.callerId;
      this.state.publicData.callerId = prevCaller === p1 ? p2 : p1;
    } else if (gameId === 'STOPWATCH') {
      const targetSteps = 30 + Math.floor(Math.random() * 21); // 3000..5000ms in 100ms steps
      this.secrets.stopwatchTargetMs = targetSteps * 100;
      this.secrets.stopwatchStartedAt = now;
      this.state.publicData.stopwatchTargetMs = this.secrets.stopwatchTargetMs;
      this.state.publicData.stopwatchStartedAt = now;
    } else if (gameId === 'MINI_STOCK') {
      const series = generateMiniStockSeries();
      this.secrets.stockActualPct = series.actualPct;
      this.secrets.stockRevealCandle = series.revealCandle;
      this.state.publicData.stockCandles = series.candles;
    } else if (gameId === 'IN_BETWEEN') {
      const deal = dealInBetweenGoalposts();
      this.secrets.ibLow = deal.low;
      this.secrets.ibHigh = deal.high;
      this.secrets.ibDrawnCard = deal.drawn;
      this.state.publicData.ibLow = deal.low;
      this.state.publicData.ibHigh = deal.high;
    } else if (gameId === 'MEMORY_MATCH') {
      this.secrets.memBoard = generateShuffledMemoryBoard();
      this.secrets.memMatched = { [p1]: [], [p2]: [] };
      this.secrets.memFlipped = { [p1]: [], [p2]: [] };
      this.secrets.memFinishTimes = { [p1]: null, [p2]: null };
      this.state.publicData.memBoardSize = this.secrets.memBoard.length;
    }

    this.host.onBroadcast();

    // Timeout auto-resolve
    this.setStageTimer(() => {
      if (this.state?.stage === 'PLAYING') {
        this.forceResolveRoundOnTimeout();
      }
    }, duration);

    // Schedule AI actions for any bot / auto-play participant
    for (const pid of [p1, p2]) {
      const p = this.host.getPlayer(pid);
      if (p && (p.isBot || p.isAutoPlay)) {
        this.scheduleBotRoundAction(pid);
      }
    }
  }

  private scheduleBotRoundAction(botId: string): void {
    if (!this.state || !this.secrets || !this.state.gameId) return;
    const gameId = this.state.gameId;

    if (gameId === 'STOPWATCH') {
      const err = (Math.random() - 0.5) * 700;
      const delay = Math.max(900, Math.round(this.secrets.stopwatchTargetMs + err));
      this.scheduleBot(() => {
        if (this.state?.stage === 'PLAYING') this.handleSubmitAction(botId, { action: 'STOP' });
      }, delay);
      return;
    }

    if (gameId === 'MEMORY_MATCH') {
      // Bot simulates matching pairs every ~2.6-3.8s
      const stepBotMemory = () => {
        if (!this.state || !this.secrets || this.state.stage !== 'PLAYING') return;
        const matched = this.secrets.memMatched[botId] ?? [];
        if (matched.length >= this.secrets.memBoard.length) return;
        // Pick an unmatched pair cleanly
        const unmatchedIdx = this.secrets.memBoard
          .map((face, idx) => ({ face, idx }))
          .filter((x) => !matched.includes(x.idx));
        if (unmatchedIdx.length < 2) return;
        const first = unmatchedIdx[0];
        const partner = unmatchedIdx.find((x) => x.idx !== first.idx && x.face === first.face);
        if (partner) {
          this.handleSubmitAction(botId, { action: 'FLIP', index: first.idx });
          this.scheduleBot(() => {
            if (this.state?.stage === 'PLAYING') {
              this.handleSubmitAction(botId, { action: 'FLIP', index: partner.idx });
              if ((this.secrets?.memMatched[botId]?.length ?? 0) < (this.secrets?.memBoard.length ?? 12)) {
                this.scheduleBot(stepBotMemory, 2400 + Math.floor(Math.random() * 1400));
              }
            }
          }, 420);
        }
      };
      this.scheduleBot(stepBotMemory, 2400 + Math.floor(Math.random() * 1200));
      return;
    }

    const delay = 1100 + Math.floor(Math.random() * 1200);
    this.scheduleBot(() => {
      if (!this.state || !this.secrets || this.state.stage !== 'PLAYING') return;
      switch (gameId) {
        case 'DICE_HI_LO':
          this.handleSubmitAction(botId, { action: 'ROLL' });
          break;
        case 'RPS': {
          const choices: RpsChoice[] = ['rock', 'paper', 'scissors'];
          this.handleSubmitAction(botId, { choice: choices[Math.floor(Math.random() * 3)] });
          break;
        }
        case 'FIFTEEN_TWENTY': {
          const hands: (0 | 5 | 10)[] = [0, 5, 10];
          const hand = hands[Math.floor(Math.random() * 3)];
          const isCaller = this.state.publicData.callerId === botId;
          const validCalls: (0 | 5 | 10 | 15 | 20)[] =
            hand === 0 ? [0, 5, 10] : hand === 5 ? [5, 10, 15] : [10, 15, 20];
          const call = isCaller ? validCalls[Math.floor(Math.random() * validCalls.length)] : undefined;
          this.handleSubmitAction(botId, { hand, call });
          break;
        }
        case 'MINI_STOCK': {
          const guess = (Math.floor(Math.random() * 25) - 12) * 0.5;
          this.handleSubmitAction(botId, { guess });
          break;
        }
        case 'FISH_PRAWN_CRAB': {
          const syms = FISH_PRAWN_CRAB_SYMBOLS.map((s) => s.id);
          const i1 = Math.floor(Math.random() * syms.length);
          let i2 = Math.floor(Math.random() * syms.length);
          while (i2 === i1) i2 = Math.floor(Math.random() * syms.length);
          this.handleSubmitAction(botId, { picks: [syms[i1], syms[i2]] });
          break;
        }
        case 'IN_BETWEEN': {
          const gap = this.secrets.ibHigh - this.secrets.ibLow;
          const choice = gap >= 6 || Math.random() < 0.65 ? 'SHOOT' : 'PASS';
          this.handleSubmitAction(botId, { choice });
          break;
        }
      }
    }, delay);
  }

  public handleSubmitAction(
    playerId: string,
    payload: Record<string, unknown>
  ): { ok: boolean; error?: string } {
    if (!this.state || !this.secrets || this.state.stage !== 'PLAYING' || !this.state.opponentId) {
      return { ok: false, error: '目前不在對決回合' };
    }
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;
    if (playerId !== p1 && playerId !== p2) {
      return { ok: false, error: '非決鬥參與者' };
    }

    const gameId = this.state.gameId;
    if (gameId === 'MEMORY_MATCH') {
      return this.handleMemoryFlip(playerId, Number(payload.index));
    }

    if (this.state.submittedIds.includes(playerId)) {
      return { ok: false, error: '已提交本輪選擇' };
    }

    switch (gameId) {
      case 'DICE_HI_LO': {
        this.secrets.diceRolls[playerId] = rollThreeDice();
        break;
      }
      case 'RPS': {
        const c = payload.choice;
        if (c !== 'rock' && c !== 'paper' && c !== 'scissors') {
          return { ok: false, error: '無效出拳' };
        }
        this.secrets.rpsChoices[playerId] = c;
        break;
      }
      case 'FIFTEEN_TWENTY': {
        const hand = Number(payload.hand);
        if (hand !== 0 && hand !== 5 && hand !== 10) {
          return { ok: false, error: '無效手勢' };
        }
        this.secrets.ftHands[playerId] = hand as 0 | 5 | 10;
        if (this.state.publicData.callerId === playerId) {
          const call = Number(payload.call);
          if (call !== 0 && call !== 5 && call !== 10 && call !== 15 && call !== 20) {
            return { ok: false, error: '無效叫數' };
          }
          this.secrets.ftCall = call as 0 | 5 | 10 | 15 | 20;
        }
        break;
      }
      case 'STOPWATCH': {
        const elapsedMs = Math.max(0, Date.now() - this.secrets.stopwatchStartedAt);
        const deltaMs = Math.abs(elapsedMs - this.secrets.stopwatchTargetMs);
        this.secrets.stopwatchResults[playerId] = { elapsedMs, deltaMs };
        break;
      }
      case 'MINI_STOCK': {
        const raw = Number(payload.guess);
        if (!Number.isFinite(raw)) return { ok: false, error: '無效預測' };
        const clamped = Math.max(-10, Math.min(10, Math.round(raw * 2) / 2));
        this.secrets.stockGuesses[playerId] = clamped;
        break;
      }
      case 'FISH_PRAWN_CRAB': {
        const picks = Array.isArray(payload.picks) ? payload.picks : [];
        const validIds = new Set<string>(FISH_PRAWN_CRAB_SYMBOLS.map((s) => s.id));
        const clean = Array.from(
          new Set(picks.filter((x): x is FishPrawnCrabSymbol => typeof x === 'string' && validIds.has(x)))
        );
        if (clean.length !== 2) {
          return { ok: false, error: '請選擇 2 個不同圖案' };
        }
        this.secrets.fpcPicks[playerId] = clean;
        break;
      }
      case 'IN_BETWEEN': {
        const choice = payload.choice;
        if (choice !== 'SHOOT' && choice !== 'PASS') {
          return { ok: false, error: '無效選擇' };
        }
        this.secrets.ibChoices[playerId] = choice;
        break;
      }
      default:
        return { ok: false, error: '未知小遊戲' };
    }

    this.state.submittedIds = [...this.state.submittedIds, playerId];
    this.host.onBroadcast();

    if (this.state.submittedIds.includes(p1) && this.state.submittedIds.includes(p2)) {
      this.resolvePlayingRound();
    }
    return { ok: true };
  }

  private handleMemoryFlip(playerId: string, index: number): { ok: boolean; error?: string } {
    if (!this.state || !this.secrets) return { ok: false, error: '無效狀態' };
    const board = this.secrets.memBoard;
    if (!Number.isInteger(index) || index < 0 || index >= board.length) {
      return { ok: false, error: '無效卡牌位置' };
    }
    const matched = this.secrets.memMatched[playerId] ?? [];
    let flipped = this.secrets.memFlipped[playerId] ?? [];
    if (matched.includes(index) || flipped.includes(index)) {
      return { ok: false, error: '該牌已翻開' };
    }

    // If 2 mismatched cards were pending auto-clear, clear them immediately on next flip
    if (flipped.length >= 2) {
      const pendingTimer = this.memTimers.get(playerId);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        this.memTimers.delete(playerId);
      }
      flipped = [];
      this.secrets.memFlipped[playerId] = [];
    }

    flipped = [...flipped, index];
    this.secrets.memFlipped[playerId] = flipped;

    if (flipped.length === 2) {
      const [i1, i2] = flipped;
      if (board[i1] === board[i2]) {
        this.secrets.memMatched[playerId] = [...matched, i1, i2];
        this.secrets.memFlipped[playerId] = [];
        if (this.secrets.memMatched[playerId].length >= board.length) {
          this.secrets.memFinishTimes[playerId] = Date.now() - this.state.stageStartedAt;
          this.resolvePlayingRound();
          return { ok: true };
        }
      } else {
        const timer = setTimeout(() => {
          this.memTimers.delete(playerId);
          if (this.secrets && this.state?.stage === 'PLAYING') {
            this.secrets.memFlipped[playerId] = [];
            this.host.onBroadcast();
          }
        }, 650);
        this.memTimers.set(playerId, timer);
      }
    }

    this.host.onBroadcast();
    return { ok: true };
  }

  private forceResolveRoundOnTimeout(): void {
    if (!this.state || !this.secrets || !this.state.opponentId) return;
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;
    const gameId = this.state.gameId;

    if (gameId === 'MEMORY_MATCH') {
      this.resolvePlayingRound();
      return;
    }

    for (const pid of [p1, p2]) {
      if (this.state.submittedIds.includes(pid)) continue;
      switch (gameId) {
        case 'DICE_HI_LO':
          this.secrets.diceRolls[pid] = rollThreeDice();
          break;
        case 'RPS':
          this.secrets.rpsChoices[pid] = 'rock';
          break;
        case 'FIFTEEN_TWENTY':
          this.secrets.ftHands[pid] = 5;
          if (this.state.publicData.callerId === pid) this.secrets.ftCall = 10;
          break;
        case 'STOPWATCH': {
          const elapsedMs = Date.now() - this.secrets.stopwatchStartedAt;
          this.secrets.stopwatchResults[pid] = {
            elapsedMs,
            deltaMs: Math.abs(elapsedMs - this.secrets.stopwatchTargetMs),
          };
          break;
        }
        case 'MINI_STOCK':
          this.secrets.stockGuesses[pid] = 0;
          break;
        case 'FISH_PRAWN_CRAB':
          this.secrets.fpcPicks[pid] = ['fish', 'prawn'];
          break;
        case 'IN_BETWEEN':
          this.secrets.ibChoices[pid] = 'PASS';
          break;
      }
      this.state.submittedIds.push(pid);
    }
    this.resolvePlayingRound();
  }

  // =========================================================================
  // 6. REVEAL & SCORING STAGE
  // =========================================================================
  private resolvePlayingRound(): void {
    if (!this.state || !this.secrets || !this.state.opponentId || !this.state.gameId) return;
    this.clearAllTimers();
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;
    const gameId = this.state.gameId;
    const now = Date.now();

    this.state.stage = 'REVEAL';
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + REVEAL_DURATION_MS;

    let matchWinnerId: string | null = null;
    let matchDraw = false;
    let matchOver = false;
    let stamp: string | undefined = undefined;

    switch (gameId) {
      case 'DICE_HI_LO': {
        const r1 = this.secrets.diceRolls[p1] ?? rollThreeDice();
        const r2 = this.secrets.diceRolls[p2] ?? rollThreeDice();
        this.state.publicData.diceRolls = { [p1]: r1, [p2]: r2 };
        this.state.publicData.diceTriple = { [p1]: isDiceTriple(r1), [p2]: isDiceTriple(r2) };
        const cmp = compareDiceHiLo(r1, r2);
        matchOver = true;
        if (cmp === 1) {
          matchWinnerId = p1;
          stamp = isDiceTriple(r1) ? '圍骰！' : '大勝！';
        } else if (cmp === -1) {
          matchWinnerId = p2;
          stamp = isDiceTriple(r2) ? '圍骰！' : '大勝！';
        } else {
          matchDraw = true;
          stamp = '平手';
        }
        break;
      }

      case 'FIFTEEN_TWENTY': {
        const callerId = this.state.publicData.callerId ?? p1;
        const otherId = callerId === p1 ? p2 : p1;
        const h1 = this.secrets.ftHands[p1] ?? 0;
        const h2 = this.secrets.ftHands[p2] ?? 0;
        const call = this.secrets.ftCall ?? 10;
        const hit = h1 + h2 === call;
        this.state.publicData.ftHands = { [p1]: h1, [p2]: h2 };
        this.state.publicData.ftCall = call;
        this.state.publicData.ftLastHit = hit;

        if (hit) {
          this.state.scores[callerId] = (this.state.scores[callerId] ?? 0) + 1;
          stamp = '中！';
        } else {
          // Swap caller next round
          this.state.publicData.callerId = otherId;
          stamp = '換莊';
        }
        if ((this.state.scores[p1] ?? 0) >= 2) {
          matchOver = true;
          matchWinnerId = p1;
          stamp = '絕殺！';
        } else if ((this.state.scores[p2] ?? 0) >= 2) {
          matchOver = true;
          matchWinnerId = p2;
          stamp = '絕殺！';
        } else if (this.state.round >= this.state.maxRounds) {
          matchOver = true;
          if ((this.state.scores[p1] ?? 0) > (this.state.scores[p2] ?? 0)) matchWinnerId = p1;
          else if ((this.state.scores[p2] ?? 0) > (this.state.scores[p1] ?? 0)) matchWinnerId = p2;
          else matchDraw = true;
        }
        break;
      }

      case 'RPS': {
        const c1 = this.secrets.rpsChoices[p1] ?? 'rock';
        const c2 = this.secrets.rpsChoices[p2] ?? 'rock';
        const cmp = compareRps(c1, c2);
        this.state.publicData.rpsChoices = { [p1]: c1, [p2]: c2 };
        this.state.publicData.rpsRoundWinnerId = cmp === 1 ? p1 : cmp === -1 ? p2 : null;
        if (cmp === 1) {
          this.state.scores[p1] = (this.state.scores[p1] ?? 0) + 1;
          stamp = '得分！';
        } else if (cmp === -1) {
          this.state.scores[p2] = (this.state.scores[p2] ?? 0) + 1;
          stamp = '得分！';
        } else {
          stamp = '打和重來';
        }

        if ((this.state.scores[p1] ?? 0) >= 2) {
          matchOver = true;
          matchWinnerId = p1;
          stamp = '絕殺！';
        } else if ((this.state.scores[p2] ?? 0) >= 2) {
          matchOver = true;
          matchWinnerId = p2;
          stamp = '絕殺！';
        } else if (this.state.round >= this.state.maxRounds) {
          matchOver = true;
          if ((this.state.scores[p1] ?? 0) > (this.state.scores[p2] ?? 0)) matchWinnerId = p1;
          else if ((this.state.scores[p2] ?? 0) > (this.state.scores[p1] ?? 0)) matchWinnerId = p2;
          else matchDraw = true;
        }
        break;
      }

      case 'STOPWATCH': {
        const s1 = this.secrets.stopwatchResults[p1] ?? { elapsedMs: 9999, deltaMs: 9999 };
        const s2 = this.secrets.stopwatchResults[p2] ?? { elapsedMs: 9999, deltaMs: 9999 };
        this.state.publicData.stopwatchResults = { [p1]: s1, [p2]: s2 };
        matchOver = true;
        if (s1.deltaMs < s2.deltaMs) {
          matchWinnerId = p1;
          stamp = '神準！';
        } else if (s2.deltaMs < s1.deltaMs) {
          matchWinnerId = p2;
          stamp = '神準！';
        } else {
          matchDraw = true;
          stamp = '平手';
        }
        break;
      }

      case 'MINI_STOCK': {
        const g1 = this.secrets.stockGuesses[p1] ?? 0;
        const g2 = this.secrets.stockGuesses[p2] ?? 0;
        const actual = this.secrets.stockActualPct;
        this.state.publicData.stockRevealCandle = this.secrets.stockRevealCandle;
        this.state.publicData.stockActualPct = actual;
        this.state.publicData.stockGuesses = { [p1]: g1, [p2]: g2 };
        const err1 = Math.abs(g1 - actual);
        const err2 = Math.abs(g2 - actual);
        matchOver = true;
        if (err1 < err2) {
          matchWinnerId = p1;
          stamp = '股神！';
        } else if (err2 < err1) {
          matchWinnerId = p2;
          stamp = '股神！';
        } else {
          matchDraw = true;
          stamp = '平手';
        }
        break;
      }

      case 'FISH_PRAWN_CRAB': {
        const pk1 = this.secrets.fpcPicks[p1] ?? ['fish', 'prawn'];
        const pk2 = this.secrets.fpcPicks[p2] ?? ['crab', 'coin'];
        const dice = rollFishPrawnCrabDice();
        const h1 = countFishPrawnCrabHits(pk1, dice);
        const h2 = countFishPrawnCrabHits(pk2, dice);
        this.secrets.fpcDice = dice;
        this.state.publicData.fpcPicks = { [p1]: pk1, [p2]: pk2 };
        this.state.publicData.fpcDice = dice;
        this.state.publicData.fpcHits = { [p1]: h1, [p2]: h2 };

        if (h1 > h2) {
          matchOver = true;
          matchWinnerId = p1;
          stamp = `${h1} 擊勝！`;
        } else if (h2 > h1) {
          matchOver = true;
          matchWinnerId = p2;
          stamp = `${h2} 擊勝！`;
        } else if (!this.secrets.fpcRerollUsed) {
          // 1 quick automatic reroll on tie
          this.secrets.fpcRerollUsed = true;
          this.state.publicData.fpcRerolled = true;
          stamp = '同分重搖！';
          this.state.summaryStamp = stamp;
          this.host.onBroadcast();
          this.setStageTimer(() => {
            if (this.state?.stage === 'REVEAL') {
              this.resolvePlayingRound();
            }
          }, 1500);
          return;
        } else {
          matchOver = true;
          matchDraw = true;
          stamp = '平手';
        }
        break;
      }

      case 'IN_BETWEEN': {
        const c1 = this.secrets.ibChoices[p1] ?? 'PASS';
        const c2 = this.secrets.ibChoices[p2] ?? 'PASS';
        const r1 = evaluateInBetween(c1, this.secrets.ibLow, this.secrets.ibHigh, this.secrets.ibDrawnCard);
        const r2 = evaluateInBetween(c2, this.secrets.ibLow, this.secrets.ibHigh, this.secrets.ibDrawnCard);
        this.state.scores[p1] = (this.state.scores[p1] ?? 0) + r1.delta;
        this.state.scores[p2] = (this.state.scores[p2] ?? 0) + r2.delta;
        this.state.publicData.ibChoices = { [p1]: c1, [p2]: c2 };
        this.state.publicData.ibDrawnCard = this.secrets.ibDrawnCard;
        this.state.publicData.ibOutcomes = { [p1]: r1.outcome, [p2]: r2.outcome };

        if (r1.outcome === 'POST' || r2.outcome === 'POST') stamp = '撞柱！';
        else if (r1.outcome === 'GOAL' || r2.outcome === 'GOAL') stamp = '入球！';
        else stamp = '無進帳';

        const s1 = this.state.scores[p1] ?? 0;
        const s2 = this.state.scores[p2] ?? 0;
        if (this.state.round >= 2) {
          if (s1 !== s2) {
            matchOver = true;
            matchWinnerId = s1 > s2 ? p1 : p2;
          } else if (this.state.round === 2) {
            // Sudden-death 3rd round on tie
            this.state.maxRounds = 3;
            stamp = '加時驟死！';
          } else {
            matchOver = true;
            matchDraw = true;
            stamp = '平手';
          }
        }
        break;
      }

      case 'MEMORY_MATCH': {
        const m1 = Math.floor((this.secrets.memMatched[p1]?.length ?? 0) / 2);
        const m2 = Math.floor((this.secrets.memMatched[p2]?.length ?? 0) / 2);
        const f1 = this.secrets.memFinishTimes[p1] ?? null;
        const f2 = this.secrets.memFinishTimes[p2] ?? null;
        this.state.scores[p1] = m1;
        this.state.scores[p2] = m2;
        const cmp = compareMemoryMatch(m1, f1, m2, f2);
        matchOver = true;
        if (cmp === 1) {
          matchWinnerId = p1;
          stamp = m1 >= 6 ? '極速清場！' : '記憶王！';
        } else if (cmp === -1) {
          matchWinnerId = p2;
          stamp = m2 >= 6 ? '極速清場！' : '記憶王！';
        } else {
          matchDraw = true;
          stamp = '平手';
        }
        break;
      }
    }

    this.state.summaryStamp = stamp;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      if (!this.state || this.state.stage !== 'REVEAL') return;
      if (matchOver) {
        this.enterResult(matchWinnerId, matchDraw);
      } else {
        this.state.round += 1;
        this.beginPlayingRound();
      }
    }, REVEAL_DURATION_MS);
  }

  // =========================================================================
  // 7. RESULT STAGE (Atomic Cash Transfer + Resume Movement)
  // =========================================================================
  private enterResult(winnerId: string | null, isDraw: boolean): void {
    if (!this.state || !this.state.opponentId) return;
    this.clearAllTimers();
    const now = Date.now();
    const p1 = this.state.challengerId;
    const p2 = this.state.opponentId;

    this.state.stage = 'RESULT';
    this.state.stageStartedAt = now;
    this.state.stageEndsAt = now + RESULT_DURATION_MS;
    this.state.winnerId = winnerId;
    this.state.isDraw = isDraw || !winnerId;

    let payout = 0;
    if (winnerId && !isDraw && this.state.stake > 0) {
      const loserId = winnerId === p1 ? p2 : p1;
      const loser = this.host.getPlayer(loserId);
      payout = Math.min(this.state.stake, Math.max(0, loser?.cash ?? 0));
      if (payout > 0) {
        this.host.onTransferCash(winnerId, loserId, payout, this.state.tileId);
      }
    }
    this.state.payoutAmount = payout;
    this.host.onBroadcast();

    this.setStageTimer(() => {
      this.state = null;
      this.secrets = null;
      this.host.onBroadcast();
      this.host.onDuelConcluded('FINISHED');
    }, RESULT_DURATION_MS);
  }

  /** QA helper to jump straight to OFFER / PENDING_RESPONSE / ROULETTE / PRACTICE / PLAYING */
  public qaStartDuel(params: {
    challengerId: string;
    opponentId: string;
    tileId: number;
    gameId?: DuelGameId | 'RANDOM';
    stake: number;
    startStage: 'OFFER' | 'PENDING_RESPONSE' | 'ROULETTE' | 'PRACTICE' | 'PLAYING';
    aiBehavior: 'AUTO' | 'ACCEPT' | 'DECLINE';
    remainingSteps?: number;
  }): void {
    this.qaAiOverride = params.aiBehavior;
    this.startOffer({
      challengerId: params.challengerId,
      eligibleOpponentIds: [params.opponentId],
      tileId: params.tileId,
      remainingSteps: params.remainingSteps ?? 0,
      isFinalStep: (params.remainingSteps ?? 0) === 0,
      defaultStake: params.stake,
    });
    if (params.startStage === 'OFFER') return;
    if (params.startStage === 'PENDING_RESPONSE') {
      this.enterPendingResponse(params.opponentId, this.state!.stake);
      return;
    }
    this.state!.opponentId = params.opponentId;
    const explicitGame =
      params.gameId && params.gameId !== 'RANDOM' ? params.gameId : undefined;
    if (params.startStage === 'ROULETTE') {
      this.enterRoulette(explicitGame);
      return;
    }
    const resolvedGame = explicitGame ?? pickRandomDuelGameId(this.lastDuelGameId);
    this.lastDuelGameId = resolvedGame;
    this.state!.gameId = resolvedGame;
    if (params.startStage === 'PRACTICE') {
      this.enterPractice();
      return;
    }
    if (params.startStage === 'PLAYING') {
      this.startRealMatch();
    }
  }
}

export { DUEL_GAMES };
