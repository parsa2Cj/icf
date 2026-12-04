import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Baby,
  Briefcase,
  Coins,
  Dices,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Rocket,
  Scale,
  Scissors,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingDown,
  Trophy,
} from 'lucide-react';
import { FAST_TRACK_SPACES, INNER_BOARD_SPACES } from '../../data/boardSpaces';
import { DREAMS } from '../../data/professions';
import {
  calculateFinancialSummary,
  FAST_TRACK_WIN_CASHFLOW_GAIN,
  MAX_LIFESTYLE_CUTS,
  MAX_SKILL_UPS,
  SKILL_UP_COST,
  SKILL_UP_SALARY_GAIN,
} from '../../engine/financeEngine';
import { useGameStore } from '../../store/gameStore';
import type { FastTrackSpaceType } from '../../types/cards';
import type { InnerSpaceType } from '../../types/game';
import { InfoTooltip } from '../ui/InfoTooltip';

const INNER_SPACE_GUIDE: Record<
  InnerSpaceType,
  { title: string; description: string; tip: string }
> = {
  PAYDAY: {
    title: 'خانه روز حقوق (Payday)',
    description:
      'با توقف یا حتی عبور از این خانه، مبلغ «جریان نقدی ماهانه» (کل درآمد منهای کل هزینه‌ها) به نقدینگی شما اضافه می‌شود.',
    tip: 'در حالت واقع‌گرایانه ایران، هر ۳ بار عبور از روز حقوق یک موج تورمی ۱۰٪ رخ می‌دهد.',
  },
  OPPORTUNITY: {
    title: 'خانه فرصت سرمایه‌گذاری (Opportunity)',
    description:
      'می‌توانید انتخاب کنید کارت «معامله کوچک» (زیر ۶۰ م.ت: طلا، سهام، صندوق، کسب‌وکار خرد) یا «معامله بزرگ» (بالای ۶۰ م.ت: کافه، SaaS، ملک) بکشید.',
    tip: 'این خانه‌ها موتور اصلی ساخت درآمد غیرفعال و خروج از چرخه هستند.',
  },
  MARKET: {
    title: 'خانه بازار (Market)',
    description:
      'رویدادهای بازار را فعال می‌کند: پیشنهاد خرید طلا، ارز، سهام، ملک یا خروج از کسب‌وکار با سود بالا، یا موج تورمی روی همه بازیکنان.',
    tip: 'اگر دارایی منطبق داشته باشید، حتی در نوبت دیگران هم می‌توانید بفروشید!',
  },
  DOODAD: {
    title: 'خانه خرج اضافه (Doodad)',
    description:
      'هزینه‌های غیرمنتظره و بدون بازگشت (مثل خرابی ماشین، خرید گوشی یا عروسی). برخی کارت‌ها گزینه خرید قسطی دارند.',
    tip: 'همیشه بخشی از نقدینگی را به‌عنوان صندوق اضطراری نگه دارید.',
  },
  MACRO_EVENT: {
    title: 'خانه رویداد اقتصاد کلان',
    description:
      'اتفاقات کلان اقتصادی مانند وام قرض‌الحسنه کم‌بهره، یارانه/عیدی، مالیات یا شوک ارزی.',
    tip: 'وام‌های کم‌بهره این خانه نصف وام عادی فشار قسط دارند!',
  },
  CHARITY: {
    title: 'خانه کار خیر (Charity)',
    description:
      'می‌توانید ۱۰٪ از کل درآمد ماهانه خود را اهدا کنید و در عوض تا ۳ نوبت آینده با ۲ تاس حرکت کنید.',
    tip: 'حرکت با ۲ تاس یعنی عبور سریع‌تر از روز حقوق و شکار فرصت‌های بیشتر.',
  },
  BABY: {
    title: 'خانه فرزند جدید (Baby)',
    description:
      'یک فرزند به خانواده اضافه می‌شود (حداکثر ۳ فرزند) و هزینه ماهانه شما بر اساس شغل افزایش می‌یابد.',
    tip: 'افزایش هزینه ماهانه باعث می‌شود خط خروج از چرخه کمی بالاتر برود.',
  },
  DOWNSIZED: {
    title: 'خانه تعدیل نیرو / رکود بازار',
    description:
      'پرداخت یک‌باره معادل کل هزینه‌های یک ماه و از دست دادن ۲ نوبت آینده (در مشاغل آزاد به نام رکود بازار نمایش داده می‌شود).',
    tip: 'اگر نقدینگی منفی شود، باید با وام یا فروش اضطراری آن را جبران کنید.',
  },
};

