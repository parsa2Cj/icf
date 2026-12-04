import React from 'react';
import { Flame, Moon, RotateCcw, Sun, TrendingUp } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { InfoTooltip } from '../ui/InfoTooltip';

export const Header: React.FC = () => {
  const {
    turn,
    difficulty,
    inflationIndex,
    inflationWaveCount,
    players,
    currentPlayerIndex,
    theme,
    toggleTheme,
    resetToSetup,
  } = useGameStore();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Turn */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 shadow-md shadow-emerald-500/20">
            <TrendingUp className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-black tracking-tight">
                خروج از چرخه
              </h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                دور {turn}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {difficulty === 'IRAN_REALISTIC' ? (
                <InfoTooltip
                  title="شاخص تورم اقتصاد ایران"
                  description="این ضریب نشان‌دهنده رشد تجمعی تورم از ابتدای بازی است. در هر موج تورمی (هر ۳ روز حقوق یا کارت موج تورمی)، هزینه‌های جاری و اجاره ۱۰٪ افزایش و قیمت پایه طلا، ارز و مسکن ۱۰٪ رشد می‌کند."
                  tip="دارایی‌های طلا، ارز و ملک سپر تورمی شما هستند."
                  showIcon
                >
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium tabular-nums cursor-help">
                    <Flame className="w-3 h-3" />
                    شاخص تورم: ×{inflationIndex.toFixed(2)} ({inflationWaveCount} موج)
                  </span>
                </InfoTooltip>
              ) : (
                <InfoTooltip
                  title="حالت آموزشی (بدون تورم)"
                  description="در این حالت، موج‌های تورمی هزینه‌های زندگی شما را افزایش نمی‌دهند تا بتوانید با آرامش مکانیک صورت مالی و خرید دارایی‌ها را تمرین کنید."
                  showIcon
                >
                  <span className="cursor-help">حالت آموزشی (بدون تورم)</span>
                </InfoTooltip>
              )}
            </div>
          </div>
        </div>

        {/* Players Status Strip */}
        <div className="hidden lg:flex items-center gap-2">
          {players.map((p, idx) => {
            const isCurrent = idx === currentPlayerIndex;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition ${
                  isCurrent
                    ? 'border-emerald-500 bg-emerald-500/10 font-bold shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <span>{p.name}</span>
                {p.track === 'FAST_TRACK' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 font-bold">
                    مسیر سریع
                  </span>
                )}
                <span className="tabular-nums text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {p.cash} م.ت
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            title="تغییر تم روشن/تیره"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>
          <button
            onClick={resetToSetup}
            title="بازی جدید"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">بازی جدید</span>
          </button>
        </div>
      </div>
    </header>
  );
};
