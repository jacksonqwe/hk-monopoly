import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Hammer, X } from 'lucide-react';
import {
  BOARD_TILES,
  BuildEligibility,
  COLOR_GROUP_HEX,
  COLOR_GROUP_NAMES,
  FULL_GROUP_RENT_MULTIPLIER,
  formatHKD,
  getPassingTollAmount,
  getPropertyRent,
  getPropertyResaleValue,
  getWeeklyPropertyIncome,
  isRemoteStation,
} from '@shared/boardData';
import { BoardTileData, PlayerState, PropertyState } from '@shared/types';
import { HouseSilhouette, MtrEmblem } from './SvgIcons';

interface TitleDeedModalProps {
  tile: BoardTileData | null;
  propertyState?: PropertyState;
  owner?: PlayerState;
  properties?: Record<number, PropertyState>;
  players?: PlayerState[];
  isOwnedByMe?: boolean;
  buildEligibility?: BuildEligibility | null;
  onBuildHouse: (tileId: number) => void;
  onSellProperty?: (tileId: number) => void;
  onClose: () => void;
}

export const TitleDeedModal: React.FC<TitleDeedModalProps> = ({
  tile,
  propertyState,
  owner,
  properties = {},
  players = [],
  isOwnedByMe = false,
  buildEligibility = null,
  onBuildHouse,
  onSellProperty,
  onClose,
}) => {
  const groupPeers = tile?.colorGroup
    ? BOARD_TILES.filter((t) => t.colorGroup === tile.colorGroup)
    : [];
  const hasMonopoly = Boolean(
    owner &&
      groupPeers.length > 0 &&
      groupPeers.every((p) => properties[p.id]?.ownerId === owner.id)
  );

  const [previewMonopoly, setPreviewMonopoly] = useState<boolean>(hasMonopoly);
  const [confirmSell, setConfirmSell] = useState(false);

  useEffect(() => {
    setConfirmSell(false);
    setPreviewMonopoly(hasMonopoly);
  }, [tile?.id, hasMonopoly]);

  if (!tile) return null;

  const bandColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : '#1F3A68';
  const groupLabel = tile.colorGroup
    ? COLOR_GROUP_NAMES[tile.colorGroup]
    : tile.type === 'mtr'
      ? '港鐵鐵路'
      : '公用事業';

  const playersById = Object.fromEntries(players.map((p) => [p.id, p]));
  const curHouses = propertyState?.houses ?? 0;
  const resaleTotal = getPropertyResaleValue(tile, curHouses);
  const isJailedOwner = Boolean(owner?.inJail);
  const remote = isRemoteStation(tile);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[360px]"
        >
          {/* Back paper shadow layer */}
          <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-[#D8CEBC] border border-[#C5A059]/60 shadow-xl" />
          <div className="relative ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_24px_60px_rgba(0,0,0,0.55)] max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉地契"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-[#F4EFE6]/80 hover:text-white hover:bg-black/20 transition-colors cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Zone 1: Header Banner */}
            <div
              className="rounded-md px-4 py-2.5 text-center text-[#F4EFE6] border border-[#1E1B18]/15 shadow-inner"
              style={{ backgroundColor: tile.type === 'property' ? bandColor : '#1E1B18' }}
            >
              <div className="text-[10px] tracking-[0.2em] opacity-85">{groupLabel}</div>
              <div className="font-serif-hk font-black text-xl tracking-wider mt-0.5 flex items-center justify-center gap-2">
                {tile.type === 'mtr' && <MtrEmblem className="w-5 h-5 text-[#F4EFE6]" />}
                <span>{tile.name}</span>
              </div>
              <div className="text-[10.5px] tracking-wider opacity-80">{tile.englishName}</div>
            </div>

            {/* Zone 2: Compact 3-Part Fact Strip */}
            <div className="mt-2.5 grid grid-cols-3 items-center gap-1 border-y border-[#C5A059]/55 py-2 px-1 text-xs">
              <div>
                <div className="text-[10px] text-[#1E1B18]/60">地價</div>
                <div className="font-sans-ui tabular-nums font-bold text-sm text-[#1E1B18]">
                  {tile.price ? formatHKD(tile.price) : tile.taxAmount ? formatHKD(tile.taxAmount) : '—'}
                </div>
              </div>
              <div className="text-center border-x border-[#C5A059]/30 px-1">
                <div className="text-[10px] text-[#1E1B18]/60">加建</div>
                <div className="font-sans-ui tabular-nums font-bold text-sm text-[#1E1B18]">
                  {tile.houseCost ? `${formatHKD(tile.houseCost)}/級` : '—'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-[#1E1B18]/60">業權狀態</div>
                <div className="font-serif-hk font-bold text-xs flex items-center justify-end gap-1 mt-0.5">
                  {owner ? (
                    <>
                      <span
                        className="inline-block w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: owner.color }}
                      />
                      <span className="truncate max-w-[72px]">{owner.name}</span>
                    </>
                  ) : (
                    <span className="text-[#2E7D5B]">官地待售</span>
                  )}
                </div>
              </div>
            </div>

            {/* Quiet resale pill for non-owner view */}
            {tile.type === 'property' && !isOwnedByMe && tile.price && (
              <div className="mt-1.5 flex items-center justify-end">
                <span className="text-[10px] font-sans-ui tabular-nums text-[#1E1B18]/55">
                  賣回 {formatHKD(resaleTotal)}
                </span>
              </div>
            )}

            {/* Zone 3: Unified 6-Row Payout Matrix (Property) OR Special Tile Body */}
            <div className="mt-2 text-xs">
              {tile.type === 'property' && tile.rents && (
                <>
                  {/* Matrix Top Bar: Label + 單站 / 齊組 ×1.5 Toggle */}
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-serif-hk font-bold text-[#1E1B18]/80">
                        各級收益
                      </span>
                      {remote && (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#2E7D5B]/15 text-[#2E7D5B] font-bold">
                          外圍高息 12%
                        </span>
                      )}
                    </div>
                    <div className="inline-flex rounded-md bg-[#1E1B18]/10 p-0.5 text-[10.5px] font-serif-hk font-bold">
                      <button
                        type="button"
                        onClick={() => setPreviewMonopoly(false)}
                        className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                          !previewMonopoly
                            ? 'bg-[#0E2A22] text-[#F5D77A] shadow-sm'
                            : 'text-[#1E1B18]/65 hover:text-[#1E1B18]'
                        }`}
                      >
                        單站
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMonopoly(true)}
                        className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                          previewMonopoly
                            ? 'bg-[#0E6245] text-[#E6FFFA] shadow-sm'
                            : 'text-[#1E1B18]/65 hover:text-[#1E1B18]'
                        }`}
                      >
                        齊組 ×{FULL_GROUP_RENT_MULTIPLIER}
                      </button>
                    </div>
                  </div>

                  {/* Single Jailed Owner Freeze Banner */}
                  {isJailedOwner && (
                    <div className="mb-1.5 px-2.5 py-1 rounded bg-slate-700/15 border border-slate-600/35 text-[10.5px] font-serif-hk font-bold text-slate-700 text-center">
                      業主坐監停租 · 本期實收 $0
                    </div>
                  )}

                  {/* 4-Column Unified Table: 等級 | 租金 | 過路 | 週息 */}
                  <div
                    className={`rounded-md border border-[#C5A059]/45 overflow-hidden ${
                      isJailedOwner ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] bg-[#C5A059]/18 px-2 py-1 text-[10px] font-bold text-[#1E1B18]/70 border-b border-[#C5A059]/35">
                      <span>等級</span>
                      <span className="text-right">租金</span>
                      <span className="text-right">過路</span>
                      <span className="text-right">週息</span>
                    </div>
                    <div className="divide-y divide-[#C5A059]/20">
                      {[0, 1, 2, 3, 4, 5].map((lv) => {
                        const isCurrentLv = Boolean(propertyState && propertyState.houses === lv);
                        const rentAmt = getPropertyRent(tile, lv, previewMonopoly);
                        const tollAmt = getPassingTollAmount(tile, lv, previewMonopoly);
                        const weeklyAmt = getWeeklyPropertyIncome(tile, lv);

                        return (
                          <div
                            key={lv}
                            className={`grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] items-center px-2 py-1 font-sans-ui tabular-nums text-[11.5px] ${
                              isCurrentLv
                                ? 'bg-[#C5A059]/25 border-l-2 border-l-[#0E6245] font-bold'
                                : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1 font-serif-hk text-[#1E1B18]/90">
                              {lv === 0 ? (
                                <span>空地</span>
                              ) : lv === 5 ? (
                                <>
                                  <HouseSilhouette isHotel className="w-3 h-3 text-[#A93226] shrink-0" />
                                  <span>酒店</span>
                                </>
                              ) : (
                                <>
                                  <HouseSilhouette className="w-2.5 h-2.5 text-[#2E7D5B] shrink-0" />
                                  <span>{lv} 棟</span>
                                </>
                              )}
                              {isCurrentLv && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-[#0E6245] shrink-0"
                                  title="目前等級"
                                />
                              )}
                            </span>
                            <span
                              className={`text-right ${
                                previewMonopoly ? 'font-bold text-[#0E6245]' : 'font-semibold text-[#1E1B18]'
                              }`}
                            >
                              {formatHKD(rentAmt)}
                            </span>
                            <span className="text-right text-[#1E1B18]/75">
                              {lv === 0 ? '—' : formatHKD(tollAmt)}
                            </span>
                            <span className="text-right font-medium text-[#2E7D5B]">
                              +{formatHKD(weeklyAmt)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Zone 4: Compact Group Chips */}
                  {groupPeers.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#C5A059]/40">
                      <div className="flex items-center justify-between text-[10.5px] font-bold text-[#1E1B18]/80 mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-sm border border-[#1E1B18]/20"
                            style={{ backgroundColor: bandColor }}
                          />
                          <span>同組 · 共 {groupPeers.length} 站</span>
                        </span>
                        {hasMonopoly && (
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#0E6245] text-[#E6FFFA]">
                            已齊組
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {groupPeers.map((peer) => {
                          const pProp = properties[peer.id];
                          const pOwner = pProp ? playersById[pProp.ownerId] : undefined;
                          const isCurrent = peer.id === tile.id;
                          return (
                            <div
                              key={peer.id}
                              className={`flex items-center justify-between px-2 py-0.5 rounded border text-[10.5px] ${
                                isCurrent
                                  ? 'bg-[#C5A059]/22 border-[#C5A059] font-bold'
                                  : 'bg-[#1E1B18]/[0.04] border-[#1E1B18]/10'
                              }`}
                            >
                              <span className="font-serif-hk truncate">{peer.name}</span>
                              {pOwner ? (
                                <span className="inline-flex items-center gap-1 shrink-0 text-[9.5px] font-medium">
                                  <span
                                    className="w-2 h-2 rounded-full border border-black/25"
                                    style={{ backgroundColor: pOwner.color }}
                                  />
                                  <span className="max-w-[44px] truncate">{pOwner.name}</span>
                                </span>
                              ) : (
                                <span className="text-[9.5px] text-[#2E7D5B] shrink-0">待售</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {tile.type === 'mtr' && (() => {
                const mtrPeers = BOARD_TILES.filter((t) => t.type === 'mtr');
                const ownedMtrCount = owner
                  ? mtrPeers.filter((t) => properties[t.id]?.ownerId === owner.id).length
                  : 0;
                const weeklyAmt = getWeeklyPropertyIncome(tile, 0);
                return (
                  <>
                    {isJailedOwner && (
                      <div className="mb-1.5 px-2.5 py-1 rounded bg-slate-700/15 border border-slate-600/35 text-[10.5px] font-serif-hk font-bold text-slate-700 text-center">
                        業主坐監停租 · 本期實收 $0
                      </div>
                    )}
                    <div className={`rounded-md border border-[#C5A059]/45 overflow-hidden ${isJailedOwner ? 'opacity-65' : ''}`}>
                      <div className="grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] bg-[#C5A059]/18 px-2 py-1 text-[10px] font-bold text-[#1E1B18]/70 border-b border-[#C5A059]/35">
                        <span>持有數</span>
                        <span className="text-right">租金</span>
                        <span className="text-right">過路</span>
                        <span className="text-right">週息</span>
                      </div>
                      <div className="divide-y divide-[#C5A059]/20">
                        {[
                          [1, 250],
                          [2, 500],
                          [3, 1000],
                          [4, 2000],
                        ].map(([cnt, rentVal]) => {
                          const isCur = ownedMtrCount === cnt;
                          return (
                            <div
                              key={cnt}
                              className={`grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] items-center px-2 py-1 font-sans-ui tabular-nums text-[11.5px] ${
                                isCur ? 'bg-[#C5A059]/25 border-l-2 border-l-[#0E6245] font-bold' : ''
                              }`}
                            >
                              <span className="font-serif-hk text-[#1E1B18]/90">{cnt} 站</span>
                              <span className="text-right font-semibold text-[#1E1B18]">{formatHKD(rentVal)}</span>
                              <span className="text-right text-[#1E1B18]/45">—</span>
                              <span className="text-right font-medium text-[#2E7D5B]">
                                {weeklyAmt > 0 ? `+${formatHKD(weeklyAmt)}` : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}

              {tile.type === 'utility' && (() => {
                const utilPeers = BOARD_TILES.filter((t) => t.type === 'utility');
                const ownedUtilCount = owner
                  ? utilPeers.filter((t) => properties[t.id]?.ownerId === owner.id).length
                  : 0;
                const weeklyAmt = getWeeklyPropertyIncome(tile, 0);
                return (
                  <>
                    {isJailedOwner && (
                      <div className="mb-1.5 px-2.5 py-1 rounded bg-slate-700/15 border border-slate-600/35 text-[10.5px] font-serif-hk font-bold text-slate-700 text-center">
                        業主坐監停租 · 本期實收 $0
                      </div>
                    )}
                    <div className={`rounded-md border border-[#C5A059]/45 overflow-hidden ${isJailedOwner ? 'opacity-65' : ''}`}>
                      <div className="grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] bg-[#C5A059]/18 px-2 py-1 text-[10px] font-bold text-[#1E1B18]/70 border-b border-[#C5A059]/35">
                        <span>持有數</span>
                        <span className="text-right">租金</span>
                        <span className="text-right">過路</span>
                        <span className="text-right">週息</span>
                      </div>
                      <div className="divide-y divide-[#C5A059]/20">
                        {[
                          [1, '骰點 ×40'],
                          [2, '骰點 ×100'],
                        ].map(([cnt, label]) => {
                          const isCur = ownedUtilCount === cnt;
                          return (
                            <div
                              key={String(cnt)}
                              className={`grid grid-cols-[1.15fr_1fr_0.9fr_0.95fr] items-center px-2 py-1 font-sans-ui tabular-nums text-[11.5px] ${
                                isCur ? 'bg-[#C5A059]/25 border-l-2 border-l-[#0E6245] font-bold' : ''
                              }`}
                            >
                              <span className="font-serif-hk text-[#1E1B18]/90">{cnt} 間</span>
                              <span className="text-right font-semibold text-[#1E1B18]">{label}</span>
                              <span className="text-right text-[#1E1B18]/45">—</span>
                              <span className="text-right font-medium text-[#2E7D5B]">
                                {weeklyAmt > 0 ? `+${formatHKD(weeklyAmt)}` : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    {utilPeers.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-[#C5A059]/35 grid grid-cols-2 gap-1">
                        {utilPeers.map((peer) => {
                          const pProp = properties[peer.id];
                          const pOwner = pProp ? playersById[pProp.ownerId] : undefined;
                          return (
                            <div
                              key={peer.id}
                              className="flex items-center justify-between px-2 py-0.5 rounded border border-[#1E1B18]/10 bg-[#1E1B18]/[0.04] text-[10.5px]"
                            >
                              <span className="font-serif-hk truncate">{peer.name}</span>
                              <span className="text-[9.5px] text-[#2E7D5B] shrink-0">
                                {pOwner ? pOwner.name : '待售'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}

              {(tile.type === 'go' ||
                tile.type === 'jail' ||
                tile.type === 'freeParking' ||
                tile.type === 'tax' ||
                tile.type === 'chance' ||
                tile.type === 'fate') && (
                <p className="text-center text-[#1E1B18]/75 py-2 leading-relaxed">
                  {tile.type === 'go' && '香港起點樞紐：每逢星期一開市前自動發放固定週薪 $2,000、物業收息及 3% 港股股息。'}
                  {tile.type === 'jail' && '路過純屬探監；若被收押需擲出 ≥10 點免費出獄，或繳付 $500 保釋金出獄。'}
                  {tile.type === 'freeParking' && '免費休憩區，安全停留無需繳費。'}
                  {tile.type === 'tax' && `抵達此處須向庫房繳付 ${formatHKD(tile.taxAmount ?? 1000)} 稅項。`}
                  {tile.type === 'chance' && '抽取一張香港「機會」卡，即時執行機遇事件。'}
                  {tile.type === 'fate' && '抽取一張香港「命運」卡，體驗香港地道生活百態。'}
                </p>
              )}
            </div>

            {/* Owner-Only Action Buttons (Property: Build + Sell; MTR/Utility: Sell) */}
            {isOwnedByMe && (tile.type === 'property' || tile.type === 'mtr' || tile.type === 'utility') && (
              <div className="mt-2.5 space-y-1.5">
                {tile.type === 'property' && tile.houseCost && buildEligibility && (
                  <>
                    <button
                      type="button"
                      disabled={!buildEligibility.canBuild}
                      onClick={() => onBuildHouse(tile.id)}
                      className={`w-full py-2 px-3 rounded-md border font-serif-hk font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
                        buildEligibility.canBuild
                          ? 'bg-[#0E2A22] hover:bg-[#143A2F] text-[#E5C989] border-[#C5A059] cursor-pointer shadow-md'
                          : 'bg-[#1E1B18]/10 text-[#1E1B18]/50 border-[#1E1B18]/20 cursor-not-allowed'
                      }`}
                    >
                      <Hammer className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {buildEligibility.nextLevelLabel}（{formatHKD(buildEligibility.cost)}）
                      </span>
                    </button>
                    {!buildEligibility.canBuild && buildEligibility.reason && (
                      <div className="text-center text-[10.5px] font-medium text-[#A93226]">
                        {buildEligibility.reason}
                      </div>
                    )}
                  </>
                )}
                {onSellProperty && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmSell) {
                        setConfirmSell(true);
                        return;
                      }
                      onSellProperty(tile.id);
                      setConfirmSell(false);
                      onClose();
                    }}
                    className={`w-full py-1.5 px-3 rounded-md border font-serif-hk font-bold text-xs transition-colors cursor-pointer ${
                      confirmSell
                        ? 'bg-[#A93226] text-white border-[#7B241C]'
                        : 'bg-[#A93226]/10 hover:bg-[#A93226]/20 text-[#922B21] border-[#A93226]/40'
                    }`}
                  >
                    {confirmSell
                      ? `確認賣出（+${formatHKD(resaleTotal)}）`
                      : `賣回銀行 +${formatHKD(resaleTotal)}`}
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