function getInnerGridPos(index: number): { row: number; col: number } {
  if (index <= 6) return { row: 1, col: index + 1 };
  if (index <= 11) return { row: index - 5, col: 7 };
  if (index <= 18) return { row: 7, col: 7 - (index - 12) };
  return { row: 7 - (index - 18), col: 1 };
}

function getFastTrackGridPos(index: number): { row: number; col: number } {
  if (index <= 5) return { row: 1, col: index + 1 };
  if (index <= 8) return { row: index - 4, col: 6 };
  if (index <= 14) return { row: 5, col: 6 - (index - 9) };
  return { row: 5 - (index - 14), col: 1 };
}

const INNER_STYLE: Record<
  InnerSpaceType,
  { bg: string; border: string; text: string; icon: React.ReactNode }
> = {
  PAYDAY: {
    bg: 'bg-amber-500/15 dark:bg-amber-500/15',
    border: 'border-amber-500/50',
    text: 'text-amber-700 dark:text-amber-300',
    icon: <Coins className="w-3.5 h-3.5" />,
  },
  OPPORTUNITY: {
    bg: 'bg-emerald-500/12 dark:bg-emerald-500/12',
    border: 'border-emerald-500/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: <Briefcase className="w-3.5 h-3.5" />,
  },
  MARKET: {
    bg: 'bg-sky-500/12 dark:bg-sky-500/12',
    border: 'border-sky-500/40',
    text: 'text-sky-700 dark:text-sky-300',
    icon: <Store className="w-3.5 h-3.5" />,
  },
  DOODAD: {
    bg: 'bg-rose-500/12 dark:bg-rose-500/12',
    border: 'border-rose-500/40',
    text: 'text-rose-700 dark:text-rose-300',
    icon: <ShoppingBag className="w-3.5 h-3.5" />,
  },
  MACRO_EVENT: {
    bg: 'bg-violet-500/12 dark:bg-violet-500/12',
    border: 'border-violet-500/40',
    text: 'text-violet-700 dark:text-violet-300',
    icon: <Landmark className="w-3.5 h-3.5" />,
  },
  CHARITY: {
    bg: 'bg-teal-500/12 dark:bg-teal-500/12',
    border: 'border-teal-500/40',
    text: 'text-teal-700 dark:text-teal-300',
    icon: <HeartHandshake className="w-3.5 h-3.5" />,
  },
  BABY: {
    bg: 'bg-pink-500/12 dark:bg-pink-500/12',
    border: 'border-pink-500/40',
    text: 'text-pink-700 dark:text-pink-300',
    icon: <Baby className="w-3.5 h-3.5" />,
  },
  DOWNSIZED: {
    bg: 'bg-red-500/15 dark:bg-red-500/15',
    border: 'border-red-500/50',
    text: 'text-red-700 dark:text-red-300',
    icon: <TrendingDown className="w-3.5 h-3.5" />,
  },
};

const FAST_STYLE: Record<
  FastTrackSpaceType,
  { bg: string; border: string; text: string; icon: React.ReactNode }
> = {
  FAST_PAYDAY: {
    bg: 'bg-amber-500/20',
    border: 'border-amber-500/60',
    text: 'text-amber-700 dark:text-amber-300',
    icon: <Coins className="w-3.5 h-3.5" />,
  },
  FAST_DEAL: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/45',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: <Rocket className="w-3.5 h-3.5" />,
  },
  DREAM: {
    bg: 'bg-amber-400/20',
    border: 'border-amber-400/70',
    text: 'text-amber-700 dark:text-amber-200',
    icon: <Trophy className="w-3.5 h-3.5" />,
  },
  FAST_TAX: {
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/50',
    text: 'text-rose-700 dark:text-rose-300',
    icon: <TrendingDown className="w-3.5 h-3.5" />,
  },
  FAST_LAWSUIT: {
    bg: 'bg-red-500/15',
    border: 'border-red-500/50',
    text: 'text-red-700 dark:text-red-300',
    icon: <Scale className="w-3.5 h-3.5" />,
  },
  FAST_CHARITY: {
    bg: 'bg-teal-500/15',
    border: 'border-teal-500/50',
    text: 'text-teal-700 dark:text-teal-300',
    icon: <HeartHandshake className="w-3.5 h-3.5" />,
  },
};

