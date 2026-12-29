export type PropertyColorGroup =
  | 'central_core'
  | 'hki_west'
  | 'wanchai_cwb'
  | 'hki_east_biz'
  | 'hki_far_east'
  | 'peak_south'
  | 'south_island'
  | 'yau_tsim_mk'
  | 'tst_hunghom'
  | 'west_kln'
  | 'ssp_meifoo'
  | 'homantin_tkw'
  | 'klntong_mke'
  | 'kln_central'
  | 'kwuntong_east'
  | 'tko_north'
  | 'tko_saikung'
  | 'kwai_tsing'
  | 'tsuen_wan'
  | 'tuen_mun'
  | 'yuen_long'
  | 'lantau'
  | 'shatin_core'
  | 'shatin_east'
  | 'shekmun_cityone'
  | 'ma_on_shan'
  | 'taipo_north';

export type TileType =
  | 'go'
  | 'property'
  | 'mtr'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'fate'
  | 'jail'
  | 'freeParking'
  | 'goToJail'
  | 'dividend_boost'
  | 'mini_auction'
  | 'supply_choice';

export type MapZone = 'HKI' | 'KLN' | 'NTE' | 'NTW' | 'LANTAU';

export type MTRLineCode =
  | 'TWL'
  | 'ISL'
  | 'KTL'
  | 'EAL'
  | 'TML'
  | 'TCL'
  | 'AEL'
  | 'DRL'
  | 'TKL'
  | 'SIL'
  | 'PEAK'
  | 'SOUTH'
  | 'SAIKUNG'
  | 'LINK'
  | 'WALK';

export interface BoardTileData {
  id: number;
  name: string;
  englishName: string;
  zone: MapZone;
  type: TileType;
  line: MTRLineCode;
  lines: MTRLineCode[];
  neighbors: number[];
  x: number; // 0..2800 schematic SVG coordinate
  y: number; // 0..1800 schematic SVG coordinate
  labelSide?: 'top' | 'bottom' | 'left' | 'right';
  isInterchange?: boolean;
  isExpressHub?: boolean;
  colorGroup?: PropertyColorGroup;
  price?: number;
  taxAmount?: number;
  rents?: [number, number, number, number, number, number]; // [base, 1H, 2H, 3H, 4H, Hotel]
  houseCost?: number;
  mortgageValue?: number;
}

export type PawnEmblem = 'crown' | 'rook' | 'knight' | 'bishop';

export interface PawnPreset {
  id: PawnEmblem;
  label: string;
  color: string;
  accent: string;
}

export type TurnPhase =
  | 'LOBBY'
  | 'MARKET_SESSION'
  | 'WAITING_ROLL'
  | 'MOVING'
  | 'CHOOSING_PATH'
  | 'ACTION_REQUIRED'
  | 'AUCTION'
  | 'END_TURN'
  | 'GAME_OVER';

export interface MarketSessionState {
  active: boolean;
  durationMs: number;
  endsAt: number | null;
  readyPlayerIds: string[];
}

export interface PathOptionInfo {
  tileId: number;
  name: string;
  lineCode: MTRLineCode;
  lineLabel: string;
  lineColor: string;
}

export interface PendingPathChoice {
  fromTileId: number;
  options: number[];
  pathOptions: PathOptionInfo[];
  remainingSteps: number;
  diceTotal: number;
}

export type PendingActionType =
  | 'BUY_PROPERTY'
  | 'CARD_REVEAL'
  | 'JAIL_DECISION'
  | 'RENT_SHIELD_CHOICE'
  | 'TAX_WAIVER_CHOICE'
  | 'SUPPLY_CHOICE'
  | 'BUILD_OR_END';

export interface HKCard {
  id: string;
  deck: 'chance' | 'fate';
  title: string;
  description: string;
  cashDelta?: number;
  moveTo?: number;
  moveSteps?: number;
  goToJail?: boolean;
  customEffect?:
    | 'RENT_BONUS'
    | 'HOUSE_BONUS'
    | 'VOUCHER_ALL'
    | 'MTR_SHARES'
    | 'BLUECHIP_UP'
    | 'EXTRA_ROLL'
    | 'JUMP_UNOWNED'
    | 'SLOW_NEXT_ROLL'
    | 'TYPHOON_ALL_DOWN'
    | 'PENNY_DOWN'
    | 'TECH_DOWN'
    | 'WINDOW_INSPECT'
    | 'LEAK_PAY_ALL'
    | 'STAMP_DUTY'
    | 'CHARITY_LOWEST';
}

