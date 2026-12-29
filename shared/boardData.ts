import { HKCard, PawnPreset, PropertyColorGroup, RoomState } from './types';
import { BOARD_TILES } from './mtrNetwork';
export {
  BOARD_TILES,
  FULL_GROUP_RENT_MULTIPLIER,
  HK_MAP_VIEWBOX,
  JAIL_TILE_ID,
  LINE_SEQUENCES,
  MTR_LINE_META,
  NETWORK_EDGES,
  PASSING_TOLL_RATIO,
  RESALE_RATIO,
  SALARY_STEP_MILESTONE,
  START_TILE_ID,
  getFullGroupBaseRent,
  getPassingTollAmount,
  getPropertyRent,
  getPropertyResaleValue,
  getTileById,
  getWeeklyPropertyIncome,
  isRemoteStation,
  resolveEdgeLineCode,
} from './mtrNetwork';

export {
  MASCOT_COLORS,
  MASCOT_PRESETS,
  getFallbackMascotId,
  getMascotLabel,
  isValidAccentColor,
  isValidMascotId,
  normalizeAccentColor,
  pickAvailableMascotCombo,
  resolvePlayerMascotId,
} from './mascots';
export type { MascotColorSwatch, MascotId, MascotPreset } from './mascots';

export {
  DUEL_GAMES,
  DUEL_ROULETTE_DURATION_MS,
  DUEL_ROULETTE_LOCK_MS,
  DUEL_STAKE_PRESETS,
  FISH_PRAWN_CRAB_SYMBOLS,
  MEMORY_ICONS,
  clampDuelStake,
  isValidDuelGameId,
} from './duel';
export type {
  DuelGameId,
  DuelGameMeta,
  DuelMiniCandle,
  DuelPublicData,
  DuelStage,
  DuelState,
  FishPrawnCrabSymbol,
  MemoryIconId,
  RpsChoice,
} from './duel';

export const COLOR_GROUP_HEX: Record<PropertyColorGroup, string> = {
  central_core: '#2563EB',
  hki_west: '#06B6D4',
  wanchai_cwb: '#8B5CF6',
  hki_east_biz: '#EF4444',
  hki_far_east: '#B45309',
  peak_south: '#D4AF37',
  south_island: '#84CC16',
  yau_tsim_mk: '#EC4899',
  tst_hunghom: '#F97316',
  west_kln: '#14B8A6',
  ssp_meifoo: '#A855F7',
  homantin_tkw: '#22D3EE',
  klntong_mke: '#3B82F6',
  kln_central: '#10B981',
  kwuntong_east: '#F43F5E',
  tko_north: '#C084FC',
  tko_saikung: '#2DD4BF',
  kwai_tsing: '#06B6D4',
  tsuen_wan: '#F43F5E',
  tuen_mun: '#D97706',
  yuen_long: '#84CC16',
  lantau: '#C084FC',
  shatin_core: '#F97316',
  shatin_east: '#2DD4BF',
  shekmun_cityone: '#EAB308',
  ma_on_shan: '#EC4899',
  taipo_north: '#8B5CF6',
};

export const COLOR_GROUP_NAMES: Record<PropertyColorGroup, string> = {
  central_core: '中環金融核心',
  hki_west: '港島西區',
  wanchai_cwb: '灣仔銅鑼灣',
  hki_east_biz: '港島東商區',
  hki_far_east: '筲箕灣柴灣',
  peak_south: '山頂南區豪宅',
  south_island: '南港島線',
  yau_tsim_mk: '油尖旺核心',
  tst_hunghom: '尖沙咀紅磡',
  west_kln: '西九龍高鐵區',
  ssp_meifoo: '深水埗美孚',
  homantin_tkw: '何文田土瓜灣',
  klntong_mke: '九龍塘旺角東',
  kln_central: '黃大仙鑽石山',
  kwuntong_east: '觀塘油塘',
  tko_north: '將軍澳康城',
  tko_saikung: '坑口清水灣',
  kwai_tsing: '葵涌青衣',
  tsuen_wan: '荃灣核心',
  tuen_mun: '屯門天水圍',
  yuen_long: '元朗錦上路',
  lantau: '大嶼山東涌',
  shatin_core: '大圍沙田',
  shatin_east: '沙田圍車公廟',
  shekmun_cityone: '第一城石門',
  ma_on_shan: '馬鞍山烏溪沙',
  taipo_north: '大埔北區',
};

