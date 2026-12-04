import { describe, expect, it } from 'vitest';
import {
  BIG_DEALS,
  DOODAD_CARDS,
  MACRO_EVENT_CARDS,
  MARKET_CARDS,
  SMALL_DEALS,
} from '../data/cards';
import { FAST_TRACK_SPACES, INNER_BOARD_SPACES } from '../data/boardSpaces';
import { PROFESSIONS } from '../data/professions';
import {
  applyBankruptcy,
  applyInflationWave,
  applyPayday,
  buyOpportunity,
  calculateFinancialSummary,
  canRecoverFromDeficit,
  checkFastTrackCashFlowWin,
  countPaydayCrossings,
  createPlayer,
  emergencySellAsset,
  liquidateFixedIncome,
  maxSafeBankLoan,
  repayLiability,
  sellAssetToMarket,
  takeBankLoan,
  transitionToFastTrack,
} from '../engine/financeEngine';

function makeTestPlayer(professionId = 'teacher') {
  const profession = PROFESSIONS.find((p) => p.id === professionId)!;
  return createPlayer(
    'p1',
    {
      name: 'آرش',
      professionId,
      dreamId: 'world-tour',
      isBot: false,
      color: '#10b981',
    },
    profession
  );
}

describe('Data integrity checks (GDD requirements)', () => {
  it('has at least 70 diverse cards matching GDD quotas', () => {
    expect(SMALL_DEALS.length).toBeGreaterThanOrEqual(20);
    expect(BIG_DEALS.length).toBeGreaterThanOrEqual(15);
    expect(MARKET_CARDS.length).toBeGreaterThanOrEqual(15);
    expect(DOODAD_CARDS.length).toBeGreaterThanOrEqual(20);
    expect(MACRO_EVENT_CARDS.length).toBeGreaterThanOrEqual(5);
    const total =
      SMALL_DEALS.length +
      BIG_DEALS.length +
      MARKET_CARDS.length +
      DOODAD_CARDS.length +
      MACRO_EVENT_CARDS.length;
    expect(total).toBeGreaterThanOrEqual(70);
  });

  it('has exact 24 inner spaces and 18 fast track spaces', () => {
    expect(INNER_BOARD_SPACES).toHaveLength(24);
    expect(FAST_TRACK_SPACES).toHaveLength(18);
    expect(INNER_BOARD_SPACES[0].type).toBe('PAYDAY');
    expect(INNER_BOARD_SPACES[8].type).toBe('PAYDAY');
    expect(INNER_BOARD_SPACES[16].type).toBe('PAYDAY');
    expect(
      INNER_BOARD_SPACES.filter((s) => s.type === 'OPPORTUNITY')
    ).toHaveLength(8);
    expect(INNER_BOARD_SPACES.filter((s) => s.type === 'MARKET')).toHaveLength(4);
    expect(INNER_BOARD_SPACES.filter((s) => s.type === 'DOODAD')).toHaveLength(4);
  });
});

describe('Financial Statement formulas', () => {
  it('matches GDD table numbers for Teacher and Doctor', () => {
    const teacher = makeTestPlayer('teacher');
    const tSummary = calculateFinancialSummary(teacher);
    expect(tSummary.salary).toBe(18);
    expect(tSummary.totalExpenses).toBe(14.5);
    expect(tSummary.monthlyCashFlow).toBe(3.5);
    expect(teacher.cash).toBe(18);
    expect(tSummary.isOutOfRatRace).toBe(false);

    const doctor = makeTestPlayer('doctor');
    const dSummary = calculateFinancialSummary(doctor);
    expect(dSummary.salary).toBe(90);
    expect(dSummary.totalExpenses).toBe(72);
    expect(dSummary.monthlyCashFlow).toBe(18);
    expect(doctor.cash).toBe(40);
  });

  it('calculates children expense correctly', () => {
    const dev = makeTestPlayer('developer');
    const withTwoKids = { ...dev, childrenCount: 2 };
    const summary = calculateFinancialSummary(withTwoKids);
    expect(summary.childrenExpense).toBe(8); // 2 * 4
    expect(summary.totalExpenses).toBe(37); // 29 + 8
    expect(summary.monthlyCashFlow).toBe(8); // 45 - 37
  });
});

