import type { MarketCard, OpportunityCard } from '../types/cards';
import type {
  FinancialSummary,
  Player,
  PlayerAsset,
  PlayerLiability,
  PlayerSetupConfig,
  Profession,
} from '../types/game';

export const BANK_LOAN_STEP = 10; // مضارب ۱۰ م.ت
export const BANK_LOAN_MONTHLY_RATE = 0.1; // به ازای هر ۱۰ م.ت، ۱ م.ت قسط ماهانه
export const MAX_CHILDREN = 3;
export const INNER_PAYDAY_INDICES = [0, 8, 16];
export const FAST_TRACK_WIN_CASHFLOW_GAIN = 500;

export function roundMoney(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calculateFinancialSummary(player: Player): FinancialSummary {
  const passiveIncome = roundMoney(
    player.assets.reduce((sum, a) => sum + a.monthlyCashFlow, 0)
  );
  const salary = roundMoney(player.profession.salary + (player.salaryBonus ?? 0));
  const totalIncome = roundMoney(salary + passiveIncome);

  const childrenExpense = roundMoney(
    player.childrenCount *
      player.profession.costPerChild *
      (player.childCostMultiplier ?? 1)
  );
  const liabilitiesPayment = roundMoney(
    player.liabilities.reduce((sum, l) => sum + l.monthlyPayment, 0)
  );
  const totalExpenses = roundMoney(
    player.baseLivingExpense +
      player.rentExpense +
      liabilitiesPayment +
      childrenExpense
  );

  const monthlyCashFlow = roundMoney(totalIncome - totalExpenses);
  const freedomPercent =
    totalExpenses > 0
      ? Math.min(100, Math.round((passiveIncome / totalExpenses) * 1000) / 10)
      : 100;
  const isOutOfRatRace = passiveIncome > totalExpenses;

  const totalAssetsValue = roundMoney(
    player.assets.reduce((sum, a) => sum + a.unitCost * a.quantity, 0)
  );
  const totalLiabilitiesBalance = roundMoney(
    player.liabilities.reduce((sum, l) => sum + l.balance, 0) +
      player.assets.reduce((sum, a) => sum + a.debtAttached, 0)
  );
  const netWorth = roundMoney(
    player.cash + totalAssetsValue - totalLiabilitiesBalance
  );

  return {
    salary,
    passiveIncome,
    totalIncome,
    baseLivingExpense: player.baseLivingExpense,
    rentExpense: player.rentExpense,
    childrenExpense,
    liabilitiesPayment,
    totalExpenses,
    monthlyCashFlow,
    freedomPercent,
    isOutOfRatRace,
    totalAssetsValue,
    totalLiabilitiesBalance,
    netWorth,
  };
}

export function createPlayer(
  id: string,
  config: PlayerSetupConfig,
  profession: Profession
): Player {
  const initialLiabilities: PlayerLiability[] = profession.initialLiabilities.map(
    (l) => ({
      id: `${id}-${l.id}`,
      title: l.title,
      balance: l.balance,
      monthlyPayment: l.monthlyPayment,
      isBankLoan: false,
    })
  );

  const player: Player = {
    id,
    name: config.name,
    color: config.color,
    isBot: config.isBot,
    profession,
    dreamId: config.dreamId,
    track: 'RAT_RACE',
    position: 0,
    paydayCrossCount: 0,
    cash: profession.startingCash,
    salaryBonus: 0,
    skillUpCount: 0,
    lifestyleCutCount: 0,
    baseLivingExpense: profession.baseLivingExpense,
    rentExpense: profession.rentExpense,
    childrenCount: 0,
    childCostMultiplier: 1,
    assets: [],
    liabilities: initialLiabilities,
    charityTurnsLeft: 0,
    skippedTurns: 0,
    isBankruptEliminated: false,
    fastTrackInitialCashFlow: 0,
    fastTrackCashFlow: 0,
    fastTrackDealsOwned: [],
    history: [],
  };

  const summary = calculateFinancialSummary(player);
  player.history = [
    {
      turn: 0,
      passiveIncome: summary.passiveIncome,
      totalExpenses: summary.totalExpenses,
      cash: player.cash,
      netWorth: summary.netWorth,
    },
  ];

  return player;
}

export function getInflationAdjustedCost(
  card: OpportunityCard,
  inflationIndex: number
): { cost: number; downPayment: number; debtAttached: number } {
  const isInflationSensitive =
    card.assetType === 'GOLD_FX' || card.assetType === 'REAL_ESTATE';
  const mult = isInflationSensitive ? inflationIndex : 1;
  return {
    cost: roundMoney(card.cost * mult),
    downPayment: roundMoney(card.downPayment * mult),
    debtAttached: roundMoney(card.debtAttached * mult),
  };
}

export function takeBankLoan(
  player: Player,
  amount: number
): { player: Player; error?: string } {
  if (amount <= 0 || amount % BANK_LOAN_STEP !== 0) {
    return {
      player,
      error: `مبلغ وام بانکی باید مضربی از ${BANK_LOAN_STEP} م.ت باشد.`,
    };
  }

  const addedMonthlyPayment = roundMoney(amount * BANK_LOAN_MONTHLY_RATE);
  const existingBankLoan = player.liabilities.find((l) => l.isBankLoan);

  let updatedLiabilities: PlayerLiability[];
  if (existingBankLoan) {
    updatedLiabilities = player.liabilities.map((l) =>
      l.isBankLoan
        ? {
            ...l,
            balance: roundMoney(l.balance + amount),
            monthlyPayment: roundMoney(l.monthlyPayment + addedMonthlyPayment),
          }
        : l
    );
  } else {
    updatedLiabilities = [
      ...player.liabilities,
      {
        id: `${player.id}-bank-loan`,
        title: 'وام بانکی فوری',
        balance: amount,
        monthlyPayment: addedMonthlyPayment,
        isBankLoan: true,
      },
    ];
  }

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash + amount),
      liabilities: updatedLiabilities,
    },
  };
}