export const PAWN_PRESETS: PawnPreset[] = [
  { id: 'crown', label: '皇冠', color: '#E5B84B', accent: '#FFF3C4' },
  { id: 'rook', label: '城堡', color: '#E11D48', accent: '#FFE4E6' },
  { id: 'knight', label: '駿馬', color: '#0EA5E9', accent: '#E0F2FE' },
  { id: 'bishop', label: '主教', color: '#10B981', accent: '#D1FAE5' },
];

export const STARTING_CASH = 15000;
export const WEEKLY_SALARY = 2000;
export const GO_SALARY = WEEKLY_SALARY;
export const JAIL_BAIL = 500;
export const TURN_DURATION_MS = 75000;
export const TARGET_BASE_REWARD = 1200;
export const TARGET_DAILY_ROLLOVER = 300;
export const TARGET_MAX_REWARD = 3000;
export const TARGET_STARS_TO_WIN = 5;
export const STAR_FIRST_SPAWN_DAY = 8; // W2·星期一 (Day 8)
export const STAR_RESPAWN_COOLDOWN_DAYS = 4;
export const TARGET_MIN_BFS_DISTANCE = 8;
export const STAR_MIN_PREV_DISTANCE = 8;
export const OBJECTIVE_SEPARATION_DISTANCE = 6;

export const HK_CARDS: HKCard[] = [
  {
    id: 'ch-1',
    deck: 'chance',
    title: '六合彩三獎',
    description: '中咗六合彩三獎，派彩 +$1,500',
    cashDelta: 1500,
  },
  {
    id: 'ch-2',
    deck: 'chance',
    title: '政府派消費券',
    description: '政府派發新一期消費券，進帳 +$500',
    cashDelta: 500,
  },
  {
    id: 'ch-4',
    deck: 'chance',
    title: '藍籌股派息',
    description: '匯控宣佈派發特別股息，收取 +$1,200',
    cashDelta: 1200,
  },
  {
    id: 'ch-5',
    deck: 'chance',
    title: '物業收租紅利',
    description: '每幅物業派發 $150（最低 $300，最高 $1,500）',
    customEffect: 'RENT_BONUS',
  },
  {
    id: 'ch-6',
    deck: 'chance',
    title: '樓盤轉售佣金',
    description: '每級已建洋房／酒店收取 $200（最低 $300，最高 $1,600）',
    customEffect: 'HOUSE_BONUS',
  },
  {
    id: 'ch-7',
    deck: 'chance',
    title: '全民派消費券',
    description: '全體玩家各得 $300，你再額外獲得 $500（共 +$800）',
    customEffect: 'VOUCHER_ALL',
  },
  {
    id: 'ch-8',
    deck: 'chance',
    title: '港鐵紅股派發',
    description: '獲贈 2 股 0066 港鐵公司（以現價計入成本）',
    customEffect: 'MTR_SHARES',
  },
  {
    id: 'ch-9',
    deck: 'chance',
    title: '藍籌重磅利好',
    description: '隨機一隻藍籌股（0005 / 0001 / 0066）即時急升 +8%',
    customEffect: 'BLUECHIP_UP',
  },
  {
    id: 'ch-10',
    deck: 'chance',
    title: '順風再擲一次',
    description: '鐵路暢通無阻，本回合即時獲得額外一次擲骰機會',
    customEffect: 'EXTRA_ROLL',
  },
  {
    id: 'ch-11',
    deck: 'chance',
    title: '覓地快線直達',
    description: '沿路線飛往最近的無主官地（全場售罄則改派 $500）',
    customEffect: 'JUMP_UNOWNED',
  },
  {
    id: 'fa-1',
    deck: 'fate',
    title: '紅Van過站',
    description: '搭小巴唔記得叫有落，補搭的士 -$200',
    cashDelta: -200,
  },
  {
    id: 'fa-2',
    deck: 'fate',
    title: '違例泊車牛肉乾',
    description: '銅鑼灣街頭泊車收到告票，繳交罰款 -$320',
    cashDelta: -320,
  },
  {
    id: 'fa-3',
    deck: 'fate',
    title: '八號風球打邊爐',
    description: '打風約朋友打邊爐買靚肥牛，花費 -$600',
    cashDelta: -600,
  },
  {
    id: 'fa-4',
    deck: 'fate',
    title: '茶餐廳飲奶茶中獎',
    description: '蘭芳園絲襪奶茶刮刮卡頭獎，獲得 +$800',
    cashDelta: 800,
  },
  {
    id: 'fa-5',
    deck: 'fate',
    title: '直達金鐘超級樞紐',
    description: '生意順利提前返抵金鐘起點樞紐',
    moveTo: 0,
  },
  {
    id: 'fa-6',
    deck: 'fate',
    title: '廉署請飲咖啡',
    description: '帳目有疑點，即刻前往赤柱監獄協助調查',
    goToJail: true,
  },
  {
    id: 'fa-7',
    deck: 'fate',
    title: '訊號故障延誤',
    description: '列車慢行，下一次擲骰上限鎖定為 1–3 點',
    customEffect: 'SLOW_NEXT_ROLL',
  },
  {
    id: 'fa-8',
    deck: 'fate',
    title: '十號風球懸掛',
    description: '全線港股即時急挫 -5%',
    customEffect: 'TYPHOON_ALL_DOWN',
  },
  {
    id: 'fa-9',
    deck: 'fate',
    title: '細價股斬倉潮',
    description: '8888 旺角細價股即時暴跌 -12%',
    customEffect: 'PENNY_DOWN',
  },
  {
    id: 'fa-10',
    deck: 'fate',
    title: '科技板塊回吐',
    description: '0700 騰訊控股即時回吐 -8%',
    customEffect: 'TECH_DOWN',
  },
  {
    id: 'fa-11',
    deck: 'fate',
    title: '樓宇強制驗窗',
    description: '每級洋房／酒店繳交 $200（最低 $200，最高 $2,000）',
    customEffect: 'WINDOW_INSPECT',
  },
  {
    id: 'fa-12',
    deck: 'fate',
    title: '屋苑漏水索償',
    description: '向每位其他在場玩家賠償 $200',
    customEffect: 'LEAK_PAY_ALL',
  },
  {
    id: 'fa-13',
    deck: 'fate',
    title: '補繳印花稅',
    description: '繳交現有現金 10%（最低 $300，最高 $1,500）',
    customEffect: 'STAMP_DUTY',
  },
  {
    id: 'fa-14',
    deck: 'fate',
    title: '善款接濟基層',
    description: '向全場現金最少的玩家捐贈 $400（若自己最少則免）',
    customEffect: 'CHARITY_LOWEST',
  },
  {
    id: 'fa-15',
    deck: 'fate',
    title: '意外執返八達通',
    description: '失而復得，意外取回 +$300',
    cashDelta: 300,
  },
];

