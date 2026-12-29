import {
  DUEL_GAMES,
  DuelGameId,
  DuelMiniCandle,
  DuelPublicData,
  DuelState,
  FISH_PRAWN_CRAB_SYMBOLS,
  FishPrawnCrabSymbol,
  MEMORY_ICONS,
  MemoryIconId,
  RpsChoice,
} from '../../shared/duel';

export interface DuelSecrets {
  // DICE_HI_LO
  diceRolls: Record<string, [number, number, number]>;
  // FIFTEEN_TWENTY
  ftHands: Record<string, 0 | 5 | 10>;
  ftCall: 0 | 5 | 10 | 15 | 20 | null;
  // RPS
  rpsChoices: Record<string, RpsChoice>;
  // STOPWATCH
  stopwatchTargetMs: number;
  stopwatchStartedAt: number;
  stopwatchResults: Record<string, { elapsedMs: number; deltaMs: number }>;
  // MINI_STOCK
  stockActualPct: number;
  stockRevealCandle: DuelMiniCandle | null;
  stockGuesses: Record<string, number>;
  // FISH_PRAWN_CRAB
  fpcPicks: Record<string, FishPrawnCrabSymbol[]>;
  fpcDice: [FishPrawnCrabSymbol, FishPrawnCrabSymbol, FishPrawnCrabSymbol] | null;
  fpcRerollUsed: boolean;
  // IN_BETWEEN
  ibLow: number;
  ibHigh: number;
  ibDrawnCard: number;
  ibChoices: Record<string, 'SHOOT' | 'PASS'>;
  // MEMORY_MATCH
  memBoard: MemoryIconId[];
  memMatched: Record<string, number[]>;
  memFlipped: Record<string, number[]>;
  memFinishTimes: Record<string, number | null>;
}

export function createEmptyDuelSecrets(): DuelSecrets {
  return {
    diceRolls: {},
    ftHands: {},
    ftCall: null,
    rpsChoices: {},
    stopwatchTargetMs: 4000,
    stopwatchStartedAt: 0,
    stopwatchResults: {},
    stockActualPct: 0,
    stockRevealCandle: null,
    stockGuesses: {},
    fpcPicks: {},
    fpcDice: null,
    fpcRerollUsed: false,
    ibLow: 3,
    ibHigh: 10,
    ibDrawnCard: 7,
    ibChoices: {},
    memBoard: [],
    memMatched: {},
    memFlipped: {},
    memFinishTimes: {},
  };
}

export function randomDuelGameId(): DuelGameId {
  return DUEL_GAMES[Math.floor(Math.random() * DUEL_GAMES.length)].id;
}

export function pickRandomDuelGameId(excludeGameId?: DuelGameId | null): DuelGameId {
  const pool =
    excludeGameId && DUEL_GAMES.length > 1
      ? DUEL_GAMES.filter((g) => g.id !== excludeGameId)
      : DUEL_GAMES;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function buildRouletteSequence(targetGameId: DuelGameId, length: number = 20): DuelGameId[] {
  const allIds = DUEL_GAMES.map((g) => g.id);
  const seq: DuelGameId[] = [];
  let bag: DuelGameId[] = [];

  const refillBag = () => {
    const copy = [...allIds];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    bag = copy;
  };

  for (let i = 0; i < length - 1; i++) {
    if (bag.length === 0) refillBag();
    const prev = seq[i - 1];
    // Avoid adjacent duplicates AND ensure penultimate item != targetGameId
    let pickIdx = bag.findIndex((id) => {
      if (id === prev) return false;
      if (i === length - 2 && id === targetGameId) return false;
      return true;
    });
    if (pickIdx === -1) {
      refillBag();
      pickIdx = bag.findIndex((id) => id !== prev && !(i === length - 2 && id === targetGameId));
      if (pickIdx === -1) pickIdx = 0;
    }
    seq.push(bag.splice(pickIdx, 1)[0]);
  }
  seq.push(targetGameId);
  return seq;
}

export function rollThreeDice(): [number, number, number] {
  return [
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6),
  ];
}

export function isDiceTriple(d: [number, number, number]): boolean {
  return d[0] === d[1] && d[1] === d[2];
}

/** Returns 1 if A wins, -1 if B wins, 0 on draw. Triple > Sum > Max Die */
export function compareDiceHiLo(
  a: [number, number, number],
  b: [number, number, number]
): 1 | -1 | 0 {
  const ta = isDiceTriple(a);
  const tb = isDiceTriple(b);
  if (ta !== tb) return ta ? 1 : -1;
  if (ta && tb) return a[0] > b[0] ? 1 : a[0] < b[0] ? -1 : 0;
  const sa = a[0] + a[1] + a[2];
  const sb = b[0] + b[1] + b[2];
  if (sa !== sb) return sa > sb ? 1 : -1;
  const ma = Math.max(...a);
  const mb = Math.max(...b);
  if (ma !== mb) return ma > mb ? 1 : -1;
  return 0;
}

