import React, { useState } from 'react';
import { Banknote, CheckCircle2, Landmark, X } from 'lucide-react';
import {
  BANK_LOAN_STEP,
  calculateFinancialSummary,
  roundMoney,
} from '../../engine/financeEngine';
import { useGameStore } from '../../store/gameStore';

interface LoanModalProps {
  mode: 'BORROW' | 'REPAY';
  playerId: string;
  onClose: () => void;
}

export const LoanModal: React.FC<LoanModalProps> = ({
  mode,
  playerId,
  onClose,
}) => {
  const { players, playerTakeBankLoan, playerRepayLiability } = useGameStore();
  const player = players.find((p) => p.id === playerId);
  const [loanAmount, setLoanAmount] = useState<number>(20);
  const [bankRepayAmount, setBankRepayAmount] = useState<number>(10);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!player) return null;

  const summary = calculateFinancialSummary(player);
  const addedPayment = roundMoney(loanAmount * 0.1);
  const projectedCashFlow = roundMoney(summary.monthlyCashFlow - addedPayment);

  const handleBorrow = () => {
    const res = playerTakeBankLoan(player.id, loanAmount);
    if (res.error) {
      setFeedback(res.error);
    } else {
      onClose();
    }
  };

  const handleRepay = (liabilityId: string, amount?: number) => {
    const res = playerRepayLiability(player.id, liabilityId, amount);
    if (res.error) {
      setFeedback(res.error);
    } else {
      setFeedback('تسویه با موفقیت انجام شد!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 font-black text-sm">
            {mode === 'BORROW' ? (
              <>
                <Landmark className="w-4 h-4 text-amber-500" />
                دریافت وام بانکی فوری
              </>
            ) : (
              <>
                <Banknote className="w-4 h-4 text-emerald-500" />
                تسویه بدهی‌ها و اقساط
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {feedback && (
            <div className="text-xs px-3 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 font-medium">
              {feedback}
            </div>
          )}

          {mode === 'BORROW' ? (
            <>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                وام بانکی در مضارب <strong>۱۰ م.ت</strong> اعطا می‌شود. به ازای هر ۱۰ م.ت وام، ماهانه{' '}
                <strong className="text-rose-500">۱ م.ت</strong> به هزینه‌های شما اضافه می‌شود.
              </p>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>مبلغ وام:</span>
                  <span className="text-base text-amber-500 tabular-nums">
                    {loanAmount} م.ت
                  </span>
                </div>
                <input
                  type="range"
                  min={BANK_LOAN_STEP}
                  max={300}
                  step={BANK_LOAN_STEP}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[10, 20, 50, 100, 200].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setLoanAmount(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                        loanAmount === preset
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset} م.ت
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-3.5 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">قسط ماهانه جدید:</span>
                  <span className="font-bold text-rose-500">
                    +{addedPayment} م.ت / ماه
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">جریان نقدی ماهانه پس از وام:</span>
                  <span
                    className={`font-bold ${
                      projectedCashFlow >= 0
                        ? 'text-emerald-500'
                        : 'text-rose-500'
                    }`}
                  >
                    {projectedCashFlow >= 0 ? '+' : ''}
                    {projectedCashFlow} م.ت
                  </span>
                </div>
              </div>

              <button
                onClick={handleBorrow}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition cursor-pointer"
              >
                دریافت {loanAmount} م.ت وام بانکی
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-slate-100 dark:bg-slate-800/70 px-3.5 py-2.5 rounded-xl">
                <span className="text-slate-500">نقدینگی فعلی شما:</span>
                <span className="font-black text-emerald-500 tabular-nums">
                  {player.cash} م.ت
                </span>
              </div>

              {player.liabilities.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  تبریک! شما هیچ بدهی فعالی ندارید.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {player.liabilities.map((liab) => (
                    <div
                      key={liab.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold">{liab.title}</span>
                        <span className="text-rose-500 font-bold tabular-nums">
                          {liab.balance} م.ت
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        قسط ماهانه: {liab.monthlyPayment} م.ت
                      </div>

                      {liab.isBankLoan ? (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="number"
                            min={10}
                            max={liab.balance}
                            step={10}
                            value={Math.min(bankRepayAmount, liab.balance)}
                            onChange={(e) =>
                              setBankRepayAmount(Number(e.target.value))
                            }
                            className="w-24 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold tabular-nums"
                          />
                          <button
                            onClick={() =>
                              handleRepay(
                                liab.id,
                                Math.min(bankRepayAmount, liab.balance)
                              )
                            }
                            disabled={
                              player.cash <
                              Math.min(bankRepayAmount, liab.balance)
                            }
                            className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            تسویه جزئی
                          </button>
                          <button
                            onClick={() => handleRepay(liab.id, liab.balance)}
                            disabled={player.cash < liab.balance}
                            className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 font-bold text-xs cursor-pointer"
                          >
                            کامل
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleRepay(liab.id)}
                          disabled={player.cash < liab.balance}
                          className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          تسویه کامل ({liab.balance} م.ت)
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
