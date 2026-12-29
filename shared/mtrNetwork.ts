import { BoardTileData, MapZone, MTRLineCode, PropertyColorGroup, TileType } from './types';

export const HK_MAP_VIEWBOX = {
  width: 2800,
  height: 1800,
} as const;

export const START_TILE_ID = 0; // 金鐘 (Admiralty Super-Interchange)
export const JAIL_TILE_ID = 101; // 赤柱監獄 (Stanley Prison)
export const SALARY_STEP_MILESTONE = 20;

export interface MTRLineDefinition {
  code: MTRLineCode;
  label: string;
  color: string;
  secondaryColor?: string;
  style: 'solid' | 'double' | 'dashed';
}

export const MTR_LINE_META: Record<MTRLineCode, MTRLineDefinition> = {
  TWL: { code: 'TWL', label: '荃灣線', color: '#E2231A', style: 'solid' },
  ISL: { code: 'ISL', label: '港島線', color: '#007DC5', style: 'solid' },
  KTL: { code: 'KTL', label: '觀塘線', color: '#00AB4E', style: 'solid' },
  EAL: { code: 'EAL', label: '東鐵線', color: '#53B7E8', style: 'solid' },
  TML: { code: 'TML', label: '屯馬線', color: '#9A3B26', style: 'solid' },
  TCL: { code: 'TCL', label: '東涌線', color: '#F7943E', style: 'solid' },
  AEL: { code: 'AEL', label: '機場快綫', color: '#00888A', style: 'solid' },
  DRL: { code: 'DRL', label: '迪士尼線', color: '#F173AC', style: 'solid' },
  TKL: { code: 'TKL', label: '將軍澳線', color: '#7D499D', style: 'solid' },
  SIL: { code: 'SIL', label: '南港島線', color: '#BAC429', style: 'solid' },
  PEAK: { code: 'PEAK', label: '山頂纜車', color: '#C0392B', secondaryColor: '#FCEBB6', style: 'double' },
  SOUTH: { code: 'SOUTH', label: '港島南區', color: '#D4AF37', style: 'dashed' },
  SAIKUNG: { code: 'SAIKUNG', label: '西貢清水灣', color: '#34D399', style: 'dashed' },
  LINK: { code: 'LINK', label: '跨區接駁／隧道／渡輪', color: '#38BDF8', style: 'dashed' },
  WALK: { code: 'WALK', label: '行人轉乘', color: '#FCEBB6', style: 'dashed' },
};

interface RawStation {
  id: number;
  name: string;
  en: string;
  zone: MapZone;
  x: number;
  y: number;
  labelSide?: 'top' | 'bottom' | 'left' | 'right';
  type?: TileType;
  group?: PropertyColorGroup;
  price?: number;
  taxAmount?: number;
  isExpressHub?: boolean;
}

export const RESALE_RATIO = 0.5;
export const FULL_GROUP_RENT_MULTIPLIER = 1.5;
export const PASSING_TOLL_RATIO = 0.25;

export function getPropertyRent(
  tile: Pick<BoardTileData, 'rents'> | undefined,
  houses: number,
  hasMonopoly: boolean = false
): number {
  if (!tile?.rents) return 0;
  const level = Math.min(Math.max(houses, 0), 5);
  const base = tile.rents[level];
  if (!hasMonopoly) return base;
  return Math.round((base * FULL_GROUP_RENT_MULTIPLIER) / 10) * 10;
}

export function getFullGroupBaseRent(tile: Pick<BoardTileData, 'rents'> | undefined): number {
  return getPropertyRent(tile, 0, true);
}

export function getPassingTollAmount(
  tile: Pick<BoardTileData, 'rents'> | undefined,
  houses: number,
  hasMonopoly: boolean = false
): number {
  if (!tile?.rents || houses < 1) return 0;
  const rent = getPropertyRent(tile, houses, hasMonopoly);
  return Math.max(10, Math.round((rent * PASSING_TOLL_RATIO) / 10) * 10);
}

export function getWeeklyPropertyIncome(
  tile: Pick<BoardTileData, 'price' | 'zone' | 'neighbors' | 'id'> | undefined,
  houses: number
): number {
  if (!tile?.price) return 0;
  const rate = isRemoteStation(tile) ? 0.12 : 0.08;
  return Math.round((tile.price * rate) / 10) * 10 + Math.max(0, houses) * 50;
}

