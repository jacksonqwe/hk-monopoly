import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Dices, Flag, Trophy, X } from 'lucide-react';
import { formatHKD } from '@shared/boardData';
import { CASINO_STAKES, HK_HORSES } from '@shared/phase2Data';
import { CasinoResult, PlayerState, SicBoBetType } from '@shared/types';
import { Dice3D } from './Dice3D';
import { HorseSilhouette } from './SvgIcons';

interface CasinoModalProps {
  player: PlayerState | undefined;
  canPlay: boolean;
  casinoUsedThisTurn: boolean;
  lastCasinoResult: CasinoResult | null;
  onBetHorse: (horseId: string, stake: number) => void;
  onBetSicBo: (betType: SicBoBetType, stake: number) => void;
  onClose: () => void;
}

export const CasinoModal: React.FC<CasinoModalProps> = ({
  player,
  canPlay,
  casinoUsedThisTurn,
  lastCasinoResult,
  onBetHorse,
  onBetSicBo,
  onClose,
}) => {
  const [tab, setTab] = useState<'horse' | 'sicbo'>('horse');
  const [stake, setStake] = useState<number>(500);
  const [selectedHorse, setSelectedHorse] = useState<string>(HK_HORSES[0].id);
  const [raceStep, setRaceStep] = useState<number>(0);

  const activeRace = lastCasinoResult?.kind === 'horse' ? lastCasinoResult : null;
  const activeSicBo = lastCasinoResult?.kind === 'sicbo' ? lastCasinoResult : null;

  // Drive the 3-second race progression across 5 server checkpoints
  useEffect(() => {
    if (!activeRace) return;
    if (activeRace.settled) {
      setRaceStep(4);
      return;
    }
    setRaceStep(0);
    const timers = [1, 2, 3, 4].map((step) =>
      setTimeout(() => setRaceStep(step), step * 720)
    );
    return () => timers.forEach(clearTimeout);
  }, [activeRace?.id, activeRace?.settled]);

  const canBetNow = Boolean(canPlay && !casinoUsedThisTurn && player && player.cash >= stake);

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
        className="w-full max-w-[540px] ivory-paper-bg rounded-xl border-2 border-[#C5A059] text-[#1E1B18] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0E2A22] px-5 py-3.5 border-b border-[#C5A059] flex items-center justify-between text-[#F4EFE6]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#C5A059]" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.26em] text-[#C5A059]">
                HONG KONG JOCKEY CLUB &amp; SIC BO
              </div>
              <h2 className="font-serif-hk font-black text-lg tracking-wider leading-tight">
                馬會娛樂貴賓廂
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                canPlay && !casinoUsedThisTurn
                  ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#A7F3D0]'
                  : 'border-[#C5A059]/40 bg-white/5 text-[#F4EFE6]/65'
              }`}
            >
              {!canPlay
                ? '輪到你時可投注'
                : casinoUsedThisTurn
                  ? '本回合已投注 (1/1)'
                  : '本回合限玩 1 次'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉馬會娛樂"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#F4EFE6]/70 hover:text-[#E5C989] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-[#C5A059]/50 bg-[#EAE2D3]">
          <button
            type="button"
            onClick={() => setTab('horse')}
            className={`py-2.5 text-xs sm:text-sm font-serif-hk font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              tab === 'horse'
                ? 'bg-[#F4EFE6] text-[#0E2A22] border-b-2 border-[#C5A059]'
                : 'text-[#1E1B18]/60 hover:text-[#1E1B18]'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>沙田跑馬</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('sicbo')}
            className={`py-2.5 text-xs sm:text-sm font-serif-hk font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              tab === 'sicbo'
                ? 'bg-[#F4EFE6] text-[#0E2A22] border-b-2 border-[#C5A059]'
                : 'text-[#1E1B18]/60 hover:text-[#1E1B18]'
            }`}
          >
            <Dices className="w-4 h-4" />
            <span>澳門骰寶</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Shared Stake Selector */}
          <div className="flex items-center justify-between bg-[#FAF6EE] border border-[#C5A059]/50 rounded-lg px-3.5 py-2">
            <span className="text-xs font-serif-hk font-bold text-[#1E1B18]/75">選擇注碼</span>
            <div className="flex items-center gap-1.5">
              {CASINO_STAKES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStake(s)}
                  className={`px-2.5 py-1 rounded text-xs font-sans-ui tabular-nums font-bold border transition-colors cursor-pointer ${
                    stake === s
                      ? 'bg-[#0E2A22] text-[#E5C989] border-[#C5A059]'
                      : 'bg-white text-[#1E1B18]/75 border-[#C5A059]/40 hover:border-[#C5A059]'
                  }`}
                >
                  {formatHKD(s)}
                </button>
              ))}
            </div>
          </div>

          {tab === 'horse' ? (
            <div className="space-y-3.5">
              {/* Vintage Emerald & Gold SVG Race Track */}
              <div className="rounded-lg bg-[#0E2A22] border border-[#C5A059] p-3.5 space-y-2.5 text-[#F4EFE6]">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#C5A059] border-b border-[#C5A059]/30 pb-1.5">
                  <span>SHA TIN TURF TRACK · 1600M</span>
                  <span>FINISH LINE</span>
                </div>
                {HK_HORSES.map((horse) => {
                  const isSelected = selectedHorse === horse.id;
                  const curve = activeRace?.progressCurves[horse.id];
                  const pct = curve ? curve[Math.min(raceStep, curve.length - 1)] : 4;
                  const isWinner = activeRace?.settled && activeRace.winnerHorseId === horse.id;

                  return (
                    <button
                      key={horse.id}
                      type="button"
                      onClick={() => setSelectedHorse(horse.id)}
                      className={`w-full text-left rounded-md px-2.5 py-1.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#163D31] border-[#C5A059]'
                          : 'bg-[#0B221B]/70 border-[#C5A059]/25 hover:border-[#C5A059]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: horse.color }}
                          />
                          <span className="font-serif-hk font-bold text-[#F4EFE6]">{horse.name}</span>
                          <span className="text-[10px] text-[#F4EFE6]/55">({horse.jockey})</span>
                          {isWinner && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#C5A059] text-[#1E1B18] font-bold">
                              頭馬
                            </span>
                          )}
                        </div>
                        <span className="font-sans-ui tabular-nums font-bold text-[#E5C989]">
                          {horse.multiplier.toFixed(1)}x
                        </span>
                      </div>

                      {/* Track Lane */}
                      <div className="relative h-5 rounded bg-[#071914] border border-[#C5A059]/20 overflow-hidden flex items-center">
                        <div className="absolute right-2 top-0 bottom-0 w-[1px] border-r border-dashed border-[#C5A059]/50" />
                        <motion.div
                          className="h-full flex items-center justify-end pr-1"
                          initial={false}
                          animate={{ width: `${Math.max(8, pct)}%` }}
                          transition={{ duration: 0.68, ease: 'easeInOut' }}
                          style={{
                            background: `linear-gradient(90deg, transparent 0%, ${horse.color}33 100%)`,
                          }}
                        >
                          <HorseSilhouette color={horse.color} className="w-6 h-4 shrink-0" />
                        </motion.div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeRace && activeRace.settled && (
                <div
                  className={`px-3.5 py-2 rounded-lg border text-xs font-medium text-center ${
                    activeRace.won
                      ? 'bg-[#2E7D5B]/15 border-[#2E7D5B]/50 text-[#1B5E42]'
                      : 'bg-[#1E1B18]/8 border-[#1E1B18]/20 text-[#1E1B18]/75'
                  }`}
                >
                  {activeRace.won
                    ? `恭喜押中頭馬！派彩 ${formatHKD(activeRace.payout)}（淨賺 +${formatHKD(activeRace.profit)}）`
                    : `賽事結束，冠軍為「${HK_HORSES.find((h) => h.id === activeRace.winnerHorseId)?.name}」`}
                </div>
              )}

              <button
                type="button"
                disabled={!canBetNow}
                onClick={() => onBetHorse(selectedHorse, stake)}
                className="w-full py-2.5 rounded-lg bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-40 text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-sm tracking-widest transition-colors cursor-pointer"
              >
                落注「{HK_HORSES.find((h) => h.id === selectedHorse)?.name}」 ({formatHKD(stake)})
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 3D CSS Dice Showcase */}
              <div className="rounded-lg bg-[#0E2A22] border border-[#C5A059] py-5 px-4 flex flex-col items-center gap-3">
                <div className="text-[10px] uppercase tracking-[0.25em] text-[#C5A059]">
                  MACAU SIC BO · 買大細
                </div>
                <Dice3D
                  values={activeSicBo?.dice ?? [2, 4, 5]}
                  rollKey={activeSicBo?.id ?? 0}
                  rolling={false}
                />
                {activeSicBo ? (
                  <div className="text-xs text-[#F4EFE6] font-sans-ui tabular-nums">
                    開出 <span className="font-bold text-[#E5C989]">{activeSicBo.total} 點</span>
                    {activeSicBo.isTriple ? '（圍骰）' : activeSicBo.total >= 11 ? '（大）' : '（細）'}
                    {' · '}
                    <span className={activeSicBo.won ? 'text-[#34D399] font-bold' : 'text-[#F87171]'}>
                      {activeSicBo.won
                        ? `贏得 +${formatHKD(activeSicBo.profit)}`
                        : `-${formatHKD(activeSicBo.stake)}`}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-[#F4EFE6]/60">選擇下方玩法即時擲出三粒骰子</div>
                )}
              </div>

              {/* 3 Classic Sic Bo Bet Options */}
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { type: 'small', title: '買細', range: '4–10 點 (非圍骰)', odds: '2x' },
                    { type: 'big', title: '買大', range: '11–17 點 (非圍骰)', odds: '2x' },
                    { type: 'triple', title: '圍骰', range: '三粒同點數', odds: '15x' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    disabled={!canBetNow}
                    onClick={() => onBetSicBo(opt.type, stake)}
                    className="rounded-lg bg-[#FAF6EE] hover:bg-[#0E2A22] hover:text-[#E5C989] disabled:opacity-40 border border-[#C5A059] p-3 text-center transition-colors group cursor-pointer"
                  >
                    <div className="font-serif-hk font-black text-lg">{opt.title}</div>
                    <div className="text-[10px] opacity-65 mt-0.5">{opt.range}</div>
                    <div className="font-sans-ui tabular-nums font-bold text-sm text-[#7C4D3A] group-hover:text-[#C5A059] mt-1.5">
                      賠率 {opt.odds}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
