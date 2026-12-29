import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Crown, Hammer, MapPin, X } from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_HEX,
  COLOR_GROUP_NAMES,
  formatHKD,
  getBuildEligibility,
  getPassingTollAmount,
  getPropertyResaleValue,
  getWeeklyPropertyIncome,
  resolvePlayerMascotId,
} from '@shared/boardData';
import { BoardTileData, PlayerState, PropertyColorGroup, PropertyState, RoomState } from '@shared/types';
import { TycoonMascot } from './TycoonMascot';

interface PlayerPortfolioModalProps {
  player: PlayerState | null;
  roomState: RoomState;
  currentPlayerId: string | null;
  onBuildHouse: (tileId: number) => void;
  onJumpToTile: (tileId: number) => void;
  onClose: () => void;
}

interface PortfolioGroupBucket {
  key: string;
  label: string;
  colorHex: string;
  totalInGroup: number;
  ownedItems: { tile: BoardTileData; prop: PropertyState; currentRent: number }[];
  isMonopoly: boolean;
}

export const PlayerPortfolioModal: React.FC<PlayerPortfolioModalProps> = ({
  player,
  roomState,
  currentPlayerId,
  onBuildHouse,
  onJumpToTile,
  onClose,
}) => {
  const properties = roomState.properties;
  const isMyPortfolio = Boolean(player && currentPlayerId && player.id === currentPlayerId);
  const { buckets, totalCount, monopolyCount, totalValue } = useMemo(() => {
    if (!player) {
      return { buckets: [], totalCount: 0, monopolyCount: 0, totalValue: 0 };
    }

    const ownedList = Object.values(properties)
      .filter((p) => p.ownerId === player.id)
      .map((prop) => {
        const tile = BOARD_TILES.find((t) => t.id === prop.tileId);
        return tile ? { tile, prop } : null;
      })
      .filter((x): x is { tile: BoardTileData; prop: PropertyState } => Boolean(x));

    const map = new Map<string, PortfolioGroupBucket>();
    let value = 0;

    for (const { tile, prop } of ownedList) {
      value += (tile.price ?? 0) + prop.houses * (tile.houseCost ?? 0);
      const key = tile.colorGroup ?? (tile.type === 'utility' ? '_utility' : '_other');
      let bucket = map.get(key);
      if (!bucket) {
        const isColorGroup = Boolean(tile.colorGroup);
        const totalInGroup = isColorGroup
          ? BOARD_TILES.filter((t) => t.colorGroup === tile.colorGroup).length
          : BOARD_TILES.filter((t) => t.type === tile.type).length;
        bucket = {
          key,
          label: tile.colorGroup
            ? COLOR_GROUP_NAMES[tile.colorGroup as PropertyColorGroup]
            : tile.type === 'utility'
              ? '公用事業'
              : '其他物業',
          colorHex: tile.colorGroup
            ? COLOR_GROUP_HEX[tile.colorGroup as PropertyColorGroup]
            : '#D4AF37',
          totalInGroup,
          ownedItems: [],
          isMonopoly: false,
        };
        map.set(key, bucket);
      }

      const baseRent = tile.rents ? tile.rents[Math.min(5, prop.houses)] : 0;
      bucket.ownedItems.push({ tile, prop, currentRent: baseRent });
    }

    let monopolies = 0;
    const result = Array.from(map.values()).map((b) => {
      const isMonopoly = b.key !== '_other' && b.ownedItems.length >= b.totalInGroup && b.totalInGroup > 0;
      if (isMonopoly && b.key !== '_utility') monopolies += 1;
      // Double base rent if monopoly with 0 houses
      const updatedItems = b.ownedItems.map((item) => ({
        ...item,
        currentRent:
          isMonopoly && item.prop.houses === 0 && item.tile.rents
            ? item.tile.rents[0] * 2
            : item.currentRent,
      }));
      return { ...b, isMonopoly, ownedItems: updatedItems };
    });

    result.sort((a, b) => {
      if (a.isMonopoly !== b.isMonopoly) return a.isMonopoly ? -1 : 1;
      return b.ownedItems.length - a.ownedItems.length;
    });

    return {
      buckets: result,
      totalCount: ownedList.length,
      monopolyCount: monopolies,
      totalValue: value,
    };
  }, [player, properties]);

  if (!player) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[440px] max-h-[82vh] flex flex-col rounded-2xl bg-[#071D17] border border-[#D4AF37]/60 shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden text-[#F4EFE6]"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#D4AF37]/25 bg-gradient-to-r from-[#0C2B22] to-[#071A14] flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                style={{ border: `2px solid ${player.color}`, boxShadow: `0 0 12px ${player.color}66` }}
              >
                <TycoonMascot
                  playerId={player.id}
                  mascotId={resolvePlayerMascotId(player.mascotId, player.seatIndex)}
                  accentColor={player.color}
                  sizePx={36}
                  interactive={false}
                />
              </div>
              <div className="min-w-0">
                <div className="font-serif-hk font-black text-base text-[#FCEBB6] truncate">
                  {player.name} · 物業組合
                </div>
                <div className="text-[11px] font-sans-ui tabular-nums text-[#F4EFE6]/70 flex items-center gap-2.5">
                  <span>{totalCount} 幅地契</span>
                  <span>·</span>
                  <span>{monopolyCount} 組已集齊</span>
                  <span>·</span>
                  <span className="text-[#E8C663]">估值 {formatHKD(totalValue)}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉物業清單"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#F4EFE6]/65 hover:text-[#FCEBB6] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {buckets.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#F4EFE6]/55 font-serif-hk">
                <Building2 className="w-8 h-8 mx-auto mb-2 text-[#D4AF37]/40" />
                尚未持有任何物業地契
              </div>
            ) : (
              buckets.map((bucket) => (
                <div
                  key={bucket.key}
                  className="rounded-xl bg-[#041411]/85 border border-[#D4AF37]/20 overflow-hidden"
                >
                  {/* Group header */}
                  <div className="px-3 py-1.5 bg-white/[0.03] border-b border-white/[0.06] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: bucket.colorHex }}
                      />
                      <span className="font-serif-hk font-bold text-xs text-[#FCEBB6]">
                        {bucket.label}
                      </span>
                      <span className="font-sans-ui tabular-nums text-[10px] text-[#F4EFE6]/60">
                        ({bucket.ownedItems.length}/{bucket.totalInGroup})
                      </span>
                    </div>
                    {bucket.isMonopoly && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[9.5px] font-bold text-[#FCEBB6]">
                        <Crown className="w-2.5 h-2.5 text-[#F6D77E]" />
                        已集齊
                      </span>
                    )}
                  </div>

                  {/* Stations */}
                  <div className="divide-y divide-white/[0.05]">
                    {bucket.ownedItems.map(({ tile, prop, currentRent }) => {
                      const levelText =
                        prop.houses >= 5
                          ? '五星酒店'
                          : prop.houses > 0
                            ? `Lv.${prop.houses} 洋房`
                            : '空地';
                      const eligibility =
                        isMyPortfolio && tile.type === 'property' && tile.houseCost
                          ? getBuildEligibility(roomState, currentPlayerId, tile.id)
                          : null;

                      return (
                        <div
                          key={tile.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#D4AF37]/10 transition-colors group"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToTile(tile.id);
                              onClose();
                            }}
                            className="flex-1 flex items-center justify-between gap-2 text-left min-w-0 cursor-pointer"
                          >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#D4AF37]/70 group-hover:text-[#FCEBB6] shrink-0" />
                            <span className="font-serif-hk font-bold text-xs text-[#FAF7F0] group-hover:text-[#FCEBB6] truncate">
                              {tile.name}
                            </span>
                            {player.inJail && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-200 shrink-0">
                                坐監停租
                              </span>
                            )}
                              <span
                                className={`text-[9.5px] px-1.5 py-0.5 rounded font-sans-ui font-semibold shrink-0 ${
                                  prop.houses >= 5
                                    ? 'bg-[#D4AF37]/30 text-[#FCEBB6] border border-[#D4AF37]/60'
                                    : prop.houses > 0
                                      ? 'bg-[#2E7D5B]/35 text-[#6EE7B7]'
                                      : 'bg-white/10 text-[#F4EFE6]/70'
                                }`}
                              >
                                {levelText}
                              </span>
                            </div>
                            <div className="text-right shrink-0 font-sans-ui tabular-nums flex items-center gap-2 text-[10px]">
                              {tile.type === 'utility' ? (
                                <span className="text-[#E8C663] font-semibold">骰×{bucket.isMonopoly ? 100 : 40}</span>
                              ) : (
                                <span className="font-semibold text-[#E8C663]">
                                  租 {formatHKD(currentRent)}
                                </span>
                              )}
                              {tile.type === 'property' && prop.houses >= 1 && (
                                <span className="text-[#F4EFE6]/70">
                                  過路 {formatHKD(getPassingTollAmount(tile, prop.houses, bucket.isMonopoly))}
                                </span>
                              )}
                              <span className="text-[#6EE7B7]">
                                週息 +{formatHKD(getWeeklyPropertyIncome(tile, prop.houses))}
                              </span>
                              <span className="text-[#F4EFE6]/45">
                                賣 {formatHKD(getPropertyResaleValue(tile, prop.houses))}
                              </span>
                            </div>
                          </button>

                          {eligibility && (
                            <button
                              type="button"
                              disabled={!eligibility.canBuild}
                              onClick={(e) => {
                                e.stopPropagation();
                                onBuildHouse(tile.id);
                              }}
                              title={
                                eligibility.canBuild
                                  ? `${eligibility.nextLevelLabel}（${formatHKD(eligibility.cost)}）`
                                  : eligibility.reason
                              }
                              className={`shrink-0 px-2 py-1 rounded-md border text-[10px] font-serif-hk font-bold flex items-center gap-1 transition-all whitespace-nowrap ${
                                eligibility.canBuild
                                  ? 'bg-[#D4AF37] hover:brightness-110 text-[#14100A] border-[#FFF3C4] cursor-pointer shadow-sm'
                                  : 'bg-white/[0.04] text-[#F4EFE6]/45 border-white/15 cursor-not-allowed'
                              }`}
                            >
                              <Hammer className="w-2.5 h-2.5 shrink-0" />
                              <span>
                                {eligibility.canBuild
                                  ? `加建 ${formatHKD(eligibility.cost)}`
                                  : eligibility.reason}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-2 border-t border-[#D4AF37]/20 bg-[#041411]/70 text-[10px] text-[#F4EFE6]/55 text-center">
            點擊定位
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