export const GameBoard: React.FC = () => {
  const {
    players,
    currentPlayerIndex,
    hasRolledThisTurn,
    usedStrategicActionThisTurn,
    goldMarketPrice,
    goldPriceTrend,
    isRollingDice,
    lastDice,
    activeModal,
    logs,
    rollDice,
    endTurn,
    actionUpgradeSkill,
    actionCutLifestyle,
    actionBuyLiveGold,
    actionSellAllGoldAtMarket,
    actionBuyFixedIncomeDirect,
  } = useGameStore();

  const [actionToast, setActionToast] = useState<string | null>(null);
  const currentPlayer = players[currentPlayerIndex];
  const isSolo = players.length === 1;
  const [viewTrack, setViewTrack] = useState<'RAT_RACE' | 'FAST_TRACK'>(
    currentPlayer?.track ?? 'RAT_RACE'
  );

  useEffect(() => {
    if (currentPlayer) {
      setViewTrack(currentPlayer.track);
    }
  }, [currentPlayer?.id, currentPlayer?.track]);

  if (!currentPlayer) return null;

  const summary = calculateFinancialSummary(currentPlayer);
  const canRollTwo =
    currentPlayer.charityTurnsLeft > 0 || currentPlayer.track === 'FAST_TRACK';
  const isHumanTurn = !currentPlayer.isBot;
  const playerDream = DREAMS.find((d) => d.id === currentPlayer.dreamId);

  const ftGain =
    currentPlayer.fastTrackCashFlow - currentPlayer.fastTrackInitialCashFlow;
  const ftProgress = Math.min(
    100,
    Math.max(0, Math.round((ftGain / FAST_TRACK_WIN_CASHFLOW_GAIN) * 100))
  );

  const centerPanel = (
    <div className="flex flex-col justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 backdrop-blur-sm h-full overflow-hidden">
      {/* Top: Active Player & Freedom Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/20"
              style={{ backgroundColor: currentPlayer.color }}
            />
            <span className="text-xs sm:text-sm font-black truncate">
              نوبت {currentPlayer.name}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
              {currentPlayer.profession.title}
            </span>
          </div>
          {currentPlayer.charityTurnsLeft > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-600 dark:text-teal-300 font-bold shrink-0">
              ۲ تاس ({currentPlayer.charityTurnsLeft} نوبت)
            </span>
          )}
        </div>

        {/* Progress bar */}
        {currentPlayer.track === 'RAT_RACE' ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                پیشرفت آزادی مالی (خروج از چرخه)
                <InfoTooltip
                  title="شرط خروج از چرخه روزمرگی"
                  description="لحظه‌ای که «درآمد غیرفعال» شما از «کل هزینه‌های ماهانه» بیشتر شود (۱۰۰٪)، از چرخه روزمرگی خارج و وارد مسیر سریع می‌شوید."
                  tip="با خرید دارایی‌های پرجریان نقدی یا تسویه بدهی‌های سنگین، این نوار را سریع‌تر پر کنید."
                />
              </span>
              <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {summary.freedomPercent}% ({summary.passiveIncome} /{' '}
                {summary.totalExpenses} م.ت)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-500 transition-all duration-500"
                style={{ width: `${Math.min(100, summary.freedomPercent)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                مسیر سریع — هدف: +{FAST_TRACK_WIN_CASHFLOW_GAIN} م.ت یا خرید رویا
                <InfoTooltip
                  title="شرایط پیروزی در مسیر سریع"
                  description="برای برنده شدن در بازی کافی است یا روی خانه رویای انتخابی خود بیفتید و آن را بخرید، یا با خرید معاملات کلان، جریان نقدی مسیر سریع را ۵۰۰ م.ت بیشتر از زمان ورود کنید."
                  tip="در مسیر سریع، جریان نقدی شما هنگام ورود ۱۰ برابر درآمد غیرفعال قبلی می‌شود."
                />
              </span>
              <span className="font-black text-amber-600 dark:text-amber-300 tabular-nums">
                +{ftGain} / {FAST_TRACK_WIN_CASHFLOW_GAIN} م.ت
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-amber-400 to-orange-500 transition-all duration-500"
                style={{ width: `${ftProgress}%` }}
              />
            </div>
            {playerDream && (
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                رویای شما: {playerDream.icon} {playerDream.title} ({playerDream.cost} م.ت)
              </div>
            )}
          </div>
        )}
      </div>

      {/* Middle: Dice & Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 py-1">
        {/* Dice Visual */}
        <div className="flex items-center gap-2">
          {lastDice.map((val, idx) => (
            <div
              key={idx}
              className={`w-11 h-11 rounded-xl border-2 border-emerald-500/50 bg-white dark:bg-slate-950 flex items-center justify-center text-xl font-black tabular-nums shadow-md ${
                isRollingDice ? 'animate-dice-roll' : ''
              }`}
            >
              {val}
            </div>
          ))}
        </div>

        {/* Roll / End Turn Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!isHumanTurn ? (
            <div className="px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-300 text-xs font-bold">
              ربات در حال تصمیم‌گیری...
            </div>
          ) : !hasRolledThisTurn || isSolo ? (
            <>
              <button
                onClick={() => {
                  setActionToast(null);
                  rollDice(1);
                }}
                disabled={isRollingDice || Boolean(activeModal)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition active:scale-95 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                {currentPlayer.skippedTurns > 0
                  ? 'عبور از نوبت محرومیت'
                  : isSolo && hasRolledThisTurn
                  ? 'انداختن تاس (دور بعدی)'
                  : 'انداختن تاس (۱)'}
              </button>
              {canRollTwo && currentPlayer.skippedTurns === 0 && (
                <button
                  onClick={() => {
                    setActionToast(null);
                    rollDice(2);
                  }}
                  disabled={isRollingDice || Boolean(activeModal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm shadow-md shadow-amber-500/20 transition active:scale-95 cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  ۲ تاس
                </button>
              )}
            </>
          ) : (
            <button
              onClick={endTurn}
              disabled={Boolean(activeModal)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 text-white dark:text-slate-950 font-black text-xs sm:text-sm transition active:scale-95 cursor-pointer"
            >
              پایان نوبت
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom: Recent Event Logs */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1 overflow-y-auto max-h-28 sm:max-h-36">
        <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 pb-0.5">
          <span className="font-bold flex items-center gap-1">
            رویدادهای اخیر بازی
            <InfoTooltip
              title="لاگ زنده رویدادها"
              description="تمام اتفاقات مهم هر دور (دریافت حقوق، خرید/فروش دارایی، موج‌های تورم، تصمیمات ربات و خروج از چرخه) به ترتیب زمان در اینجا ثبت می‌شوند."
              tip="سبز: سود/خرید، قرمز: هزینه/تورم، طلایی: رویدادهای ویژه و حقوق کلان."
            />
          </span>
        </div>
        {logs.slice(0, 8).map((entry) => (
          <div
            key={entry.id}
            className={`text-[11px] leading-relaxed px-2 py-1 rounded-lg ${
              entry.tone === 'positive'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : entry.tone === 'negative'
                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : entry.tone === 'gold'
                ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 font-medium'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <span className="opacity-60 tabular-nums ml-1">[{entry.turn}]</span>
            {entry.message}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Track View Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <InfoTooltip
            title="چرخه روزمرگی (فاز ۱)"
            description="مسیر ۲۴ خانه‌ای شروع بازی که در آن باید با خرید دارایی‌های مولد و مدیریت تورم، درآمد غیرفعال خود را از هزینه‌های زندگی بیشتر کنید."
          >
            <button
              onClick={() => setViewTrack('RAT_RACE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewTrack === 'RAT_RACE'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              چرخه روزمرگی (۲۴ خانه)
            </button>
          </InfoTooltip>
          <InfoTooltip
            title="مسیر سریع (فاز ۲)"
            description="مسیر ۱۸ خانه‌ای معاملات کلان، کارخانه‌ها، برج‌سازی و رویاهای مالی. پس از خروج از چرخه روزمرگی وارد این لایه می‌شوید."
          >
            <button
              onClick={() => setViewTrack('FAST_TRACK')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewTrack === 'FAST_TRACK'
                  ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              مسیر سریع (۱۸ خانه)
            </button>
          </InfoTooltip>
        </div>

        <InfoTooltip
          title="واحد پولی بازی (م.ت)"
          description="تمامی مبالغ بازی بر حسب میلیون تومان (م.ت) نمایش داده می‌شوند تا خوانایی صورت مالی بالا باشد. برای مثال 25 م.ت معادل ۲۵ میلیون تومان است."
          showIcon
        >
          <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block cursor-help">
            واحد مبالغ: <strong className="text-slate-700 dark:text-slate-200">میلیون تومان (م.ت)</strong>
          </div>
        </InfoTooltip>
      </div>

      {/* Board Grid */}
      {viewTrack === 'RAT_RACE' ? (
        <div
          className="grid gap-1.5 sm:gap-2"
          style={{
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(7, minmax(66px, auto))',
          }}
        >
          {INNER_BOARD_SPACES.map((space) => {
            const pos = getInnerGridPos(space.index);
            const style = INNER_STYLE[space.type];
            const occupants = players.filter(
              (p) =>
                p.track === 'RAT_RACE' &&
                !p.isBankruptEliminated &&
                p.position === space.index
            );
            const isCurrentHere =
              currentPlayer.track === 'RAT_RACE' &&
              currentPlayer.position === space.index;

            const guide = INNER_SPACE_GUIDE[space.type];

            return (
              <div
                key={space.index}
                style={{ gridRow: pos.row, gridColumn: pos.col }}
                className="h-full"
              >
                <InfoTooltip
                  title={`خانه ${space.index + 1}: ${guide.title}`}
                  description={guide.description}
                  tip={guide.tip}
                  wrapperClassName="block h-full w-full"
                >
                  <div
                    className={`relative h-full w-full rounded-xl border p-1.5 flex flex-col items-center justify-between text-center transition cursor-help ${
                      style.bg
                    } ${style.border} ${
                      isCurrentHere
                        ? 'ring-2 ring-emerald-400 shadow-md shadow-emerald-500/20 scale-[1.02] z-10'
                        : 'hover:brightness-110'
                    }`}
                  >
                    <span className="absolute top-1 right-1.5 text-[9px] opacity-50 tabular-nums font-bold">
                      {space.index + 1}
                    </span>
                    <div className={`mt-1 ${style.text}`}>{style.icon}</div>
                    <div
                      className={`text-[10px] sm:text-[11px] font-bold leading-tight ${style.text}`}
                    >
                      {space.shortLabel}
                    </div>

                    {/* Player Tokens */}
                    <div className="flex items-center justify-center gap-1 min-h-[16px]">
                      {occupants.map((p) => (
                        <span
                          key={p.id}
                          title={p.name}
                          className="w-4 h-4 rounded-full border-2 border-white dark:border-slate-950 shadow-sm flex items-center justify-center text-[8px] font-black text-slate-950"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.name.slice(0, 1)}
                        </span>
                      ))}
                    </div>
                  </div>
                </InfoTooltip>
              </div>
            );
          })}

          {/* Center Dashboard */}
          <div
            style={{ gridRow: '2 / 7', gridColumn: '2 / 7' }}
            className="min-h-[300px]"
          >
            {centerPanel}
          </div>
        </div>
      ) : (
        <div
          className="grid gap-1.5 sm:gap-2"
          style={{
            gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(5, minmax(76px, auto))',
          }}
        >
          {FAST_TRACK_SPACES.map((space) => {
            const pos = getFastTrackGridPos(space.index);
            const style = FAST_STYLE[space.type];
            const occupants = players.filter(
              (p) =>
                p.track === 'FAST_TRACK' &&
                !p.isBankruptEliminated &&
                p.position === space.index
            );
            const isMyDream =
              space.type === 'DREAM' && space.dreamId === currentPlayer.dreamId;
            const isCurrentHere =
              currentPlayer.track === 'FAST_TRACK' &&
              currentPlayer.position === space.index;

            const ftTip =
              space.type === 'FAST_DEAL' && space.monthlyCashFlow
                ? `هزینه ورود: ${space.cost} م.ت | افزایش جریان نقدی: +${space.monthlyCashFlow} م.ت`
                : isMyDream
                ? 'این رویای انتخابی شماست! با خرید آن برنده بازی می‌شوید.'
                : space.type === 'DREAM'
                ? `هزینه رویا: ${space.cost} م.ت`
                : undefined;

            return (
              <div
                key={space.index}
                style={{ gridRow: pos.row, gridColumn: pos.col }}
                className="h-full"
              >
                <InfoTooltip
                  title={space.title}
                  description={space.description}
                  tip={ftTip}
                  wrapperClassName="block h-full w-full"
                >
                  <div
                    className={`relative h-full w-full rounded-xl border p-1.5 flex flex-col items-center justify-between text-center transition cursor-help ${
                      style.bg
                    } ${style.border} ${
                      isMyDream ? 'ring-2 ring-amber-400' : ''
                    } ${
                      isCurrentHere
                        ? 'ring-2 ring-emerald-400 shadow-lg scale-[1.02] z-10'
                        : 'hover:brightness-110'
                    }`}
                  >
                    <div className={`mt-0.5 ${style.text}`}>{style.icon}</div>
                    <div
                      className={`text-[9px] sm:text-[10px] font-bold leading-tight line-clamp-2 ${style.text}`}
                    >
                      {space.title}
                    </div>
                    {space.cost && (
                      <div className="text-[9px] opacity-80 tabular-nums font-semibold">
                        {space.cost} م.ت
                      </div>
                    )}

                    <div className="flex items-center justify-center gap-1 min-h-[14px]">
                      {occupants.map((p) => (
                        <span
                          key={p.id}
                          title={p.name}
                          className="w-4 h-4 rounded-full border-2 border-white dark:border-slate-950 shadow-sm flex items-center justify-center text-[8px] font-black text-slate-950"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.name.slice(0, 1)}
                        </span>
                      ))}
                    </div>
                  </div>
                </InfoTooltip>
              </div>
            );
          })}

          {/* Center Dashboard */}
          <div
            style={{ gridRow: '2 / 5', gridColumn: '2 / 6' }}
            className="min-h-[260px]"
          >
            {centerPanel}
          </div>
        </div>
      )}

      {/* Strategic Actions & Live Free Market Bar (Rat Race, Human Turn) */}
      {isHumanTurn && currentPlayer.track === 'RAT_RACE' && (() => {
        const goldUnits = currentPlayer.assets
          .filter((a) => a.symbol === 'GOLD_18K')
          .reduce((s, a) => s + a.quantity, 0);
        const disabledAll = Boolean(activeModal) || isRollingDice;

        const runAction = (fn: () => { error?: string }) => {
          const res = fn();
          setActionToast(res.error ?? null);
        };

        return (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-black flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                اقدامات استراتژیک و بازار آزاد (اختیاری در هر دور)
                <InfoTooltip
                  title="آزادی عمل و تصمیم‌گیری در هر دور"
                  description="منتظر شانس تاس نمانید! در هر دور می‌توانید مستقیماً طلای آب‌شده به نرخ روز معامله کنید، پول بیکار را در صندوق درآمد ثابت پارک کنید، یا مهارت شغلی خود را ارتقا دهید و هزینه‌های زندگی را بهینه کنید."
                  tip="خرید طلا در کف قیمتی و فروش در سقف، سرمایه اولیه عالی برای معاملات بزرگ می‌سازد."
                />
              </div>
              {actionToast && (
                <span className="text-[11px] font-bold text-rose-500">
                  {actionToast}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 text-xs tabular-nums">
              {/* 1. Live Gold Market */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    نرخ روز طلا
                  </span>
                  <span className="font-black flex items-center gap-0.5 text-amber-600 dark:text-amber-300">
                    {goldMarketPrice} م.ت
                    {goldPriceTrend === 'UP' && (
                      <ArrowUp className="w-3 h-3 text-emerald-500" />
                    )}
                    {goldPriceTrend === 'DOWN' && (
                      <ArrowDown className="w-3 h-3 text-rose-500" />
                    )}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => runAction(() => actionBuyLiveGold(1))}
                    disabled={disabledAll || currentPlayer.cash < goldMarketPrice}
                    className="flex-1 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-[11px] cursor-pointer"
                  >
                    خرید ۱ واحد
                  </button>
                  <button
                    onClick={() => runAction(() => actionSellAllGoldAtMarket())}
                    disabled={disabledAll || goldUnits === 0}
                    className="flex-1 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 font-bold text-[11px] cursor-pointer"
                  >
                    فروش ({goldUnits})
                  </button>
                </div>
              </div>

              {/* 2. Fixed Income Direct */}
              <InfoTooltip
                title="خرید مستقیم صندوق درآمد ثابت"
                description="هر زمان پول نقد بیکار دارید می‌توانید یک واحد ۲۰ م.ت صندوق درآمد ثابت بخرید (+۰.۵ م.ت/ماه) و هر وقت خواستید بدون جریمه نقد کنید."
                wrapperClassName="block h-full"
              >
                <button
                  onClick={() => runAction(() => actionBuyFixedIncomeDirect())}
                  disabled={disabledAll || currentPlayer.cash < 20}
                  className="w-full h-full text-right rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/15 disabled:opacity-40 p-2.5 flex flex-col justify-between gap-1.5 transition cursor-pointer"
                >
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                    <span>صندوق درآمد ثابت</span>
                    <Landmark className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    خرید ۲۰ م.ت → <strong>+۰.۵ م.ت/ماه</strong>
                  </div>
                </button>
              </InfoTooltip>

              {/* 3. Upgrade Skill */}
              <InfoTooltip
                title="دوره تخصصی و ارتقای مهارت"
                description={`با سرمایه‌گذاری ${SKILL_UP_COST} م.ت روی مهارت خود، حقوق ماهانه‌تان برای همیشه +${SKILL_UP_SALARY_GAIN} م.ت افزایش می‌یابد (حداکثر ${MAX_SKILL_UPS} بار، یک اقدام مدیریتی در هر دور).`}
                wrapperClassName="block h-full"
              >
                <button
                  onClick={() => runAction(() => actionUpgradeSkill())}
                  disabled={
                    disabledAll ||
                    usedStrategicActionThisTurn ||
                    currentPlayer.cash < SKILL_UP_COST ||
                    (currentPlayer.skillUpCount ?? 0) >= MAX_SKILL_UPS
                  }
                  className="w-full h-full text-right rounded-xl border border-sky-500/30 bg-sky-500/5 hover:bg-sky-500/15 disabled:opacity-40 p-2.5 flex flex-col justify-between gap-1.5 transition cursor-pointer"
                >
                  <div className="font-bold text-sky-600 dark:text-sky-400 flex items-center justify-between">
                    <span>
                      ارتقای مهارت ({currentPlayer.skillUpCount ?? 0}/
                      {MAX_SKILL_UPS})
                    </span>
                    <GraduationCap className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {SKILL_UP_COST} م.ت → <strong>+{SKILL_UP_SALARY_GAIN} م.ت حقوق</strong>
                  </div>
                </button>
              </InfoTooltip>

              {/* 4. Cut Lifestyle Expenses */}
              <InfoTooltip
                title="بهینه‌سازی هزینه‌های زندگی"
                description="با پرداخت ۸ م.ت هزینه تغییر سبک زندگی و بودجه‌بندی، ۱۰٪ از هزینه جاری زندگی شما برای همیشه کم می‌شود و خط خروج از چرخه پایین‌تر می‌آید (حداکثر ۳ بار)."
                wrapperClassName="block h-full"
              >
                <button
                  onClick={() => runAction(() => actionCutLifestyle())}
                  disabled={
                    disabledAll ||
                    usedStrategicActionThisTurn ||
                    currentPlayer.cash < 8 ||
                    (currentPlayer.lifestyleCutCount ?? 0) >= MAX_LIFESTYLE_CUTS
                  }
                  className="w-full h-full text-right rounded-xl border border-violet-500/30 bg-violet-500/5 hover:bg-violet-500/15 disabled:opacity-40 p-2.5 flex flex-col justify-between gap-1.5 transition cursor-pointer"
                >
                  <div className="font-bold text-violet-600 dark:text-violet-400 flex items-center justify-between">
                    <span>
                      کاهش هزینه ({currentPlayer.lifestyleCutCount ?? 0}/
                      {MAX_LIFESTYLE_CUTS})
                    </span>
                    <Scissors className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    ۸ م.ت → <strong>-۱۰٪ هزینه جاری</strong>
                  </div>
                </button>
              </InfoTooltip>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