describe('Payday crossings and cashflow', () => {
  it('counts Payday crossings at indices 0, 8, 16 accurately', () => {
    expect(countPaydayCrossings(6, 2)).toBe(1); // lands on 8
    expect(countPaydayCrossings(6, 4)).toBe(1); // passes 8
    expect(countPaydayCrossings(22, 3)).toBe(1); // passes 0
    expect(countPaydayCrossings(7, 10)).toBe(2); // passes 8 and 16
    expect(countPaydayCrossings(1, 5)).toBe(0); // 2..6
  });

  it('adds monthlyCashFlow on Payday', () => {
    const teacher = makeTestPlayer('teacher');
    const afterPayday = applyPayday(teacher, 1);
    expect(afterPayday.cash).toBe(21.5); // 18 + 3.5
    expect(afterPayday.paydayCrossCount).toBe(1);
  });
});

describe('Bank Loans & Repayment', () => {
  it('enforces multiples of 10M and adds 1M/mo per 10M loan', () => {
    const teacher = makeTestPlayer('teacher');
    const invalid = takeBankLoan(teacher, 15);
    expect(invalid.error).toBeDefined();

    const { player: withLoan, error } = takeBankLoan(teacher, 20);
    expect(error).toBeUndefined();
    expect(withLoan.cash).toBe(38); // 18 + 20
    const summary = calculateFinancialSummary(withLoan);
    expect(summary.liabilitiesPayment).toBe(3.5); // 1.5 + 2
    expect(summary.monthlyCashFlow).toBe(1.5); // 3.5 - 2
  });

  it('allows partial repayment in multiples of 10M and full repayment of initial liabilities', () => {
    let player = makeTestPlayer('teacher');
    player = takeBankLoan(player, 20).player;
    const bankLoan = player.liabilities.find((l) => l.isBankLoan)!;

    // Repay 10M of the 20M bank loan
    const partial = repayLiability(player, bankLoan.id, 10);
    expect(partial.error).toBeUndefined();
    expect(partial.player.cash).toBe(28);
    expect(
      partial.player.liabilities.find((l) => l.isBankLoan)!.balance
    ).toBe(10);
    expect(
      partial.player.liabilities.find((l) => l.isBankLoan)!.monthlyPayment
    ).toBe(1);

    // Repay initial teacher loan (15M)
    const initLoan = partial.player.liabilities.find((l) => !l.isBankLoan)!;
    const repaidInit = repayLiability(partial.player, initLoan.id);
    expect(repaidInit.error).toBeUndefined();
    expect(repaidInit.player.cash).toBe(13);
    expect(repaidInit.player.liabilities).toHaveLength(1);
  });
});

