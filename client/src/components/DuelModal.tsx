import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Clock,
  Crosshair,
  Dices,
  Flame,
  Hand,
  HelpCircle,
  LayoutGrid,
  Sparkles,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  DUEL_GAMES,
  DUEL_STAKE_PRESETS,
  FISH_PRAWN_CRAB_SYMBOLS,
  MEMORY_ICONS,
  clampDuelStake,
  formatHKD,
  getTileById,
  resolvePlayerMascotId,
} from '@shared/boardData';
import {
  DuelGameId,
  DuelMiniCandle,
  DuelState,
  FishPrawnCrabSymbol,
  MemoryIconId,
  PlayerState,
  RpsChoice,
} from '@shared/types';
import { DuelDieSvg, FishPrawnCrabSvg, MemoryIconSvg, RpsEmblemSvg } from './DuelIcons';
import { MascotMood, TycoonMascot } from './TycoonMascot';

export interface DuelSoundApi {
  playDiceRattle: () => void;
  playCountdownBeep: (isGo?: boolean) => void;
  playBowlShake: () => void;
  playBowlLift: () => void;
  playCardFlip: () => void;
  playGoalpostClang: () => void;
  playMatchChime: () => void;
  playCoinShower: () => void;
  playButtonTick: () => void;
  playRouletteTick: (stepIndex: number, totalSteps: number) => void;
  playRouletteLock: () => void;
}

interface DuelModalProps {
  duel: DuelState;
  players: PlayerState[];
  currentPlayerId: string | null;
  sound: DuelSoundApi;
  onOfferAction: (opts: {
    action: 'CHALLENGE' | 'SKIP';
    opponentId?: string;
    stake?: number;
  }) => void;
  onRespond: (accept: boolean) => void;
  onPracticeReady: (ready: boolean) => void;
  onSubmitAction: (data: Record<string, unknown>) => void;
}

const CARD_RANK = (n: number): string => {
  if (n === 1) return 'A';
  if (n === 11) return 'J';
  if (n === 12) return 'Q';
  if (n === 13) return 'K';
  return String(n);
};

// Isolated local dummy data generator for PRACTICE (試玩) — NEVER uses real server secrets!
const DUMMY_CANDLES: DuelMiniCandle[] = [
  { open: 80, high: 83, low: 79, close: 82 },
  { open: 82, high: 84, low: 80, close: 81 },
  { open: 81, high: 85, low: 81, close: 84.5 },
  { open: 84.5, high: 86, low: 82, close: 83 },
  { open: 83, high: 87, low: 82.5, close: 86.2 },
  { open: 86.2, high: 88, low: 84, close: 85 },
  { open: 85, high: 87.5, low: 83.5, close: 87 },
  { open: 87, high: 89, low: 85.5, close: 88.2 },
];

const DUMMY_MEMORY_BOARD: MemoryIconId[] = [
  'junk', 'tram', 'bauhinia', 'ferry',
  'peak_tram', 'pineapple_bun', 'junk', 'ferry',
  'tram', 'peak_tram', 'pineapple_bun', 'bauhinia',
];

const MiniStockChartSvg: React.FC<{
  candles: DuelMiniCandle[];
  revealCandle?: DuelMiniCandle | null;
}> = ({ candles, revealCandle }) => {
  const all = revealCandle ? [...candles, revealCandle] : candles;
  const maxP = Math.max(...all.map((c) => c.high), 1);
  const minP = Math.min(...all.map((c) => c.low), 0);
  const span = Math.max(1, maxP - minP);
  const toY = (v: number) => 96 - ((v - minP) / span) * 80;

  return (
    <svg viewBox="0 0 320 110" className="w-full h-24 rounded-lg bg-[#04120F] border border-[#D4AF37]/30">
      {[25, 55, 85].map((y) => (
        <line key={y} x1="8" y1={y} x2="312" y2={y} stroke="#D4AF37" strokeOpacity="0.12" strokeDasharray="3 3" />
      ))}
      {candles.map((c, i) => {
        const x = 22 + i * 31;
        const up = c.close >= c.open;
        const color = up ? '#10B981' : '#EF4444';
        const top = toY(Math.max(c.open, c.close));
        const bot = toY(Math.min(c.open, c.close));
        return (
          <g key={i}>
            <line x1={x} y1={toY(c.high)} x2={x} y2={toY(c.low)} stroke={color} strokeWidth="2" />
            <rect x={x - 6} y={top} width="12" height={Math.max(3, bot - top)} rx="1.5" fill={color} />
          </g>
        );
      })}
      {/* 9th Candle Slot (? or Revealed) */}
      {revealCandle ? (
        (() => {
          const x = 22 + 8 * 31;
          const up = revealCandle.close >= revealCandle.open;
          const color = up ? '#34D399' : '#FB7185';
          const top = toY(Math.max(revealCandle.open, revealCandle.close));
          const bot = toY(Math.min(revealCandle.open, revealCandle.close));
          return (
            <g>
              <rect x={x - 11} y="8" width="22" height="94" rx="4" fill={color} fillOpacity="0.15" stroke="#F5D77A" strokeWidth="1" />
              <line x1={x} y1={toY(revealCandle.high)} x2={x} y2={toY(revealCandle.low)} stroke={color} strokeWidth="2.5" />
              <rect x={x - 6.5} y={top} width="13" height={Math.max(4, bot - top)} rx="1.5" fill={color} />
            </g>
          );
        })()
      ) : (
        <g>
          <rect x="259" y="12" width="26" height="86" rx="5" fill="#D4AF37" fillOpacity="0.1" stroke="#D4AF37" strokeDasharray="4 3" />
          <text x="272" y="62" textAnchor="middle" fill="#F5D77A" fontSize="22" fontWeight="900">
            ?
          </text>
        </g>
      )}
    </svg>
  );
};

const RouletteGameIcon: React.FC<{ gameId: DuelGameId; className?: string }> = ({
  gameId,
  className = 'w-7 h-7',
}) => {
  switch (gameId) {
    case 'DICE_HI_LO':
      return <DuelDieSvg value={6} triple className={className} />;
    case 'FIFTEEN_TWENTY':
      return <Hand className={`${className} text-[#F5D77A]`} strokeWidth={2.2} />;
    case 'RPS':
      return <RpsEmblemSvg choice="scissors" className={className} />;
    case 'STOPWATCH':
      return <Timer className={`${className} text-[#34D399]`} strokeWidth={2.2} />;
    case 'MINI_STOCK':
      return <TrendingUp className={`${className} text-[#34D399]`} strokeWidth={2.2} />;
    case 'FISH_PRAWN_CRAB':
      return <FishPrawnCrabSvg symbol="crab" className={className} />;
    case 'IN_BETWEEN':
      return <Crosshair className={`${className} text-[#F5D77A]`} strokeWidth={2.2} />;
    case 'MEMORY_MATCH':
      return <LayoutGrid className={`${className} text-[#38BDF8]`} strokeWidth={2.2} />;
  }
};

