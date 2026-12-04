export type AssetType =
  | 'FIXED_INCOME'
  | 'GOLD_FX'
  | 'STOCK'
  | 'BUSINESS'
  | 'REAL_ESTATE';

export interface OpportunityCard {
  id: string;
  tier: 'SMALL' | 'BIG';
  title: string;
  description: string;
  assetType: AssetType;
  symbol?: string; // e.g., "GOLD_18K", "USD", "FOOLAD", "APARTMENT_SMALL"
  cost: number; // قیمت کل (م.ت)
  downPayment: number; // پیش‌پرداخت نقدی (م.ت)
  debtAttached: number; // بدهی متصل به دارایی (م.ت)
  monthlyCashFlow: number; // جریان نقدی خالص ماهانه (م.ت)
  tradableUnits?: boolean; // برای طلا، ارز، سهام و صندوق
  liquidatableAnytime?: boolean; // صندوق درآمد ثابت قابل نقد شدن در هر نوبت
  priceRange?: [number, number]; // بازه قیمتی تاریخی (م.ت)
}

export type MarketEffectType =
  | 'UNIT_OFFER' // خریدار برای دارایی‌های واحدی (طلا، ارز، سهام) با قیمت مشخص
  | 'COST_MULTIPLIER_OFFER' // خریدار برای ملک/کسب‌وکار با ضریب قیمت خرید (مثلاً 1.4x)
  | 'CASHFLOW_MULTIPLIER_OFFER' // خریدار کسب‌وکار با ضریب جریان نقدی ماهانه (مثلاً 18x)
  | 'INFLATION_WAVE' // موج تورمی ۱۰٪
  | 'DIVIDEND_BONUS'; // سود نقدی فوق‌العاده برای سهام یا کسب‌وکار

export interface MarketCard {
  id: string;
  title: string;
  description: string;
  effectType: MarketEffectType;
  targetAssetType?: AssetType;
  targetSymbol?: string;
  offerPrice?: number; // برای UNIT_OFFER (م.ت به ازای هر واحد)
  costMultiplier?: number; // برای COST_MULTIPLIER_OFFER (مثلاً 1.4)
  cashFlowMultiplier?: number; // برای CASHFLOW_MULTIPLIER_OFFER (مثلاً 18)
  dividendPerUnit?: number; // برای DIVIDEND_BONUS (م.ت)
  inflationRate?: number; // پیش‌فرض 0.10
  affectedAllPlayers?: boolean;
}

export interface DoodadInstallmentOption {
  label: string;
  debtAmount: number;
  monthlyPayment: number;
}

export interface DoodadCard {
  id: string;
  title: string;
  description: string;
  cost: number; // پرداخت نقدی (م.ت)
  installmentOption?: DoodadInstallmentOption;
}

export type MacroEventEffectType =
  | 'CASH_BONUS' // یارانه / پاداش / بازگشت مالیات
  | 'CASH_TAX' // مالیات مقطوع یا درصدی
  | 'LOW_INTEREST_LOAN' // پیشنهاد وام کم‌بهره دولتی/سازمانی
  | 'INFLATION_SURGE' // جهش نرخ ارز و تورم
  | 'RENT_SUBSIDY'; // کاهش موقت یا جایزه نقدی

export interface MacroEventCard {
  id: string;
  title: string;
  description: string;
  effectType: MacroEventEffectType;
  amount?: number; // م.ت
  percentOfCash?: number; // مثلاً 0.1 برای ۱۰٪ نقدینگی
  loanAmount?: number; // برای LOW_INTEREST_LOAN
  loanMonthlyPayment?: number; // قسط کم‌بهره
  inflationRate?: number;
}

export type FastTrackSpaceType =
  | 'DREAM'
  | 'FAST_DEAL'
  | 'FAST_PAYDAY'
  | 'FAST_TAX'
  | 'FAST_LAWSUIT'
  | 'FAST_CHARITY';

export interface FastTrackSpace {
  index: number;
  type: FastTrackSpaceType;
  title: string;
  description: string;
  dreamId?: string;
  cost?: number;
  monthlyCashFlow?: number;
  cashLossPercent?: number; // e.g., 0.5 for 50%
}