export interface PendingAction {
  type: PendingActionType;
  tileId?: number;
  price?: number;
  card?: HKCard;
  canAfford?: boolean;
  ownerId?: string;
  ownerName?: string;
  voucherCount?: number;
  hasFreeBuildVoucher?: boolean;
}

export interface PropertyState {
  tileId: number;
  ownerId: string;
  houses: number; // 0..4, 5 = hotel
  mortgaged: boolean;
}

// --- Phase 2 & Calendar: Special Items & Live Auction ---
export type SpecialItemType = 'RENT_SHIELD' | 'FREE_BUILD' | 'TAX_WAIVER' | 'INSIDER_TIP';

export interface InventoryItem {
  id: string;
  type: SpecialItemType;
  name: string;
  description: string;
}

export interface InsiderTipInfo {
  stockCode: string;
  stockName: string;
  targetDay: number;
}

// --- Phase 2 & Calendar: Antique Blind-Appraisal Auction ---
export type AntiqueTier = 'FAKE' | 'COMMON' | 'GENUINE' | 'TREASURE';

export type AntiqueIconKey =
  | 'vase'
  | 'jade_cup'
  | 'jade_pendant'
  | 'teapot'
  | 'celadon_bowl'
  | 'scroll'
  | 'pocket_watch'
  | 'censer';

export type AntiqueClueSentiment = 'positive' | 'neutral' | 'risky';

export interface AntiqueClue {
  id: string;
  text: string;
  sentiment: AntiqueClueSentiment;
}

export interface AntiqueLotDefinition {
  id: string;
  name: string;
  eraLabel: string;
  iconKey: AntiqueIconKey;
  baseEstimateMin: number;
  baseEstimateMax: number;
  startingBid: number;
  description: string;
}

export interface AntiqueRevealPayload {
  id: string;
  auctionId: string;
  antiqueId: string;
  name: string;
  eraLabel: string;
  iconKey: AntiqueIconKey;
  tier: AntiqueTier;
  tierLabel: string;
  estimateMin: number;
  estimateMax: number;
  clues: AntiqueClue[];
  winnerId: string | null;
  winnerName: string | null;
  winnerColor?: string;
  hammerPrice: number;
  trueValue: number;
  netProfit: number;
  unsold: boolean;
  appraiserNote: string;
  timestamp: number;
}

export type AuctionItem =
  | { kind: 'property'; tileId: number }
  | { kind: 'special'; itemType: SpecialItemType; name: string; description: string }
  | {
      kind: 'antique';
      antiqueId: string;
      name: string;
      eraLabel: string;
      iconKey: AntiqueIconKey;
      description: string;
      estimateMin: number;
      estimateMax: number;
      clues: AntiqueClue[];
    };

export interface AuctionBidRecord {
  id: string;
  playerId: string;
  playerName: string;
  amount: number;
  timestamp: number;
}

export interface AuctionState {
  id: string;
  item: AuctionItem;
  tileId?: number;
  isScheduledSaturday?: boolean;
  startingBid: number;
  currentBid: number;
  highestBidderId: string | null;
  foldedPlayerIds: string[];
  expiresAt: number; // epoch ms
  durationMs: number;
  bids: AuctionBidRecord[];
}

export interface AuctionOutcome {
  id: string;
  item: AuctionItem;
  tileId?: number;
  winnerId: string | null;
  winnerName: string | null;
  finalPrice: number;
  timestamp: number;
}

// --- Phase 2: HK Stock Market ---
export interface StockDefinition {
  code: string;
  name: string;
  sector: 'bank' | 'conglomerate' | 'utility' | 'tech' | 'penny';
  sectorLabel: string;
  initialPrice: number;
  minPrice: number;
  maxPrice: number;
  volatility: number; // max fractional step per turn
}

