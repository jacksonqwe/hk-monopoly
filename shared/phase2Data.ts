import { SpecialItemType, StockCandle, StockDefinition, StockState } from './types';

export const AUCTION_DURATION_MS = 15000;
export const MARKET_SESSION_DURATION_MS = 75000;
export const DEBT_DURATION_MS = 90000;
export const DAY_TRANSITION_PAUSE_MS = 1800;
export const CASH_BANNER_DURATION_MS = 1800;
export const MONDAY_PAYOUT_DISPLAY_MS = 7000;
export const WEEKLY_DIVIDEND_RATE = 0.03;
export const STOCK_DIVIDEND_RATE = WEEKLY_DIVIDEND_RATE;
export const STOCK_COLOR_SCHEME: 'US' | 'HK' = 'US'; // 'US': green up / red down; 'HK': red up / green down

export const DAY_NAMES_HK = ['', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'] as const;

export interface SpecialItemDefinition {
  type: SpecialItemType;
  name: string;
  shortLabel: string;
  description: string;
  baseBid: number;
  autoTrigger: boolean;
}

export const CHANCE_RARE_WEIGHTS: Record<SpecialItemType, number> = {
  INSIDER_TIP: 0.1, // 10%
  RENT_SHIELD: 0.07, // 7%
  FREE_BUILD: 0.07, // 7%
  TAX_WAIVER: 0.06, // 6%
}; // Total rare = 30%, standard 4 Chance cards = 70% (17.5% each)

export const SPECIAL_ITEMS: Record<SpecialItemType, SpecialItemDefinition> = {
  RENT_SHIELD: {
    type: 'RENT_SHIELD',
    name: '免租金牌',
    shortLabel: '免租',
    description: '抵達他人地皮時可選擇使用，豁免一次全額租金（不自動消耗）',
    baseBid: 800,
    autoTrigger: false,
  },
  FREE_BUILD: {
    type: 'FREE_BUILD',
    name: '免費加建券',
    shortLabel: '加建',
    description: '踩返自己物業時可選擇使用，免費升級一級洋房或酒店（不自動消耗）',
    baseBid: 1000,
    autoTrigger: false,
  },
  TAX_WAIVER: {
    type: 'TAX_WAIVER',
    name: '差餉豁免書',
    shortLabel: '免稅',
    description: '抵達薪俸稅或差餉格時可選擇使用，豁免一次 $1,000 稅項（不自動消耗）',
    baseBid: 600,
    autoTrigger: false,
  },
  INSIDER_TIP: {
    type: 'INSIDER_TIP',
    name: '內幕貼士',
    shortLabel: '貼士',
    description: '預先獲悉下個港股交易日必然大升的焦點股票',
    baseBid: 700,
    autoTrigger: false,
  },
};

export interface DayScheduleInfo {
  dayLabel: string;
  eventPill: string;
  isStockOpen: boolean; // Mon-Fri daily price ticks
  isMondayMarketDay: boolean; // Monday collective trading session
  isAuctionDay: boolean;
}

export function getDayScheduleInfo(dayOfWeek: number): DayScheduleInfo {
  const dayLabel = DAY_NAMES_HK[dayOfWeek] ?? '星期一';
  const isStockOpen = dayOfWeek >= 1 && dayOfWeek <= 5;
  const isMondayMarketDay = dayOfWeek === 1;
  const isAuctionDay = dayOfWeek === 6;

  let eventPill = '港股開市中';
  if (dayOfWeek === 1) eventPill = '週一集體開市';
  else if (dayOfWeek === 6) eventPill = '週六拍賣日';
  else if (dayOfWeek === 7) eventPill = '週末休市';

  return {
    dayLabel,
    eventPill,
    isStockOpen,
    isMondayMarketDay,
    isAuctionDay,
  };
}

export function getNextTradingDayTarget(
  dayNumber: number,
  dayOfWeek: number
): { targetDay: number; targetWeek: number; targetDayOfWeek: number; label: string } {
  // Mon(1)->Tue(+1), Tue(2)->Wed(+1), Wed(3)->Thu(+1), Thu(4)->Fri(+1), Fri(5)->Mon(+3), Sat(6)->Mon(+2), Sun(7)->Mon(+1)
  const delta = dayOfWeek >= 1 && dayOfWeek <= 4 ? 1 : dayOfWeek === 5 ? 3 : dayOfWeek === 6 ? 2 : 1;
  const targetDay = dayNumber + delta;
  const targetWeek = Math.floor((targetDay - 1) / 7) + 1;
  const targetDayOfWeek = ((targetDay - 1) % 7) + 1;
  const label = `第 ${targetWeek} 週 · ${DAY_NAMES_HK[targetDayOfWeek] ?? '星期一'}`;
  return { targetDay, targetWeek, targetDayOfWeek, label };
}

export const HK_STOCKS: StockDefinition[] = [
  {
    code: '0005',
    name: '匯豐銀行',
    sector: 'bank',
    sectorLabel: '藍籌金融',
    initialPrice: 68,
    minPrice: 30,
    maxPrice: 140,
    volatility: 0.06,
  },
  {
    code: '0001',
    name: '長和實業',
    sector: 'conglomerate',
    sectorLabel: '綜合企業',
    initialPrice: 52,
    minPrice: 22,
    maxPrice: 120,
    volatility: 0.1,
  },
  {
    code: '0066',
    name: '港鐵公司',
    sector: 'utility',
    sectorLabel: '防守公用',
    initialPrice: 34,
    minPrice: 18,
    maxPrice: 68,
    volatility: 0.04,
  },
  {
    code: '0700',
    name: '騰訊控股',
    sector: 'tech',
    sectorLabel: '科技增長',
    initialPrice: 360,
    minPrice: 150,
    maxPrice: 780,
    volatility: 0.14,
  },
  {
    code: '1810',
    name: '小米集團',
    sector: 'tech',
    sectorLabel: '智能科技',
    initialPrice: 42,
    minPrice: 16,
    maxPrice: 110,
    volatility: 0.16,
  },
  {
    code: '8888',
    name: '旺角細價股',
    sector: 'penny',
    sectorLabel: '投機細價',
    initialPrice: 15,
    minPrice: 4,
    maxPrice: 65,
    volatility: 0.28,
  },
];

export const MARKET_NEWS_POOL: {
  headline: string;
  affectedSector: StockDefinition['sector'] | 'all';
  bias: number;
}[] = [
  {
    headline: '美國宣佈減息，藍籌金融股造好',
    affectedSector: 'bank',
    bias: 0.12,
  },
  {
    headline: '科技股獲利回吐，0700 / 1810 受壓',
    affectedSector: 'tech',
    bias: -0.14,
  },
  {
    headline: '內地批出新遊戲版號，科技股急彈',
    affectedSector: 'tech',
    bias: 0.16,
  },
  {
    headline: '港鐵加價方案獲批，公用股穩步上揚',
    affectedSector: 'utility',
    bias: 0.09,
  },
  {
    headline: '長和系傳出重組大計，股價受資金追捧',
    affectedSector: 'conglomerate',
    bias: 0.13,
  },
  {
    headline: '證監會點名細價股股權高度集中，8888 急瀉',
    affectedSector: 'penny',
    bias: -0.24,
  },
  {
    headline: '北水大舉湧入港股，恒指全線向好',
    affectedSector: 'all',
    bias: 0.08,
  },
  {
    headline: '外圍息口走高，港股大市普遍受壓',
    affectedSector: 'all',
    bias: -0.07,
  },
];

export function getStockDayChange(stock: StockState): {
  prevClose: number;
  diff: number;
  pct: number;
  isUp: boolean;
  direction: 'up' | 'down' | 'flat';
} {
  const candles = stock.candles ?? [];
  const prevClose =
    candles.length >= 2 ? candles[candles.length - 2].close : stock.previousPrice;
  const diff = stock.price - prevClose;
  const pct = prevClose > 0 ? (diff / prevClose) * 100 : 0;
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
  return { prevClose, diff, pct, isUp: diff >= 0, direction };
}

// Alias kept for existing callers — strictly computes day-over-day change vs prevClose
export function getStockPeriodChange(stock: StockState): {
  diff: number;
  pct: number;
  isUp: boolean;
} {
  const { diff, pct, isUp } = getStockDayChange(stock);
  return { diff, pct, isUp };
}

export function buildCandle(
  def: StockDefinition,
  prevClose: number,
  nextClose: number,
  dayNumber: number,
  weekNumber: number,
  dayOfWeek: number
): StockCandle {
  // Open near previous close with tiny realistic gap
  const gapRange = Math.max(1, Math.round(prevClose * def.volatility * 0.18));
  const rawOpen = prevClose + Math.round((Math.random() * 2 - 1) * gapRange);
  const open = Math.max(def.minPrice, Math.min(def.maxPrice, rawOpen));
  const close = Math.max(def.minPrice, Math.min(def.maxPrice, nextClose));
  const bodyHigh = Math.max(open, close);
  const bodyLow = Math.min(open, close);
  const wickRange = Math.max(1, Math.round(close * def.volatility * 0.35));
  const high = Math.min(def.maxPrice, bodyHigh + Math.round(Math.random() * wickRange));
  const low = Math.max(def.minPrice, bodyLow - Math.round(Math.random() * wickRange));
  const volume = Math.round(400 + Math.random() * 1800 + Math.abs(close - open) * 90);

  return {
    dayNumber,
    weekNumber,
    dayOfWeek,
    open,
    high,
    low,
    close,
    volume,
  };
}

export function createInitialStocks(): Record<string, StockState> {
  const map: Record<string, StockState> = {};
  // Seed 14 clean historical trading-day candles ending on Week 1 Monday (dayNumber = 1)
  const seedTradingSlots: { dayNumber: number; weekNumber: number; dayOfWeek: number }[] = [];
  let cursorDay = 1;
  while (seedTradingSlots.length < 14) {
    const dow = (((cursorDay - 1) % 7) + 7) % 7 + 1;
    if (dow >= 1 && dow <= 5) {
      const wk = Math.floor((cursorDay - 1) / 7) + 1;
      seedTradingSlots.unshift({ dayNumber: cursorDay, weekNumber: wk, dayOfWeek: dow });
    }
    cursorDay -= 1;
  }

  for (const def of HK_STOCKS) {
    const candles: StockCandle[] = [];
    let prevClose = def.initialPrice;

    for (let i = 0; i < seedTradingSlots.length; i++) {
      const slot = seedTradingSlots[i];
      let delta = Math.round(prevClose * (Math.random() * 2 - 1) * def.volatility * 0.65);
      if (delta === 0) delta = Math.random() < 0.5 ? 1 : -1;
      const meanPull = Math.round(((def.initialPrice - prevClose) / def.initialPrice) * prevClose * 0.12);
      let nextClose = Math.max(def.minPrice, Math.min(def.maxPrice, prevClose + delta + meanPull));
      if (i === seedTradingSlots.length - 1 && nextClose === prevClose) {
        nextClose = nextClose < def.maxPrice ? nextClose + 1 : nextClose - 1;
      }
      const candle = buildCandle(def, prevClose, nextClose, slot.dayNumber, slot.weekNumber, slot.dayOfWeek);
      candles.push(candle);
      prevClose = candle.close;
    }

    const latest = candles[candles.length - 1];
    const prev = candles[candles.length - 2] ?? latest;
    map[def.code] = {
      code: def.code,
      name: def.name,
      sector: def.sector,
      sectorLabel: def.sectorLabel,
      price: latest.close,
      previousPrice: prev.close,
      history: candles.map((c) => c.close),
      candles,
    };
  }
  return map;
}

// =========================================================================
// Antique Blind-Appraisal Auction (古董拍賣)
// =========================================================================
import type { AntiqueClue, AntiqueLotDefinition, AntiqueTier } from './types.js';

export const ANTIQUE_LOTS: AntiqueLotDefinition[] = [
  {
    id: 'blue_white_vase',
    name: '青花纏枝蓮瓷瓶',
    eraLabel: '明清瓷器',
    iconKey: 'vase',
    baseEstimateMin: 1200,
    baseEstimateMax: 2400,
    startingBid: 500,
    description: '釉色清透、蓮紋流暢，據稱出自維港舊家珍藏。',
  },
  {
    id: 'white_jade_cup',
    name: '白玉羊首雕杯',
    eraLabel: '清代玉器',
    iconKey: 'jade_cup',
    baseEstimateMin: 1400,
    baseEstimateMax: 2600,
    startingBid: 550,
    description: '和田白玉溫潤細膩，羊首雕工栩栩如生。',
  },
  {
    id: 'imperial_jade_pendant',
    name: '老坑翡翠觀音墜',
    eraLabel: '珍稀翡翠',
    iconKey: 'jade_pendant',
    baseEstimateMin: 1600,
    baseEstimateMax: 3200,
    startingBid: 650,
    description: '水頭足、種質老，港島古玩界難得一見的擺件級掛墜。',
  },
  {
    id: 'zisha_teapot',
    name: '名家紫砂方壺',
    eraLabel: '民國茶器',
    iconKey: 'teapot',
    baseEstimateMin: 1000,
    baseEstimateMax: 2000,
    startingBid: 400,
    description: '泥料古樸、線條俐落，茶湯浸潤多年更顯光澤。',
  },
  {
    id: 'celadon_bowl',
    name: '粉青釉菊瓣茶盞',
    eraLabel: '宋韻青瓷',
    iconKey: 'celadon_bowl',
    baseEstimateMin: 1300,
    baseEstimateMax: 2500,
    startingBid: 500,
    description: '釉面如凝脂開片，瓣形規整，極具雅玩收藏價值。',
  },
  {
    id: 'lingnan_scroll',
    name: '嶺南派山水手卷',
    eraLabel: '近代書畫',
    iconKey: 'scroll',
    baseEstimateMin: 1100,
    baseEstimateMax: 2200,
    startingBid: 450,
    description: '筆墨靈動，描繪香港煙雨山色，附舊式錦盒。',
  },
  {
    id: 'gold_pocket_watch',
    name: '西洋金殼古董懷錶',
    eraLabel: '十九世紀鐘錶',
    iconKey: 'pocket_watch',
    baseEstimateMin: 1500,
    baseEstimateMax: 2800,
    startingBid: 600,
    description: '18K 金雕花錶殼，機芯刻有日內瓦老工坊印記。',
  },
  {
    id: 'gilt_bronze_censer',
    name: '鎏金銅瑞獸香爐',
    eraLabel: '宮廷銅器',
    iconKey: 'censer',
    baseEstimateMin: 1600,
    baseEstimateMax: 3000,
    startingBid: 650,
    description: '銅質厚重，鎏金斑駁古雅，瑞獸耳部鑄造精細。',
  },
];

export const ANTIQUE_CLUES: AntiqueClue[] = [
  // Positive-leaning clues (subtly boost GENUINE / TREASURE)
  { id: 'clue_hollywood_road', text: '老字號舊藏', sentiment: 'positive' },
  { id: 'clue_clear_mark', text: '款識清晰', sentiment: 'positive' },
  { id: 'clue_exhibition_catalog', text: '附舊展圖錄', sentiment: 'positive' },
  { id: 'clue_museum_label', text: '留火漆標籤', sentiment: 'positive' },
  // Neutral clues
  { id: 'clue_estate_sale', text: '遺產清點', sentiment: 'neutral' },
  { id: 'clue_wood_box', text: '附紅木盒', sentiment: 'neutral' },
  { id: 'clue_no_paperwork', text: '無保證書', sentiment: 'neutral' },
  // Risky-leaning clues (subtly boost FAKE / COMMON)
  { id: 'clue_recent_polish', text: '近期翻新', sentiment: 'risky' },
  { id: 'clue_minor_repair', text: '口沿微補', sentiment: 'risky' },
  { id: 'clue_blurry_mark', text: '底款微糊', sentiment: 'risky' },
  { id: 'clue_market_rumor', text: '斷代分歧', sentiment: 'risky' },
];

export interface AntiqueTierConfig {
  tier: AntiqueTier;
  label: string;
  baseWeight: number;
  minMultiplier: number; // relative to baseEstimateMin..Max midpoint
  maxMultiplier: number;
}

export const ANTIQUE_TIER_CONFIG: Record<AntiqueTier, AntiqueTierConfig> = {
  FAKE: {
    tier: 'FAKE',
    label: '贗品',
    baseWeight: 22,
    minMultiplier: 0.15,
    maxMultiplier: 0.35,
  },
  COMMON: {
    tier: 'COMMON',
    label: '普通',
    baseWeight: 38,
    minMultiplier: 0.55,
    maxMultiplier: 0.85,
  },
  GENUINE: {
    tier: 'GENUINE',
    label: '真品',
    baseWeight: 28,
    minMultiplier: 1.0,
    maxMultiplier: 1.4,
  },
  TREASURE: {
    tier: 'TREASURE',
    label: '國寶',
    baseWeight: 12,
    minMultiplier: 1.65,
    maxMultiplier: 2.35,
  },
};

export const ANTIQUE_TIER_LABELS: Record<AntiqueTier, string> = {
  FAKE: '贗品',
  COMMON: '普通',
  GENUINE: '真品',
  TREASURE: '國寶',
};

export const ANTIQUE_APPRAISER_NOTES: Record<AntiqueTier, string[]> = {
  FAKE: [
    '近代仿製，僅供擺設。',
    '款識不符，屬高仿品。',
  ],
  COMMON: [
    '確為舊物，品相普通。',
    '常見坊間品，估值略低。',
  ],
  GENUINE: [
    '開門真品，品相上乘！',
    '特徵吻合，精品真跡！',
  ],
  TREASURE: [
    '傳世重器，身價暴漲！',
    '世紀大漏，罕見國寶！',
  ],
};
