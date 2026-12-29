import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Hammer, X } from 'lucide-react';
import { BOARD_TILES, BuildEligibility, COLOR_GROUP_HEX, COLOR_GROUP_NAMES, formatHKD } from '@shared/boardData';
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
  onClose,
}) => {
  if (!tile) return null;

  const bandColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : '#1F3A68';
  const groupLabel = tile.colorGroup ? COLOR_GROUP_NAMES[tile.colorGroup] : tile.type === 'mtr' ? '港鐵鐵路' : '公用事業';

  const playersById = Object.fromEntries(players.map((p) => [p.id, p]));
  const groupPeers = tile.colorGroup
    ? BOARD_TILES.filter((t) => t.colorGroup === tile.colorGroup)
    : [];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      >
        {/* Layered physical paper stack effect */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[340px]"
        >
          {/* Back paper shadow layers */}
          <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-[#D8CEBC] border border-[#C5A059]/60 shadow-xl" />
          <div className="relative ivory-paper-bg rounded-lg border-2 border-[#C5A059] p-3.5 text-[#1E1B18] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉地契"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-[#1E1B18]/60 hover:text-[#1E1B18] hover:bg-[#1E1B18]/10 transition-colors cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Deed Header Band */}
            <div
              className="rounded-md px-4 py-3 text-center text-[#F4EFE6] border border-[#1E1B18]/15 shadow-inner"
              style={{ backgroundColor: tile.type === 'property' ? bandColor : '#1E1B18' }}
            >
              <div className="text-[10px] uppercase tracking-[0.22em] opacity-85">
                TITLE DEED · {groupLabel}
              </div>
              <div className="font-serif-hk font-black text-2xl tracking-wider mt-0.5 flex items-center justify-center gap-2">
                {tile.type === 'mtr' && <MtrEmblem className="w-5 h-5 text-[#F4EFE6]" />}
                <span>{tile.name}</span>
              </div>
              <div className="text-[11px] tracking-widest opacity-80">{tile.englishName}</div>
            </div>

            {/* Owner & Price strip */}
            <div className="mt-3 flex items-center justify-between border-y border-[#C5A059]/55 py-2 px-1 text-xs">
              <div>
                <span className="text-[#1E1B18]/60">地價</span>
                <div className="font-sans-ui tabular-nums font-bold text-base text-[#1E1B18]">
                  {tile.price ? formatHKD(tile.price) : tile.taxAmount ? formatHKD(tile.taxAmount) : '—'}
                </div>
              </div>
              <div className="text-right">
                <span className="text-[#1E1B18]/60">業權狀態</span>
                <div className="font-serif-hk font-bold text-sm flex items-center justify-end gap-1.5">
                  {owner ? (
                    <>
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: owner.color }}
                      />
                      <span>{owner.name}</span>
                    </>
                  ) : (
                    <span className="text-[#2E7D5B]">官地待售</span>
                  )}
                </div>
              </div>
            </div>

            {/* Rent Table */}
            <div className="mt-3 space-y-1.5 text-xs">
              {tile.type === 'property' && tile.rents && (
                <>
                  <div className="flex justify-between py-0.5">
                    <span className="text-[#1E1B18]/75">基本地租</span>
                    <span className="font-sans-ui tabular-nums font-semibold">{formatHKD(tile.rents[0])}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-[#1E1B18]/75">集齊同色地段（雙倍）</span>
                    <span className="font-sans-ui tabular-nums font-semibold">{formatHKD(tile.rents[0] * 2)}</span>
                  </div>
                  <div className="border-t border-[#C5A059]/35 my-1" />
                  {[1, 2, 3, 4].map((h) => (
                    <div
                      key={h}
                      className={`flex justify-between py-0.5 px-1.5 rounded ${
                        propertyState?.houses === h ? 'bg-[#C5A059]/25 font-bold' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-[#1E1B18]/80">
                        <HouseSilhouette className="w-3 h-3 text-[#2E7D5B]" />
                        {h} 棟洋房租金
                      </span>
                      <span className="font-sans-ui tabular-nums font-semibold">{formatHKD(tile.rents![h])}</span>
                    </div>
                  ))}
                  <div
                    className={`flex justify-between py-0.5 px-1.5 rounded ${
                      propertyState?.houses === 5 ? 'bg-[#C5A059]/30 font-bold' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#1E1B18]/85">
                      <HouseSilhouette isHotel className="w-3.5 h-3.5 text-[#A93226]" />
                      五星酒店租金
                    </span>
                    <span className="font-sans-ui tabular-nums font-bold">{formatHKD(tile.rents[5])}</span>
                  </div>
                  <div className="border-t border-[#C5A059]/45 pt-2 mt-2 flex justify-between text-[11px] text-[#1E1B18]/70">
                    <span>加建 {formatHKD(tile.houseCost ?? 0)}</span>
                    <span>按揭 {formatHKD(tile.mortgageValue ?? 0)}</span>
                  </div>
                  {groupPeers.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[#C5A059]/45">
                      <div className="flex items-center justify-between text-[10.5px] font-bold text-[#1E1B18]/80 mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-sm border border-[#1E1B18]/20"
                            style={{ backgroundColor: bandColor }}
                          />
                          同組 · ×2 租
                        </span>
                        <span className="font-sans-ui tabular-nums text-[#1E1B18]/60">
                          共 {groupPeers.length} 站
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {groupPeers.map((peer) => {
                          const pProp = properties[peer.id];
                          const pOwner = pProp ? playersById[pProp.ownerId] : undefined;
                          const isCurrent = peer.id === tile.id;
                          return (
                            <div
                              key={peer.id}
                              className={`flex items-center justify-between px-2 py-1 rounded border text-[10.5px] ${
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

              {tile.type === 'mtr' && (
                <div className="space-y-1.5 py-1">
                  {[
                    ['擁有 1 個港鐵站', 250],
                    ['擁有 2 個港鐵站', 500],
                    ['擁有 3 個港鐵站', 1000],
                    ['擁有全部 4 個港鐵站', 2000],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="flex justify-between">
                      <span className="text-[#1E1B18]/75">{label}</span>
                      <span className="font-sans-ui tabular-nums font-semibold">{formatHKD(Number(val))}</span>
                    </div>
                  ))}
                </div>
              )}

              {tile.type === 'utility' && (
                <div className="space-y-1.5 py-1 text-[#1E1B18]/80 leading-relaxed">
                  <div className="flex justify-between">
                    <span>擁有 1 間公用事業</span>
                    <span className="font-sans-ui tabular-nums font-semibold">骰子點數 × $40</span>
                  </div>
                  <div className="flex justify-between">
                    <span>同時擁有中電及水務署</span>
                    <span className="font-sans-ui tabular-nums font-semibold">骰子點數 × $100</span>
                  </div>
                </div>
              )}

              {(tile.type === 'go' ||
                tile.type === 'jail' ||
                tile.type === 'freeParking' ||
                tile.type === 'goToJail' ||
                tile.type === 'tax' ||
                tile.type === 'chance' ||
                tile.type === 'fate') && (
                <p className="text-center text-[#1E1B18]/75 py-3 leading-relaxed">
                  {tile.type === 'go' && '金鐘超級樞紐（開局起點）。每逢第 2 週起的星期一開市前，系統自動發放 $2,000 週薪及 3% 港股股息。'}
                  {tile.type === 'jail' && '路過純屬探監；若被收押需擲出 6 點免費出獄，或繳付 $500 保釋金出獄。'}
                  {tile.type === 'freeParking' && '維多利亞公園免費泊車區，稍作歇息無需付費。'}
                  {tile.type === 'goToJail' && '立即移送赤柱監獄。'}
                  {tile.type === 'tax' && `抵達此處須向香港庫房繳納 ${formatHKD(tile.taxAmount ?? 0)}。`}
                  {tile.type === 'chance' && '抽取一張香港「機會」卡，即時執行機遇事件。'}
                  {tile.type === 'fate' && '抽取一張香港「命運」卡，體驗香港地道生活百態。'}
                </p>
              )}
            </div>

            {/* Always-Visible Build House Action for Owned Properties (with inline reason when disabled) */}
            {isOwnedByMe && tile.type === 'property' && tile.houseCost && buildEligibility && (
              <div className="mt-3.5">
                <button
                  type="button"
                  disabled={!buildEligibility.canBuild}
                  onClick={() => onBuildHouse(tile.id)}
                  className={`w-full py-2 px-3 rounded-md border font-serif-hk font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                    buildEligibility.canBuild
                      ? 'bg-[#0E2A22] hover:bg-[#143A2F] text-[#E5C989] border-[#C5A059] cursor-pointer shadow-md'
                      : 'bg-[#1E1B18]/10 text-[#1E1B18]/50 border-[#1E1B18]/20 cursor-not-allowed'
                  }`}
                >
                  <Hammer className="w-4 h-4 shrink-0" />
                  <span>
                    {buildEligibility.nextLevelLabel}（{formatHKD(buildEligibility.cost)}）
                  </span>
                </button>
                {!buildEligibility.canBuild && buildEligibility.reason && (
                  <div className="mt-1 text-center text-[11px] font-medium text-[#A93226]">
                    暫不可加建：{buildEligibility.reason}
                  </div>
                )}
                <div className="mt-1 text-center text-[10px] text-[#1E1B18]/55">
                  踩返自己車站即可加建（每次 1 級）
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
