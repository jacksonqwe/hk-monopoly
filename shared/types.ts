export type PropertyColorGroup =
  | 'brown'
  | 'lightBlue'
  | 'magenta'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'royalNavy';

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
  | 'goToJail';

export interface BoardTileData {
  id: number;
  name: string;
  englishName: string;
  type: TileType;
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
  | 'WAITING_ROLL'
  | 'MOVING'
  | 'ACTION_REQUIRED'
  | 'AUCTION'
  | 'END_TURN'
  | 'GAME_OVER';

export type PendingActionType =
  | 'BUY_PROPERTY'
  | 'CARD_REVEAL'
  | 'JAIL_DECISION'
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
}

export interface PendingAction {
  type: PendingActionType;
  tileId?: number;
  price?: number;
  card?: HKCard;
  canAfford?: boolean;
}

export interface PropertyState {
  tileId: number;
  ownerId: string;
  houses: number; // 0..4, 5 = hotel
  mortgaged: boolean;
}

// --- Phase 2: Live Auction ---
export interface AuctionBidRecord {
  id: string;
  playerId: string;
  playerName: string;
  amount: number;
  timestamp: number;
}

export interface AuctionState {
  id: string;
  tileId: number;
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
  tileId: number;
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

export interface StockState {
  code: string;
  name: string;
  sector: StockDefinition['sector'];
  sectorLabel: string;
  price: number;
  previousPrice: number;
  history: number[]; // last 12 price points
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

// --- Phase 2: HK Jockey Club & Sic Bo ---
export interface HorseDefinition {
  id: string;
  name: string;
  jockey: string;
  multiplier: number;
  probability: number;
  color: string;
}

export type SicBoBetType = 'big' | 'small' | 'triple';

export interface HorseRaceResult {
  id: string;
  kind: 'horse';
  playerId: string;
  playerName: string;
  chosenHorseId: string;
  winnerHorseId: string;
  stake: number;
  payout: number;
  profit: number;
  won: boolean;
  settled: boolean;
  // 5 progress checkpoints (0..100) per horseId for smooth 3s race animation
  progressCurves: Record<string, number[]>;
  timestamp: number;
}

export interface SicBoResult {
  id: string;
  kind: 'sicbo';
  playerId: string;
  playerName: string;
  betType: SicBoBetType;
  dice: [number, number, number];
  total: number;
  isTriple: boolean;
  stake: number;
  payout: number;
  profit: number;
  won: boolean;
  timestamp: number;
}

export type CasinoResult = HorseRaceResult | SicBoResult;

export interface PlayerState {
  id: string;
  name: string;
  emblem: PawnEmblem;
  color: string;
  cash: number;
  position: number; // 0..39
  inJail: boolean;
  jailTurns: number;
  isBankrupt: boolean;
  isBot: boolean;
  isAutoPlay: boolean;
  connected: boolean;
  seatIndex: number; // 0..3
  holdings: Record<string, StockHolding>;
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
  passedGo: boolean;
  dice: [number, number];
  isDoubles: boolean;
  timestamp: number;
}

export interface ToastEvent {
  id: string;
  message: string;
  tone: 'neutral' | 'gold' | 'emerald' | 'crimson';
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
  lastDice: [number, number] | null;
  consecutiveDoubles: number;
  turnExpiresAt: number | null; // epoch ms
  turnDurationMs: number;
  pendingAction: PendingAction | null;
  winnerId: string | null;
  lastMove: MoveAnimationPayload | null;
  lastToast: ToastEvent | null;
  recentDeltas: CashDeltaEvent[];
  // Phase 2 state
  auction: AuctionState | null;
  lastAuctionOutcome: AuctionOutcome | null;
  stocks: Record<string, StockState>;
  lastMarketNews: MarketNewsEvent | null;
  casinoUsedThisTurn: boolean;
  lastCasinoResult: CasinoResult | null;
}
