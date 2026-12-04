import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Briefcase,
  Landmark,
  Receipt,
  Wallet,
} from 'lucide-react';
import { calculateFinancialSummary } from '../../engine/financeEngine';
import { useGameStore } from '../../store/gameStore';
import type { AssetType } from '../../types/cards';
import { InfoTooltip } from '../ui/InfoTooltip';
import { LoanModal } from './LoanModal';

const ASSET_TYPE_LABEL: Record<AssetType, string> = {
  FIXED_INCOME: 'صندوق درآمد ثابت',
  GOLD_FX: 'طلا و ارز',
  STOCK: 'سهام بورس',
  BUSINESS: 'کسب‌وکار',
  REAL_ESTATE: 'املاک',
};

export const FinancialPanel: React.FC = () => {
  const {
    players,
    currentPlayerIndex,
    playerLiquidateFixedIncome,
    activeModal,
  } = useGameStore();

  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [tab, setTab] = useState<'STATEMENT' | 'BALANCE' | 'CHART'>('STATEMENT');
  const [loanModalMode, setLoanModalMode] = useState<'BORROW' | 'REPAY' | null>(
    null
  );

  const currentPlayer = players[currentPlayerIndex];
  const inspectedPlayer =
    players.find((p) => p.id === inspectedPlayerId) ?? currentPlayer;

  if (!inspectedPlayer) return null;

  const summary = calculateFinancialSummary(inspectedPlayer);
  const canManageFinances =
    inspectedPlayer.id === currentPlayer?.id &&
    !inspectedPlayer.isBot &&
    (!activeModal || activeModal.type === 'OPPORTUNITY');

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-4 space-y-4 shadow-sm">
      {/* Player Selector for inspecting own or others' statements */}
      {players.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {players.map((p) => {
            const selected = p.id === inspectedPlayer.id;
            return (
              <button
                key={p.id}
                onClick={() => setInspectedPlayerId(p.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 border transition cursor-pointer ${
                  selected
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                {p.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 tabular-nums">
        <InfoTooltip
          title="نقدینگی (Cash)"
          description="پول نقد در دسترس شما برای خرید دارایی، پرداخت خرج‌های اضافه یا تسویه بدهی."
          tip="اگر نقدینگی منفی شود وارد مرحله نجات از ورشکستگی می‌شوید. در حالت تورمی، نگه‌داشتن پول نقد راکد قدرت خریدتان را کم می‌کند."
          wrapperClassName="block"
        >
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-800/70 p-3 border border-slate-200/80 dark:border-slate-700/50 cursor-help hover:border-amber-500/40 transition">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>نقدینگی (Cash)</span>
              <Wallet className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div
              className={`text-lg font-black mt-1 ${
                inspectedPlayer.cash < 0
                  ? 'text-rose-500'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {inspectedPlayer.cash} <span className="text-xs font-semibold">م.ت</span>
            </div>
          </div>
        </InfoTooltip>

        <InfoTooltip
          title="جریان نقدی ماهانه (Monthly Cash Flow)"
          description="تفاوت کل درآمد (حقوق + درآمد غیرفعال) منهای کل هزینه‌های ماهانه. هر بار که از خانه «روز حقوق» عبور کنید، این مبلغ به حسابتان واریز می‌شود."
          tip="مراقب باشید با گرفتن وام زیاد، جریان نقدی ماهانه‌تان منفی نشود!"
          wrapperClassName="block"
        >
          <div className="rounded-xl bg-emerald-500/10 p-3 border border-emerald-500/30 cursor-help hover:border-emerald-400 transition">
            <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-300">
              <span>جریان نقدی ماهانه</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
            <div
              className={`text-lg font-black mt-1 ${
                summary.monthlyCashFlow >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-500'
              }`}
            >
              {inspectedPlayer.track === 'FAST_TRACK'
                ? `+${inspectedPlayer.fastTrackCashFlow}`
                : `${summary.monthlyCashFlow >= 0 ? '+' : ''}${
                    summary.monthlyCashFlow
                  }`}{' '}
              <span className="text-xs font-semibold">م.ت</span>
            </div>
          </div>
        </InfoTooltip>

        <InfoTooltip
          title="درآمد غیرفعال (Passive Income)"
          description="مجموع درآمد ماهانه‌ای که از دارایی‌های شما (کسب‌وکارها، املاک اجاره‌ای، صندوق درآمد ثابت و سهام سودده) بدون نیاز به کار مستقیم تولید می‌شود."
          tip="به محض اینکه این عدد از «کل هزینه‌های ماهانه» بیشتر شود، از چرخه روزمرگی خارج می‌شوید!"
          wrapperClassName="block"
        >
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-800/70 p-2.5 border border-slate-200/80 dark:border-slate-700/50 cursor-help hover:border-emerald-500/40 transition">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              درآمد غیرفعال
            </div>
            <div className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              +{summary.passiveIncome} م.ت
            </div>
          </div>
        </InfoTooltip>

        <InfoTooltip
          title="کل هزینه‌های ماهانه (Total Expenses)"
          description="مجموع هزینه جاری زندگی، اجاره/مسکن، اقساط بدهی‌ها و هزینه فرزندان. این خط هدفی است که درآمد غیرفعال شما باید از آن عبور کند."
          tip="با تسویه بدهی‌های اولیه یا وام بانکی می‌توانید این عدد را کاهش دهید و سریع‌تر آزاد شوید."
          wrapperClassName="block"
        >
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-800/70 p-2.5 border border-slate-200/80 dark:border-slate-700/50 cursor-help hover:border-rose-500/40 transition">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              کل هزینه‌های ماهانه
            </div>
            <div className="text-base font-black text-rose-600 dark:text-rose-400 mt-0.5">
              -{summary.totalExpenses} م.ت
            </div>
          </div>
        </InfoTooltip>
      </div>

      {/* Quick Loan & Repay Buttons */}
      {inspectedPlayer.track === 'RAT_RACE' && (
        <div className="grid grid-cols-2 gap-2">
          <InfoTooltip
            title="دریافت وام بانکی فوری"
            description="می‌توانید در مضارب ۱۰ م.ت وام بگیرید. به ازای هر ۱۰ م.ت وام، ماهانه ۱ م.ت (نرخ فشار ۱۰٪ ماهانه) به اقساط شما اضافه می‌شود."
            tip="فقط زمانی وام بگیرید که بازدهی ماهانه معامله بیشتر از ۱۰٪ باشد یا برای جلوگیری از ورشکستگی نیاز به نقدینگی داشته باشید."
            wrapperClassName="block"
          >
            <button
              onClick={() => setLoanModalMode('BORROW')}
              disabled={!canManageFinances}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold transition cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              گرفتن وام بانکی
            </button>
          </InfoTooltip>
          <InfoTooltip
            title="تسویه بدهی و کاهش اقساط"
            description="وام بانکی را در مضارب ۱۰ م.ت (یا کامل) و بدهی‌های اولیه را به‌صورت کامل تسویه کنید تا قسط ماهانه آن از هزینه‌هایتان حذف شود."
            tip="تسویه وام بانکی معادل یک سرمایه‌گذاری بدون ریسک با بازدهی ۱۰٪ ماهانه است!"
            wrapperClassName="block"
          >
            <button
              onClick={() => setLoanModalMode('REPAY')}
              disabled={!canManageFinances || inspectedPlayer.liabilities.length === 0}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5" />
              تسویه بدهی
            </button>
          </InfoTooltip>
        </div>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
        {[
          {
            id: 'STATEMENT' as const,
            label: 'سود و زیان',
            icon: Receipt,
            guideTitle: 'صورت سود و زیان (Income Statement)',
            guideDesc:
              'ریز درآمدهای ماهانه (حقوق + درآمد غیرفعال) و ریز هزینه‌های ماهانه (زندگی، اجاره، اقساط و فرزندان) را به شکل لحظه‌ای نشان می‌دهد.',
          },
          {
            id: 'BALANCE' as const,
            label: 'دارایی / بدهی',
            icon: Briefcase,
            guideTitle: 'ترازنامه (Balance Sheet)',
            guideDesc:
              'لیست کامل دارایی‌های خریداری‌شده (با امکان نقد کردن فوری صندوق درآمد ثابت) و تمام بدهی‌ها و اقساط شما.',
          },
          {
            id: 'CHART' as const,
            label: 'نمودار رشد',
            icon: BarChart3,
            guideTitle: 'نمودار رشد آزادی مالی',
            guideDesc:
              'روند رشد خط سبز (درآمد غیرفعال) در برابر خط قرمز (کل هزینه‌ها) را در طول دورهای بازی نمایش می‌دهد. لحظه عبور خط سبز از قرمز، خروج از چرخه است!',
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <InfoTooltip
              key={item.id}
              title={item.guideTitle}
              description={item.guideDesc}
              wrapperClassName="block"
            >
              <button
                onClick={() => setTab(item.id)}
                className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            </InfoTooltip>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'STATEMENT' && (
        <div className="space-y-3 text-xs tabular-nums">
          {/* Income */}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
            <div className="font-black text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" />
                درآمدها (Income)
              </span>
              <span>{summary.totalIncome} م.ت</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>حقوق ({inspectedPlayer.profession.title})</span>
              <span className="font-semibold">{summary.salary} م.ت</span>
            </div>
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>درآمد غیرفعال (دارایی‌ها)</span>
              <span className="font-bold">+{summary.passiveIncome} م.ت</span>
            </div>
          </div>

          {/* Expenses */}
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3 space-y-2">
            <div className="font-black text-rose-600 dark:text-rose-400 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                هزینه‌ها (Expenses)
              </span>
              <span>{summary.totalExpenses} م.ت</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>هزینه جاری زندگی</span>
              <span className="font-semibold">{summary.baseLivingExpense} م.ت</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>اجاره / مسکن</span>
              <span className="font-semibold">{summary.rentExpense} م.ت</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>اقساط بدهی‌ها و وام‌ها</span>
              <span className="font-semibold">{summary.liabilitiesPayment} م.ت</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>
                هزینه فرزندان ({inspectedPlayer.childrenCount} فرزند)
              </span>
              <span className="font-semibold">{summary.childrenExpense} م.ت</span>
            </div>
          </div>

          {/* Net Worth Summary */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-xs">
            <span className="text-slate-500">ارزش خالص دارایی (Net Worth)</span>
            <span className="font-black text-slate-800 dark:text-slate-100">
              {summary.netWorth} م.ت
            </span>
          </div>
        </div>
      )}

      {tab === 'BALANCE' && (
        <div className="space-y-4 text-xs tabular-nums max-h-[360px] overflow-y-auto pl-1">
          {/* Assets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-black text-emerald-600 dark:text-emerald-400">
              <span>دارایی‌ها ({inspectedPlayer.assets.length})</span>
              <span>ارزش کل: {summary.totalAssetsValue} م.ت</span>
            </div>
            {inspectedPlayer.assets.length === 0 ? (
              <div className="text-center py-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500">
                هنوز دارایی مولدی خریداری نشده است.
              </div>
            ) : (
              <div className="space-y-2">
                {inspectedPlayer.assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          {asset.title}
                          {asset.quantity > 1 && (
                            <span className="text-amber-500 mr-1">
                              (×{asset.quantity})
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {ASSET_TYPE_LABEL[asset.assetType]} | قیمت خرید:{' '}
                          {asset.unitCost} م.ت
                          {asset.debtAttached > 0 &&
                            ` | بدهی متصل: ${asset.debtAttached} م.ت`}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-black px-2 py-0.5 rounded-md text-[11px] ${
                          asset.monthlyCashFlow > 0
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                        }`}
                      >
                        {asset.monthlyCashFlow > 0
                          ? `+${asset.monthlyCashFlow}/ماه`
                          : 'سود سرمایه‌ای'}
                      </span>
                    </div>

                    {asset.liquidatableAnytime && canManageFinances && (
                      <button
                        onClick={() =>
                          playerLiquidateFixedIncome(inspectedPlayer.id, asset.id)
                        }
                        className="w-full py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 font-bold text-[11px] transition cursor-pointer"
                      >
                        نقد کردن فوری صندوق (+{asset.unitCost * asset.quantity} م.ت)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Liabilities */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between font-black text-rose-600 dark:text-rose-400">
              <span>بدهی‌ها ({inspectedPlayer.liabilities.length})</span>
              <span>قسط کل: {summary.liabilitiesPayment} م.ت/ماه</span>
            </div>
            {inspectedPlayer.liabilities.length === 0 ? (
              <div className="text-center py-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-emerald-500">
                بدون بدهی!
              </div>
            ) : (
              <div className="space-y-1.5">
                {inspectedPlayer.liabilities.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2"
                  >
                    <div>
                      <div className="font-bold">{l.title}</div>
                      <div className="text-[10px] text-slate-500">
                        اصل بدهی: {l.balance} م.ت
                      </div>
                    </div>
                    <span className="font-bold text-rose-500">
                      -{l.monthlyPayment}/ماه
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'CHART' && (
        <div className="space-y-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            مقایسه رشد <strong className="text-emerald-500">درآمد غیرفعال</strong> در برابر{' '}
            <strong className="text-rose-500">کل هزینه‌ها</strong> در طول دورهای بازی:
          </div>
          <div className="h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={inspectedPlayer.history}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="passiveGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.15)"
                />
                <XAxis
                  dataKey="turn"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: '#f8fafc',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="totalExpenses"
                  name="کل هزینه‌ها (م.ت)"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fill="url(#expenseGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="passiveIncome"
                  name="درآمد غیرفعال (م.ت)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#passiveGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {loanModalMode && (
        <LoanModal
          mode={loanModalMode}
          playerId={inspectedPlayer.id}
          onClose={() => setLoanModalMode(null)}
        />
      )}
    </div>
  );
};
