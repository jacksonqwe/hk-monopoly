export type DuelGameId =
  | 'DICE_HI_LO'
  | 'FIFTEEN_TWENTY'
  | 'RPS'
  | 'STOPWATCH'
  | 'MINI_STOCK'
  | 'FISH_PRAWN_CRAB'
  | 'IN_BETWEEN'
  | 'MEMORY_MATCH';

export type DuelStage =
  | 'OFFER'
  | 'PENDING_RESPONSE'
  | 'ROULETTE'
  | 'PRACTICE'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'REVEAL'
  | 'RESULT';

export const DUEL_ROULETTE_LOCK_MS = 2100;
export const DUEL_ROULETTE_DURATION_MS = 2950;

export type FishPrawnCrabSymbol = 'fish' | 'prawn' | 'crab' | 'coin' | 'gourd' | 'rooster';

export type MemoryIconId =
  | 'junk'
  | 'bauhinia'
  | 'tram'
  | 'ferry'
  | 'peak_tram'
  | 'pineapple_bun';

export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface DuelGameMeta {
  id: DuelGameId;
  label: string;
  cue: string;
}

export const DUEL_GAMES: readonly DuelGameMeta[] = [
  { id: 'DICE_HI_LO', label: '大細骰王', cue: '圍骰 > 總和' },
  { id: 'FIFTEEN_TWENTY', label: '十五二十', cue: '先贏 2 局' },
  { id: 'RPS', label: '包剪揼', cue: '先贏 2 局' },
  { id: 'STOPWATCH', label: '中環奪秒', cue: '最接近勝' },
  { id: 'MINI_STOCK', label: '港股盲估', cue: '最準勝' },
  { id: 'FISH_PRAWN_CRAB', label: '魚蝦蟹', cue: '命中最多' },
  { id: 'IN_BETWEEN', label: '射龍門', cue: '入球 +2 · 撞柱 -2' },
  { id: 'MEMORY_MATCH', label: '記憶翻牌', cue: '最快 6 對' },
] as const;

export const DUEL_STAKE_PRESETS = [300, 800, 1500] as const;

export const FISH_PRAWN_CRAB_SYMBOLS: readonly { id: FishPrawnCrabSymbol; label: string }[] = [
  { id: 'fish', label: '魚' },
  { id: 'prawn', label: '蝦' },
  { id: 'crab', label: '蟹' },
  { id: 'coin', label: '金錢' },
  { id: 'gourd', label: '葫蘆' },
  { id: 'rooster', label: '雞' },
] as const;

export const MEMORY_ICONS: readonly { id: MemoryIconId; label: string }[] = [
  { id: 'junk', label: '帆船' },
  { id: 'bauhinia', label: '金紫荊' },
  { id: 'tram', label: '叮叮' },
  { id: 'ferry', label: '小輪' },
  { id: 'peak_tram', label: '纜車' },
  { id: 'pineapple_bun', label: '菠蘿包' },
] as const;

export interface DuelMiniCandle {
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface DuelPublicData {
  // DICE_HI_LO
  diceRolls?: Record<string, [number, number, number]>;
  diceTriple?: Record<string, boolean>;

  // FIFTEEN_TWENTY
  callerId?: string;
  ftHands?: Record<string, 0 | 5 | 10>;
  ftCall?: 0 | 5 | 10 | 15 | 20 | null;
  ftLastHit?: boolean | null;

  // RPS
  rpsChoices?: Record<string, RpsChoice>;
  rpsRoundWinnerId?: string | null;

  // STOPWATCH
  stopwatchTargetMs?: number;
  stopwatchStartedAt?: number;
  stopwatchResults?: Record<string, { elapsedMs: number; deltaMs: number }>;

  // MINI_STOCK
  stockCandles?: DuelMiniCandle[];
  stockRevealCandle?: DuelMiniCandle | null;
  stockActualPct?: number | null;
  stockGuesses?: Record<string, number>;

  // FISH_PRAWN_CRAB
  fpcPicks?: Record<string, FishPrawnCrabSymbol[]>;
  fpcDice?: [FishPrawnCrabSymbol, FishPrawnCrabSymbol, FishPrawnCrabSymbol] | null;
  fpcHits?: Record<string, number>;
  fpcRerolled?: boolean;

  // IN_BETWEEN
  ibLow?: number;
  ibHigh?: number;
  ibChoices?: Record<string, 'SHOOT' | 'PASS'>;
  ibDrawnCard?: number | null;
  ibOutcomes?: Record<string, 'GOAL' | 'POST' | 'MISS' | 'PASS'>;

  // MEMORY_MATCH (strictly per-viewer masked!)
  memBoardSize?: number;
  memMyFaces?: Array<MemoryIconId | null>; // only viewer's currently flipped or matched cards
  memMyMatched?: number[];                 // indices matched by viewer
  memMyFlipped?: number[];                 // viewer's currently open (unmatched) indices
  memMatchedCounts?: Record<string, number>;
  memFinishTimes?: Record<string, number | null>;
}

export interface DuelState {
  id: string;
  stage: DuelStage;
  tileId: number;
  challengerId: string;
  eligibleOpponentIds: string[];
  opponentId: string | null;
  gameId: DuelGameId | null;
  stake: number;
  remainingSteps: number;
  isFinalStep: boolean;
  stageStartedAt: number;
  stageEndsAt: number | null;
  rouletteSequence?: DuelGameId[];
  rouletteStartedAt?: number;
  rouletteLockAt?: number;
  declinedFlash?: boolean;
  practiceReadyIds: string[];
  countdownValue?: number | 'GO';
  round: number;
  maxRounds: number;
  scores: Record<string, number>;
  submittedIds: string[];
  mySubmittedValue?: unknown; // viewer's own locked-in choice (never sent to opponent/spectators)
  publicData: DuelPublicData;
  winnerId: string | null;
  isDraw?: boolean;
  payoutAmount: number;
  summaryStamp?: string;
}

export function isValidDuelGameId(v: unknown): v is DuelGameId {
  return typeof v === 'string' && DUEL_GAMES.some((g) => g.id === v);
}

export function clampDuelStake(requested: number, cashA: number, cashB: number): number {
  const maxCash = Math.max(0, Math.min(cashA, cashB));
  if (maxCash < 300) return 0;
  const clean = Math.max(0, Math.floor(Number.isFinite(requested) ? requested : 300));
  return Math.min(clean, maxCash, 1500);
}