export function getPropertyResaleValue(
  tile: Pick<BoardTileData, 'price' | 'houseCost' | 'resaleValue'> | undefined,
  houses: number = 0
): number {
  if (!tile) return 0;
  const landResale =
    tile.resaleValue ?? Math.round(((tile.price ?? 0) * RESALE_RATIO) / 10) * 10;
  const housesRefund =
    Math.max(0, houses) * Math.round(((tile.houseCost ?? 500) * RESALE_RATIO) / 10) * 10;
  return landResale + housesRefund;
}

export function isRemoteStation(tile: Pick<BoardTileData, 'zone' | 'neighbors' | 'id'>): boolean {
  if (tile.zone === 'NTE' || tile.zone === 'NTW' || tile.zone === 'LANTAU') return true;
  if (tile.neighbors.length <= 1) return true;
  // Outer HKI far-east & southside stations (杏花邨 16, 柴灣 17, 海怡半島 96, 太平山頂 98, 淺水灣 100)
  return tile.id === 16 || tile.id === 17 || tile.id === 96 || tile.id === 98 || tile.id === 100;
}

function rebalancePrice(rawPrice: number, remote: boolean): number {
  const clampNorm = Math.max(0, Math.min(1, (rawPrice - 1000) / 3000));
  if (remote) {
    // Remote / outer branches & termini: $600–$1,000
    return Math.round((600 + clampNorm * 400) / 50) * 50;
  }
  if (rawPrice < 2600) {
    // Mid-urban: $1,000–$1,500
    const midNorm = Math.max(0, Math.min(1, (rawPrice - 1200) / 1400));
    return Math.round((1000 + midNorm * 500) / 50) * 50;
  }
  // Core urban: $1,400–$2,200
  const coreNorm = Math.max(0, Math.min(1, (rawPrice - 2600) / 1400));
  return Math.round((1400 + coreNorm * 800) / 50) * 50;
}

function makeRents(price: number, remote: boolean, rawPrice: number): [number, number, number, number, number, number] {
  // Higher rent-to-price yield in remote zones (26%–30%), mid-urban (21%–24%), core urban (18%–22%)
  const ratio = remote ? 0.28 : rawPrice < 2600 ? 0.22 : 0.2;
  const base = Math.max(150, Math.round((price * ratio) / 10) * 10);
  return [
    base,
    Math.round((base * 2.2) / 10) * 10,
    Math.round((base * 4.0) / 10) * 10,
    Math.round((base * 6.5) / 10) * 10,
    Math.round((base * 9.5) / 10) * 10,
    Math.round((base * 13.0) / 10) * 10,
  ];
}

function makeHouseCost(price: number, remote: boolean): number {
  const ratio = remote ? 0.36 : 0.42;
  return Math.max(250, Math.round((price * ratio) / 50) * 50);
}

/**
 * 104 unique Hong Kong stations:
 * 97 Heavy-Rail MTR stations (excluding Light Rail & 馬場) + 7 iconic HK landmark spurs.
 * Schematic coordinates span a crisp 2800 x 1800 viewBox echoing real HK geography.
 */
