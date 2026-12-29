import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Crosshair,
  Dices,
  FastForward,
  Gavel,
  Sparkles,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import { BOARD_TILES, DUEL_GAMES, HK_CARDS, formatHKD, getTileById } from '@shared/boardData';
import { ANTIQUE_LOTS, HK_STOCKS, SPECIAL_ITEMS } from '@shared/phase2Data';
import { AdminActionType, AntiqueTier, DuelGameId, RoomState, SpecialItemType } from '@shared/types';

interface AdminPanelProps {
  open: boolean;
  roomState: RoomState;
  currentPlayerId: string | null;
  lastClickedTileId: number | null;
  clickToTeleport: boolean;
  clickToTeleportTriggerLanding: boolean;
  onToggleClickToTeleport: (enabled: boolean) => void;
  onToggleClickToTeleportLanding: (enabled: boolean) => void;
  onSelectTeleportTarget: (playerId: string) => void;
  teleportTargetPlayerId: string;
  onExecute: (action: AdminActionType, payload?: Record<string, unknown>) => void;
  onClose: () => void;
}

type AdminTab = 'move' | 'market' | 'auction' | 'cards' | 'assets' | 'duel';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  open,
  roomState,
  currentPlayerId,
  lastClickedTileId,
  clickToTeleport,
  clickToTeleportTriggerLanding,
  onToggleClickToTeleport,
  onToggleClickToTeleportLanding,
  onSelectTeleportTarget,
  teleportTargetPlayerId,
  onExecute,
  onClose,
}) => {
  const [tab, setTab] = useState<AdminTab>('move');
  const [searchText, setSearchText] = useState('');
  const [selectedTileId, setSelectedTileId] = useState<number>(1);
  const [selectedStockCode, setSelectedStockCode] = useState<string>(HK_STOCKS[0].code);
  const [auctionMode, setAuctionMode] = useState<'item' | 'property'>('item');
  const [auctionItemType, setAuctionItemType] = useState<SpecialItemType>('RENT_SHIELD');
  const [auctionTileId, setAuctionTileId] = useState<number>(1);
  const [antiqueId, setAntiqueId] = useState<string>(ANTIQUE_LOTS[0].id);
  const [antiqueForceTier, setAntiqueForceTier] = useState<'RANDOM' | AntiqueTier>('RANDOM');
  const [cardTargetId, setCardTargetId] = useState<string>(currentPlayerId ?? roomState.players[0]?.id ?? '');
  const [cardFilter, setCardFilter] = useState<'ALL' | 'CHANCE' | 'FATE'>('ALL');
  const [selectedCardId, setSelectedCardId] = useState<string>(HK_CARDS[0]?.id ?? 'ch-1');
  const [applyCardEffect, setApplyCardEffect] = useState(true);
  const [assetTargetId, setAssetTargetId] = useState<string>(currentPlayerId ?? roomState.players[0]?.id ?? '');
  const [duelGameId, setDuelGameId] = useState<DuelGameId | 'RANDOM'>('RANDOM');
  const [duelStage, setDuelStage] = useState<'OFFER' | 'PENDING_RESPONSE' | 'ROULETTE' | 'PRACTICE' | 'PLAYING'>('OFFER');
  const [duelAiBehavior, setDuelAiBehavior] = useState<'AUTO' | 'ACCEPT' | 'DECLINE'>('ACCEPT');
  const [duelStake, setDuelStake] = useState<number>(800);

  const catalogCards = useMemo(() => {
    const hk = HK_CARDS.map((c) => ({
      id: c.id,
      category: (c.deck === 'chance' ? 'CHANCE' : 'FATE') as 'CHANCE' | 'FATE',
      title: c.title,
      tag:
        c.cashDelta !== undefined
          ? c.cashDelta >= 0
            ? `+${formatHKD(c.cashDelta)}`
            : formatHKD(c.cashDelta)
          : c.goToJail
            ? '入獄'
            : c.moveTo !== undefined
              ? `→ #${c.moveTo}`
              : '特效',
      dot: c.deck === 'chance' ? '#10B981' : '#6366F1',
    }));
    const rareChance = (Object.keys(SPECIAL_ITEMS) as SpecialItemType[]).map((key) => ({
      id: key,
      category: 'CHANCE' as const,
      title: `${SPECIAL_ITEMS[key].name}（稀有）`,
      tag: SPECIAL_ITEMS[key].shortLabel,
      dot: '#D4AF37',
    }));
    const all = [...hk, ...rareChance];
    return cardFilter === 'ALL' ? all : all.filter((c) => c.category === cardFilter);
  }, [cardFilter]);

  // Auto-sync station picker with the last clicked station on the map
  useEffect(() => {
    if (lastClickedTileId !== null) {
      setSelectedTileId(lastClickedTileId);
    }
  }, [lastClickedTileId]);

  const filteredStations = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return BOARD_TILES;
    return BOARD_TILES.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.englishName.toLowerCase().includes(q) ||
        String(t.id) === q
    );
  }, [searchText]);

  const activePlayers = roomState.players.filter((p) => !p.isBankrupt);
  const unownedTiles = useMemo(
    () =>
      BOARD_TILES.filter(
        (t) => (t.type === 'property' || t.type === 'utility') && !roomState.properties[t.id]
      ),
    [roomState.properties]
  );
  const selectedTile = getTileById(selectedTileId);
  const selectedProp = roomState.properties[selectedTileId];

  if (!open) return null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed top-14 right-4 z-[65] w-[336px] max-w-[92vw] max-h-[82vh] flex flex-col rounded-2xl bg-[#051813]/96 border-2 border-[#D4AF37]/75 shadow-[0_24px_70px_rgba(0,0,0,0.88)] backdrop-blur-xl text-[#F4EFE6] overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0C2E24] to-[#071D17] border-b border-[#D4AF37]/35 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-[#D4AF37]" />
          <div>
            <div className="font-serif-hk font-black text-xs text-[#FCEBB6] tracking-wider">
              管理員測試面板 · QA
            </div>
            <div className="text-[9.5px] text-[#D4AF37] font-mono">F9 QA</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-full flex items-center justify-center text-[#F4EFE6]/65 hover:text-[#FCEBB6] hover:bg-white/10 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 6 Compact Tabs */}
      <div className="grid grid-cols-6 gap-1 p-1.5 bg-[#04120F] border-b border-[#D4AF37]/20">
        {(
          [
            { id: 'move', label: '移動', icon: Dices },
            { id: 'market', label: '日曆', icon: Calendar },
            { id: 'auction', label: '拍賣', icon: Gavel },
            { id: 'cards', label: '卡牌', icon: Sparkles },
            { id: 'assets', label: '地產', icon: Building2 },
            { id: 'duel', label: '決鬥', icon: Swords },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-1.5 px-1 rounded-lg text-[10px] font-serif-hk font-bold flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#D4AF37] text-[#14100A]'
                : 'text-[#F4EFE6]/70 hover:text-[#FCEBB6] hover:bg-white/[0.06]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* ==================== TAB 6: TEST DUEL ==================== */}
        {tab === 'duel' && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-serif-hk font-bold text-[#FCEBB6]">
              測試決鬥（8 款小遊戲）
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDuelGameId('RANDOM')}
                className={`col-span-2 px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                  duelGameId === 'RANDOM'
                    ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FFF6DC]'
                    : 'bg-[#04120F] border-white/10 text-[#F4EFE6]/75 hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="font-serif-hk font-bold text-[11px]">隨機轉盤（正式流程）</div>
              </button>
              {DUEL_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setDuelGameId(g.id)}
                  className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    duelGameId === g.id
                      ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FFF6DC]'
                      : 'bg-[#04120F] border-white/10 text-[#F4EFE6]/75 hover:border-[#D4AF37]/45'
                  }`}
                >
                  <div className="font-serif-hk font-bold text-[11px]">{g.label}</div>
                  <div className="text-[9.5px] text-[#D4AF37]/80">{g.cue}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-[10px] text-[#F4EFE6]/60 mb-1">起始階段</div>
                <select
                  value={duelStage}
                  onChange={(e) => setDuelStage(e.target.value as typeof duelStage)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#04120F] border border-[#D4AF37]/35 text-[#FAF7F0] text-[11px]"
                >
                  <option value="OFFER">OFFER（邀請）</option>
                  <option value="PENDING_RESPONSE">PENDING（應戰/拒絕）</option>
                  <option value="ROULETTE">ROULETTE（轉盤）</option>
                  <option value="PRACTICE">PRACTICE（試玩）</option>
                  <option value="PLAYING">PLAYING（正式）</option>
                </select>
              </div>
              <div>
                <div className="text-[10px] text-[#F4EFE6]/60 mb-1">AI 回應</div>
                <select
                  value={duelAiBehavior}
                  onChange={(e) => setDuelAiBehavior(e.target.value as typeof duelAiBehavior)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#04120F] border border-[#D4AF37]/35 text-[#FAF7F0] text-[11px]"
                >
                  <option value="ACCEPT">必定應戰</option>
                  <option value="DECLINE">必定拒絕</option>
                  <option value="AUTO">自動隨機</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {[0, 300, 800, 1500].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDuelStake(amt)}
                  className={`flex-1 py-1 rounded-lg border text-[10.5px] font-sans-ui tabular-nums font-bold cursor-pointer ${
                    duelStake === amt
                      ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                      : 'bg-[#04120F] text-[#FCEBB6]/80 border-[#D4AF37]/30'
                  }`}
                >
                  {amt === 0 ? '榮譽' : `$${amt}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onExecute('START_DUEL', {
                  challengerId: currentPlayerId ?? roomState.players[0]?.id,
                  gameId: duelGameId,
                  startStage: duelStage,
                  aiBehavior: duelAiBehavior,
                  stake: duelStake,
                });
                onClose();
              }}
              className="w-full py-2 rounded-lg bg-gradient-to-r from-[#E8C663] to-[#B38928] text-[#14100A] font-serif-hk font-black text-xs tracking-wider cursor-pointer hover:brightness-110"
            >
              啟動決鬥
            </button>
          </div>
        )}

        {/* ==================== TAB 1: MOVE / DICE ==================== */}
        {tab === 'move' && (
          <>
            <div>
              <div className="flex items-center justify-between text-[10.5px] text-[#FCEBB6] font-bold mb-1.5">
                <span>鎖定下一次擲骰點數</span>
                {roomState.forcedNextRoll && (
                  <button
                    type="button"
                    onClick={() => onExecute('FORCE_ROLL', { roll: null })}
                    className="text-[10px] text-[#FB7185] hover:underline cursor-pointer"
                  >
                    清除鎖定 ({roomState.forcedNextRoll})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onExecute('FORCE_ROLL', { roll: n })}
                    className={`py-1.5 rounded-lg font-sans-ui tabular-nums font-black text-xs border cursor-pointer transition-all ${
                      roomState.forcedNextRoll === n
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4] shadow-sm'
                        : 'bg-[#08221B] text-[#FAF7F0] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#D4AF37]/20 space-y-2">
              <div className="text-[10.5px] text-[#FCEBB6] font-bold">傳送玩家至任意車站</div>
              <select
                value={teleportTargetPlayerId}
                onChange={(e) => onSelectTeleportTarget(e.target.value)}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {activePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.id === currentPlayerId ? '(你)' : p.isBot ? '(AI)' : ''}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜尋站名 / 英文 / ID（如 炮台山, 88）"
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0] placeholder:text-[#F4EFE6]/40"
              />

              <select
                value={selectedTileId}
                onChange={(e) => setSelectedTileId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {filteredStations.map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.id} {t.name} ({t.type === 'property' ? formatHKD(t.price ?? 0) : t.type})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onExecute('TELEPORT', {
                      targetPlayerId: teleportTargetPlayerId,
                      tileId: selectedTileId,
                      triggerLanding: false,
                    })
                  }
                  className="py-1.5 px-2 rounded-lg bg-[#0C2E24] hover:bg-[#144335] border border-[#D4AF37]/45 text-[#FCEBB6] font-bold text-[11px] cursor-pointer"
                >
                  傳送過去
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExecute('TELEPORT', {
                      targetPlayerId: teleportTargetPlayerId,
                      tileId: selectedTileId,
                      triggerLanding: true,
                    })
                  }
                  className="py-1.5 px-2 rounded-lg bg-[#D4AF37] hover:brightness-110 text-[#14100A] font-black text-[11px] cursor-pointer"
                >
                  傳送並觸發踩格
                </button>
              </div>

              {/* Click-on-Map Teleport Mode */}
              <div className="rounded-xl bg-[#04120F] border border-[#D4AF37]/30 p-2 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onToggleClickToTeleport(!clickToTeleport)}
                  className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    clickToTeleport
                      ? 'bg-[#10B981] text-[#041411] border-[#A7F3D0]'
                      : 'bg-white/[0.04] text-[#FCEBB6] border-[#D4AF37]/30 hover:bg-white/10'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{clickToTeleport ? '地圖傳送：開' : '地圖傳送：關'}</span>
                </button>
                {clickToTeleport && (
                  <label className="flex items-center gap-2 text-[10.5px] text-[#F4EFE6]/80 px-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clickToTeleportTriggerLanding}
                      onChange={(e) => onToggleClickToTeleportLanding(e.target.checked)}
                    />
                    <span>傳送時觸發踩格</span>
                  </label>
                )}
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 2: CALENDAR / STOCKS ==================== */}
        {tab === 'market' && (
          <>
            <div className="space-y-1.5">
              <div className="text-[10.5px] text-[#FCEBB6] font-bold">快轉日曆事件</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onExecute('JUMP_CALENDAR', { mode: 'NEXT_DAY' })}
                  className="py-1.5 px-2 rounded-lg bg-[#0C2E24] hover:bg-[#144335] border border-[#D4AF37]/40 text-[#FAF7F0] font-bold text-[11px] cursor-pointer"
                >
                  +1 日
                </button>
                <button
                  type="button"
                  onClick={() => onExecute('JUMP_CALENDAR', { mode: 'WEEKDAY' })}
                  className="py-1.5 px-2 rounded-lg bg-[#0C2E24] hover:bg-[#144335] border border-[#D4AF37]/40 text-[#FAF7F0] font-bold text-[11px] cursor-pointer"
                >
                  跳至平日開市
                </button>
                <button
                  type="button"
                  onClick={() => onExecute('JUMP_CALENDAR', { mode: 'NEXT_MONDAY' })}
                  className="col-span-2 py-1.5 px-2 rounded-lg bg-[#D4AF37] hover:brightness-110 text-[#14100A] font-black text-[11px] cursor-pointer"
                >
                  跳至下週一（派週薪＋3%股息＋集體開市）
                </button>
                <button
                  type="button"
                  onClick={() => onExecute('JUMP_CALENDAR', { mode: 'SATURDAY' })}
                  className="col-span-2 py-1.5 px-2 rounded-lg bg-[#7C4D3A] hover:brightness-110 border border-[#D4AF37]/50 text-[#FAF7F0] font-bold text-[11px] cursor-pointer"
                >
                  跳至週六拍賣日
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D4AF37]/20 space-y-2">
              <div className="text-[10.5px] text-[#FCEBB6] font-bold">港股即時操控（生成 OHLC 蠟燭）</div>
              <select
                value={selectedStockCode}
                onChange={(e) => setSelectedStockCode(e.target.value)}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {HK_STOCKS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} {s.name} ({formatHKD(roomState.stocks[s.code]?.price ?? s.initialPrice)})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onExecute('NUDGE_STOCK', { code: selectedStockCode, pct: 0.1 })}
                  className="py-1.5 rounded-lg bg-[#10B981] hover:brightness-110 text-[#041411] font-black text-[11px] cursor-pointer"
                >
                  急升 +10%
                </button>
                <button
                  type="button"
                  onClick={() => onExecute('NUDGE_STOCK', { code: selectedStockCode, pct: -0.1 })}
                  className="py-1.5 rounded-lg bg-[#E11D48] hover:brightness-110 text-white font-black text-[11px] cursor-pointer"
                >
                  急跌 -10%
                </button>
                <button
                  type="button"
                  onClick={() => onExecute('TICK_STOCKS')}
                  className="py-1.5 rounded-lg bg-[#0C2E24] border border-[#D4AF37]/40 text-[#FCEBB6] font-bold text-[11px] cursor-pointer"
                >
                  全市場跳動 1 日
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExecute('GRANT_INSIDER_TIP', {
                      targetPlayerId: currentPlayerId ?? activePlayers[0]?.id,
                      code: selectedStockCode,
                    })
                  }
                  className="py-1.5 rounded-lg bg-[#D4AF37]/25 border border-[#D4AF37] text-[#FCEBB6] font-bold text-[11px] cursor-pointer"
                >
                  發放內幕貼士
                </button>
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 3: AUCTION ==================== */}
        {tab === 'auction' && (
          <div className="space-y-2.5">
            {roomState.phase === 'AUCTION' && roomState.auction && (
              <div className="rounded-xl bg-[#0C2E24] border border-[#D4AF37] p-2.5 space-y-1.5 text-[11px]">
                <div className="font-bold text-[#FCEBB6]">
                  拍賣進行中：
                  {roomState.auction.item.kind === 'property'
                    ? getTileById(roomState.auction.item.tileId)?.name ?? '物業'
                    : roomState.auction.item.name}
                </div>
                <div className="text-[#F4EFE6]/75 font-sans-ui tabular-nums">
                  目前最高：{formatHKD(roomState.auction.currentBid)}
                </div>
                <button
                  type="button"
                  onClick={() => onExecute('END_AUCTION')}
                  className="w-full py-1.5 rounded-lg bg-[#E11D48] text-white font-bold text-[11px] cursor-pointer"
                >
                  結束並結算當前拍賣
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onExecute('TRIGGER_AUCTION', { mode: 'random' })}
              className="w-full py-2 rounded-lg bg-[#D4AF37] hover:brightness-110 text-[#14100A] font-black text-[11px] cursor-pointer"
            >
              立即隨機開拍（模擬週六拍賣）
            </button>

            <div className="pt-2 border-t border-[#D4AF37]/25 space-y-2">
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setAuctionMode('item')}
                  className={`py-1 rounded text-[10.5px] font-bold border cursor-pointer ${
                    auctionMode === 'item'
                      ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                      : 'bg-[#04120F] text-[#F4EFE6]/75 border-[#D4AF37]/30'
                  }`}
                >
                  稀世珍品 (4)
                </button>
                <button
                  type="button"
                  onClick={() => setAuctionMode('property')}
                  className={`py-1 rounded text-[10.5px] font-bold border cursor-pointer ${
                    auctionMode === 'property'
                      ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                      : 'bg-[#04120F] text-[#F4EFE6]/75 border-[#D4AF37]/30'
                  }`}
                >
                  無主地產 ({unownedTiles.length})
                </button>
              </div>

              {auctionMode === 'item' ? (
                <select
                  value={auctionItemType}
                  onChange={(e) => setAuctionItemType(e.target.value as SpecialItemType)}
                  className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
                >
                  {(Object.keys(SPECIAL_ITEMS) as SpecialItemType[]).map((k) => (
                    <option key={k} value={k}>
                      {SPECIAL_ITEMS[k].name}（起拍 {formatHKD(SPECIAL_ITEMS[k].baseBid)}）
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={auctionTileId}
                  onChange={(e) => setAuctionTileId(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
                >
                  {unownedTiles.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} {t.name}（地價 {formatHKD(t.price ?? 0)}）
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                disabled={auctionMode === 'property' && unownedTiles.length === 0}
                onClick={() =>
                  onExecute(
                    'TRIGGER_AUCTION',
                    auctionMode === 'item'
                      ? { mode: 'item', itemType: auctionItemType }
                      : { mode: 'property', tileId: auctionTileId }
                  )
                }
                className="w-full py-2 rounded-lg bg-[#10B981] hover:brightness-110 disabled:opacity-35 text-[#041411] font-black text-[11px] cursor-pointer"
              >
                指定拍賣此項目 / 車站
              </button>
            </div>

            {/* Antique Blind-Appraisal QA Section */}
            <div className="pt-2.5 border-t border-[#D4AF37]/25 space-y-2">
              <div className="text-[10.5px] font-bold text-[#F5D77A] tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>古董盲拍測試（8 件）</span>
              </div>
              <select
                value={antiqueId}
                onChange={(e) => setAntiqueId(e.target.value)}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {ANTIQUE_LOTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{a.eraLabel} · 估價 {formatHKD(a.baseEstimateMin)}–{formatHKD(a.baseEstimateMax)}）
                  </option>
                ))}
              </select>
              <select
                value={antiqueForceTier}
                onChange={(e) => setAntiqueForceTier(e.target.value as 'RANDOM' | AntiqueTier)}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                <option value="RANDOM">鑑定結果：隨機</option>
                <option value="FAKE">強制：贗品</option>
                <option value="COMMON">強制：普通</option>
                <option value="GENUINE">強制：真品</option>
                <option value="TREASURE">強制：國寶</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  onExecute('TRIGGER_AUCTION', {
                    mode: 'antique',
                    antiqueId,
                    forceTier: antiqueForceTier,
                  })
                }
                className="w-full py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C989] text-[#14100A] font-black text-[11px] cursor-pointer"
              >
                立即開拍古董
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CARDS / 3D FLIP ==================== */}
        {tab === 'cards' && (
          <div className="space-y-2.5">
            <div className="text-[10.5px] text-[#FCEBB6] font-bold">目標玩家</div>
            <select
              value={cardTargetId}
              onChange={(e) => setCardTargetId(e.target.value)}
              className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
            >
              {activePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.id === currentPlayerId ? '(自己)' : p.isBot ? '(AI)' : ''}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onExecute('TRIGGER_CARD', { targetPlayerId: cardTargetId, kind: 'CHANCE' })}
                className="py-2 rounded-lg bg-[#0E5A42] hover:brightness-110 border border-[#34D399]/60 text-[#A7F3D0] font-bold text-[11px] cursor-pointer"
              >
                抽機會卡
              </button>
              <button
                type="button"
                onClick={() => onExecute('TRIGGER_CARD', { targetPlayerId: cardTargetId, kind: 'FATE' })}
                className="py-2 rounded-lg bg-[#1E2542] hover:brightness-110 border border-[#C5A059]/60 text-[#FCEBB6] font-bold text-[11px] cursor-pointer"
              >
                抽命運卡
              </button>
              <button
                type="button"
                onClick={() =>
                  onExecute('TRIGGER_CARD', { targetPlayerId: cardTargetId, kind: 'DOUBLE_QUEUE' })
                }
                className="col-span-2 py-2 rounded-lg bg-[#D4AF37] hover:brightness-110 text-[#14100A] font-black text-[11px] cursor-pointer"
              >
                連抽 2 張
              </button>
            </div>

            {/* Specific Single-Card Picker */}
            <div className="pt-2 border-t border-[#D4AF37]/25 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] text-[#FCEBB6] font-bold">指定單張卡牌測試</span>
                <label className="inline-flex items-center gap-1 text-[10px] text-[#F4EFE6]/75 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyCardEffect}
                    onChange={(e) => setApplyCardEffect(e.target.checked)}
                  />
                  <span>套用實際效果</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'ALL', label: '全部' },
                    { id: 'CHANCE', label: '機會' },
                    { id: 'FATE', label: '命運' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCardFilter(f.id)}
                    className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                      cardFilter === f.id
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                        : 'bg-[#04120F] text-[#F4EFE6]/70 border-[#D4AF37]/25'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="max-h-[150px] overflow-y-auto space-y-1 pr-0.5">
                {catalogCards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCardId(c.id)}
                    className={`w-full px-2 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                      selectedCardId === c.id
                        ? 'bg-[#10382C] border-[#D4AF37] text-[#FCEBB6]'
                        : 'bg-[#04120F] border-white/[0.07] text-[#FAF7F0]/85 hover:border-[#D4AF37]/40'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: c.dot }}
                      />
                      <span className="text-[11px] font-serif-hk font-bold truncate">{c.title}</span>
                    </span>
                    <span className="text-[9.5px] font-sans-ui tabular-nums px-1.5 py-0.5 rounded bg-white/[0.07] text-[#E8C663] shrink-0">
                      {c.tag}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  onExecute('TRIGGER_CARD', {
                    targetPlayerId: cardTargetId,
                    cardId: selectedCardId,
                    applyEffect: applyCardEffect,
                  })
                }
                className="w-full py-2 rounded-lg bg-[#10B981] hover:brightness-110 text-[#041411] font-black text-[11px] cursor-pointer"
              >
                觸發此卡（{applyCardEffect ? '含實際效果' : '僅預覽動畫'}）
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CASH / PROPERTIES ==================== */}
        {tab === 'assets' && (
          <>
            <div className="space-y-1.5">
              <div className="text-[10.5px] text-[#FCEBB6] font-bold">調整玩家現金</div>
              <select
                value={assetTargetId}
                onChange={(e) => setAssetTargetId(e.target.value)}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {activePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatHKD(p.cash)})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onExecute('SET_CASH', { targetPlayerId: assetTargetId, mode: 'ADD', amount: 10000 })
                  }
                  className="py-1.5 rounded-lg bg-[#10B981] text-[#041411] font-black text-[11px] cursor-pointer"
                >
                  +$10,000
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExecute('SET_CASH', { targetPlayerId: assetTargetId, mode: 'ADD', amount: -5000 })
                  }
                  className="py-1.5 rounded-lg bg-[#E11D48] text-white font-black text-[11px] cursor-pointer"
                >
                  -$5,000
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExecute('SET_CASH', { targetPlayerId: assetTargetId, mode: 'SET', amount: 100 })
                  }
                  className="py-1.5 rounded-lg bg-[#7C4D3A] border border-[#D4AF37]/50 text-[#FAF7F0] font-bold text-[11px] cursor-pointer"
                >
                  設為 $100
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D4AF37]/20 space-y-2">
              <div className="flex items-center justify-between text-[10.5px] text-[#FCEBB6] font-bold">
                <span>地產／2.5D 建築編輯</span>
                <span className="text-[9.5px] text-[#F4EFE6]/55 font-normal">自動同步最後點擊車站</span>
              </div>

              <select
                value={selectedTileId}
                onChange={(e) => setSelectedTileId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#04120F] border border-[#D4AF37]/35 px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                {BOARD_TILES.filter((t) => t.type === 'property' || t.type === 'utility').map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.id} {t.name}
                  </option>
                ))}
              </select>

              {/* Owner Quick Buttons */}
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => onExecute('EDIT_PROPERTY', { tileId: selectedTileId, ownerId: null })}
                  className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                    !selectedProp
                      ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4] font-bold'
                      : 'bg-[#08221B] text-[#F4EFE6]/80 border-[#D4AF37]/30'
                  }`}
                >
                  無主
                </button>
                {activePlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onExecute('EDIT_PROPERTY', { tileId: selectedTileId, ownerId: p.id })}
                    className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                      selectedProp?.ownerId === p.id
                        ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4] font-bold'
                        : 'bg-[#08221B] text-[#F4EFE6]/80 border-[#D4AF37]/30'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              {/* Building Level Buttons Lv.0 - Lv.5 + Return to Bank */}
              {selectedTile?.type === 'property' && (
                <>
                  <div className="grid grid-cols-6 gap-1">
                    {[0, 1, 2, 3, 4, 5].map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() =>
                          onExecute('EDIT_PROPERTY', {
                            tileId: selectedTileId,
                            ownerId: selectedProp?.ownerId ?? currentPlayerId ?? activePlayers[0]?.id,
                            houses: lv,
                          })
                        }
                        className={`py-1 rounded text-[10px] font-sans-ui font-bold border cursor-pointer ${
                          selectedProp?.houses === lv
                            ? 'bg-[#10B981] text-[#041411] border-[#A7F3D0]'
                            : 'bg-[#04120F] text-[#FCEBB6] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                        }`}
                      >
                        {lv === 5 ? '酒店' : `L${lv}`}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!selectedProp}
                    onClick={() =>
                      onExecute('EDIT_PROPERTY', {
                        tileId: selectedTileId,
                        ownerId: null,
                      })
                    }
                    className="w-full py-1.5 rounded-lg bg-[#991B1B]/40 hover:bg-[#991B1B]/65 disabled:opacity-35 border border-[#F87171]/40 text-[11px] font-bold text-[#FECACA] cursor-pointer"
                  >
                    歸還銀行
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer: Force Next Turn Recovery */}
      <div className="px-3 py-2 bg-[#04120F] border-t border-[#D4AF37]/25 flex items-center justify-between gap-2">
        <span className="text-[10px] text-[#F4EFE6]/55 font-sans-ui tabular-nums">
          W{roomState.weekNumber}·D{roomState.dayOfWeek} · {roomState.phase}
        </span>
        <button
          type="button"
          onClick={() => onExecute('FORCE_NEXT_TURN')}
          className="px-2.5 py-1 rounded-lg bg-[#0C2E24] hover:bg-[#164A3B] border border-[#D4AF37]/45 text-[#FCEBB6] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <FastForward className="w-3 h-3" />
          <span>強制換人</span>
        </button>
      </div>
    </div>
  );
};