export function takeCustomLoan(
  player: Player,
  title: string,
  amount: number,
  monthlyPayment: number
): Player {
  return {
    ...player,
    cash: roundMoney(player.cash + amount),
    liabilities: [
      ...player.liabilities,
      {
        id: `${player.id}-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        balance: roundMoney(amount),
        monthlyPayment: roundMoney(monthlyPayment),
        isBankLoan: false,
      },
    ],
  };
}

export function repayLiability(
  player: Player,
  liabilityId: string,
  amount?: number
): { player: Player; error?: string } {
  const target = player.liabilities.find((l) => l.id === liabilityId);
  if (!target) {
    return { player, error: 'بدهی مورد نظر یافت نشد.' };
  }

  if (target.isBankLoan) {
    const repayAmount = amount ?? target.balance;
    if (repayAmount <= 0 || repayAmount > target.balance) {
      return { player, error: 'مبلغ تسویه نامعتبر است.' };
    }
    if (repayAmount !== target.balance && repayAmount % BANK_LOAN_STEP !== 0) {
      return {
        player,
        error: `تسویه جزئی وام بانکی باید مضربی از ${BANK_LOAN_STEP} م.ت باشد.`,
      };
    }
    if (player.cash < repayAmount) {
      return { player, error: 'نقدینگی کافی برای تسویه وجود ندارد.' };
    }

    const newBalance = roundMoney(target.balance - repayAmount);
    const reducedPayment = roundMoney(repayAmount * BANK_LOAN_MONTHLY_RATE);
    const updatedLiabilities =
      newBalance <= 0
        ? player.liabilities.filter((l) => l.id !== liabilityId)
        : player.liabilities.map((l) =>
            l.id === liabilityId
              ? {
                  ...l,
                  balance: newBalance,
                  monthlyPayment: Math.max(
                    0,
                    roundMoney(l.monthlyPayment - reducedPayment)
                  ),
                }
              : l
          );

    return {
      player: {
        ...player,
        cash: roundMoney(player.cash - repayAmount),
        liabilities: updatedLiabilities,
      },
    };
  }

  // Non-bank liabilities must be repaid in full
  const fullPay = target.balance;
  if (player.cash < fullPay) {
    return { player, error: 'نقدینگی کافی برای تسویه کامل این بدهی ندارید.' };
  }

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash - fullPay),
      liabilities: player.liabilities.filter((l) => l.id !== liabilityId),
    },
  };
}

export function buyOpportunity(
  player: Player,
  card: OpportunityCard,
  quantity = 1,
  inflationIndex = 1,
  discountPercent = 0
): { player: Player; totalDownPayment: number; error?: string } {
  const qty = card.tradableUnits ? Math.max(1, Math.floor(quantity)) : 1;
  const adjusted = getInflationAdjustedCost(card, inflationIndex);
  const discountMult = Math.max(0.5, 1 - discountPercent);
  const discountedDown = roundMoney(adjusted.downPayment * discountMult);
  const totalDownPayment = roundMoney(discountedDown * qty);

  if (player.cash < totalDownPayment) {
    return {
      player,
      totalDownPayment,
      error: 'نقدینگی کافی ندارید. می‌توانید ابتدا وام بانکی بگیرید.',
    };
  }

  const newAsset: PlayerAsset = {
    id: `${player.id}-asset-${card.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cardId: card.id,
    title: card.title,
    assetType: card.assetType,
    symbol: card.symbol,
    quantity: qty,
    unitCost: roundMoney(adjusted.cost * discountMult),
    downPayment: totalDownPayment,
    debtAttached: roundMoney(adjusted.debtAttached * qty),
    monthlyCashFlow: roundMoney(card.monthlyCashFlow * qty),
    unitCashFlow: card.monthlyCashFlow,
    liquidatableAnytime: card.liquidatableAnytime,
  };

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash - totalDownPayment),
      assets: [...player.assets, newAsset],
    },
    totalDownPayment,
  };
}

