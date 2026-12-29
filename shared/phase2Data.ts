import { HorseDefinition, StockDefinition, StockState } from './types';

export const AUCTION_DURATION_MS = 10000;
export const STOCK_DIVIDEND_RATE = 0.05;
export const CASINO_STAKES = [200, 500, 1000, 2000] as const;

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
    headline: '科技板塊獲利回吐，0700 受壓',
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

export const HK_HORSES: HorseDefinition[] = [
  {
    id: 'golden-sixty',
    name: '金鎗六十',
    jockey: '何澤堯',
    multiplier: 2.0,
    probability: 0.45,
    color: '#C5A059',
  },
  {
    id: 'romantic-warrior',
    name: '浪漫勇士',
    jockey: '麥道朗',
    multiplier: 3.0,
    probability: 0.28,
    color: '#C0392B',
  },
  {
    id: 'beauty-generation',
    name: '美麗傳承',
    jockey: '潘頓',
    multiplier: 4.5,
    probability: 0.17,
    color: '#2E7D5B',
  },
  {
    id: 'dark-horse',
    name: '冷門黑馬',
    jockey: '布文',
    multiplier: 7.0,
    probability: 0.1,
    color: '#1F3A68',
  },
];

export function createInitialStocks(): Record<string, StockState> {
  const map: Record<string, StockState> = {};
  for (const def of HK_STOCKS) {
    // Seed 6 realistic prior points so sparkline looks authentic from Turn 1
    const hist: number[] = [];
    let p = def.initialPrice;
    for (let i = 0; i < 6; i++) {
      hist.push(p);
      const delta = Math.round(p * (Math.random() * 2 - 1) * def.volatility * 0.45);
      p = Math.max(def.minPrice, Math.min(def.maxPrice, p + delta));
    }
    const latest = hist[hist.length - 1];
    const prev = hist[hist.length - 2] ?? latest;
    map[def.code] = {
      code: def.code,
      name: def.name,
      sector: def.sector,
      sectorLabel: def.sectorLabel,
      price: latest,
      previousPrice: prev,
      history: hist,
    };
  }
  return map;
}
