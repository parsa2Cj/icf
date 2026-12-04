import React, { useState } from 'react';
import {
  Bot,
  Flame,
  GraduationCap,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  User,
  Users,
} from 'lucide-react';
import { DREAMS, PLAYER_COLORS, PROFESSIONS } from '../../data/professions';
import { useGameStore } from '../../store/gameStore';
import type { GameDifficulty, GameMode, PlayerSetupConfig } from '../../types/game';
import { InfoTooltip } from '../ui/InfoTooltip';

const BOT_NAMES = ['ربات سرمایه‌گذار', 'ربات بازارساز', 'ربات جسور'];

export const SetupScreen: React.FC = () => {
  const { startGame, theme, toggleTheme, soloBestTurns } = useGameStore();
  const [mode, setMode] = useState<GameMode>('SOLO');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('IRAN_REALISTIC');
  const [playerCount, setPlayerCount] = useState<number>(1);

  const [configs, setConfigs] = useState<PlayerSetupConfig[]>([
    {
      name: 'بازیکن ۱',
      professionId: 'teacher',
      dreamId: 'world-tour',
      isBot: false,
      color: PLAYER_COLORS[0],
    },
    {
      name: BOT_NAMES[0],
      professionId: 'developer',
      dreamId: 'coastal-villa',
      isBot: true,
      color: PLAYER_COLORS[1],
    },
    {
      name: BOT_NAMES[1],
      professionId: 'shopkeeper',
      dreamId: 'free-school',
      isBot: true,
      color: PLAYER_COLORS[2],
    },
    {
      name: BOT_NAMES[2],
      professionId: 'doctor',
      dreamId: 'tech-foundation',
      isBot: true,
      color: PLAYER_COLORS[3],
    },
  ]);

  const activeCount = mode === 'SOLO' ? 1 : playerCount;

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    if (nextMode === 'SOLO') {
      setPlayerCount(1);
    } else if (playerCount < 2) {
      setPlayerCount(2);
    }
    setConfigs((prev) =>
      prev.map((c, idx) => {
        if (idx === 0) return { ...c, isBot: false };
        const isBot = nextMode === 'VS_AI';
        return {
          ...c,
          isBot,
          name: isBot ? BOT_NAMES[idx - 1] : `بازیکن ${idx + 1}`,
        };
      })
    );
  };

  const updateConfig = (idx: number, patch: Partial<PlayerSetupConfig>) => {
    setConfigs((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const handleStart = () => {
    const selected = configs.slice(0, activeCount).map((c, idx) => ({
      ...c,
      name: c.name.trim() || (c.isBot ? BOT_NAMES[idx - 1] : `بازیکن ${idx + 1}`),
      isBot: mode === 'VS_AI' && idx > 0,
    }));
    startGame(mode, difficulty, selected);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top Hero */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              شبیه‌ساز مدیریت مالی بومی‌شده اقتصاد ایران
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              خروج از چرخه{' '}
              <span className="text-emerald-500 font-extrabold text-xl sm:text-2xl">
                ExitTheLoop
              </span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
              با خرید دارایی‌های مولد، چانه‌زنی در معاملات، ترید طلا و مدیریت بدهی و تورم، درآمد غیرفعال خود را از کل هزینه‌های زندگی بیشتر کنید و از «چرخه روزمرگی» وارد «مسیر سریع» شوید.
            </p>
            {soloBestTurns !== null && (
              <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs font-bold tabular-nums">
                🏆 بهترین رکورد تک‌نفره شما: پیروزی در {soloBestTurns} دور
              </div>
            )}
          </div>
          <button
            onClick={toggleTheme}
            className="self-start sm:self-center inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                حالت روشن
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" />
                حالت تیره
              </>
            )}
          </button>
        </div>

        {/* Mode & Difficulty Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Game Mode */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-500" />
              حالت بازی
              <InfoTooltip
                title="راهنمای حالت‌های بازی"
                description="در حالت تک‌نفره با خودتان رقابت می‌کنید. در حالت مقابل ربات، ۱ تا ۳ ربات هوشمند بر اساس بازدهی (ROI) معامله می‌کنند. در حالت چندنفره حضوری (Pass & Play) می‌توانید کارت‌های فرصت را به بازیکنان دیگر هم بفروشید."
                tip="برای شروع سریع، بازی مقابل ۱ ربات تجربه جذابی می‌سازد."
              />
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'SOLO' as GameMode, label: 'تک‌نفره', icon: User },
                { id: 'VS_AI' as GameMode, label: 'مقابل ربات', icon: Bot },
                {
                  id: 'PASS_AND_PLAY' as GameMode,
                  label: 'چندنفره حضوری',
                  icon: Users,
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleModeChange(item.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {mode !== 'SOLO' && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  تعداد کل بازیکنان:
                </span>
                <div className="flex gap-1.5">
                  {[2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setPlayerCount(num)}
                      className={`w-9 h-8 rounded-lg text-xs font-bold tabular-nums transition cursor-pointer ${
                        playerCount === num
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Economy Difficulty */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-500" />
              سختی اقتصاد بازی
              <InfoTooltip
                title="تفاوت حالت واقع‌گرایانه و آموزشی"
                description="در حالت واقع‌گرایانه ایران، هر ۳ بار عبور از روز حقوق یا کشیدن کارت موج تورمی، هزینه‌های زندگی و اجاره ۱۰٪ و قیمت پایه طلا، ارز و املاک به همان نسبت رشد می‌کند."
                tip="در اقتصاد تورمی، نگه‌داشتن پول نقد راکد باعث افت قدرت خرید می‌شود؛ سریع‌تر دارایی بخرید!"
              />
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setDifficulty('IRAN_REALISTIC')}
                className={`text-right p-3.5 rounded-xl border transition cursor-pointer ${
                  difficulty === 'IRAN_REALISTIC'
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Flame className="w-4 h-4" />
                  واقع‌گرایانه ایران (با تورم)
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  هر ۳ روز حقوق یا کارت موج تورمی، هزینه‌های زندگی و قیمت پایه طلا/ملک ۱۰٪ رشد می‌کند.
                </p>
              </button>

              <button
                onClick={() => setDifficulty('TUTORIAL')}
                className={`text-right p-3.5 rounded-xl border transition cursor-pointer ${
                  difficulty === 'TUTORIAL'
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <GraduationCap className="w-4 h-4" />
                  حالت آموزشی (بدون تورم)
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  هزینه‌های پایه ثابت می‌مانند تا بدون فشار تورم، مکانیک صورت مالی و دارایی‌ها را یاد بگیرید.
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Players Configuration */}
        <div className="space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            انتخاب شغل و رویای مالی بازیکنان
            <InfoTooltip
              title="چرا شغل‌های پردرآمد الزاماً آسان‌تر نیستند؟"
              description="هدف خروج از چرخه، رساندن «درآمد غیرفعال» به عددی بالاتر از «کل هزینه‌های ماهانه» است. مثلاً پزشک حقوق بالایی دارد اما هزینه‌ها و بدهی اولیه‌اش هم بسیار سنگین‌تر از معلم است."
              tip="به ستون «کل هزینه» و «جریان نقد» هر شغل دقت کنید."
            />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {configs.slice(0, activeCount).map((cfg, idx) => {
              const prof =
                PROFESSIONS.find((p) => p.id === cfg.professionId) ??
                PROFESSIONS[0];
              const totalExp =
                prof.baseLivingExpense +
                prof.rentExpense +
                prof.initialLiabilities.reduce((s, l) => s + l.monthlyPayment, 0);
              const cashFlow = prof.salary - totalExp;

              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: cfg.color }}
                      />
                      <input
                        type="text"
                        value={cfg.name}
                        onChange={(e) =>
                          updateConfig(idx, { name: e.target.value })
                        }
                        className="w-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold focus:outline-none focus:border-emerald-500"
                        placeholder={`نام بازیکن ${idx + 1}`}
                      />
                    </div>
                    <span
                      className={`text-[11px] px-2.5 py-1 rounded-full font-semibold ${
                        mode === 'VS_AI' && idx > 0
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {mode === 'VS_AI' && idx > 0 ? 'ربات AI' : 'انسان'}
                    </span>
                  </div>

                  {/* Profession Select */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      شغل اولیه
                    </label>
                    <select
                      value={cfg.professionId}
                      onChange={(e) =>
                        updateConfig(idx, { professionId: e.target.value })
                      }
                      className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none focus:border-emerald-500"
                    >
                      {PROFESSIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} (حقوق {p.salary} م.ت)
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-4 gap-1.5 pt-1 text-center tabular-nums">
                      <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-1.5">
                        <div className="text-[10px] text-slate-500">حقوق</div>
                        <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {prof.salary}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-1.5">
                        <div className="text-[10px] text-slate-500">کل هزینه</div>
                        <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                          {totalExp}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-1.5">
                        <div className="text-[10px] text-slate-500">جریان نقد</div>
                        <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                          +{cashFlow}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-1.5">
                        <div className="text-[10px] text-slate-500">پس‌انداز</div>
                        <div className="text-xs font-bold">{prof.startingCash}</div>
                      </div>
                    </div>
                  </div>

                  {/* Dream Select */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      رویای مالی (هدف مسیر سریع)
                    </label>
                    <select
                      value={cfg.dreamId}
                      onChange={(e) =>
                        updateConfig(idx, { dreamId: e.target.value })
                      }
                      className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500"
                    >
                      {DREAMS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.icon} {d.title} ({d.cost} م.ت)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Start Button */}
        <div className="flex justify-center pt-2">
          <button
            onClick={handleStart}
            className="inline-flex items-center gap-3 px-10 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-base shadow-lg shadow-emerald-500/25 transition transform active:scale-95 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            شروع بازی خروج از چرخه
          </button>
        </div>
      </div>
    </div>
  );
};