export function liquidateFixedIncome(
  player: Player,
  assetId: string,
  units?: number
): { player: Player; proceeds: number; error?: string } {
  const asset = player.assets.find((a) => a.id === assetId);
  if (!asset || !asset.liquidatableAnytime) {
    return { player, proceeds: 0, error: 'این دارایی قابل نقد شدن فوری نیست.' };
  }

  const sellQty = Math.min(asset.quantity, Math.max(1, Math.floor(units ?? asset.quantity)));
  const proceeds = roundMoney(asset.unitCost * sellQty);
  const remainingQty = asset.quantity - sellQty;

  const updatedAssets =
    remainingQty <= 0
      ? player.assets.filter((a) => a.id !== assetId)
      : player.assets.map((a) =>
          a.id === assetId
            ? {
                ...a,
                quantity: remainingQty,
                downPayment: roundMoney(a.unitCost * remainingQty),
                monthlyCashFlow: roundMoney(a.unitCashFlow * remainingQty),
              }
            : a
        );

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash + proceeds),
      assets: updatedAssets,
    },
    proceeds,
  };
}

export function doesAssetMatchMarketCard(
  asset: PlayerAsset,
  card: MarketCard
): boolean {
  if (card.targetSymbol && asset.symbol !== card.targetSymbol) {
    return false;
  }
  if (card.targetAssetType && asset.assetType !== card.targetAssetType) {
    return false;
  }
  return (
    card.effectType === 'UNIT_OFFER' ||
    card.effectType === 'COST_MULTIPLIER_OFFER' ||
    card.effectType === 'CASHFLOW_MULTIPLIER_OFFER'
  );
}