const RAW_STATIONS: RawStation[] = [
  // === Core Super-Hubs ===
  { id: 0, name: '金鐘', en: 'Admiralty', zone: 'HKI', x: 1220, y: 1270, labelSide: 'top', type: 'go', isExpressHub: true },
  { id: 1, name: '中環', en: 'Central', zone: 'HKI', x: 1090, y: 1270, labelSide: 'bottom', group: 'central_core', price: 3800 },
  { id: 2, name: '香港', en: 'Hong Kong', zone: 'HKI', x: 1040, y: 1185, labelSide: 'left', group: 'central_core', price: 3600 },

  // === 港島線 (ISL) ===
  { id: 3, name: '堅尼地城', en: 'Kennedy Town', zone: 'HKI', x: 560, y: 1270, labelSide: 'bottom', group: 'hki_west', price: 1400 },
  { id: 4, name: '香港大學', en: 'HKU · 休憩補給站', zone: 'HKI', x: 690, y: 1270, labelSide: 'bottom', type: 'supply_choice' },
  { id: 5, name: '西營盤', en: 'Sai Ying Pun', zone: 'HKI', x: 820, y: 1270, labelSide: 'bottom', group: 'hki_west', price: 1800 },
  { id: 6, name: '上環', en: 'Sheung Wan · 股息快閃站', zone: 'HKI', x: 955, y: 1270, labelSide: 'bottom', type: 'dividend_boost' },
  { id: 7, name: '灣仔', en: 'Wan Chai', zone: 'HKI', x: 1365, y: 1270, labelSide: 'bottom', group: 'wanchai_cwb', price: 2800 },
  { id: 8, name: '銅鑼灣', en: 'Causeway Bay', zone: 'HKI', x: 1495, y: 1270, labelSide: 'bottom', group: 'wanchai_cwb', price: 3200 },
  { id: 9, name: '天后', en: 'Tin Hau · Victoria Park', zone: 'HKI', x: 1620, y: 1270, labelSide: 'top', type: 'freeParking' },
  { id: 10, name: '炮台山', en: 'Fortress Hill · Chance', zone: 'HKI', x: 1740, y: 1270, labelSide: 'bottom', type: 'chance' },
  { id: 11, name: '北角', en: 'North Point', zone: 'HKI', x: 1865, y: 1270, labelSide: 'top', group: 'hki_east_biz', price: 2400 },
  { id: 12, name: '鰂魚涌', en: 'Quarry Bay', zone: 'HKI', x: 1995, y: 1270, labelSide: 'bottom', group: 'hki_east_biz', price: 2400 },
  { id: 13, name: '太古', en: 'Tai Koo', zone: 'HKI', x: 2120, y: 1270, labelSide: 'top', group: 'hki_east_biz', price: 2600 },
  { id: 14, name: '西灣河', en: 'Sai Wan Ho', zone: 'HKI', x: 2245, y: 1270, labelSide: 'bottom', group: 'hki_far_east', price: 1600 },
  { id: 15, name: '筲箕灣', en: 'Shau Kei Wan · Fate', zone: 'HKI', x: 2370, y: 1270, labelSide: 'top', type: 'fate' },
  { id: 16, name: '杏花邨', en: 'Heng Fa Chuen', zone: 'HKI', x: 2490, y: 1320, labelSide: 'right', group: 'hki_far_east', price: 1400 },
  { id: 17, name: '柴灣', en: 'Chai Wan', zone: 'HKI', x: 2560, y: 1410, labelSide: 'right', group: 'hki_far_east', price: 1000 },

  // === 荃灣線 (TWL) ===
  { id: 18, name: '尖沙咀', en: 'Tsim Sha Tsui', zone: 'KLN', x: 1220, y: 980, labelSide: 'left', group: 'tst_hunghom', price: 3000 },
  { id: 19, name: '佐敦', en: 'Jordan', zone: 'KLN', x: 1220, y: 895, labelSide: 'left', group: 'yau_tsim_mk', price: 2000 },
  { id: 20, name: '油麻地', en: 'Yau Ma Tei', zone: 'KLN', x: 1220, y: 810, labelSide: 'left', group: 'yau_tsim_mk', price: 2000 },
  { id: 21, name: '旺角', en: 'Mong Kok', zone: 'KLN', x: 1220, y: 725, labelSide: 'left', group: 'yau_tsim_mk', price: 2400 },
  { id: 22, name: '太子', en: 'Prince Edward', zone: 'KLN', x: 1220, y: 640, labelSide: 'left', group: 'yau_tsim_mk', price: 2000 },
  { id: 23, name: '深水埗', en: 'Sham Shui Po', zone: 'KLN', x: 1120, y: 600, labelSide: 'top', group: 'ssp_meifoo', price: 1200 },
  { id: 24, name: '長沙灣', en: 'Cheung Sha Wan · 薪俸稅', zone: 'KLN', x: 1015, y: 600, labelSide: 'top', type: 'tax', taxAmount: 1000 },
  { id: 25, name: '荔枝角', en: 'Lai Chi Kok', zone: 'KLN', x: 910, y: 600, labelSide: 'top', group: 'ssp_meifoo', price: 1400 },
  { id: 26, name: '美孚', en: 'Mei Foo', zone: 'KLN', x: 800, y: 600, labelSide: 'top', group: 'ssp_meifoo', price: 1800 },
  { id: 27, name: '荔景', en: 'Lai King', zone: 'NTW', x: 700, y: 690, labelSide: 'right', group: 'kwai_tsing', price: 1600 },
  { id: 28, name: '葵芳', en: 'Kwai Fong', zone: 'NTW', x: 700, y: 585, labelSide: 'left', group: 'kwai_tsing', price: 1400 },
  { id: 29, name: '葵興', en: 'Kwai Hing · 休憩補給站', zone: 'NTW', x: 700, y: 500, labelSide: 'left', type: 'supply_choice' },
  { id: 30, name: '大窩口', en: 'Tai Wo Hau', zone: 'NTW', x: 630, y: 425, labelSide: 'bottom', group: 'tsuen_wan', price: 1200 },
  { id: 31, name: '荃灣', en: 'Tsuen Wan', zone: 'NTW', x: 525, y: 425, labelSide: 'top', group: 'tsuen_wan', price: 2000 },

  // === 觀塘線 (KTL) ===
  { id: 32, name: '黃埔', en: 'Whampoa', zone: 'KLN', x: 1525, y: 955, labelSide: 'right', group: 'tst_hunghom', price: 2200 },
  { id: 33, name: '何文田', en: 'Ho Man Tin', zone: 'KLN', x: 1410, y: 850, labelSide: 'top', group: 'homantin_tkw', price: 2800 },
  { id: 34, name: '石硤尾', en: 'Shek Kip Mei', zone: 'KLN', x: 1320, y: 605, labelSide: 'top', group: 'klntong_mke', price: 1400 },
  { id: 35, name: '九龍塘', en: 'Kowloon Tong', zone: 'KLN', x: 1455, y: 605, labelSide: 'top', group: 'klntong_mke', price: 3200 },
  { id: 36, name: '樂富', en: 'Lok Fu', zone: 'KLN', x: 1585, y: 605, labelSide: 'top', group: 'kln_central', price: 1600 },
  { id: 37, name: '黃大仙', en: 'Wong Tai Sin · Chance', zone: 'KLN', x: 1705, y: 605, labelSide: 'top', type: 'chance' },
  { id: 38, name: '鑽石山', en: 'Diamond Hill', zone: 'KLN', x: 1835, y: 605, labelSide: 'top', group: 'kln_central', price: 2000 },
  { id: 39, name: '彩虹', en: 'Choi Hung', zone: 'KLN', x: 1965, y: 650, labelSide: 'top', group: 'kln_central', price: 1800 },
  { id: 40, name: '九龍灣', en: 'Kowloon Bay · CLP', zone: 'KLN', x: 2015, y: 745, labelSide: 'right', type: 'utility', price: 1800 },
  { id: 41, name: '牛頭角', en: 'Ngau Tau Kok', zone: 'KLN', x: 2015, y: 830, labelSide: 'right', group: 'kwuntong_east', price: 1600 },
  { id: 42, name: '觀塘', en: 'Kwun Tong · 迷你拍賣站', zone: 'KLN', x: 2015, y: 915, labelSide: 'right', type: 'mini_auction' },
  { id: 43, name: '藍田', en: 'Lam Tin', zone: 'KLN', x: 2075, y: 990, labelSide: 'right', group: 'kwuntong_east', price: 1600 },
  { id: 44, name: '油塘', en: 'Yau Tong', zone: 'KLN', x: 2150, y: 1065, labelSide: 'left', group: 'kwuntong_east', price: 1800 },
  { id: 45, name: '調景嶺', en: 'Tiu Keng Leng', zone: 'NTE', x: 2295, y: 1065, labelSide: 'bottom', group: 'tko_north', price: 2000 },

  // === 東鐵線 (EAL — NO 馬場) ===
  { id: 46, name: '會展', en: 'Exhibition Centre · 差餉', zone: 'HKI', x: 1345, y: 1185, labelSide: 'right', type: 'tax', taxAmount: 1000 },
  { id: 47, name: '紅磡', en: 'Hung Hom', zone: 'KLN', x: 1455, y: 990, labelSide: 'top', group: 'tst_hunghom', price: 2400, isExpressHub: true },
  { id: 48, name: '旺角東', en: 'Mong Kok East', zone: 'KLN', x: 1455, y: 725, labelSide: 'right', group: 'klntong_mke', price: 2200 },
  { id: 49, name: '大圍', en: 'Tai Wai', zone: 'NTE', x: 1615, y: 485, labelSide: 'left', group: 'shatin_core', price: 2200 },
  { id: 50, name: '沙田', en: 'Sha Tin', zone: 'NTE', x: 1615, y: 395, labelSide: 'left', group: 'shatin_core', price: 2400 },
  { id: 51, name: '火炭', en: 'Fo Tan · Water', zone: 'NTE', x: 1615, y: 315, labelSide: 'left', type: 'utility', price: 1600 },
  { id: 52, name: '大學', en: 'University', zone: 'NTE', x: 1615, y: 235, labelSide: 'left', group: 'shatin_core', price: 1800 },
  { id: 53, name: '大埔墟', en: 'Tai Po Market · 迷你拍賣站', zone: 'NTE', x: 1525, y: 170, labelSide: 'left', type: 'mini_auction' },
  { id: 54, name: '太和', en: 'Tai Wo · Fate', zone: 'NTE', x: 1425, y: 120, labelSide: 'top', type: 'fate' },
  { id: 55, name: '粉嶺', en: 'Fanling', zone: 'NTE', x: 1300, y: 120, labelSide: 'top', group: 'taipo_north', price: 1200 },
  { id: 56, name: '上水', en: 'Sheung Shui', zone: 'NTE', x: 1175, y: 120, labelSide: 'bottom', group: 'taipo_north', price: 1400 },
  { id: 57, name: '羅湖', en: 'Lo Wu', zone: 'NTE', x: 1050, y: 72, labelSide: 'left', group: 'taipo_north', price: 1200 },
  { id: 58, name: '落馬洲', en: 'Lok Ma Chau', zone: 'NTE', x: 1050, y: 172, labelSide: 'left', group: 'taipo_north', price: 1200 },

  // === 屯馬線 (TML) ===
  { id: 59, name: '屯門', en: 'Tuen Mun', zone: 'NTW', x: 160, y: 455, labelSide: 'left', group: 'tuen_mun', price: 1000 },
  { id: 60, name: '兆康', en: 'Siu Hong · Chance', zone: 'NTW', x: 160, y: 350, labelSide: 'left', type: 'chance' },
  { id: 61, name: '天水圍', en: 'Tin Shui Wai', zone: 'NTW', x: 245, y: 240, labelSide: 'top', group: 'tuen_mun', price: 1000 },
  { id: 62, name: '朗屏', en: 'Long Ping', zone: 'NTW', x: 375, y: 240, labelSide: 'top', group: 'tuen_mun', price: 1200 },
  { id: 63, name: '元朗', en: 'Yuen Long', zone: 'NTW', x: 505, y: 240, labelSide: 'top', group: 'yuen_long', price: 1400 },
  { id: 64, name: '錦上路', en: 'Kam Sheung Road', zone: 'NTW', x: 640, y: 295, labelSide: 'top', group: 'yuen_long', price: 1400 },
  { id: 65, name: '荃灣西', en: 'Tsuen Wan West', zone: 'NTW', x: 755, y: 450, labelSide: 'right', group: 'tsuen_wan', price: 2200 },
  { id: 66, name: '南昌', en: 'Nam Cheong', zone: 'KLN', x: 870, y: 745, labelSide: 'left', group: 'west_kln', price: 2200 },
  { id: 67, name: '柯士甸', en: 'Austin', zone: 'KLN', x: 1095, y: 945, labelSide: 'top', group: 'west_kln', price: 2800 },
  { id: 68, name: '尖東', en: 'East Tsim Sha Tsui', zone: 'KLN', x: 1320, y: 1015, labelSide: 'bottom', group: 'tst_hunghom', price: 2800, isExpressHub: true },
  { id: 69, name: '土瓜灣', en: 'To Kwa Wan · Fate', zone: 'KLN', x: 1585, y: 845, labelSide: 'bottom', type: 'fate' },
  { id: 70, name: '宋皇臺', en: 'Sung Wong Toi', zone: 'KLN', x: 1695, y: 785, labelSide: 'bottom', group: 'homantin_tkw', price: 1800 },
  { id: 71, name: '啟德', en: 'Kai Tak · Chance', zone: 'KLN', x: 1785, y: 715, labelSide: 'right', type: 'chance' },
  { id: 72, name: '顯徑', en: 'Hin Keng', zone: 'NTE', x: 1755, y: 515, labelSide: 'right', group: 'shatin_east', price: 1600 },
  { id: 73, name: '車公廟', en: 'Che Kung Temple', zone: 'NTE', x: 1750, y: 425, labelSide: 'right', group: 'shatin_east', price: 1800 },
  { id: 74, name: '沙田圍', en: 'Sha Tin Wai · Chance', zone: 'NTE', x: 1860, y: 375, labelSide: 'bottom', type: 'chance' },
  { id: 75, name: '第一城', en: 'City One', zone: 'NTE', x: 1970, y: 325, labelSide: 'bottom', group: 'shekmun_cityone', price: 2000 },
  { id: 76, name: '石門', en: 'Shek Mun · 休憩補給站', zone: 'NTE', x: 2080, y: 275, labelSide: 'bottom', type: 'supply_choice' },
  { id: 77, name: '大水坑', en: 'Tai Shui Hang', zone: 'NTE', x: 2180, y: 225, labelSide: 'bottom', group: 'shekmun_cityone', price: 1600 },
  { id: 78, name: '恆安', en: 'Heng On', zone: 'NTE', x: 2285, y: 175, labelSide: 'top', group: 'ma_on_shan', price: 1600 },
  { id: 79, name: '馬鞍山', en: 'Ma On Shan', zone: 'NTE', x: 2405, y: 175, labelSide: 'top', group: 'ma_on_shan', price: 2000 },
  { id: 80, name: '烏溪沙', en: 'Wu Kai Sha', zone: 'NTE', x: 2535, y: 175, labelSide: 'right', group: 'ma_on_shan', price: 2200 },

  // === 東涌線 (TCL) & 機場快綫 (AEL) & 迪士尼線 (DRL) ===
  { id: 81, name: '九龍', en: 'Kowloon', zone: 'KLN', x: 965, y: 970, labelSide: 'left', group: 'west_kln', price: 3400, isExpressHub: true },
  { id: 82, name: '奧運', en: 'Olympic · 股息快閃站', zone: 'KLN', x: 930, y: 855, labelSide: 'left', type: 'dividend_boost' },
  { id: 83, name: '青衣', en: 'Tsing Yi', zone: 'NTW', x: 560, y: 770, labelSide: 'left', group: 'kwai_tsing', price: 2200, isExpressHub: true },
  { id: 84, name: '欣澳', en: 'Sunny Bay', zone: 'LANTAU', x: 430, y: 935, labelSide: 'left', group: 'lantau', price: 1800 },
  { id: 85, name: '東涌', en: 'Tung Chung', zone: 'LANTAU', x: 235, y: 1095, labelSide: 'bottom', group: 'lantau', price: 1800 },
  { id: 86, name: '機場', en: 'Airport · Chance', zone: 'LANTAU', x: 215, y: 935, labelSide: 'left', type: 'chance', isExpressHub: true },
  { id: 87, name: '博覽館', en: 'AsiaWorld-Expo · Fate', zone: 'LANTAU', x: 145, y: 815, labelSide: 'left', type: 'fate' },
  { id: 88, name: '迪士尼', en: 'Disneyland · Chance', zone: 'LANTAU', x: 485, y: 1085, labelSide: 'bottom', type: 'chance' },

  // === 將軍澳線 (TKL) ===
  { id: 89, name: '將軍澳', en: 'Tseung Kwan O', zone: 'NTE', x: 2430, y: 1065, labelSide: 'bottom', group: 'tko_north', price: 2200 },
  { id: 90, name: '坑口', en: 'Hang Hau', zone: 'NTE', x: 2540, y: 975, labelSide: 'left', group: 'tko_saikung', price: 2000 },
  { id: 91, name: '寶琳', en: 'Po Lam', zone: 'NTE', x: 2630, y: 880, labelSide: 'right', group: 'tko_saikung', price: 2000 },
  { id: 92, name: '康城', en: 'LOHAS Park', zone: 'NTE', x: 2595, y: 1145, labelSide: 'right', group: 'tko_north', price: 2200 },

  // === 南港島線 (SIL) ===
  { id: 93, name: '海洋公園', en: 'Ocean Park · Fate', zone: 'HKI', x: 1250, y: 1475, labelSide: 'right', type: 'fate' },
  { id: 94, name: '黃竹坑', en: 'Wong Chuk Hang', zone: 'HKI', x: 1210, y: 1580, labelSide: 'bottom', group: 'south_island', price: 2400 },
  { id: 95, name: '利東', en: 'Lei Tung', zone: 'HKI', x: 1065, y: 1625, labelSide: 'bottom', group: 'south_island', price: 2000 },
  { id: 96, name: '海怡半島', en: 'South Horizons', zone: 'HKI', x: 920, y: 1625, labelSide: 'bottom', group: 'south_island', price: 2400 },

  // === Non-MTR Luxury Landmark Spurs ===
  // 山頂纜車 (PEAK)
  { id: 97, name: '半山區', en: 'Mid-Levels', zone: 'HKI', x: 955, y: 1395, labelSide: 'right', group: 'peak_south', price: 3600 },
  { id: 98, name: '太平山頂', en: 'The Peak', zone: 'HKI', x: 830, y: 1495, labelSide: 'right', group: 'peak_south', price: 4200 },

  // 港島南區專線 (SOUTH) — 跑馬地 kept as a normal property tile!
  { id: 99, name: '跑馬地', en: 'Happy Valley', zone: 'HKI', x: 1515, y: 1425, labelSide: 'right', group: 'wanchai_cwb', price: 3200 },
  { id: 100, name: '淺水灣', en: 'Repulse Bay', zone: 'HKI', x: 1650, y: 1555, labelSide: 'right', group: 'peak_south', price: 3800 },
  { id: 101, name: '赤柱監獄', en: 'Stanley Prison', zone: 'HKI', x: 1810, y: 1650, labelSide: 'right', type: 'jail' },

  // 西貢清水灣專線 (SAIKUNG)
  { id: 102, name: '清水灣', en: 'Clear Water Bay', zone: 'NTE', x: 2425, y: 745, labelSide: 'right', group: 'tko_saikung', price: 3200 },
  { id: 103, name: '西貢', en: 'Sai Kung · Fate', zone: 'NTE', x: 2295, y: 595, labelSide: 'top', type: 'fate' },
];