export function compareRps(a: RpsChoice, b: RpsChoice): 1 | -1 | 0 {
  if (a === b) return 0;
  if (
    (a === 'rock' && b === 'scissors') ||
    (a === 'scissors' && b === 'paper') ||
    (a === 'paper' && b === 'rock')
  ) {
    return 1;
  }
  return -1;
}

export function countFishPrawnCrabHits(
  picks: FishPrawnCrabSymbol[],
  dice: [FishPrawnCrabSymbol, FishPrawnCrabSymbol, FishPrawnCrabSymbol]
): number {
  const set = new Set(picks);
  let hits = 0;
  for (const d of dice) {
    if (set.has(d)) hits++;
  }
  return hits;
}

export function evaluateInBetween(
  choice: 'SHOOT' | 'PASS',
  low: number,
  high: number,
  drawn: number
): { outcome: 'GOAL' | 'POST' | 'MISS' | 'PASS'; delta: number } {
  if (choice === 'PASS') return { outcome: 'PASS', delta: 0 };
  if (drawn === low || drawn === high) return { outcome: 'POST', delta: -2 };
  if (drawn > low && drawn < high) return { outcome: 'GOAL', delta: 2 };
  return { outcome: 'MISS', delta: 0 };
}

export function compareMemoryMatch(
  matchedA: number,
  finishA: number | null,
  matchedB: number,
  finishB: number | null
): 1 | -1 | 0 {
  if (matchedA !== matchedB) return matchedA > matchedB ? 1 : -1;
  if (finishA !== null && finishB !== null) {
    if (finishA !== finishB) return finishA < finishB ? 1 : -1;
  } else if (finishA !== null) {
    return 1;
  } else if (finishB !== null) {
    return -1;
  }
  return 0;
}

export function generateMiniStockSeries(): {
  candles: DuelMiniCandle[];
  revealCandle: DuelMiniCandle;
  actualPct: number;
} {
  let price = 60 + Math.random() * 80;
  const candles: DuelMiniCandle[] = [];
  for (let i = 0; i < 8; i++) {
    const open = Number(price.toFixed(2));
    const deltaPct = (Math.random() - 0.49) * 0.08;
    const close = Number(Math.max(10, open * (1 + deltaPct)).toFixed(2));
    const high = Number((Math.max(open, close) * (1 + Math.random() * 0.025)).toFixed(2));
    const low = Number((Math.min(open, close) * (1 - Math.random() * 0.025)).toFixed(2));
    candles.push({ open, high, low, close });
    price = close;
  }
  // 9th candle actualPct in -10..+10 (0.5% step)
  const rawSteps = Math.floor(Math.random() * 41) - 20; // -20..+20 -> -10%..+10%
  const actualPct = rawSteps * 0.5;
  const open9 = candles[7].close;
  const close9 = Number(Math.max(5, open9 * (1 + actualPct / 100)).toFixed(2));
  const high9 = Number((Math.max(open9, close9) * (1 + Math.random() * 0.02)).toFixed(2));
  const low9 = Number((Math.min(open9, close9) * (1 - Math.random() * 0.02)).toFixed(2));
  return {
    candles,
    revealCandle: { open: open9, high: high9, low: low9, close: close9 },
    actualPct,
  };
}

export function dealInBetweenGoalposts(): { low: number; high: number; drawn: number } {
  // Guarantee gap >= 3 (e.g. 2..12)
  let a = 1 + Math.floor(Math.random() * 13);
  let b = 1 + Math.floor(Math.random() * 13);
  let tries = 0;
  while (Math.abs(a - b) < 3 && tries < 30) {
    a = 1 + Math.floor(Math.random() * 13);
    b = 1 + Math.floor(Math.random() * 13);
    tries++;
  }
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const drawn = 1 + Math.floor(Math.random() * 13);
  return { low, high, drawn };
}