export function getMarketOfferForAsset(
  asset: PlayerAsset,
  card: MarketCard,
  inflationIndex = 1
): { grossPrice: number; netProceeds: number; unitOfferPrice: number } {
  const isInflationSensitive =
    asset.assetType === 'GOLD_FX' || asset.assetType === 'REAL_ESTATE';
  const mult = isInflationSensitive ? inflationIndex : 1;

  if (card.effectType === 'UNIT_OFFER' && card.offerPrice !== undefined) {
    const unitOfferPrice = roundMoney(card.offerPrice * mult);
    const grossPrice = roundMoney(unitOfferPrice * asset.quantity);
    const netProceeds = roundMoney(grossPrice - asset.debtAttached);
    return { grossPrice, netProceeds, unitOfferPrice };
  }

  if (
    card.effectType === 'COST_MULTIPLIER_OFFER' &&
    card.costMultiplier !== undefined
  ) {
    const grossPrice = roundMoney(
      asset.unitCost * asset.quantity * card.costMultiplier
    );
    const netProceeds = roundMoney(grossPrice - asset.debtAttached);
    return {
      grossPrice,
      netProceeds,
      unitOfferPrice: roundMoney(grossPrice / Math.max(1, asset.quantity)),
    };
  }

  if (
    card.effectType === 'CASHFLOW_MULTIPLIER_OFFER' &&
    card.cashFlowMultiplier !== undefined
  ) {
    const grossPrice = roundMoney(
      asset.monthlyCashFlow * card.cashFlowMultiplier
    );
    const netProceeds = roundMoney(grossPrice - asset.debtAttached);
    return {
      grossPrice,
      netProceeds,
      unitOfferPrice: roundMoney(grossPrice / Math.max(1, asset.quantity)),
    };
  }

  return { grossPrice: 0, netProceeds: 0, unitOfferPrice: 0 };
}

export function sellAssetToMarket(
  player: Player,
  assetId: string,
  card: MarketCard,
  inflationIndex = 1
): { player: Player; netProceeds: number; error?: string } {
  const asset = player.assets.find((a) => a.id === assetId);
  if (!asset || !doesAssetMatchMarketCard(asset, card)) {
    return { player, netProceeds: 0, error: 'این دارایی با پیشنهاد بازار مطابقت ندارد.' };
  }

  const { netProceeds } = getMarketOfferForAsset(asset, card, inflationIndex);

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash + netProceeds),
      assets: player.assets.filter((a) => a.id !== assetId),
    },
    netProceeds,
  };
}

export function emergencySellAsset(
  player: Player,
  assetId: string
): { player: Player; proceeds: number; error?: string } {
  const asset = player.assets.find((a) => a.id === assetId);
  if (!asset) {
    return { player, proceeds: 0, error: 'دارایی یافت نشد.' };
  }

  // Emergency sale yields 50% of invested cash (downPayment), or 100% for fixed income funds
  const proceeds = asset.liquidatableAnytime
    ? roundMoney(asset.unitCost * asset.quantity)
    : roundMoney(asset.downPayment * 0.5);

  return {
    player: {
      ...player,
      cash: roundMoney(player.cash + proceeds),
      assets: player.assets.filter((a) => a.id !== assetId),
    },
    proceeds,
  };
}

export function countPaydayCrossings(
  oldPos: number,
  steps: number,
  boardSize = 24
): number {
  let count = 0;
  for (let i = 1; i <= steps; i++) {
    const pos = (oldPos + i) % boardSize;
    if (INNER_PAYDAY_INDICES.includes(pos)) {
      count++;
    }
  }
  return count;
}

export function applyPayday(player: Player, times = 1): Player {
  if (times <= 0) return player;
  const summary = calculateFinancialSummary(player);
  return {
    ...player,
    cash: roundMoney(player.cash + summary.monthlyCashFlow * times),
    paydayCrossCount: player.paydayCrossCount + times,
  };
}

export function applyInflationWave(player: Player, rate = 0.1): Player {
  if (player.track === 'FAST_TRACK') return player;
  return {
    ...player,
    baseLivingExpense: roundMoney(player.baseLivingExpense * (1 + rate)),
    rentExpense: roundMoney(player.rentExpense * (1 + rate)),
  };
}

export function maxSafeBankLoan(player: Player): number {
  const summary = calculateFinancialSummary(player);
  if (summary.monthlyCashFlow <= 0) return 0;
  // Each 10M loan reduces monthlyCashFlow by 1M
  const maxSteps = Math.floor(summary.monthlyCashFlow / 1);
  return maxSteps * BANK_LOAN_STEP;
}