describe('Buying, Selling, Liquidating, and Escaping Rat Race', () => {
  it('buys assets, sells to market, and liquidates fixed income', () => {
    let dev = makeTestPlayer('developer'); // cash 35
    const goldCard = SMALL_DEALS.find((c) => c.id === 'sd-gold-1')!; // 5M each
    const bought = buyOpportunity(dev, goldCard, 4);
    expect(bought.error).toBeUndefined();
    expect(bought.player.cash).toBe(15);
    expect(bought.player.assets[0].quantity).toBe(4);

    const goldMarket = MARKET_CARDS.find((c) => c.id === 'mk-gold-surge-1')!; // 8.5M each
    const sold = sellAssetToMarket(
      bought.player,
      bought.player.assets[0].id,
      goldMarket
    );
    expect(sold.netProceeds).toBe(34); // 4 * 8.5
    expect(sold.player.cash).toBe(49);
    expect(sold.player.assets).toHaveLength(0);

    // Fixed income buy & liquidate
    const fixedCard = SMALL_DEALS.find((c) => c.id === 'sd-fixed-1')!; // 20M, +0.5M/mo
    const boughtFixed = buyOpportunity(sold.player, fixedCard, 1);
    expect(boughtFixed.player.cash).toBe(29);
    const liq = liquidateFixedIncome(
      boughtFixed.player,
      boughtFixed.player.assets[0].id
    );
    expect(liq.proceeds).toBe(20);
    expect(liq.player.cash).toBe(49);
  });

  it('detects Rat Race escape when passiveIncome > totalExpenses and scales Fast Track', () => {
    let teacher = makeTestPlayer('teacher'); // expenses = 14.5
    teacher = { ...teacher, cash: 200 };
    const saas = BIG_DEALS.find((c) => c.id === 'bd-saas-1')!; // 120M, +18M/mo
    const bought = buyOpportunity(teacher, saas, 1);
    const summary = calculateFinancialSummary(bought.player);
    expect(summary.passiveIncome).toBe(18);
    expect(summary.isOutOfRatRace).toBe(true);

    const ftPlayer = transitionToFastTrack(bought.player);
    expect(ftPlayer.track).toBe('FAST_TRACK');
    expect(ftPlayer.fastTrackInitialCashFlow).toBe(180); // 18 * 10
    expect(ftPlayer.fastTrackCashFlow).toBe(180);

    expect(checkFastTrackCashFlowWin(ftPlayer)).toBe(false);
    const winner = { ...ftPlayer, fastTrackCashFlow: 680 };
    expect(checkFastTrackCashFlowWin(winner)).toBe(true);
  });
});

describe('Inflation & Bankruptcy', () => {
  it('increases living and rent expenses by 10% on inflation wave', () => {
    const office = makeTestPlayer('office-worker'); // base 10, rent 6
    const inflated = applyInflationWave(office, 0.1);
    expect(inflated.baseLivingExpense).toBe(11);
    expect(inflated.rentExpense).toBe(6.6);
  });

  it('checks bankruptcy recovery and applies bankruptcy penalties properly', () => {
    let teacher = makeTestPlayer('teacher'); // cashflow 3.5 -> maxSafeBankLoan = 30M
    expect(maxSafeBankLoan(teacher)).toBe(30);

    // Deficit of 25M is recoverable via bank loan
    const recoverable = { ...teacher, cash: -25 };
    expect(canRecoverFromDeficit(recoverable)).toBe(true);

    // Deficit of 50M with no assets is NOT recoverable
    const bankruptPlayer = { ...teacher, cash: -50 };
    expect(canRecoverFromDeficit(bankruptPlayer)).toBe(false);

    // Test emergency sale of asset yields 50% of downPayment
    const shopCard = SMALL_DEALS.find((c) => c.id === 'sd-biz-shop')!; // 35M
    const withAsset = buyOpportunity({ ...teacher, cash: 50 }, shopCard, 1).player;
    const emergency = emergencySellAsset(withAsset, withAsset.assets[0].id);
    expect(emergency.proceeds).toBe(17.5);

    // Test bankruptcy in multiplayer vs solo
    const mpBankrupt = applyBankruptcy(withAsset, false);
    expect(mpBankrupt.assets).toHaveLength(0);
    expect(mpBankrupt.cash).toBe(0);
    expect(mpBankrupt.skippedTurns).toBe(2);
    expect(mpBankrupt.isBankruptEliminated).toBe(false);
    expect(mpBankrupt.liabilities[0].balance).toBe(7.5); // 15 / 2
    expect(mpBankrupt.liabilities[0].monthlyPayment).toBe(0.75 > 0 ? 0.8 : 0.75); // roundMoney(0.75) = 0.8

    const soloBankrupt = applyBankruptcy(withAsset, true);
    expect(soloBankrupt.isBankruptEliminated).toBe(true);
  });
});