export function generateShuffledMemoryBoard(): MemoryIconId[] {
  const deck: MemoryIconId[] = [];
  for (const icon of MEMORY_ICONS) {
    deck.push(icon.id, icon.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function rollFishPrawnCrabDice(): [
  FishPrawnCrabSymbol,
  FishPrawnCrabSymbol,
  FishPrawnCrabSymbol,
] {
  const syms = FISH_PRAWN_CRAB_SYMBOLS.map((s) => s.id);
  return [
    syms[Math.floor(Math.random() * syms.length)],
    syms[Math.floor(Math.random() * syms.length)],
    syms[Math.floor(Math.random() * syms.length)],
  ];
}

/**
 * Per-socket strict anti-cheat masking.
 * Never leaks unrevealed choices, unflipped MEMORY_MATCH faces, STOPWATCH hidden results,
 * or MINI_STOCK 9th candle during PLAYING or PRACTICE.
 */
export function maskDuelForViewer(
  duel: DuelState | null | undefined,
  secrets: DuelSecrets | null,
  viewerPlayerId?: string
): DuelState | null {
  if (!duel) return null;

  // Defense-in-depth: never leak a gameId or roulette sequence before accept
  if (duel.stage === 'OFFER' || duel.stage === 'PENDING_RESPONSE') {
    return {
      ...duel,
      gameId: null,
      rouletteSequence: undefined,
      rouletteStartedAt: undefined,
      rouletteLockAt: undefined,
      mySubmittedValue: undefined,
    };
  }

  const isParticipant = Boolean(
    viewerPlayerId && (viewerPlayerId === duel.challengerId || viewerPlayerId === duel.opponentId)
  );
  const publicData: DuelPublicData = { ...duel.publicData };
  let mySubmittedValue: unknown = undefined;

  if (duel.stage === 'PLAYING' && secrets) {
    // Strip any secret fields from publicData during PLAYING
    delete publicData.rpsChoices;
    delete publicData.ftHands;
    delete publicData.ftCall;
    delete publicData.stockRevealCandle;
    delete publicData.stockActualPct;
    delete publicData.stockGuesses;
    delete publicData.fpcPicks;
    delete publicData.fpcDice;
    delete publicData.ibChoices;
    delete publicData.ibDrawnCard;
    delete publicData.ibOutcomes;
    delete publicData.stopwatchResults;

    // Give viewer ONLY their own locked-in value
    if (isParticipant && viewerPlayerId) {
      switch (duel.gameId) {
        case 'RPS':
          mySubmittedValue = secrets.rpsChoices[viewerPlayerId];
          break;
        case 'FIFTEEN_TWENTY':
          mySubmittedValue =
            secrets.ftHands[viewerPlayerId] !== undefined
              ? {
                  hand: secrets.ftHands[viewerPlayerId],
                  call: duel.publicData.callerId === viewerPlayerId ? secrets.ftCall : undefined,
                }
              : undefined;
          break;
        case 'STOPWATCH':
          mySubmittedValue = secrets.stopwatchResults[viewerPlayerId];
          break;
        case 'MINI_STOCK':
          mySubmittedValue = secrets.stockGuesses[viewerPlayerId];
          break;
        case 'FISH_PRAWN_CRAB':
          mySubmittedValue = secrets.fpcPicks[viewerPlayerId];
          break;
        case 'IN_BETWEEN':
          mySubmittedValue = secrets.ibChoices[viewerPlayerId];
          break;
        case 'MEMORY_MATCH': {
          const matched = secrets.memMatched[viewerPlayerId] ?? [];
          const flipped = secrets.memFlipped[viewerPlayerId] ?? [];
          const visibleSet = new Set<number>([...matched, ...flipped]);
          publicData.memBoardSize = secrets.memBoard.length;
          publicData.memMyFaces = secrets.memBoard.map((face, idx) =>
            visibleSet.has(idx) ? face : null
          );
          publicData.memMyMatched = [...matched];
          publicData.memMyFlipped = [...flipped];
          break;
        }
        default:
          break;
      }
    } else if (duel.gameId === 'MEMORY_MATCH') {
      // Spectators see card backs only + live progress counts
      publicData.memBoardSize = secrets.memBoard.length;
      publicData.memMyFaces = secrets.memBoard.map(() => null);
      publicData.memMyMatched = [];
      publicData.memMyFlipped = [];
    }

    if (duel.gameId === 'MEMORY_MATCH') {
      const counts: Record<string, number> = {};
      if (duel.challengerId) {
        counts[duel.challengerId] = Math.floor((secrets.memMatched[duel.challengerId]?.length ?? 0) / 2);
      }
      if (duel.opponentId) {
        counts[duel.opponentId] = Math.floor((secrets.memMatched[duel.opponentId]?.length ?? 0) / 2);
      }
      publicData.memMatchedCounts = counts;
    }
  } else if ((duel.stage === 'REVEAL' || duel.stage === 'RESULT') && secrets && duel.gameId === 'MEMORY_MATCH') {
    publicData.memBoardSize = secrets.memBoard.length;
    publicData.memMyFaces = [...secrets.memBoard];
    publicData.memMatchedCounts = {
      ...(duel.challengerId
        ? { [duel.challengerId]: Math.floor((secrets.memMatched[duel.challengerId]?.length ?? 0) / 2) }
        : {}),
      ...(duel.opponentId
        ? { [duel.opponentId]: Math.floor((secrets.memMatched[duel.opponentId]?.length ?? 0) / 2) }
        : {}),
    };
    publicData.memFinishTimes = { ...secrets.memFinishTimes };
  }

  return {
    ...duel,
    mySubmittedValue,
    publicData,
  };
}