export interface LineSegmentDef {
  line: MTRLineCode;
  stations: number[];
}

export const LINE_SEQUENCES: LineSegmentDef[] = [
  // 荃灣線 (TWL)
  { line: 'TWL', stations: [1, 0, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31] },
  // 港島線 (ISL)
  { line: 'ISL', stations: [3, 4, 5, 6, 1, 0, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] },
  // 觀塘線 (KTL)
  { line: 'KTL', stations: [32, 33, 20, 21, 22, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45] },
  // 東鐵線 (EAL) — main line + Lo Wu & Lok Ma Chau branches (NO 馬場)
  { line: 'EAL', stations: [0, 46, 47, 48, 35, 49, 50, 51, 52, 53, 54, 55, 56, 57] },
  { line: 'EAL', stations: [56, 58] },
  // 屯馬線 (TML)
  { line: 'TML', stations: [59, 60, 61, 62, 63, 64, 65, 26, 66, 67, 68, 47, 33, 69, 70, 71, 38, 72, 49, 73, 74, 75, 76, 77, 78, 79, 80] },
  // 東涌線 (TCL)
  { line: 'TCL', stations: [2, 81, 82, 66, 27, 83, 84, 85] },
  // 機場快綫 (AEL)
  { line: 'AEL', stations: [2, 81, 83, 86, 87] },
  // 迪士尼線 (DRL)
  { line: 'DRL', stations: [84, 88] },
  // 將軍澳線 (TKL) — main + LOHAS Park branch
  { line: 'TKL', stations: [11, 12, 44, 45, 89, 90, 91] },
  { line: 'TKL', stations: [89, 92] },
  // 南港島線 (SIL)
  { line: 'SIL', stations: [0, 93, 94, 95, 96] },
  // Non-MTR Luxury Landmark Spurs
  { line: 'PEAK', stations: [1, 97, 98] },
  { line: 'SOUTH', stations: [8, 99, 100, 101] },
  { line: 'SAIKUNG', stations: [39, 103, 102] },
  // Pedestrian Interchange Connectors (中環↔香港, 尖沙咀↔尖東)
  { line: 'WALK', stations: [1, 2] },
  { line: 'WALK', stations: [18, 68] },
  // Realistic Outer Loop Connectors (跨區接駁 / 隧道 / 渡輪) — ensures 0 dead ends (minDegree >= 2 across all 104 stations)
  { line: 'LINK', stations: [59, 87] }, // 屯赤隧道: 屯門 ↔ 博覽館
  { line: 'LINK', stations: [58, 63] }, // 北環線: 落馬洲 ↔ 元朗
  { line: 'LINK', stations: [80, 103] }, // 郊遊專線: 烏溪沙 ↔ 西貢
  { line: 'LINK', stations: [3, 98] }, // 山頂西線: 堅尼地城 ↔ 太平山頂
  { line: 'LINK', stations: [98, 96] }, // 山頂南線: 太平山頂 ↔ 海怡半島
  { line: 'LINK', stations: [101, 17] }, // 南區巴士接駁: 赤柱監獄 ↔ 柴灣
  { line: 'LINK', stations: [32, 11] }, // 維港渡輪: 黃埔 ↔ 北角
  { line: 'LINK', stations: [57, 58] }, // 口岸接駁: 羅湖 ↔ 落馬洲
  { line: 'LINK', stations: [85, 86] }, // S1 穿梭巴士: 東涌 ↔ 機場
  { line: 'LINK', stations: [88, 85] }, // 大嶼山接駁: 迪士尼 ↔ 東涌
  { line: 'LINK', stations: [91, 102] }, // 將軍澳專線: 寶琳 ↔ 清水灣
  { line: 'LINK', stations: [92, 16] }, // 東區渡輪: 康城 ↔ 杏花邨
  { line: 'LINK', stations: [31, 59] }, // 屯門公路專線: 荃灣 ↔ 屯門
];