export const DuelModal: React.FC<DuelModalProps> = ({
  duel,
  players,
  currentPlayerId,
  sound,
  onOfferAction,
  onRespond,
  onPracticeReady,
  onSubmitAction,
}) => {
  const prefersReduced = useReducedMotion();
  const [nowMs, setNowMs] = useState(Date.now());

  // Offer local selection state (opponent + stake only; game is server-rolled post-accept)
  const [selectedOpId, setSelectedOpId] = useState<string>(duel.opponentId ?? duel.eligibleOpponentIds[0] ?? '');
  const [selectedStake, setSelectedStake] = useState<number>(duel.stake || 300);

  // Synchronized Roulette step state
  const [rouletteStepIdx, setRouletteStepIdx] = useState<number>(0);
  const [rouletteLocked, setRouletteLocked] = useState<boolean>(false);
  const lastRouletteStepRef = useRef<number>(-1);
  const rouletteLockSoundFiredRef = useRef<boolean>(false);

  // Per-game local input state (reset between rounds & practice)
  const [ftHand, setFtHand] = useState<0 | 5 | 10>(5);
  const [ftCall, setFtCall] = useState<0 | 5 | 10 | 15 | 20>(10);
  const [stockGuess, setStockGuess] = useState<number>(0);
  const [fpcSelected, setFpcSelected] = useState<FishPrawnCrabSymbol[]>([]);
  const [fpcLidLifted, setFpcLidLifted] = useState(false);

  // Isolated local PRACTICE (試玩) sandbox state
  const [pracDice, setPracDice] = useState<[number, number, number] | null>(null);
  const [pracRps, setPracRps] = useState<RpsChoice | null>(null);
  const [pracFtMsg, setPracFtMsg] = useState<string | null>(null);
  const [pracSwRunning, setPracSwRunning] = useState(false);
  const [pracSwStart, setPracSwStart] = useState(0);
  const [pracSwResult, setPracSwResult] = useState<number | null>(null);
  const [pracStockReveal, setPracStockReveal] = useState<number | null>(null);
  const [pracFpcDice, setPracFpcDice] = useState<[FishPrawnCrabSymbol, FishPrawnCrabSymbol, FishPrawnCrabSymbol] | null>(null);
  const [pracIbCard, setPracIbCard] = useState<{ card: number; label: string } | null>(null);
  const [pracMemMatched, setPracMemMatched] = useState<number[]>([]);
  const [pracMemFlipped, setPracMemFlipped] = useState<number[]>([]);

  const lastCountdownRef = useRef<string | number | undefined>(undefined);
  const lastStageRef = useRef<string>('');

  // Sync timer tick for smooth countdown / stopwatch dial
  useEffect(() => {
    const interval = duel.stage === 'PLAYING' && duel.gameId === 'STOPWATCH' ? 40 : 120;
    const id = setInterval(() => setNowMs(Date.now()), interval);
    return () => clearInterval(id);
  }, [duel.stage, duel.gameId]);

  // Sync offer defaults when a new duel starts
  useEffect(() => {
    setSelectedOpId(duel.opponentId ?? duel.eligibleOpponentIds[0] ?? '');
    setSelectedStake(duel.stake || 300);
  }, [duel.id]);

  // Synchronized Decelerating Roulette Animation (driven by server timestamps + rouletteSequence)
  useEffect(() => {
    if (duel.stage !== 'ROULETTE') {
      setRouletteStepIdx(0);
      setRouletteLocked(false);
      lastRouletteStepRef.current = -1;
      rouletteLockSoundFiredRef.current = false;
      return;
    }

    const seq = duel.rouletteSequence ?? (duel.gameId ? [duel.gameId] : []);
    if (seq.length === 0) return;
    const total = seq.length;

    if (prefersReduced) {
      setRouletteStepIdx(total - 1);
      setRouletteLocked(true);
      if (!rouletteLockSoundFiredRef.current) {
        rouletteLockSoundFiredRef.current = true;
        sound.playRouletteLock();
      }
      return;
    }

    const startedAt = duel.rouletteStartedAt ?? duel.stageStartedAt;
    const lockAt = duel.rouletteLockAt ?? startedAt + 2100;
    const spinDuration = Math.max(400, lockAt - startedAt);

    // Precompute ease-out step timestamps: fast (~60-70ms) early, slowing to ~250-300ms on final 3 steps
    const stepTimes: number[] = [];
    for (let i = 0; i < total; i++) {
      const frac = total > 1 ? Math.pow(i / (total - 1), 1.95) : 1;
      stepTimes.push(startedAt + frac * spinDuration);
    }

    let rafId = 0;
    const tick = () => {
      const now = Date.now();
      let idx = 0;
      for (let i = 0; i < total; i++) {
        if (now >= stepTimes[i]) idx = i;
        else break;
      }
      const isNowLocked = now >= lockAt || idx >= total - 1;

      if (idx !== lastRouletteStepRef.current) {
        lastRouletteStepRef.current = idx;
        setRouletteStepIdx(idx);
        if (!isNowLocked) {
          sound.playRouletteTick(idx, total);
        }
      }

      if (isNowLocked) {
        setRouletteStepIdx(total - 1);
        setRouletteLocked(true);
        if (!rouletteLockSoundFiredRef.current) {
          rouletteLockSoundFiredRef.current = true;
          sound.playRouletteLock();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    duel.id,
    duel.stage,
    duel.rouletteSequence,
    duel.rouletteStartedAt,
    duel.rouletteLockAt,
    duel.stageStartedAt,
    duel.gameId,
    prefersReduced,
    sound,
  ]);

  // Reset per-round inputs when entering PLAYING or PRACTICE
  useEffect(() => {
    setFpcSelected([]);
    setStockGuess(0);
    setFpcLidLifted(false);
    setPracDice(null);
    setPracRps(null);
    setPracFtMsg(null);
    setPracSwRunning(false);
    setPracSwResult(null);
    setPracStockReveal(null);
    setPracFpcDice(null);
    setPracIbCard(null);
    setPracMemMatched([]);
    setPracMemFlipped([]);
  }, [duel.id, duel.stage, duel.round]);

  // Procedural Web Audio SFX triggers on stage transitions
  useEffect(() => {
    if (duel.stage === 'COUNTDOWN' && duel.countdownValue !== lastCountdownRef.current) {
      lastCountdownRef.current = duel.countdownValue;
      sound.playCountdownBeep(duel.countdownValue === 'GO');
    }
    const stageKey = `${duel.id}:${duel.stage}:${duel.round}`;
    if (stageKey === lastStageRef.current) return;
    lastStageRef.current = stageKey;

    if (duel.stage === 'REVEAL') {
      if (duel.gameId === 'FISH_PRAWN_CRAB') {
        sound.playBowlShake();
        const t = setTimeout(() => {
          setFpcLidLifted(true);
          sound.playBowlLift();
        }, 620);
        return () => clearTimeout(t);
      }
      if (duel.gameId === 'DICE_HI_LO') sound.playDiceRattle();
      if (duel.gameId === 'IN_BETWEEN') {
        if (duel.summaryStamp === '撞柱！') sound.playGoalpostClang();
        else if (duel.summaryStamp === '入球！') sound.playMatchChime();
        else sound.playCardFlip();
      }
      if (duel.gameId === 'RPS' || duel.gameId === 'FIFTEEN_TWENTY' || duel.gameId === 'MINI_STOCK') {
        sound.playMatchChime();
      }
    }
    if (duel.stage === 'RESULT' && duel.payoutAmount > 0) {
      sound.playCoinShower();
    }
  }, [duel.id, duel.stage, duel.round, duel.countdownValue, duel.gameId, duel.summaryStamp, duel.payoutAmount, sound]);

  const challenger = players.find((p) => p.id === duel.challengerId);
  const opponent = players.find((p) => p.id === (duel.opponentId ?? selectedOpId));
  const tile = getTileById(duel.tileId);
  const gameMeta = DUEL_GAMES.find((g) => g.id === duel.gameId);

  const isChallenger = currentPlayerId === duel.challengerId;
  const isOpponent = Boolean(duel.opponentId && currentPlayerId === duel.opponentId);
  const isParticipant = isChallenger || isOpponent;
  const hasSubmitted = Boolean(currentPlayerId && duel.submittedIds.includes(currentPlayerId));
  const isPracticeReady = Boolean(currentPlayerId && duel.practiceReadyIds.includes(currentPlayerId));

  const remainingSec = duel.stageEndsAt ? Math.max(0, Math.ceil((duel.stageEndsAt - nowMs) / 1000)) : 0;
  const maxAllowedStake = useMemo(
    () => clampDuelStake(1500, challenger?.cash ?? 0, opponent?.cash ?? 0),
    [challenger?.cash, opponent?.cash]
  );

  // Mascot mood reactions
  const getMascotMood = (pid: string): MascotMood => {
    if (duel.stage === 'RESULT') {
      if (duel.isDraw) return 'idle';
      return duel.winnerId === pid ? 'happy' : 'shocked';
    }
    if (duel.stage === 'REVEAL') {
      if (duel.gameId === 'IN_BETWEEN') {
        const out = duel.publicData.ibOutcomes?.[pid];
        if (out === 'GOAL') return 'happy';
        if (out === 'POST') return 'shocked';
      }
      if (duel.gameId === 'RPS' && duel.publicData.rpsRoundWinnerId) {
        return duel.publicData.rpsRoundWinnerId === pid ? 'happy' : 'shocked';
      }
    }
    if (duel.stage === 'ROULETTE') {
      return rouletteLocked ? 'happy' : 'focused';
    }
    if (duel.stage === 'PLAYING') return 'focused';
    return 'idle';
  };

  const isPostShake = !prefersReduced && duel.stage === 'REVEAL' && duel.summaryStamp === '撞柱！';

  // Practice Memory flip handler (pure local)
  const handlePracticeMemFlip = (idx: number) => {
    if (pracMemMatched.includes(idx) || pracMemFlipped.includes(idx)) return;
    sound.playCardFlip();
    const base = pracMemFlipped.length >= 2 ? [] : pracMemFlipped;
    const next = [...base, idx];
    setPracMemFlipped(next);
    if (next.length === 2) {
      if (DUMMY_MEMORY_BOARD[next[0]] === DUMMY_MEMORY_BOARD[next[1]]) {
        sound.playMatchChime();
        setPracMemMatched((prev) => [...prev, next[0], next[1]]);
        setPracMemFlipped([]);
      } else {
        setTimeout(() => setPracMemFlipped([]), 550);
      }
    }
  };

  const renderMinigameArena = (isPractice: boolean) => {
    const gid = duel.gameId;
    if (!gid) return null;

    // 1. 大細骰王 (DICE_HI_LO)
    if (gid === 'DICE_HI_LO') {
      const r1 = isPractice ? pracDice : duel.publicData.diceRolls?.[duel.challengerId];
      const r2 = isPractice ? null : duel.opponentId ? duel.publicData.diceRolls?.[duel.opponentId] : null;
      return (
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="rounded-xl bg-[#04120F]/90 border border-[#D4AF37]/30 p-3 flex flex-col items-center gap-2">
              <span className="text-[11px] font-serif-hk font-bold text-[#FCEBB6]">{challenger?.name}</span>
              <div className="flex items-center gap-1.5 min-h-[46px]">
                {r1 ? (
                  r1.map((d, i) => (
                    <motion.div key={i} initial={{ rotate: -180, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }}>
                      <DuelDieSvg value={d} triple={duel.publicData.diceTriple?.[duel.challengerId]} className="w-10 h-10" />
                    </motion.div>
                  ))
                ) : (
                  <span className="text-xs text-[#F4EFE6]/45">
                    {duel.submittedIds.includes(duel.challengerId) ? '已鎖定' : '待擲骰'}
                  </span>
                )}
              </div>
              {r1 && (
                <span className="text-xs font-sans-ui tabular-nums font-black text-[#F5D77A]">
                  {r1[0] + r1[1] + r1[2]} 點
                </span>
              )}
            </div>

            <div className="rounded-xl bg-[#04120F]/90 border border-[#D4AF37]/30 p-3 flex flex-col items-center gap-2">
              <span className="text-[11px] font-serif-hk font-bold text-[#FCEBB6]">{opponent?.name}</span>
              <div className="flex items-center gap-1.5 min-h-[46px]">
                {r2 ? (
                  r2.map((d, i) => (
                    <motion.div key={i} initial={{ rotate: 180, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }}>
                      <DuelDieSvg value={d} triple={duel.opponentId ? duel.publicData.diceTriple?.[duel.opponentId] : false} className="w-10 h-10" />
                    </motion.div>
                  ))
                ) : (
                  <span className="text-xs text-[#F4EFE6]/45">
                    {isPractice ? '試玩沙盒' : duel.opponentId && duel.submittedIds.includes(duel.opponentId) ? '已鎖定' : '待擲骰'}
                  </span>
                )}
              </div>
              {r2 && (
                <span className="text-xs font-sans-ui tabular-nums font-black text-[#F5D77A]">
                  {r2[0] + r2[1] + r2[2]} 點
                </span>
              )}
            </div>
          </div>

          {(isPractice || (duel.stage === 'PLAYING' && isParticipant && !hasSubmitted)) && (
            <button
              type="button"
              onClick={() => {
                sound.playDiceRattle();
                if (isPractice) {
                  setPracDice([
                    1 + Math.floor(Math.random() * 6),
                    1 + Math.floor(Math.random() * 6),
                    1 + Math.floor(Math.random() * 6),
                  ]);
                } else {
                  onSubmitAction({ action: 'ROLL' });
                }
              }}
              className="px-8 py-2.5 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-sm tracking-widest flex items-center gap-2 shadow-lg hover:brightness-110 cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              <span>擲骰</span>
            </button>
          )}
        </div>
      );
    }

    // 2. 十五二十 (FIFTEEN_TWENTY)
    if (gid === 'FIFTEEN_TWENTY') {
      const amCaller = isPractice || duel.publicData.callerId === currentPlayerId;
      const validCalls: (0 | 5 | 10 | 15 | 20)[] =
        ftHand === 0 ? [0, 5, 10] : ftHand === 5 ? [5, 10, 15] : [10, 15, 20];
      return (
        <div className="flex flex-col items-center gap-3 py-1">
          {duel.stage === 'REVEAL' && duel.publicData.ftHands ? (
            <div className="flex items-center justify-center gap-6 py-2">
              <div className="text-center">
                <div className="text-2xl font-sans-ui font-black text-[#FCEBB6]">
                  {duel.publicData.ftHands[duel.challengerId]}
                </div>
                <div className="text-[10px] text-[#F4EFE6]/60">{challenger?.name}</div>
              </div>
              <div className="px-3.5 py-1.5 rounded-full bg-[#D4AF37]/25 border border-[#F5D77A] font-serif-hk font-black text-sm text-[#FFF6DC]">
                叫 {duel.publicData.ftCall}
              </div>
              <div className="text-center">
                <div className="text-2xl font-sans-ui font-black text-[#FCEBB6]">
                  {duel.opponentId ? duel.publicData.ftHands[duel.opponentId] : 0}
                </div>
                <div className="text-[10px] text-[#F4EFE6]/60">{opponent?.name}</div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-serif-hk font-bold text-[#F4EFE6]/70">出拳</span>
                {([0, 5, 10] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    disabled={!isPractice && hasSubmitted}
                    onClick={() => {
                      sound.playButtonTick();
                      setFtHand(h);
                      if (h === 0 && ftCall > 10) setFtCall(5);
                      if (h === 10 && ftCall < 10) setFtCall(15);
                    }}
                    className={`w-12 py-2 rounded-xl border font-sans-ui font-black text-sm cursor-pointer ${
                      ftHand === h
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                        : 'bg-[#04120F] text-[#FCEBB6] border-[#D4AF37]/35'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              {amCaller && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-serif-hk font-bold text-[#F5D77A]">叫數</span>
                  {validCalls.map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={!isPractice && hasSubmitted}
                      onClick={() => {
                        sound.playButtonTick();
                        setFtCall(c);
                      }}
                      className={`w-11 py-1.5 rounded-lg border font-sans-ui font-black text-xs cursor-pointer ${
                        ftCall === c
                          ? 'bg-[#10B981] text-[#041410] border-[#A7F3D0]'
                          : 'bg-[#04120F] text-[#A7F3D0] border-[#34D399]/35'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              {pracFtMsg && isPractice && (
                <div className="px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#F5D77A]/60 text-xs font-serif-hk font-bold text-[#FFF6DC]">
                  {pracFtMsg}
                </div>
              )}
              {(isPractice || (duel.stage === 'PLAYING' && isParticipant && !hasSubmitted)) && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playMatchChime();
                    if (isPractice) {
                      const botH = ([0, 5, 10] as const)[Math.floor(Math.random() * 3)];
                      setPracFtMsg(`你 ${ftHand} + 模擬 ${botH} = ${ftHand + botH}${ftHand + botH === ftCall ? ' · 中！' : ''}`);
                    } else {
                      onSubmitAction({ hand: ftHand, call: amCaller ? ftCall : undefined });
                    }
                  }}
                  className="px-7 py-2 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-xs tracking-widest cursor-pointer"
                >
                  出招
                </button>
              )}
            </>
          )}
        </div>
      );
    }

    // 3. 包剪揼 (RPS)
    if (gid === 'RPS') {
      const r1 = isPractice ? pracRps : duel.publicData.rpsChoices?.[duel.challengerId];
      const r2 = isPractice ? null : duel.opponentId ? duel.publicData.rpsChoices?.[duel.opponentId] : null;
      return (
        <div className="flex flex-col items-center gap-3 py-1">
          {duel.stage === 'REVEAL' && r1 && r2 ? (
            <div className="flex items-center gap-8 py-2">
              <motion.div initial={{ x: -24 }} animate={{ x: 0 }}>
                <RpsEmblemSvg choice={r1} className="w-14 h-14" />
              </motion.div>
              <Swords className="w-6 h-6 text-[#F5D77A]" />
              <motion.div initial={{ x: 24 }} animate={{ x: 0 }}>
                <RpsEmblemSvg choice={r2} className="w-14 h-14" />
              </motion.div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {(['rock', 'scissors', 'paper'] as RpsChoice[]).map((c) => {
                const label = c === 'rock' ? '石頭' : c === 'scissors' ? '剪刀' : '布';
                const picked = (isPractice ? pracRps : duel.mySubmittedValue) === c;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!isPractice && (!isParticipant || hasSubmitted)}
                    onClick={() => {
                      sound.playButtonTick();
                      if (isPractice) setPracRps(c);
                      else onSubmitAction({ choice: c });
                    }}
                    className={`flex flex-col items-center gap-1 px-4 py-2.5 rounded-xl border transition-all cursor-pointer ${
                      picked
                        ? 'bg-[#D4AF37]/25 border-[#F5D77A] scale-105'
                        : 'bg-[#04120F] border-[#D4AF37]/30 hover:border-[#D4AF37]/75'
                    }`}
                  >
                    <RpsEmblemSvg choice={c} className="w-10 h-10" />
                    <span className="text-[11px] font-serif-hk font-bold text-[#FCEBB6]">{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // 4. 中環奪秒 (STOPWATCH)
    if (gid === 'STOPWATCH') {
      const targetMs = isPractice ? 3500 : duel.publicData.stopwatchTargetMs ?? 4000;
      const elapsed = isPractice
        ? pracSwRunning
          ? nowMs - pracSwStart
          : pracSwResult ?? 0
        : duel.stage === 'PLAYING'
          ? Math.max(0, nowMs - (duel.publicData.stopwatchStartedAt ?? nowMs))
          : 0;
      const isBlurred = (isPractice ? pracSwRunning : duel.stage === 'PLAYING' && !hasSubmitted) && elapsed >= 1500;
      const myRes = duel.mySubmittedValue as { elapsedMs: number; deltaMs: number } | undefined;

      return (
        <div className="flex flex-col items-center gap-3 py-1">
          <div className="px-3 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#F5D77A]/60 text-xs font-sans-ui tabular-nums font-black text-[#FFF6DC]">
            目標 {(targetMs / 1000).toFixed(1)}s
          </div>

          {duel.stage === 'REVEAL' && duel.publicData.stopwatchResults ? (
            <div className="grid grid-cols-2 gap-3 w-full">
              {[duel.challengerId, duel.opponentId].map((pid) => {
                if (!pid) return null;
                const res = duel.publicData.stopwatchResults?.[pid];
                const pl = players.find((x) => x.id === pid);
                return (
                  <div key={pid} className="rounded-xl bg-[#04120F] border border-[#D4AF37]/35 p-2.5 text-center">
                    <div className="text-[11px] text-[#FCEBB6] font-bold">{pl?.name}</div>
                    <div className="font-sans-ui tabular-nums font-black text-xl text-[#FFF6DC] mt-0.5">
                      {res ? `${(res.elapsedMs / 1000).toFixed(2)}s` : '—'}
                    </div>
                    <div className="text-[11px] font-sans-ui tabular-nums text-[#34D399]">
                      {res ? `±${(res.deltaMs / 1000).toFixed(2)}s` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <div
                className={`w-36 h-16 rounded-2xl bg-[#04120F] border-2 border-[#D4AF37]/70 flex items-center justify-center font-sans-ui tabular-nums font-black text-3xl text-[#F5D77A] transition-all ${
                  isBlurred ? 'blur-[6px] opacity-65 animate-pulse' : ''
                }`}
              >
                {myRes && !isPractice
                  ? `${(myRes.elapsedMs / 1000).toFixed(2)}s`
                  : `${(elapsed / 1000).toFixed(2)}s`}
              </div>

              {isPractice ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playButtonTick();
                    if (!pracSwRunning) {
                      setPracSwStart(Date.now());
                      setPracSwResult(null);
                      setPracSwRunning(true);
                    } else {
                      setPracSwResult(Date.now() - pracSwStart);
                      setPracSwRunning(false);
                    }
                  }}
                  className="px-7 py-2 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-xs cursor-pointer"
                >
                  {pracSwRunning ? '鎖定' : '試計時'}
                </button>
              ) : (
                duel.stage === 'PLAYING' &&
                isParticipant &&
                !hasSubmitted && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMatchChime();
                      onSubmitAction({ action: 'STOP' });
                    }}
                    className="px-8 py-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#059669] text-[#041410] font-serif-hk font-black text-sm tracking-widest cursor-pointer shadow-lg"
                  >
                    鎖定
                  </button>
                )
              )}
            </>
          )}
        </div>
      );
    }

    // 5. 港股盲估 (MINI_STOCK)
    if (gid === 'MINI_STOCK') {
      const candles = isPractice ? DUMMY_CANDLES : duel.publicData.stockCandles ?? DUMMY_CANDLES;
      const revealCandle = isPractice
        ? pracStockReveal !== null
          ? { open: 88.2, high: 91, low: 87, close: Number((88.2 * (1 + pracStockReveal / 100)).toFixed(2)) }
          : null
        : duel.publicData.stockRevealCandle ?? null;
      return (
        <div className="flex flex-col items-center gap-2.5 w-full">
          <MiniStockChartSvg candles={candles} revealCandle={revealCandle} />
          {duel.stage === 'REVEAL' && duel.publicData.stockGuesses ? (
            <div className="flex items-center justify-center gap-4 text-xs font-sans-ui tabular-nums">
              <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/25 border border-[#F5D77A] text-[#FFF6DC] font-black">
                實際 {(duel.publicData.stockActualPct ?? 0) >= 0 ? '+' : ''}
                {duel.publicData.stockActualPct}%
              </span>
              <span className="text-[#FCEBB6]">
                {challenger?.name}: {duel.publicData.stockGuesses[duel.challengerId]}%
              </span>
              <span className="text-[#FCEBB6]">
                {opponent?.name}: {duel.opponentId ? duel.publicData.stockGuesses[duel.opponentId] : 0}%
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                {[
                  { label: '大跌', v: -6 },
                  { label: '小跌', v: -2.5 },
                  { label: '橫行', v: 0 },
                  { label: '小升', v: 2.5 },
                  { label: '大升', v: 6 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    disabled={!isPractice && hasSubmitted}
                    onClick={() => {
                      sound.playButtonTick();
                      setStockGuess(p.v);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-serif-hk font-bold cursor-pointer ${
                      stockGuess === p.v
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                        : 'bg-[#04120F] text-[#FCEBB6] border-[#D4AF37]/30'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 w-full max-w-xs">
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  disabled={!isPractice && hasSubmitted}
                  value={stockGuess}
                  onChange={(e) => setStockGuess(Number(e.target.value))}
                  className="flex-1 accent-[#D4AF37]"
                />
                <span className="w-14 text-right font-sans-ui tabular-nums font-black text-sm text-[#F5D77A]">
                  {stockGuess >= 0 ? `+${stockGuess}%` : `${stockGuess}%`}
                </span>
              </div>
              {(isPractice || (duel.stage === 'PLAYING' && isParticipant && !hasSubmitted)) && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playMatchChime();
                    if (isPractice) setPracStockReveal(3.5);
                    else onSubmitAction({ guess: stockGuess });
                  }}
                  className="px-7 py-2 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-xs cursor-pointer"
                >
                  鎖定預測
                </button>
              )}
            </>
          )}
        </div>
      );
    }

    // 6. 魚蝦蟹 (FISH_PRAWN_CRAB) — Lacquered Dice Bowl + 6 Glossy Emblems
    if (gid === 'FISH_PRAWN_CRAB') {
      const dice = isPractice ? pracFpcDice : duel.publicData.fpcDice;
      const showDice = isPractice ? Boolean(pracFpcDice) : duel.stage === 'REVEAL' && fpcLidLifted && Boolean(dice);
      const myPicks = isPractice
        ? fpcSelected
        : (duel.mySubmittedValue as FishPrawnCrabSymbol[] | undefined) ?? fpcSelected;

      return (
        <div className="flex flex-col items-center gap-2.5 w-full">
          {/* Dice Cup / Revealed 3 Emblem Dice */}
          <div className="relative h-16 flex items-center justify-center gap-3">
            {showDice && dice ? (
              dice.map((sym, i) => {
                const hit = myPicks.includes(sym);
                return (
                  <motion.div
                    key={`${sym}-${i}`}
                    initial={{ y: 12, scale: 0.6, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    transition={{ delay: i * 0.08 }}
                    className={`rounded-full p-0.5 ${hit ? 'ring-2 ring-[#F5D77A] shadow-[0_0_16px_#F5D77A]' : ''}`}
                  >
                    <FishPrawnCrabSvg symbol={sym} className="w-12 h-12" />
                  </motion.div>
                );
              })
            ) : duel.stage === 'REVEAL' ? (
              <motion.div
                animate={{ x: [-6, 6, -5, 5, 0], rotate: [-8, 8, -6, 6, 0] }}
                transition={{ duration: 0.55 }}
                className="px-6 py-2.5 rounded-t-full rounded-b-xl bg-gradient-to-b from-[#1A352C] to-[#061510] border-2 border-[#D4AF37] text-xs font-serif-hk font-black text-[#F5D77A] shadow-xl"
              >
                開盅中…
              </motion.div>
            ) : (
              <div className="px-5 py-2 rounded-full bg-[#04120F] border border-[#D4AF37]/40 text-xs font-serif-hk font-bold text-[#FCEBB6]">
                揀 2 個圖案 ({myPicks.length}/2)
              </div>
            )}
          </div>

          {duel.stage === 'REVEAL' && fpcLidLifted && duel.publicData.fpcHits && (
            <div className="flex items-center gap-4 text-xs font-serif-hk font-bold text-[#FCEBB6]">
              <span>
                {challenger?.name} · {duel.publicData.fpcHits[duel.challengerId] ?? 0} 擊
              </span>
              <span>
                {opponent?.name} · {duel.opponentId ? duel.publicData.fpcHits[duel.opponentId] ?? 0 : 0} 擊
              </span>
            </div>
          )}

          {/* 6 Glossy Emblem Buttons */}
          {duel.stage !== 'REVEAL' && (
            <>
              <div className="grid grid-cols-6 gap-1.5 w-full">
                {FISH_PRAWN_CRAB_SYMBOLS.map((s) => {
                  const chosen = myPicks.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!isPractice && (!isParticipant || hasSubmitted)}
                      onClick={() => {
                        sound.playButtonTick();
                        setFpcSelected((prev) => {
                          if (prev.includes(s.id)) return prev.filter((x) => x !== s.id);
                          if (prev.length >= 2) return [prev[1], s.id];
                          return [...prev, s.id];
                        });
                      }}
                      className={`flex flex-col items-center p-1.5 rounded-xl border transition-all cursor-pointer ${
                        chosen
                          ? 'bg-[#D4AF37]/25 border-[#F5D77A] shadow-[0_0_12px_rgba(245,215,122,0.35)] scale-105'
                          : 'bg-[#04120F] border-white/10 hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <FishPrawnCrabSvg symbol={s.id} className="w-9 h-9" />
                      <span className="text-[10px] font-serif-hk font-bold text-[#FCEBB6] mt-0.5">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              {(isPractice || (duel.stage === 'PLAYING' && isParticipant && !hasSubmitted)) && (
                <button
                  type="button"
                  disabled={fpcSelected.length !== 2}
                  onClick={() => {
                    if (isPractice) {
                      sound.playBowlShake();
                      const syms = FISH_PRAWN_CRAB_SYMBOLS.map((x) => x.id);
                      setTimeout(() => {
                        sound.playBowlLift();
                        setPracFpcDice([
                          syms[Math.floor(Math.random() * 6)],
                          syms[Math.floor(Math.random() * 6)],
                          syms[Math.floor(Math.random() * 6)],
                        ]);
                      }, 380);
                    } else {
                      sound.playButtonTick();
                      onSubmitAction({ picks: fpcSelected });
                    }
                  }}
                  className="px-7 py-2 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] disabled:opacity-40 text-[#14100A] font-serif-hk font-black text-xs tracking-widest cursor-pointer"
                >
                  {isPractice ? '試開盅' : '鎖定落注'}
                </button>
              )}
            </>
          )}
        </div>
      );
    }

    // 7. 射龍門 (IN_BETWEEN) — Glowing Goalposts + Safe Zone + Flying Card
    if (gid === 'IN_BETWEEN') {
      const low = isPractice ? 3 : duel.publicData.ibLow ?? 3;
      const high = isPractice ? 10 : duel.publicData.ibHigh ?? 10;
      const drawn = isPractice ? pracIbCard?.card ?? null : duel.publicData.ibDrawnCard ?? null;
      return (
        <div className="flex flex-col items-center gap-3 w-full py-1">
          <div className="flex items-center justify-center gap-3 w-full">
            {/* Left Goalpost (Danger Crimson Glow) */}
            <div className="w-16 h-22 rounded-xl bg-[#FAF3E3] border-2 border-[#EF4444] shadow-[0_0_16px_rgba(239,68,68,0.45)] flex flex-col items-center justify-center text-[#14100A]">
              <span className="font-sans-ui font-black text-2xl">{CARD_RANK(low)}</span>
              <span className="text-[9px] font-bold text-[#B91C1C]">柱 -2</span>
            </div>

            {/* Center Safe Zone + Launched 3rd Card */}
            <div className="flex-1 max-w-[140px] h-22 rounded-xl bg-[#10B981]/15 border-2 border-dashed border-[#34D399]/75 flex flex-col items-center justify-center relative overflow-hidden">
              {drawn !== null ? (
                <motion.div
                  initial={{ y: 36, scale: 0.65, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  className="w-16 h-20 rounded-xl bg-[#FAF3E3] border-2 border-[#D4AF37] flex flex-col items-center justify-center text-[#14100A] shadow-xl"
                >
                  <span className="font-sans-ui font-black text-2xl">{CARD_RANK(drawn)}</span>
                  <span className="text-[9px] font-bold text-[#0E5A42]">
                    {isPractice ? pracIbCard?.label : duel.summaryStamp}
                  </span>
                </motion.div>
              ) : (
                <>
                  <span className="text-xs font-serif-hk font-black text-[#6EE7B7]">入球 +2</span>
                  <span className="text-[10px] text-[#A7F3D0]/70 mt-0.5">
                    {CARD_RANK(low)} ~ {CARD_RANK(high)}
                  </span>
                </>
              )}
            </div>

            {/* Right Goalpost (Danger Crimson Glow) */}
            <div className="w-16 h-22 rounded-xl bg-[#FAF3E3] border-2 border-[#EF4444] shadow-[0_0_16px_rgba(239,68,68,0.45)] flex flex-col items-center justify-center text-[#14100A]">
              <span className="font-sans-ui font-black text-2xl">{CARD_RANK(high)}</span>
              <span className="text-[9px] font-bold text-[#B91C1C]">柱 -2</span>
            </div>
          </div>

          {(isPractice || (duel.stage === 'PLAYING' && isParticipant && !hasSubmitted)) && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (isPractice) {
                    const c = 1 + Math.floor(Math.random() * 13);
                    const lbl = c === low || c === high ? '撞柱 -2' : c > low && c < high ? '入球 +2' : '射斜 0';
                    if (c === low || c === high) sound.playGoalpostClang();
                    else if (c > low && c < high) sound.playMatchChime();
                    else sound.playCardFlip();
                    setPracIbCard({ card: c, label: lbl });
                  } else {
                    sound.playCardFlip();
                    onSubmitAction({ choice: 'SHOOT' });
                  }
                }}
                className="px-7 py-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#059669] text-[#041410] font-serif-hk font-black text-xs tracking-widest cursor-pointer shadow-lg"
              >
                射門
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playButtonTick();
                  if (isPractice) setPracIbCard({ card: 0, label: '棄權 0' });
                  else onSubmitAction({ choice: 'PASS' });
                }}
                className="px-5 py-2 rounded-xl bg-[#04120F] border border-[#D4AF37]/40 text-[#FCEBB6] font-serif-hk font-bold text-xs cursor-pointer"
              >
                棄權
              </button>
            </div>
          )}
        </div>
      );
    }

    // 8. 記憶翻牌 (MEMORY_MATCH) — Simultaneous 4x3 3D Flip Race
    if (gid === 'MEMORY_MATCH') {
      const faces: Array<MemoryIconId | null> = isPractice
        ? DUMMY_MEMORY_BOARD.map((f, i) => (pracMemMatched.includes(i) || pracMemFlipped.includes(i) ? f : null))
        : duel.publicData.memMyFaces ?? Array(12).fill(null);
      const matched = isPractice ? pracMemMatched : duel.publicData.memMyMatched ?? [];
      const otherId = currentPlayerId === duel.challengerId ? duel.opponentId : duel.challengerId;
      const oppPairs = otherId ? duel.publicData.memMatchedCounts?.[otherId] ?? 0 : 0;

      return (
        <div className="flex flex-col items-center gap-2 w-full">
          {!isPractice && (
            <div className="flex items-center justify-between w-full px-1 text-[11px] font-sans-ui tabular-nums">
              <span className="text-[#34D399] font-bold">你 {Math.floor(matched.length / 2)}/6</span>
              <span className="text-[#F5D77A] font-bold">對手 {oppPairs}/6</span>
            </div>
          )}
          <div className="grid grid-cols-4 gap-2 w-full max-w-[340px]" style={{ perspective: '700px' }}>
            {faces.map((face, idx) => {
              const isOpen = face !== null;
              const isMatched = matched.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!isPractice && (duel.stage !== 'PLAYING' || !isParticipant || isOpen)}
                  onClick={() => {
                    if (isPractice) handlePracticeMemFlip(idx);
                    else {
                      sound.playCardFlip();
                      onSubmitAction({ action: 'FLIP', index: idx });
                    }
                  }}
                  className="relative h-14 rounded-xl cursor-pointer transition-transform duration-300"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isOpen ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* Card Back */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#0F3328] to-[#061813] border border-[#D4AF37]/55 flex items-center justify-center shadow"
                  >
                    <Sparkles className="w-4 h-4 text-[#D4AF37]/65" />
                  </div>
                  {/* Card Front */}
                  <div
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                    className={`absolute inset-0 rounded-xl border-2 flex items-center justify-center ${
                      isMatched
                        ? 'bg-[#D4AF37]/20 border-[#F5D77A] shadow-[0_0_12px_rgba(245,215,122,0.4)]'
                        : 'bg-[#08221A] border-[#34D399]/70'
                    }`}
                  >
                    {face && <MemoryIconSvg icon={face} className="w-9 h-9" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/72 backdrop-blur-[3px] p-3">
      <motion.div
        animate={isPostShake ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
        transition={{ duration: 0.35 }}
        className="relative w-full max-w-[540px] max-h-[92vh] overflow-y-auto rounded-2xl bg-[#061B15] border-2 border-[#D4AF37] p-1 shadow-[0_28px_90px_rgba(0,0,0,0.88),0_0_40px_rgba(212,175,55,0.22)] text-[#F4EFE6]"
      >
        <div className="rounded-xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#0D3126] via-[#071E17] to-[#04120E] px-5 py-4 space-y-3">
          {/* Header: Station + Stage Pill + Timer */}
          <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/25 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Swords className="w-4 h-4 text-[#F5D77A] shrink-0" />
              <span className="font-serif-hk font-black text-base text-[#FFF6DC] truncate">
                {duel.stage === 'ROULETTE'
                  ? rouletteLocked && gameMeta
                    ? gameMeta.label
                    : '隨機抽選'
                  : gameMeta
                    ? gameMeta.label
                    : '碰面決鬥'}
              </span>
              {tile && (
                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-[#D4AF37]/30 text-[10px] text-[#FCEBB6]">
                  {tile.name}
                </span>
              )}
              {duel.stage === 'PRACTICE' && (
                <span className="px-2 py-0.5 rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/70 text-[10px] font-black text-[#BAE6FD] animate-pulse">
                  試玩
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {duel.stage !== 'OFFER' && (
                <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/60 font-sans-ui tabular-nums font-black text-xs text-[#F5D77A]">
                  {duel.stake > 0 ? formatHKD(duel.stake) : '榮譽戰'}
                </span>
              )}
              {duel.stageEndsAt && (
                <span className="inline-flex items-center gap-1 font-sans-ui tabular-nums text-xs text-[#FCEBB6]/80">
                  <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                  {remainingSec}s
                </span>
              )}
            </div>
          </div>

          {/* Flanking Live Reacting Mascots Bar */}
          {challenger && opponent && (
            <div className="relative flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-[#04120F]/75 border border-[#D4AF37]/20">
              {/* Challenger */}
              <div className="flex items-center gap-2 min-w-0">
                <div className="relative">
                  <div className="rounded-full p-0.5" style={{ border: `2px solid ${challenger.color}` }}>
                    <TycoonMascot
                      playerId={challenger.id}
                      mascotId={resolvePlayerMascotId(challenger.mascotId, challenger.seatIndex)}
                      accentColor={challenger.color}
                      mood={getMascotMood(challenger.id)}
                      sizePx={42}
                      interactive={false}
                    />
                  </div>
                  {duel.stage === 'PRACTICE' && duel.practiceReadyIds.includes(challenger.id) && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#10B981] text-[#041410] flex items-center justify-center border border-[#FFF6DC]">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-serif-hk font-bold text-xs text-[#FFF6DC] truncate">{challenger.name}</div>
                  <div className="text-[10px] font-sans-ui tabular-nums text-[#F5D77A]">
                    {duel.stage === 'PLAYING'
                      ? duel.submittedIds.includes(challenger.id)
                        ? '已鎖定'
                        : '思考中'
                      : duel.maxRounds > 1 && duel.round > 0
                        ? `${duel.scores[challenger.id] ?? 0} 分`
                        : formatHKD(challenger.cash)}
                  </div>
                </div>
              </div>

              {/* Center VS / Rule Cue */}
              <div className="text-center shrink-0">
                <div className="font-serif-hk font-black text-xs text-[#D4AF37]">VS</div>
                {gameMeta && duel.stage !== 'ROULETTE' && (
                  <div className="text-[9.5px] text-[#F4EFE6]/60 mt-0.5">{gameMeta.cue}</div>
                )}
              </div>

              {/* Opponent */}
              <div className="flex items-center gap-2 min-w-0 flex-row-reverse text-right">
                <div className="relative">
                  <div className="rounded-full p-0.5" style={{ border: `2px solid ${opponent.color}` }}>
                    <TycoonMascot
                      playerId={opponent.id}
                      mascotId={resolvePlayerMascotId(opponent.mascotId, opponent.seatIndex)}
                      accentColor={opponent.color}
                      mood={getMascotMood(opponent.id)}
                      sizePx={42}
                      interactive={false}
                    />
                  </div>
                  {duel.stage === 'PRACTICE' && duel.practiceReadyIds.includes(opponent.id) && (
                    <span className="absolute -bottom-0.5 -left-0.5 w-4 h-4 rounded-full bg-[#10B981] text-[#041410] flex items-center justify-center border border-[#FFF6DC]">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-serif-hk font-bold text-xs text-[#FFF6DC] truncate">{opponent.name}</div>
                  <div className="text-[10px] font-sans-ui tabular-nums text-[#F5D77A]">
                    {duel.stage === 'PLAYING'
                      ? duel.submittedIds.includes(opponent.id)
                        ? '已鎖定'
                        : '思考中'
                      : duel.maxRounds > 1 && duel.round > 0
                        ? `${duel.scores[opponent.id] ?? 0} 分`
                        : formatHKD(opponent.cash)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== STAGE 1: OFFER ==================== */}
          {duel.stage === 'OFFER' && (
            <div className="space-y-3">
              {duel.eligibleOpponentIds.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {duel.eligibleOpponentIds.map((oid) => {
                    const p = players.find((x) => x.id === oid);
                    if (!p) return null;
                    return (
                      <button
                        key={oid}
                        type="button"
                        disabled={!isChallenger}
                        onClick={() => setSelectedOpId(oid)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-serif-hk font-bold cursor-pointer ${
                          selectedOpId === oid
                            ? 'bg-[#D4AF37]/25 border-[#F5D77A] text-[#FFF6DC]'
                            : 'bg-[#04120F] border-white/15 text-[#F4EFE6]/70'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Pass/Landing & Remaining Steps Strip + Mystery Game Pill */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-[#04120F]/90 border border-[#D4AF37]/30 text-[10.5px] font-serif-hk font-bold text-[#FCEBB6]">
                    {duel.isFinalStep ? '落點 · 賽後結算' : '經過 · 僅過路費'}
                  </span>
                  {duel.remainingSteps > 0 && (
                    <span className="px-2 py-1 rounded-full bg-[#10B981]/15 border border-[#34D399]/50 text-[10.5px] font-sans-ui tabular-nums font-bold text-[#A7F3D0]">
                      剩餘 {duel.remainingSteps} 步
                    </span>
                  )}
                </div>

                {/* Compact Mystery Pill (Zero manual game picking) */}
                <div
                  data-duel-mystery="offer"
                  className="relative overflow-hidden px-3 py-1 rounded-full bg-gradient-to-r from-[#D4AF37]/20 via-[#F5D77A]/25 to-[#D4AF37]/20 border border-[#F5D77A]/70 text-[11px] font-serif-hk font-black text-[#FFF6DC] flex items-center gap-1.5 shadow-[0_0_12px_rgba(245,215,122,0.22)]"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#F5D77A] shrink-0" />
                  <span>隨機小遊戲</span>
                </div>
              </div>

              {/* Stake Pills */}
              <div className="flex items-center gap-2">
                {maxAllowedStake < 300 ? (
                  <span className="flex-1 text-center py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-serif-hk font-bold text-[#FCEBB6]">
                    $0 榮譽戰
                  </span>
                ) : (
                  DUEL_STAKE_PRESETS.map((amt) => {
                    const clamped = Math.min(amt, maxAllowedStake);
                    const disabled = amt > maxAllowedStake;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={!isChallenger || disabled}
                        onClick={() => {
                          sound.playButtonTick();
                          setSelectedStake(clamped);
                        }}
                        className={`flex-1 py-1.5 rounded-lg border font-sans-ui tabular-nums font-black text-xs cursor-pointer ${
                          selectedStake === amt && !disabled
                            ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                            : disabled
                              ? 'bg-white/[0.02] border-white/10 text-[#F4EFE6]/25 cursor-not-allowed'
                              : 'bg-[#04120F] border-[#D4AF37]/35 text-[#FCEBB6]'
                        }`}
                      >
                        {formatHKD(amt)}
                      </button>
                    );
                  })
                )}
              </div>

              {isChallenger ? (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOfferAction({ action: 'SKIP' })}
                    className="py-2.5 rounded-xl bg-[#04120F] border border-[#D4AF37]/35 text-[#F4EFE6]/80 font-serif-hk font-bold text-xs cursor-pointer hover:bg-white/5"
                  >
                    繼續行
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOfferAction({
                        action: 'CHALLENGE',
                        opponentId: selectedOpId,
                        stake: maxAllowedStake < 300 ? 0 : Math.min(selectedStake, maxAllowedStake),
                      })
                    }
                    className="py-2.5 rounded-xl bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-xs tracking-widest cursor-pointer hover:brightness-110 flex items-center justify-center gap-1.5 shadow-lg"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>發起決鬥</span>
                  </button>
                </div>
              ) : (
                <div className="text-center text-xs text-[#FCEBB6]/75 py-1 font-serif-hk">
                  等待 {challenger?.name} 決定…
                </div>
              )}
            </div>
          )}

          {/* ==================== STAGE 2: PENDING_RESPONSE ==================== */}
          {duel.stage === 'PENDING_RESPONSE' && (
            <div className="py-2.5 text-center space-y-3">
              {duel.declinedFlash ? (
                <motion.div
                  initial={{ scale: 1.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-1.5 px-6 py-2 rounded-xl bg-[#7F1D1D]/70 border-2 border-[#F87171] font-serif-hk font-black text-lg text-[#FECACA]"
                >
                  <X className="w-5 h-5" />
                  <span>已拒絕</span>
                </motion.div>
              ) : (
                <>
                  {/* Pulsing Gold-Framed Mystery Emblem (No Pre-Accept Spoilers!) */}
                  <div
                    data-duel-mystery="pending"
                    className="mx-auto inline-flex flex-col items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#04120F]/90 border border-[#F5D77A]/65 shadow-[0_0_24px_rgba(245,215,122,0.18)]"
                  >
                    <div
                      className={`w-11 h-11 rounded-full bg-gradient-to-br from-[#F5D77A]/25 to-[#B38928]/20 border-2 border-[#F5D77A] flex items-center justify-center shadow-[0_0_16px_rgba(245,215,122,0.4)] ${
                        prefersReduced ? '' : 'animate-pulse'
                      }`}
                    >
                      <span className="font-serif-hk font-black text-2xl text-[#FFF6DC]">？</span>
                    </div>
                    <span className="text-xs font-serif-hk font-black tracking-[0.2em] text-[#FCEBB6]">
                      隨機抽選
                    </span>
                  </div>

                  {isOpponent ? (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onRespond(false)}
                        className="py-2.5 rounded-xl bg-[#04120F] border border-[#F87171]/50 text-[#FECACA] font-serif-hk font-bold text-sm cursor-pointer hover:bg-[#7F1D1D]/30"
                      >
                        拒絕
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespond(true)}
                        className="py-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#059669] text-[#041410] font-serif-hk font-black text-sm tracking-widest cursor-pointer hover:brightness-110 shadow-lg"
                      >
                        應戰
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs font-serif-hk font-bold text-[#F5D77A] animate-pulse py-1">
                      等待 {opponent?.name ?? '對手'} 應戰…
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ==================== STAGE 2.5: ROULETTE (4×2 Mario Party Highlight Grid) ==================== */}
          {duel.stage === 'ROULETTE' && (() => {
            const seq = duel.rouletteSequence ?? (duel.gameId ? [duel.gameId] : []);
            const activeGameId = rouletteLocked
              ? duel.gameId
              : seq[Math.min(rouletteStepIdx, Math.max(0, seq.length - 1))] ?? duel.gameId;
            const lockedMeta = DUEL_GAMES.find((g) => g.id === duel.gameId);

            return (
              <div data-duel-stage="roulette" className="relative py-1.5 space-y-2.5">
                <div className="grid grid-cols-4 gap-2">
                  {DUEL_GAMES.map((g) => {
                    const isActive = activeGameId === g.id;
                    const isWinner = rouletteLocked && duel.gameId === g.id;
                    const isDimmed = rouletteLocked && duel.gameId !== g.id;
                    return (
                      <motion.div
                        key={g.id}
                        data-roulette-tile={g.id}
                        data-roulette-active={isActive ? 'true' : 'false'}
                        animate={
                          isWinner
                            ? { scale: prefersReduced ? 1 : 1.09, opacity: 1 }
                            : isDimmed
                              ? { scale: 0.96, opacity: 0.3 }
                              : isActive
                                ? { scale: prefersReduced ? 1 : 1.04, opacity: 1 }
                                : { scale: 1, opacity: 0.72 }
                        }
                        transition={{ duration: 0.14 }}
                        className={`relative rounded-xl px-1.5 py-2.5 border flex flex-col items-center justify-center gap-1.5 text-center select-none ${
                          isWinner
                            ? 'bg-gradient-to-b from-[#D4AF37]/38 to-[#7C5A10]/35 border-2 border-[#FFF3C4] shadow-[0_0_26px_rgba(245,215,122,0.72)] z-10'
                            : isActive
                              ? 'bg-[#D4AF37]/22 border-2 border-[#F5D77A] shadow-[0_0_16px_rgba(245,215,122,0.45)]'
                              : 'bg-[#04120F]/90 border-[#D4AF37]/25'
                        }`}
                      >
                        {isWinner && !prefersReduced && (
                          <motion.div
                            initial={{ scale: 0.6, opacity: 0.9 }}
                            animate={{ scale: 1.35, opacity: 0 }}
                            transition={{ duration: 0.55 }}
                            className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#FFF3C4]"
                          />
                        )}
                        <RouletteGameIcon gameId={g.id} className="w-6 h-6" />
                        <span
                          className={`font-serif-hk font-black text-[11px] leading-tight whitespace-nowrap ${
                            isActive || isWinner ? 'text-[#FFF6DC]' : 'text-[#F4EFE6]/75'
                          }`}
                        >
                          {g.label}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Lock-in Celebratory Floating Stamp */}
                <div className="min-h-[30px] flex items-center justify-center">
                  {rouletteLocked && lockedMeta ? (
                    <motion.div
                      data-roulette-stamp="locked"
                      initial={prefersReduced ? { opacity: 0 } : { scale: 1.45, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                      className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-sm tracking-widest shadow-[0_0_24px_rgba(245,215,122,0.55)]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>「{lockedMeta.label}！」</span>
                    </motion.div>
                  ) : (
                    <span className="text-[11px] font-serif-hk font-bold tracking-[0.22em] text-[#F5D77A]/85 animate-pulse">
                      抽選中…
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ==================== STAGE 3: PRACTICE (試玩) ==================== */}
          {duel.stage === 'PRACTICE' && (
            <div className="space-y-3">
              {renderMinigameArena(true)}
              {isParticipant && (
                <div className="pt-2 border-t border-[#D4AF37]/20 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playButtonTick();
                      onPracticeReady(!isPracticeReady);
                    }}
                    className={`px-8 py-2 rounded-xl font-serif-hk font-black text-xs tracking-widest flex items-center gap-1.5 cursor-pointer transition-all ${
                      isPracticeReady
                        ? 'bg-[#10B981]/25 border border-[#34D399] text-[#A7F3D0]'
                        : 'bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] shadow-lg'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>{isPracticeReady ? '已準備' : '準備好了'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== STAGE 4: COUNTDOWN ==================== */}
          {duel.stage === 'COUNTDOWN' && (
            <div className="py-10 flex items-center justify-center">
              <motion.div
                key={String(duel.countdownValue)}
                initial={prefersReduced ? { opacity: 0 } : { scale: 1.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                className="font-serif-hk font-black text-6xl text-gold-metallic drop-shadow-[0_0_26px_rgba(245,215,122,0.55)]"
              >
                {duel.countdownValue === 'GO' ? '開始！' : duel.countdownValue}
              </motion.div>
            </div>
          )}

          {/* ==================== STAGE 5 & 6: PLAYING & REVEAL ==================== */}
          {(duel.stage === 'PLAYING' || duel.stage === 'REVEAL') && (
            <div className="space-y-2">
              {duel.summaryStamp && duel.stage === 'REVEAL' && (
                <motion.div
                  initial={{ scale: 1.35, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex justify-center"
                >
                  <span
                    className={`px-4 py-1 rounded-full border font-serif-hk font-black text-sm ${
                      duel.summaryStamp === '撞柱！'
                        ? 'bg-[#7F1D1D]/70 border-[#F87171] text-[#FECACA]'
                        : 'bg-[#D4AF37]/25 border-[#F5D77A] text-[#FFF6DC]'
                    }`}
                  >
                    {duel.summaryStamp}
                  </span>
                </motion.div>
              )}
              {renderMinigameArena(false)}
            </div>
          )}

          {/* ==================== STAGE 7: RESULT + COIN ARC ==================== */}
          {duel.stage === 'RESULT' && (
            <div className="py-3 text-center space-y-2.5 relative overflow-hidden">
              {/* Animated Gold Coin Transfer Arc */}
              {!prefersReduced && duel.payoutAmount > 0 && duel.winnerId && (
                <div className="pointer-events-none flex items-center justify-center gap-1.5 py-1">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const winnerIsLeft = duel.winnerId === duel.challengerId;
                    return (
                      <motion.span
                        key={i}
                        initial={{ x: winnerIsLeft ? 70 : -70, y: 8, opacity: 0, scale: 0.7 }}
                        animate={{ x: winnerIsLeft ? -70 : 70, y: [-14, 0], opacity: [0, 1, 1, 0], scale: 1 }}
                        transition={{ duration: 0.85, delay: i * 0.09, ease: 'easeInOut' }}
                        className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFF3C4] to-[#B88928] border border-[#FFF8DC] shadow-[0_0_8px_#F5D77A]"
                      />
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-center gap-2">
                <Trophy className="w-6 h-6 text-[#F5D77A]" />
                <span className="font-serif-hk font-black text-xl text-[#FFF6DC]">
                  {duel.isDraw
                    ? '平手'
                    : `${players.find((p) => p.id === duel.winnerId)?.name ?? ''} 勝出`}
                </span>
              </div>

              {duel.payoutAmount > 0 && !duel.isDraw && (
                <div className="font-sans-ui tabular-nums font-black text-2xl text-[#34D399]">
                  +{formatHKD(duel.payoutAmount)}
                </div>
              )}

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#04120F] border border-[#D4AF37]/35 text-[11px] font-serif-hk font-bold text-[#FCEBB6]">
                <Crosshair className="w-3 h-3 text-[#34D399]" />
                <span>
                  {duel.remainingSteps > 0 ? `繼續行 · 剩餘 ${duel.remainingSteps} 步` : '結算落點'}
                </span>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
