import type {
  DoodadCard,
  FastTrackSpace,
  MacroEventCard,
  MarketCard,
  OpportunityCard,
} from '../types/cards';
import type { Player, PlayerAsset } from '../types/game';
import {
  BANK_LOAN_STEP,
  calculateFinancialSummary,
  calculateMonthlyROI,
  doesAssetMatchMarketCard,
  getInflationAdjustedCost,
  getMarketOfferForAsset,
  maxSafeBankLoan,
} from './financeEngine';

export function botChooseDealTier(player: Player): 'SMALL' | 'BIG' {
  const safeLoan = maxSafeBankLoan(player);
  if (player.cash >= 140 || (player.cash >= 90 && player.cash + safeLoan >= 170)) {
    return 'BIG';
  }
  return 'SMALL';
}

export function botEvaluateOpportunity(
  player: Player,
  card: OpportunityCard,
  inflationIndex: number
): { action: 'BUY' | 'PASS'; quantity: number; neededLoan: number } {
  const adjusted = getInflationAdjustedCost(card, inflationIndex);
  const summary = calculateFinancialSummary(player);
  const roi = calculateMonthlyROI(card, inflationIndex);

  // 1. Cash-flow generating deals (Business, Real Estate, Fixed Income)
  if (card.monthlyCashFlow > 0 && roi !== null) {
    // Fixed income: park excess cash safely
    if (card.assetType === 'FIXED_INCOME') {
      if (player.cash >= adjusted.downPayment + 30) {
        return { action: 'BUY', quantity: 1, neededLoan: 0 };
      }
      return { action: 'PASS', quantity: 0, neededLoan: 0 };
    }

    // High-ROI cashflow asset: buy with cash if affordable
    if (roi >= 5 && player.cash >= adjusted.downPayment) {
      return { action: 'BUY', quantity: 1, neededLoan: 0 };
    }

    // Very high ROI (> 10.5% beats 10%/mo bank loan cost): borrow to buy!
    if (roi >= 10.5 && player.cash < adjusted.downPayment) {
      const shortfall = adjusted.downPayment - player.cash;
      const neededLoan = Math.ceil(shortfall / BANK_LOAN_STEP) * BANK_LOAN_STEP;
      const addedPayment = neededLoan * 0.1;
      const projectedCashFlow =
        summary.monthlyCashFlow + card.monthlyCashFlow - addedPayment;
      if (projectedCashFlow >= 1) {
        return { action: 'BUY', quantity: 1, neededLoan };
      }
    }

    return { action: 'PASS', quantity: 0, neededLoan: 0 };
  }

  // 2. Capital gain assets (Gold, FX, Stocks)
  if (card.tradableUnits && card.priceRange) {
    const [minP, maxP] = card.priceRange;
    const threshold = minP + (maxP - minP) * 0.4;
    if (card.cost <= threshold && player.cash >= adjusted.downPayment * 2) {
      const budget = player.cash * 0.45;
      const qty = Math.max(1, Math.min(10, Math.floor(budget / adjusted.downPayment)));
      if (qty * adjusted.downPayment <= player.cash) {
        return { action: 'BUY', quantity: qty, neededLoan: 0 };
      }
    }
  }

  return { action: 'PASS', quantity: 0, neededLoan: 0 };
}

export function botSelectAssetsToSell(
  player: Player,
  card: MarketCard,
  inflationIndex: number
): PlayerAsset[] {
  const matching = player.assets.filter((a) => doesAssetMatchMarketCard(a, card));
  return matching.filter((asset) => {
    const { netProceeds } = getMarketOfferForAsset(asset, card, inflationIndex);
    if (asset.monthlyCashFlow === 0) {
      // Sell gold/stocks if profitable by >= 20%
      return netProceeds >= asset.downPayment * 1.2;
    }
    // For cashflow assets, sell only for big windfall (>= 1.7x invested)
    return netProceeds >= asset.downPayment * 1.7;
  });
}

export function botDecideDoodad(
  player: Player,
  card: DoodadCard
): 'CASH' | 'INSTALLMENT' {
  if (card.installmentOption && player.cash < card.cost + 5) {
    const summary = calculateFinancialSummary(player);
    if (summary.monthlyCashFlow > card.installmentOption.monthlyPayment) {
      return 'INSTALLMENT';
    }
  }
  return 'CASH';
}

export function botDecideCharity(player: Player, cost: number): boolean {
  return player.cash >= cost + 25;
}

export function botDecideLowInterestLoan(
  player: Player,
  card: MacroEventCard
): boolean {
  if (!card.loanAmount || !card.loanMonthlyPayment) return false;
  const summary = calculateFinancialSummary(player);
  return summary.monthlyCashFlow >= card.loanMonthlyPayment + 3 && player.cash < 80;
}

export function botDecideFastTrack(
  player: Player,
  space: FastTrackSpace
): boolean {
  if (!space.cost) return false;
  if (space.type === 'DREAM' && space.dreamId === player.dreamId) {
    return player.cash >= space.cost;
  }
  if (space.type === 'FAST_DEAL') {
    return player.cash >= space.cost;
  }
  if (space.type === 'FAST_CHARITY') {
    return player.cash >= space.cost + 300;
  }
  return false;
}