export function canRecoverFromDeficit(player: Player): boolean {
  if (player.cash >= 0) return true;
  const deficit = Math.abs(player.cash);

  const emergencyAssetValue = player.assets.reduce((sum, a) => {
    const val = a.liquidatableAnytime
      ? a.unitCost * a.quantity
      : a.downPayment * 0.5;
    return sum + val;
  }, 0);

  const safeLoan = maxSafeBankLoan(player);
  return emergencyAssetValue + safeLoan >= deficit;
}

export function applyBankruptcy(player: Player, isSoloMode: boolean): Player {
  // Confiscate all assets, forgive 50% of liabilities, reset cash to 0, skip 2 turns (or eliminate in solo)
  const halvedLiabilities: PlayerLiability[] = player.liabilities.map((l) => ({
    ...l,
    balance: roundMoney(l.balance * 0.5),
    monthlyPayment: roundMoney(l.monthlyPayment * 0.5),
  }));

  return {
    ...player,
    cash: 0,
    assets: [],
    liabilities: halvedLiabilities,
    skippedTurns: isSoloMode ? 0 : 2,
    isBankruptEliminated: isSoloMode,
  };
}

export function transitionToFastTrack(player: Player): Player {
  const summary = calculateFinancialSummary(player);
  const initialFTCashFlow = roundMoney(summary.passiveIncome * 10);
  return {
    ...player,
    track: 'FAST_TRACK',
    position: 0,
    fastTrackInitialCashFlow: initialFTCashFlow,
    fastTrackCashFlow: initialFTCashFlow,
    cash: roundMoney(player.cash + initialFTCashFlow),
  };
}

export function checkFastTrackCashFlowWin(player: Player): boolean {
  if (player.track !== 'FAST_TRACK') return false;
  return (
    player.fastTrackCashFlow - player.fastTrackInitialCashFlow >=
    FAST_TRACK_WIN_CASHFLOW_GAIN
  );
}

export function calculateMonthlyROI(card: OpportunityCard, inflationIndex = 1): number | null {
  const adjusted = getInflationAdjustedCost(card, inflationIndex);
  if (adjusted.downPayment <= 0 || card.monthlyCashFlow <= 0) return null;
  return Math.round((card.monthlyCashFlow / adjusted.downPayment) * 1000) / 10;
}

export const SKILL_UP_COST = 20;
export const SKILL_UP_SALARY_GAIN = 4;
export const MAX_SKILL_UPS = 5;
export const MAX_LIFESTYLE_CUTS = 3;

export function upgradePlayerSkill(player: Player): { player: Player; error?: string } {
  if ((player.skillUpCount ?? 0) >= MAX_SKILL_UPS) {
    return { player, error: 'به حداکثر سطح ارتقای مهارت (۵ بار) رسیده‌اید.' };
  }
  if (player.cash < SKILL_UP_COST) {
    return { player, error: `برای دوره ارتقای مهارت به ${SKILL_UP_COST} م.ت نیاز دارید.` };
  }
  return {
    player: {
      ...player,
      cash: roundMoney(player.cash - SKILL_UP_COST),
      salaryBonus: roundMoney((player.salaryBonus ?? 0) + SKILL_UP_SALARY_GAIN),
      skillUpCount: (player.skillUpCount ?? 0) + 1,
    },
  };
}

export function cutPlayerLifestyle(player: Player): { player: Player; savedAmount: number; error?: string } {
  if ((player.lifestyleCutCount ?? 0) >= MAX_LIFESTYLE_CUTS) {
    return { player, savedAmount: 0, error: 'حداکثر ۳ بار می‌توانید هزینه‌های زندگی را بهینه کنید.' };
  }
  const newBase = roundMoney(player.baseLivingExpense * 0.9);
  const savedAmount = roundMoney(player.baseLivingExpense - newBase);
  return {
    player: {
      ...player,
      baseLivingExpense: newBase,
      lifestyleCutCount: (player.lifestyleCutCount ?? 0) + 1,
    },
    savedAmount,
  };
}