export interface BuildEligibility {
  canBuild: boolean;
  reason?: string;
  ownedInGroup: number;
  totalInGroup: number;
  cost: number;
  nextLevelLabel: string;
}

export function getBuildEligibility(
  roomState: RoomState,
  playerId: string | null,
  tileId: number
): BuildEligibility {
  const tile = BOARD_TILES.find((t) => t.id === tileId);
  if (!tile || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost) {
    return {
      canBuild: false,
      reason: '此站不可加建',
      ownedInGroup: 0,
      totalInGroup: 0,
      cost: 0,
      nextLevelLabel: '加建洋房',
    };
  }

  const groupTiles = BOARD_TILES.filter((t) => t.colorGroup === tile.colorGroup);
  const totalInGroup = groupTiles.length;
  const prop = roomState.properties[tileId];
  const ownedInGroup = playerId
    ? groupTiles.filter((t) => roomState.properties[t.id]?.ownerId === playerId).length
    : 0;
  const cost = tile.houseCost;
  const nextLevelLabel = prop && prop.houses === 4 ? '升級五星酒店' : '加建洋房';

  if (!playerId || !prop || prop.ownerId !== playerId) {
    return { canBuild: false, reason: '非你持有之物業', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (prop.houses >= 5) {
    return { canBuild: false, reason: '已達最高級', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (roomState.phase === 'MARKET_SESSION') {
    return { canBuild: false, reason: '週一集體開市中', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (roomState.phase === 'AUCTION') {
    return { canBuild: false, reason: '拍賣進行中', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (roomState.phase === 'GAME_OVER') {
    return { canBuild: false, reason: '遊戲已結束', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  const active = roomState.players[roomState.currentTurnIndex];
  if (!active || active.id !== playerId) {
    return { canBuild: false, reason: '非你的回合', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (active.position !== tileId) {
    return { canBuild: false, reason: '需踩返此格先可加建', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (roomState.upgradedThisLanding) {
    return { canBuild: false, reason: '本次停留已加建過', ownedInGroup, totalInGroup, cost, nextLevelLabel };
  }
  if (active.cash < cost) {
    return {
      canBuild: false,
      reason: `現金不足（差 ${formatHKD(cost - active.cash)}）`,
      ownedInGroup,
      totalInGroup,
      cost,
      nextLevelLabel,
    };
  }

  return { canBuild: true, ownedInGroup, totalInGroup, cost, nextLevelLabel };
}

export function formatHKD(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.abs(amount).toLocaleString('en-US')}`;
}
