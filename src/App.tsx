import React, { useEffect, useState } from 'react';
import { ChevronUp, Receipt, X } from 'lucide-react';
import { GameBoard } from './components/board/GameBoard';
import { FinancialPanel } from './components/finance/FinancialPanel';
import { Header } from './components/layout/Header';
import { SetupScreen } from './components/layout/SetupScreen';
import { GameModals } from './components/modals/GameModals';
import { useGameStore } from './store/gameStore';

export function App() {
  const {
    screen,
    theme,
    players,
    currentPlayerIndex,
    activeModal,
    isRollingDice,
    runBotTurnStep,
  } = useGameStore();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Sync dark/light class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Bot AI runner
  useEffect(() => {
    if (screen !== 'PLAYING' || isRollingDice) return;
    if (activeModal?.type === 'GAME_OVER') return;

    const currentPlayer = players[currentPlayerIndex];
    const isMarketWaitingOnBot =
      activeModal?.type === 'MARKET' &&
      (activeModal.responderIds.length > 0
        ? players.find(
            (p) =>
              p.id ===
              activeModal.responderIds[activeModal.currentResponderIndex]
          )?.isBot
        : players.find((p) => p.id === activeModal.playerId)?.isBot);

    if (!currentPlayer?.isBot && !isMarketWaitingOnBot) return;

    const timer = setTimeout(() => {
      runBotTurnStep();
    }, 650);

    return () => clearTimeout(timer);
  }, [
    screen,
    players,
    currentPlayerIndex,
    activeModal,
    isRollingDice,
    runBotTurnStep,
  ]);

  if (screen === 'SETUP') {
    return <SetupScreen />;
  }

  const currentPlayer = players[currentPlayerIndex];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <Header />

      {/* Main Split Layout: Desktop 60% Right (Board) / 40% Left (Financial Statement) */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-4 pb-20 lg:pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Right Column in RTL (60% ~ 7/12) -> Game Board */}
          <section className="lg:col-span-7 xl:col-span-7">
            <GameBoard />
          </section>

          {/* Left Column in RTL (40% ~ 5/12) -> Financial Statement (Desktop) */}
          <aside className="hidden lg:block lg:col-span-5 xl:col-span-5 sticky top-20">
            <FinancialPanel />
          </aside>
        </div>
      </main>

      {/* Mobile Bottom Drawer Trigger */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 p-3 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setMobileDrawerOpen(true)}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-between shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            مشاهده صورت مالی زنده ({currentPlayer?.name})
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            نقدینگی: {currentPlayer?.cash ?? 0} م.ت
            <ChevronUp className="w-4 h-4" />
          </span>
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-slate-50 dark:bg-slate-950 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 max-h-[85vh] overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">صورت مالی زنده</h2>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FinancialPanel />
          </div>
        </div>
      )}

      <GameModals />
    </div>
  );
}

export default App;
