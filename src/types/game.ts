import type {
  AssetType,
  DoodadCard,
  FastTrackSpace,
  MacroEventCard,
  MarketCard,
  OpportunityCard,
} from './cards';

export interface InitialLiability {
  id: string;
  title: string;
  balance: number; // کل بدهی (م.ت)
  monthlyPayment: number; // قسط ماهانه (م.ت)
}

export interface Profession {
  id: string;
  title: string;
  isSelfEmployed?: boolean; // برای نمایش «رکود بازار» به‌جای «تعدیل نیرو»
  salary: number; // حقوق ماهانه (م.ت)
  startingCash: number; // پس‌انداز اولیه (م.ت)
  baseLivingExpense: number;
  rentExpense: number;
  costPerChild: number;
  initialLiabilities: InitialLiability[];
}

export interface Dream {
  id: string;
  title: string;
  description: string;
  cost: number; // م.ت در مسیر سریع
  icon: string;
}

export interface PlayerAsset {
  id: string;
  cardId: string;
  title: string;
  assetType: AssetType;
  symbol?: string;
  quantity: number;
  unitCost: number; // قیمت خرید هر واحد (یا کل دارایی در صورت quantity=1)
  downPayment: number;
  debtAttached: number;
  monthlyCashFlow: number; // کل جریان نقدی ماهانه این دارایی (برای quantity واحد)
  unitCashFlow: number; // جریان نقدی هر واحد
  liquidatableAnytime?: boolean;
}

export interface PlayerLiability {
  id: string;
  title: string;
  balance: number; // اصل بدهی باقی‌مانده (م.ت)
  monthlyPayment: number; // قسط ماهانه (م.ت)
  isBankLoan?: boolean;
  isAssetDebt?: boolean;
  linkedAssetId?: string;
}

export interface FinancialSummary {
  salary: number;
  passiveIncome: number;
  totalIncome: number;
  baseLivingExpense: number;
  rentExpense: number;
  childrenExpense: number;
  liabilitiesPayment: number;
  totalExpenses: number;
  monthlyCashFlow: number;
  freedomPercent: number; // (passiveIncome / totalExpenses) * 100
  isOutOfRatRace: boolean;
  totalAssetsValue: number;
  totalLiabilitiesBalance: number;
  netWorth: number;
}

export interface HistoryPoint {
  turn: number;
  passiveIncome: number;
  totalExpenses: number;
  cash: number;
  netWorth: number;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  profession: Profession;
  dreamId: string;

  // Position & track state
  track: 'RAT_RACE' | 'FAST_TRACK';
  position: number; // 0..23 for RAT_RACE, 0..17 for FAST_TRACK
  paydayCrossCount: number; // برای محاسبه موج تورم هر ۳ بار عبور از روز حقوق

  // Financials
  cash: number;
  salaryBonus: number; // افزایش حقوق دائمی از ارتقای مهارت
  skillUpCount: number; // حداکثر ۵ بار
  lifestyleCutCount: number; // حداکثر ۳ بار
  baseLivingExpense: number;
  rentExpense: number;
  childrenCount: number; // max 3
  childCostMultiplier: number; // پیش‌فرض ۱ (با بودجه‌بندی هوشمند ۰.۷۵)
  assets: PlayerAsset[];
  liabilities: PlayerLiability[];

  // Special statuses
  charityTurnsLeft: number; // امکان انداختن ۲ تاس
  skippedTurns: number; // محرومیت نوبت (تعدیل نیرو یا ورشکستگی)
  isBankruptEliminated: boolean;

  // Fast Track state
  fastTrackInitialCashFlow: number; // passiveIncome * 10 هنگام ورود
  fastTrackCashFlow: number; // جریان نقدی فعلی مسیر سریع
  fastTrackDealsOwned: string[];

  // Analytics
  history: HistoryPoint[];
}

export type InnerSpaceType =
  | 'PAYDAY'
  | 'OPPORTUNITY'
  | 'MARKET'
  | 'DOODAD'
  | 'MACRO_EVENT'
  | 'CHARITY'
  | 'BABY'
  | 'DOWNSIZED';

export interface BoardSpace {
  index: number;
  type: InnerSpaceType;
  label: string;
  shortLabel: string;
}

export type GameDifficulty = 'TUTORIAL' | 'IRAN_REALISTIC';
export type GameMode = 'SOLO' | 'VS_AI' | 'PASS_AND_PLAY';

export interface LogEntry {
  id: string;
  turn: number;
  playerId?: string;
  playerName?: string;
  message: string;
  tone: 'info' | 'positive' | 'negative' | 'gold';
}

export type ActiveModal =
  | { type: 'CHOOSE_DEAL_TIER'; playerId: string }
  | {
      type: 'OPPORTUNITY';
      playerId: string;
      cards: OpportunityCard[];
      selectedIndex: number;
      haggleAttempted: boolean;
      discountPercent: number;
    }
  | {
      type: 'MARKET';
      playerId: string;
      card: MarketCard;
      responderIds: string[];
      currentResponderIndex: number;
    }
  | { type: 'DOODAD'; playerId: string; card: DoodadCard }
  | { type: 'MACRO_EVENT'; playerId: string; card: MacroEventCard }
  | { type: 'CHARITY'; playerId: string; cost: number }
  | { type: 'BABY'; playerId: string; maxReached: boolean; baseChildCost: number }
  | { type: 'DOWNSIZED'; playerId: string; cost: number; label: string }
  | { type: 'FAST_TRACK_SPACE'; playerId: string; space: FastTrackSpace }
  | { type: 'ESCAPED_RAT_RACE'; playerId: string; initialFastTrackCashFlow: number }
  | { type: 'BANKRUPTCY_RESCUE'; playerId: string; deficit: number }
  | { type: 'GAME_OVER'; winnerId: string | null; reason: string };

export interface PlayerSetupConfig {
  name: string;
  professionId: string;
  dreamId: string;
  isBot: boolean;
  color: string;
}