export interface NetworkEdge {
  id: string;
  fromId: number;
  toId: number;
  lineCode: MTRLineCode;
}

// Build canonical bidirectional graph + edge list
function buildNetwork(): {
  tiles: BoardTileData[];
  edges: NetworkEdge[];
  edgeLineMap: Map<string, MTRLineCode>;
} {
  const neighborSets = new Map<number, Set<number>>();
  const lineSets = new Map<number, Set<MTRLineCode>>();
  const edges: NetworkEdge[] = [];
  const edgeLineMap = new Map<string, MTRLineCode>();
  const seenUndirectedLine = new Set<string>();

  for (const s of RAW_STATIONS) {
    neighborSets.set(s.id, new Set());
    lineSets.set(s.id, new Set());
  }

  for (const seq of LINE_SEQUENCES) {
    for (let i = 0; i < seq.stations.length; i++) {
      const id = seq.stations[i];
      if (seq.line !== 'WALK' && seq.line !== 'LINK') {
        lineSets.get(id)?.add(seq.line);
      }
      if (i < seq.stations.length - 1) {
        const a = seq.stations[i];
        const b = seq.stations[i + 1];
        neighborSets.get(a)?.add(b);
        neighborSets.get(b)?.add(a);

        const pairKey = a < b ? `${a}-${b}` : `${b}-${a}`;
        const edgeKey = `${pairKey}-${seq.line}`;
        if (!seenUndirectedLine.has(edgeKey)) {
          seenUndirectedLine.add(edgeKey);
          edges.push({ id: `e-${edgeKey}`, fromId: a, toId: b, lineCode: seq.line });
        }
        if (!edgeLineMap.has(pairKey)) {
          edgeLineMap.set(pairKey, seq.line);
        }
      }
    }
  }

  // Stations explicitly treated as non-interchange single-circle stations (2: 香港, 21: 旺角, 45: 調景嶺)
  const NON_INTERCHANGE_STATION_IDS = new Set<number>([2, 21, 45]);
  // Explicit primary display line overrides (does NOT alter rail edge colors in NETWORK_EDGES)
  const PRIMARY_LINE_OVERRIDES: Partial<Record<number, MTRLineCode>> = {
    21: 'KTL', // 旺角 -> 觀塘線 (#00AB4E)
  };

  const tiles: BoardTileData[] = RAW_STATIONS.map((s) => {
    const neighbors = Array.from(neighborSets.get(s.id) ?? []);
    const rawLines = Array.from(lineSets.get(s.id) ?? []);
    const primaryLine = PRIMARY_LINE_OVERRIDES[s.id] ?? rawLines[0] ?? 'ISL';
    const isNonInterchangeOverride = NON_INTERCHANGE_STATION_IDS.has(s.id);
    const lines = isNonInterchangeOverride ? [primaryLine] : rawLines;
    const type: TileType = s.type ?? 'property';
    const remote = isRemoteStation({ id: s.id, zone: s.zone, neighbors });
    const rawPrice = s.price;
    const isProperty = type === 'property' && rawPrice !== undefined;
    const price = isProperty
      ? rebalancePrice(rawPrice, remote)
      : rawPrice !== undefined
        ? Math.round((rawPrice * 0.65) / 50) * 50
        : undefined;

    return {
      id: s.id,
      name: s.name,
      englishName: s.en,
      zone: s.zone,
      type,
      line: primaryLine,
      lines,
      neighbors,
      x: s.x,
      y: s.y,
      labelSide: s.labelSide ?? 'top',
      isInterchange: !isNonInterchangeOverride && (neighbors.length >= 3 || rawLines.length >= 2),
      isExpressHub: Boolean(s.isExpressHub),
      colorGroup: s.group,
      price,
      taxAmount: s.taxAmount,
      rents: isProperty && price !== undefined ? makeRents(price, remote, rawPrice) : undefined,
      houseCost: isProperty && price !== undefined ? makeHouseCost(price, remote) : undefined,
      resaleValue: price ? Math.round((price * RESALE_RATIO) / 10) * 10 : undefined,
    };
  });

  return { tiles, edges, edgeLineMap };
}

const BUILT = buildNetwork();

export const BOARD_TILES: BoardTileData[] = BUILT.tiles;
export const NETWORK_EDGES: NetworkEdge[] = BUILT.edges;

const TILE_BY_ID = new Map<number, BoardTileData>(BOARD_TILES.map((t) => [t.id, t]));

export function getTileById(id: number): BoardTileData | undefined {
  return TILE_BY_ID.get(id);
}

export function resolveEdgeLineCode(fromId: number, toId: number): MTRLineCode {
  const key = fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`;
  return BUILT.edgeLineMap.get(key) ?? getTileById(toId)?.line ?? 'ISL';
}