export interface StockCandle {
  dayNumber: number;
  weekNumber: number;
  dayOfWeek: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface StockState {
  code: string;
  name: string;
  sector: StockDefinition['sector'];
  sectorLabel: string;
  price: number;
  previousPrice: number;
  history: number[]; // synced to candles.map(c => c.close)
  candles: StockCandle[]; // canonical OHLC trading-day candles
}

export interface StockHolding {
  shares: number;
  avgCost: number;
}

export interface MarketNewsEvent {
  id: string;
  headline: string;
  affectedSector: StockDefinition['sector'] | 'all';
  bias: number; // positive or negative drift
  timestamp: number;
}

export interface PlayerState {
  id: string;
  name: string;
  emblem: PawnEmblem;
  color: string;
  cash: number;
  position: number;
  lastTileId: number | null;
  stepsTowardSalary: number;
  maxNextRoll?: number;
  inJail: boolean;
  jailTurns: number;
  isBankrupt: boolean;
  isBot: boolean;
  isAutoPlay: boolean;
  connected: boolean;
  seatIndex: number; // 0..3
  holdings: Record<string, StockHolding>;
  inventory: InventoryItem[];
  insiderTip: InsiderTipInfo | null;
}

export interface CashDeltaEvent {
  id: string;
  playerId: string;
  amount: number;
  tileId?: number;
  reason: string;
  timestamp: number;
}

export interface MoveAnimationPayload {
  id: string;
  playerId: string;
  from: number;
  to: number;
  path: number[];
  movePath: number[]; // exact sequence [from, ...steps]
  isInitialRoll: boolean;
  passedGo: boolean;
  dice: number;
  timestamp: number;
}

export interface ToastEvent {
  id: string;
  message: string;
  tone: 'neutral' | 'gold' | 'emerald' | 'crimson';
  timestamp: number;
}

export interface CardRevealPayload {
  id: string;
  recipientId: string;
  recipientName: string;
  recipientColor: string;
  category: 'CHANCE' | 'FATE' | 'SKILL';
  title: string;
  description: string;
  effectLabel: string;
  tone: 'positive' | 'negative' | 'special';
  iconKey: string;
  savedToHand: boolean;
  sourceLabel?: string;
  requiresConfirm?: boolean;
  timestamp: number;
}

export interface LandingFeedbackPayload {
  id: string;
  playerId: string;
  playerName: string;
  tileId: number;
  tileName: string;
  lineColor: string;
  ownerId?: string;
  ownerName?: string;
  amount?: number;
  kind: 'rent' | 'tax' | 'shield' | 'safe' | 'jail' | 'bonus';
  summary: string;
  timestamp: number;
}

export interface RoomState {
  roomId: string;
  hostId: string;
  phase: TurnPhase;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  currentTurnIndex: number;
  turnNumber: number;
  lastDice: number | null;
  turnExpiresAt: number | null; // epoch ms
  turnDurationMs: number;
  pendingAction: PendingAction | null;
  pendingPathChoice: PendingPathChoice | null;
  upgradedThisLanding: boolean;
  pendingExtraRoll?: boolean;
  winnerId: string | null;
  lastMove: MoveAnimationPayload | null;
  lastToast: ToastEvent | null;
  recentDeltas: CashDeltaEvent[];
  recentCardReveals: CardRevealPayload[];
  recentAntiqueReveals: AntiqueRevealPayload[];
  lastLandingFeedback: LandingFeedbackPayload | null;
  adminEnabled: boolean;
  forcedNextRoll: number | null;
  // Phase 2 state
  auction: AuctionState | null;
  lastAuctionOutcome: AuctionOutcome | null;
  stocks: Record<string, StockState>;
  lastMarketNews: MarketNewsEvent | null;
  marketSession: MarketSessionState | null;
  // Daily Calendar & Scheduled Events
  dayNumber: number; // starts at 1
  weekNumber: number; // starts at 1
  dayOfWeek: number; // 1 = 星期一 ... 7 = 星期日
}

export type AdminActionType =
  | 'FORCE_ROLL'
  | 'TELEPORT'
  | 'JUMP_CALENDAR'
  | 'TICK_STOCKS'
  | 'NUDGE_STOCK'
  | 'GRANT_INSIDER_TIP'
  | 'TRIGGER_CARD'
  | 'TRIGGER_AUCTION'
  | 'END_AUCTION'
  | 'SET_CASH'
  | 'EDIT_PROPERTY'
  | 'FORCE_NEXT_TURN';

export interface AdminCommandPayload {
  roomId: string;
  playerId: string;
  action: AdminActionType;
  secret?: string;
  payload?: Record<string, unknown>;
}
