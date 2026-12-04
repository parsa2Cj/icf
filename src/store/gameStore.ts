import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FAST_TRACK_SPACES, INNER_BOARD_SPACES } from '../data/boardSpaces';
import {
  BIG_DEALS,
  DOODAD_CARDS,
  MACRO_EVENT_CARDS,
  MARKET_CARDS,
  SMALL_DEALS,
} from '../data/cards';
import { DREAMS, PROFESSIONS } from '../data/professions';
import {
  botChooseDealTier,
  botDecideCharity,
  botDecideDoodad,
  botDecideFastTrack,
  botDecideLowInterestLoan,
  botEvaluateOpportunity,
  botSelectAssetsToSell,
} from '../engine/botAI';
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
  cutPlayerLifestyle,
  doesAssetMatchMarketCard,
  emergencySellAsset,
  liquidateFixedIncome,
  maxSafeBankLoan,
  repayLiability,
  roundMoney,
  sellAssetToMarket,
  SKILL_UP_SALARY_GAIN,
  takeBankLoan,
  takeCustomLoan,
  transitionToFastTrack,
  upgradePlayerSkill,
} from '../engine/financeEngine';
import type { OpportunityCard } from '../types/cards';
import type {
  ActiveModal,
  GameDifficulty,
  GameMode,
  LogEntry,
  Player,
  PlayerSetupConfig,
} from '../types/game';

function shuffleIds<T extends { id: string }>(items: T[]): string[] {
  const arr = items.map((i) => i.id);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeLog(
  turn: number,
  message: string,
  tone: LogEntry['tone'] = 'info',
  player?: Player
): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    turn,
    playerId: player?.id,
    playerName: player?.name,
    message,
    tone,
  };
}

function nextGoldPrice(currentPrice: number, inflationIndex: number): number {
  const minP = roundMoney(4.2 * inflationIndex);
  const maxP = roundMoney(9.6 * inflationIndex);
  const drift = (Math.random() - 0.46) * 2.2 * inflationIndex;
  const candidate = roundMoney(currentPrice + drift);
  return Math.max(minP, Math.min(maxP, candidate));
}

interface GameState {
  screen: 'SETUP' | 'PLAYING';
  theme: 'dark' | 'light';
  mode: GameMode;
  difficulty: GameDifficulty;
  turn: number;
  inflationIndex: number;
  inflationWaveCount: number;
  goldMarketPrice: number; // قیمت لحظه‌ای طلای آب‌شده در بازار آزاد
  goldPriceTrend: 'UP' | 'DOWN' | 'FLAT';
  soloBestTurns: number | null;

  players: Player[];
  currentPlayerIndex: number;
  hasRolledThisTurn: boolean;
  usedStrategicActionThisTurn: boolean;
  isRollingDice: boolean;
  lastDice: number[];

  smallDeck: string[];
  bigDeck: string[];
  marketDeck: string[];
  doodadDeck: string[];
  macroDeck: string[];

  activeModal: ActiveModal | null;
  logs: LogEntry[];

  // UI Actions
  toggleTheme: () => void;
  startGame: (
    mode: GameMode,
    difficulty: GameDifficulty,
    playerConfigs: PlayerSetupConfig[]
  ) => void;
  resetToSetup: () => void;

  // Turn & Dice
  rollDice: (diceCount?: 1 | 2) => void;
  endTurn: () => void;

  // Strategic Actions (Anytime on your turn)
  actionUpgradeSkill: () => { error?: string };
  actionCutLifestyle: () => { error?: string };
  actionBuyLiveGold: (quantity: number) => { error?: string };
  actionSellAllGoldAtMarket: () => { error?: string };
  actionBuyFixedIncomeDirect: () => { error?: string };

  // Modal & Card Actions
  chooseDealTier: (tier: 'SMALL' | 'BIG') => void;
  selectOpportunityIndex: (index: number) => void;
  haggleOpportunity: () => { succeeded: boolean; message: string };
  buyCurrentOpportunity: (quantity?: number) => { error?: string };
  passCurrentOpportunity: () => void;
  sellOpportunityToPlayer: (
    buyerId: string,
    fee: number
  ) => { error?: string };

  sellAssetOnMarket: (assetId: string) => { error?: string };
  finishMarketResponderTurn: () => void;

  resolveDoodad: (choice: 'CASH' | 'INSTALLMENT' | 'FRUGAL') => void;
  resolveMacroEvent: (acceptLoan?: boolean) => void;
  resolveCharity: (accept: boolean) => void;
  resolveBaby: (smartBudget: boolean) => void;
  resolveDownsized: (choice: 'CLASSIC' | 'FREELANCE' | 'UPSKILL') => void;
  closeSimpleModal: () => void;
  resolveFastTrackSpace: (accept: boolean) => void;

  // Financial Management Actions
  playerTakeBankLoan: (playerId: string, amount: number) => { error?: string };
  playerRepayLiability: (
    playerId: string,
    liabilityId: string,
    amount?: number
  ) => { error?: string };
  playerLiquidateFixedIncome: (
    playerId: string,
    assetId: string,
    units?: number
  ) => { error?: string };
  playerEmergencySellAsset: (
    playerId: string,
    assetId: string
  ) => { error?: string };
  declareBankruptcy: (playerId: string) => void;

  // Bot execution
  runBotTurnStep: () => void;
}

function drawFromDeck<T extends { id: string }>(
  deck: string[],
  source: T[]
): { card: T; nextDeck: string[] } {
  const workingDeck = deck.length > 0 ? [...deck] : shuffleIds(source);
  const id = workingDeck.shift()!;
  const card = source.find((c) => c.id === id) ?? source[0];
  return { card, nextDeck: workingDeck };
}

function recordHistory(player: Player, turn: number): Player {
  const summary = calculateFinancialSummary(player);
  const last = player.history[player.history.length - 1];
  if (last && last.turn === turn) {
    const updated = [...player.history];
    updated[updated.length - 1] = {
      turn,
      passiveIncome: summary.passiveIncome,
      totalExpenses: summary.totalExpenses,
      cash: player.cash,
      netWorth: summary.netWorth,
    };
    return { ...player, history: updated };
  }
  return {
    ...player,
    history: [
      ...player.history,
      {
        turn,
        passiveIncome: summary.passiveIncome,
        totalExpenses: summary.totalExpenses,
        cash: player.cash,
        netWorth: summary.netWorth,
      },
    ],
  };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'SETUP',
      theme: 'dark',
      mode: 'SOLO',
      difficulty: 'IRAN_REALISTIC',
      turn: 1,
      inflationIndex: 1,
      inflationWaveCount: 0,
      goldMarketPrice: 5.5,
      goldPriceTrend: 'FLAT',
      soloBestTurns: null,

      players: [],
      currentPlayerIndex: 0,
      hasRolledThisTurn: false,
      usedStrategicActionThisTurn: false,
      isRollingDice: false,
      lastDice: [1],

      smallDeck: [],
      bigDeck: [],
      marketDeck: [],
      doodadDeck: [],
      macroDeck: [],

      activeModal: null,
      logs: [],

      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: next });
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', next === 'dark');
        }
      },

      startGame: (mode, difficulty, playerConfigs) => {
        const players = playerConfigs.map((cfg, idx) => {
          const prof =
            PROFESSIONS.find((p) => p.id === cfg.professionId) ?? PROFESSIONS[0];
          return createPlayer(`player-${idx + 1}`, cfg, prof);
        });

        set({
          screen: 'PLAYING',
          mode,
          difficulty,
          turn: 1,
          inflationIndex: 1,
          inflationWaveCount: 0,
          goldMarketPrice: 5.5,
          goldPriceTrend: 'FLAT',
          players,
          currentPlayerIndex: 0,
          hasRolledThisTurn: false,
          usedStrategicActionThisTurn: false,
          isRollingDice: false,
          lastDice: [1],
          smallDeck: shuffleIds(SMALL_DEALS),
          bigDeck: shuffleIds(BIG_DEALS),
          marketDeck: shuffleIds(MARKET_CARDS),
          doodadDeck: shuffleIds(DOODAD_CARDS),
          macroDeck: shuffleIds(MACRO_EVENT_CARDS),
          activeModal: null,
          logs: [
            makeLog(
              1,
              `بازی در حالت «${
                mode === 'SOLO'
                  ? 'تک‌نفره (Solo)'
                  : mode === 'VS_AI'
                  ? 'مقابل ربات'
                  : 'چندنفره حضوری'
              }» و اقتصاد «${
                difficulty === 'IRAN_REALISTIC'
                  ? 'واقع‌گرایانه ایران'
                  : 'آموزشی'
              }» آغاز شد!`,
              'gold'
            ),
          ],
        });
      },

      resetToSetup: () => {
        set({
          screen: 'SETUP',
          activeModal: null,
          isRollingDice: false,
        });
      },

      rollDice: (requestedDiceCount) => {
        const state = get();
        if (state.isRollingDice || state.activeModal) return;

        // In SOLO mode, clicking Roll after finishing a turn automatically starts the next round!
        const isSoloAutoAdvance =
          state.players.length === 1 && state.hasRolledThisTurn;
        if (state.hasRolledThisTurn && !isSoloAutoAdvance) {
          return;
        }

        const effectiveTurn = isSoloAutoAdvance ? state.turn + 1 : state.turn;
        const newGold = isSoloAutoAdvance
          ? nextGoldPrice(state.goldMarketPrice, state.inflationIndex)
          : state.goldMarketPrice;
        const goldTrend: 'UP' | 'DOWN' | 'FLAT' = isSoloAutoAdvance
          ? newGold > state.goldMarketPrice
            ? 'UP'
            : newGold < state.goldMarketPrice
            ? 'DOWN'
            : 'FLAT'
          : state.goldPriceTrend;

        if (isSoloAutoAdvance) {
          set({
            turn: effectiveTurn,
            goldMarketPrice: newGold,
            goldPriceTrend: goldTrend,
            hasRolledThisTurn: false,
            usedStrategicActionThisTurn: false,
          });
        }

        const currentPlayer = get().players[get().currentPlayerIndex];
        if (!currentPlayer || currentPlayer.isBankruptEliminated) return;

        // Handle skipped turns
        if (currentPlayer.skippedTurns > 0) {
          const updatedPlayers = get().players.map((p, idx) =>
            idx === get().currentPlayerIndex
              ? { ...p, skippedTurns: p.skippedTurns - 1 }
              : p
          );
          set({
            players: updatedPlayers,
            hasRolledThisTurn: true,
            logs: [
              makeLog(
                effectiveTurn,
                `${currentPlayer.name} این نوبت را به دلیل محرومیت از دست داد (${
                  currentPlayer.skippedTurns - 1
                } نوبت باقی‌مانده).`,
                'negative',
                currentPlayer
              ),
              ...get().logs,
            ].slice(0, 80),
          });
          return;
        }

        const canUseTwoDice =
          currentPlayer.charityTurnsLeft > 0 ||
          currentPlayer.track === 'FAST_TRACK';
        const diceCount =
          requestedDiceCount === 2 && canUseTwoDice
            ? 2
            : currentPlayer.track === 'FAST_TRACK' && !requestedDiceCount
            ? 2
            : 1;

        const dice = Array.from(
          { length: diceCount },
          () => Math.floor(Math.random() * 6) + 1
        );
        const steps = dice.reduce((a, b) => a + b, 0);

        set({ isRollingDice: true });

        setTimeout(() => {
          const s = get();
          let players = [...s.players];
          let player = { ...players[s.currentPlayerIndex] };
          const logs = [...s.logs];
          let inflationIndex = s.inflationIndex;
          let inflationWaveCount = s.inflationWaveCount;

          if (player.charityTurnsLeft > 0) {
            player.charityTurnsLeft -= 1;
          }

          // FAST TRACK MOVEMENT
          if (player.track === 'FAST_TRACK') {
            const oldPos = player.position;
            const newPos = (oldPos + steps) % FAST_TRACK_SPACES.length;
            let ftPaydays = 0;
            for (let i = 1; i <= steps; i++) {
              const p = (oldPos + i) % FAST_TRACK_SPACES.length;
              if (FAST_TRACK_SPACES[p].type === 'FAST_PAYDAY') {
                ftPaydays++;
              }
            }
            if (ftPaydays > 0) {
              const gain = roundMoney(player.fastTrackCashFlow * ftPaydays);
              player.cash = roundMoney(player.cash + gain);
              logs.unshift(
                makeLog(
                  s.turn,
                  `${player.name} از روز حقوق کلان عبور کرد و +${gain} م.ت دریافت کرد!`,
                  'gold',
                  player
                )
              );
            }

            player.position = newPos;
            players[s.currentPlayerIndex] = recordHistory(player, s.turn);
            const space = FAST_TRACK_SPACES[newPos];

            logs.unshift(
              makeLog(
                s.turn,
                `${player.name} با تاس ${dice.join(' + ')} روی خانه «${space.title}» در مسیر سریع رفت.`,
                'info',
                player
              )
            );

            set({
              players,
              isRollingDice: false,
              hasRolledThisTurn: true,
              lastDice: dice,
              logs: logs.slice(0, 80),
              activeModal:
                space.type === 'FAST_PAYDAY'
                  ? null
                  : {
                      type: 'FAST_TRACK_SPACE',
                      playerId: player.id,
                      space,
                    },
            });
            return;
          }

          // INNER TRACK (RAT RACE) MOVEMENT
          const oldPos = player.position;
          const newPos = (oldPos + steps) % INNER_BOARD_SPACES.length;
          const paydayCrossings = countPaydayCrossings(
            oldPos,
            steps,
            INNER_BOARD_SPACES.length
          );

          const prevCrossCount = player.paydayCrossCount;
          if (paydayCrossings > 0) {
            const summaryBefore = calculateFinancialSummary(player);
            player = applyPayday(player, paydayCrossings);
            const delta = roundMoney(
              summaryBefore.monthlyCashFlow * paydayCrossings
            );
            logs.unshift(
              makeLog(
                s.turn,
                `${player.name} از روز حقوق عبور کرد (${
                  delta >= 0 ? '+' : ''
                }${delta} م.ت).`,
                delta >= 0 ? 'positive' : 'negative',
                player
              )
            );
          }

          player.position = newPos;
          players[s.currentPlayerIndex] = player;

          // Automatic inflation wave every 3 payday crossings in IRAN_REALISTIC mode
          if (
            s.difficulty === 'IRAN_REALISTIC' &&
            paydayCrossings > 0 &&
            Math.floor(player.paydayCrossCount / 3) >
              Math.floor(prevCrossCount / 3)
          ) {
            inflationIndex = roundMoney(inflationIndex * 1.1);
            inflationWaveCount += 1;
            players = players.map((p) => applyInflationWave(p, 0.1));
            player = players[s.currentPlayerIndex];
            logs.unshift(
              makeLog(
                s.turn,
                `موج تورمی اقتصاد ایران (شماره ${inflationWaveCount})! هزینه‌های زندگی و اجاره ۱۰٪ و قیمت پایه طلا/مسکن ۱۰٪ رشد کرد.`,
                'negative'
              )
            );
          }

          const space = INNER_BOARD_SPACES[newPos];
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} تاس ${dice.join(' + ')} آورد و روی «${space.label}» رفت.`,
              'info',
              player
            )
          );

          let activeModal: ActiveModal | null = null;
          let marketDeck = s.marketDeck;
          let doodadDeck = s.doodadDeck;
          let macroDeck = s.macroDeck;

          if (player.cash < 0) {
            activeModal = {
              type: 'BANKRUPTCY_RESCUE',
              playerId: player.id,
              deficit: Math.abs(player.cash),
            };
          } else {
            switch (space.type) {
              case 'OPPORTUNITY':
                activeModal = {
                  type: 'CHOOSE_DEAL_TIER',
                  playerId: player.id,
                };
                break;

              case 'MARKET': {
                const drawn = drawFromDeck(marketDeck, MARKET_CARDS);
                marketDeck = drawn.nextDeck;
                const card = drawn.card;

                if (card.effectType === 'INFLATION_WAVE') {
                  if (s.difficulty === 'IRAN_REALISTIC') {
                    const rate = card.inflationRate ?? 0.1;
                    inflationIndex = roundMoney(inflationIndex * (1 + rate));
                    inflationWaveCount += 1;
                    players = players.map((p) => applyInflationWave(p, rate));
                    logs.unshift(
                      makeLog(
                        s.turn,
                        `کارت بازار «${card.title}»: هزینه‌های زندگی و اجاره ۱۰٪ رشد کرد!`,
                        'negative'
                      )
                    );
                  } else {
                    logs.unshift(
                      makeLog(
                        s.turn,
                        `کارت بازار «${card.title}» کشیده شد (در حالت آموزشی بدون اثر تورمی).`,
                        'info'
                      )
                    );
                  }
                  activeModal = {
                    type: 'MARKET',
                    playerId: player.id,
                    card,
                    responderIds: [],
                    currentResponderIndex: 0,
                  };
                } else if (card.effectType === 'DIVIDEND_BONUS') {
                  const perUnit = card.dividendPerUnit ?? 1;
                  players = players.map((p) => {
                    const stockUnits = p.assets
                      .filter((a) => a.assetType === 'STOCK')
                      .reduce((sum, a) => sum + a.quantity, 0);
                    if (stockUnits > 0) {
                      const bonus = roundMoney(stockUnits * perUnit);
                      logs.unshift(
                        makeLog(
                          s.turn,
                          `${p.name} مبلغ +${bonus} م.ت سود نقدی سهام دریافت کرد!`,
                          'positive',
                          p
                        )
                      );
                      return { ...p, cash: roundMoney(p.cash + bonus) };
                    }
                    return p;
                  });
                  activeModal = {
                    type: 'MARKET',
                    playerId: player.id,
                    card,
                    responderIds: [],
                    currentResponderIndex: 0,
                  };
                } else {
                  const responderIds = players
                    .filter(
                      (p) =>
                        !p.isBankruptEliminated &&
                        p.track === 'RAT_RACE' &&
                        p.assets.some((a) => doesAssetMatchMarketCard(a, card))
                    )
                    .map((p) => p.id);

                  activeModal = {
                    type: 'MARKET',
                    playerId: player.id,
                    card,
                    responderIds,
                    currentResponderIndex: 0,
                  };
                }
                break;
              }

              case 'DOODAD': {
                const drawn = drawFromDeck(doodadDeck, DOODAD_CARDS);
                doodadDeck = drawn.nextDeck;
                activeModal = {
                  type: 'DOODAD',
                  playerId: player.id,
                  card: drawn.card,
                };
                break;
              }

              case 'MACRO_EVENT': {
                const drawn = drawFromDeck(macroDeck, MACRO_EVENT_CARDS);
                macroDeck = drawn.nextDeck;
                activeModal = {
                  type: 'MACRO_EVENT',
                  playerId: player.id,
                  card: drawn.card,
                };
                break;
              }

              case 'CHARITY': {
                const summary = calculateFinancialSummary(player);
                const cost = Math.max(1, roundMoney(summary.totalIncome * 0.1));
                activeModal = {
                  type: 'CHARITY',
                  playerId: player.id,
                  cost,
                };
                break;
              }

              case 'BABY': {
                const maxReached = player.childrenCount >= 3;
                activeModal = {
                  type: 'BABY',
                  playerId: player.id,
                  maxReached,
                  baseChildCost: roundMoney(
                    player.profession.costPerChild *
                      (player.childCostMultiplier ?? 1)
                  ),
                };
                break;
              }

              case 'DOWNSIZED': {
                const summary = calculateFinancialSummary(player);
                const label = player.profession.isSelfEmployed
                  ? 'رکود بازار و بی‌مشتری شدن'
                  : 'تعدیل نیرو';
                activeModal = {
                  type: 'DOWNSIZED',
                  playerId: player.id,
                  cost: summary.totalExpenses,
                  label,
                };
                break;
              }

              case 'PAYDAY':
              default:
                activeModal = null;
                break;
            }
          }

          players[s.currentPlayerIndex] = recordHistory(
            players[s.currentPlayerIndex],
            s.turn
          );

          set({
            players,
            isRollingDice: false,
            hasRolledThisTurn: true,
            lastDice: dice,
            inflationIndex,
            inflationWaveCount,
            marketDeck,
            doodadDeck,
            macroDeck,
            activeModal,
            logs: logs.slice(0, 80),
          });
        }, 380);
      },

      // ==========================================
      // STRATEGIC TURN ACTIONS (Player Agency!)
      // ==========================================
      actionUpgradeSkill: () => {
        const s = get();
        if (s.usedStrategicActionThisTurn) {
          return { error: 'در هر دور فقط یک اقدام مدیریتی می‌توانید انجام دهید.' };
        }
        const player = s.players[s.currentPlayerIndex];
        if (!player || player.isBot || player.track !== 'RAT_RACE') {
          return { error: 'امکان انجام این اقدام وجود ندارد.' };
        }
        const { player: updated, error } = upgradePlayerSkill(player);
        if (error) return { error };

        const players = s.players.map((p, i) =>
          i === s.currentPlayerIndex ? recordHistory(updated, s.turn) : p
        );
        set({
          players,
          usedStrategicActionThisTurn: true,
          logs: [
            makeLog(
              s.turn,
              `🎓 ${updated.name} در دوره ارتقای مهارت شرکت کرد: حقوق ماهانه برای همیشه +${SKILL_UP_SALARY_GAIN} م.ت افزایش یافت!`,
              'positive',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      actionCutLifestyle: () => {
        const s = get();
        if (s.usedStrategicActionThisTurn) {
          return { error: 'در هر دور فقط یک اقدام مدیریتی می‌توانید انجام دهید.' };
        }
        const player = s.players[s.currentPlayerIndex];
        if (!player || player.isBot || player.track !== 'RAT_RACE') {
          return { error: 'امکان انجام این اقدام وجود ندارد.' };
        }
        const optCost = 8;
        if (player.cash < optCost) {
          return { error: `برای بهینه‌سازی هزینه‌های زندگی به ${optCost} م.ت نیاز دارید.` };
        }
        const { player: cut, savedAmount, error } = cutPlayerLifestyle({
          ...player,
          cash: roundMoney(player.cash - optCost),
        });
        if (error) return { error };

        let finalPlayer = recordHistory(cut, s.turn);
        const summary = calculateFinancialSummary(finalPlayer);
        const logs = [
          makeLog(
            s.turn,
            `✂️ ${finalPlayer.name} هزینه‌های زندگی را بهینه کرد (-${savedAmount} م.ت از هزینه ماهانه کم شد).`,
            'positive',
            finalPlayer
          ),
          ...s.logs,
        ];
        let activeModal = s.activeModal;
        if (summary.isOutOfRatRace && !activeModal) {
          finalPlayer = transitionToFastTrack(finalPlayer);
          logs.unshift(
            makeLog(
              s.turn,
              `🎉 با کاهش هزینه‌ها، ${finalPlayer.name} از چرخه روزمرگی خارج شد!`,
              'gold',
              finalPlayer
            )
          );
          activeModal = {
            type: 'ESCAPED_RAT_RACE',
            playerId: finalPlayer.id,
            initialFastTrackCashFlow: finalPlayer.fastTrackInitialCashFlow,
          };
        }

        const players = s.players.map((p, i) =>
          i === s.currentPlayerIndex ? finalPlayer : p
        );
        set({
          players,
          usedStrategicActionThisTurn: true,
          activeModal,
          logs: logs.slice(0, 80),
        });
        return {};
      },

      actionBuyLiveGold: (quantity) => {
        const s = get();
        const player = s.players[s.currentPlayerIndex];
        if (!player || player.isBot || player.track !== 'RAT_RACE') {
          return { error: 'امکان خرید طلا نیست.' };
        }
        const qty = Math.max(1, Math.floor(quantity));
        const unitPrice = s.goldMarketPrice;
        const total = roundMoney(unitPrice * qty);
        if (player.cash < total) {
          return { error: `نقدینگی کافی ندارید (نیاز به ${total} م.ت).` };
        }

        const existingGold = player.assets.find((a) => a.symbol === 'GOLD_18K');
        const updatedAssets = existingGold
          ? player.assets.map((a) =>
              a.id === existingGold.id
                ? {
                    ...a,
                    quantity: a.quantity + qty,
                    downPayment: roundMoney(a.downPayment + total),
                    unitCost: roundMoney(
                      (a.downPayment + total) / (a.quantity + qty)
                    ),
                  }
                : a
            )
          : [
              ...player.assets,
              {
                id: `${player.id}-live-gold-${Date.now()}`,
                cardId: 'live-gold',
                title: 'طلای آب‌شده ۱۸ عیار (بازار آزاد)',
                assetType: 'GOLD_FX' as const,
                symbol: 'GOLD_18K',
                quantity: qty,
                unitCost: unitPrice,
                downPayment: total,
                debtAttached: 0,
                monthlyCashFlow: 0,
                unitCashFlow: 0,
              },
            ];

        const updated: Player = {
          ...player,
          cash: roundMoney(player.cash - total),
          assets: updatedAssets,
        };
        const players = s.players.map((p, i) =>
          i === s.currentPlayerIndex ? recordHistory(updated, s.turn) : p
        );
        set({
          players,
          logs: [
            makeLog(
              s.turn,
              `🪙 ${updated.name} تعداد ${qty} واحد طلای آب‌شده به نرخ روز ${unitPrice} م.ت خرید (${total} م.ت).`,
              'info',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      actionSellAllGoldAtMarket: () => {
        const s = get();
        const player = s.players[s.currentPlayerIndex];
        if (!player || player.isBot) return { error: 'بازیکن نامعتبر.' };

        const goldAssets = player.assets.filter((a) => a.symbol === 'GOLD_18K');
        if (goldAssets.length === 0) {
          return { error: 'شما طلای آب‌شده‌ای برای فروش ندارید.' };
        }

        const totalUnits = goldAssets.reduce((sum, a) => sum + a.quantity, 0);
        const totalProceeds = roundMoney(totalUnits * s.goldMarketPrice);

        const updated: Player = {
          ...player,
          cash: roundMoney(player.cash + totalProceeds),
          assets: player.assets.filter((a) => a.symbol !== 'GOLD_18K'),
        };
        const players = s.players.map((p, i) =>
          i === s.currentPlayerIndex ? recordHistory(updated, s.turn) : p
        );
        set({
          players,
          logs: [
            makeLog(
              s.turn,
              `🪙 ${updated.name} کل ${totalUnits} واحد طلای خود را به نرخ روز ${s.goldMarketPrice} م.ت فروخت (+${totalProceeds} م.ت).`,
              'positive',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      actionBuyFixedIncomeDirect: () => {
        const s = get();
        const player = s.players[s.currentPlayerIndex];
        if (!player || player.isBot || player.track !== 'RAT_RACE') {
          return { error: 'امکان خرید صندوق نیست.' };
        }
        const fixedCard = SMALL_DEALS.find((c) => c.id === 'sd-fixed-1')!;
        const { player: updated, error } = buyOpportunity(player, fixedCard, 1, 1);
        if (error) return { error };

        let finalPlayer = recordHistory(updated, s.turn);
        const summary = calculateFinancialSummary(finalPlayer);
        const logs = [
          makeLog(
            s.turn,
            `🏦 ${finalPlayer.name} یک واحد صندوق درآمد ثابت بانکی خرید (۲۰ م.ت | +۰.۵ م.ت/ماه).`,
            'positive',
            finalPlayer
          ),
          ...s.logs,
        ];
        let activeModal = s.activeModal;
        if (summary.isOutOfRatRace && !activeModal) {
          finalPlayer = transitionToFastTrack(finalPlayer);
          activeModal = {
            type: 'ESCAPED_RAT_RACE',
            playerId: finalPlayer.id,
            initialFastTrackCashFlow: finalPlayer.fastTrackInitialCashFlow,
          };
        }

        const players = s.players.map((p, i) =>
          i === s.currentPlayerIndex ? finalPlayer : p
        );
        set({ players, activeModal, logs: logs.slice(0, 80) });
        return {};
      },

      // ==========================================
      // 2-CARD OPPORTUNITY DRAFT + HAGGLING
      // ==========================================
      chooseDealTier: (tier) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'CHOOSE_DEAL_TIER') return;

        if (tier === 'SMALL') {
          const first = drawFromDeck(s.smallDeck, SMALL_DEALS);
          const second = drawFromDeck(first.nextDeck, SMALL_DEALS);
          const cards: OpportunityCard[] =
            second.card.id !== first.card.id
              ? [first.card, second.card]
              : [first.card];
          set({
            smallDeck: second.nextDeck,
            activeModal: {
              type: 'OPPORTUNITY',
              playerId: modal.playerId,
              cards,
              selectedIndex: 0,
              haggleAttempted: false,
              discountPercent: 0,
            },
          });
        } else {
          const first = drawFromDeck(s.bigDeck, BIG_DEALS);
          const second = drawFromDeck(first.nextDeck, BIG_DEALS);
          const cards: OpportunityCard[] =
            second.card.id !== first.card.id
              ? [first.card, second.card]
              : [first.card];
          set({
            bigDeck: second.nextDeck,
            activeModal: {
              type: 'OPPORTUNITY',
              playerId: modal.playerId,
              cards,
              selectedIndex: 0,
              haggleAttempted: false,
              discountPercent: 0,
            },
          });
        }
      },

      selectOpportunityIndex: (index) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY') return;
        if (index < 0 || index >= modal.cards.length) return;
        set({
          activeModal: {
            ...modal,
            selectedIndex: index,
            haggleAttempted: false,
            discountPercent: 0,
          },
        });
      },

      haggleOpportunity: () => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY' || modal.haggleAttempted) {
          return { succeeded: false, message: 'امکان چانه‌زنی نیست.' };
        }
        const player = s.players.find((p) => p.id === modal.playerId);
        const card = modal.cards[modal.selectedIndex];
        const succeeded = Math.random() < 0.6;

        if (succeeded) {
          set({
            activeModal: {
              ...modal,
              haggleAttempted: true,
              discountPercent: 0.15,
            },
            logs: [
              makeLog(
                s.turn,
                `🤝 چانه‌زنی موفق ${player?.name ?? ''}! ۱۵٪ تخفیف روی «${card.title}» گرفته شد.`,
                'gold',
                player
              ),
              ...s.logs,
            ].slice(0, 80),
          });
          return {
            succeeded: true,
            message: 'عالی! فروشنده با ۱۵٪ تخفیف موافقت کرد!',
          };
        }

        // Seller walked away from this card
        const remainingCards = modal.cards.filter(
          (_, i) => i !== modal.selectedIndex
        );
        set({
          activeModal:
            remainingCards.length > 0
              ? {
                  ...modal,
                  cards: remainingCards,
                  selectedIndex: 0,
                  haggleAttempted: false,
                  discountPercent: 0,
                }
              : null,
          logs: [
            makeLog(
              s.turn,
              `😤 چانه‌زنی ناموفق! فروشنده «${card.title}» از معامله منصرف شد.`,
              'negative',
              player
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {
          succeeded: false,
          message: 'فروشنده ناراحت شد و این پیشنهاد را پس گرفت!',
        };
      },

      buyCurrentOpportunity: (quantity = 1) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY') {
          return { error: 'معامله فعالی وجود ندارد.' };
        }
        const card = modal.cards[modal.selectedIndex];
        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const { player: updated, totalDownPayment, error } = buyOpportunity(
          s.players[idx],
          card,
          quantity,
          s.inflationIndex,
          modal.discountPercent
        );

        if (error) return { error };

        let finalPlayer = recordHistory(updated, s.turn);
        const summary = calculateFinancialSummary(finalPlayer);
        const logs = [
          makeLog(
            s.turn,
            `${finalPlayer.name} دارایی «${card.title}»${
              quantity > 1 ? ` (${quantity} واحد)` : ''
            } را با ${totalDownPayment} م.ت خریداری کرد${
              modal.discountPercent > 0 ? ' (با ۱۵٪ تخفیف!)' : ''
            }.`,
            'positive',
            finalPlayer
          ),
          ...s.logs,
        ];

        let nextModal: ActiveModal | null = null;
        if (finalPlayer.track === 'RAT_RACE' && summary.isOutOfRatRace) {
          finalPlayer = transitionToFastTrack(finalPlayer);
          logs.unshift(
            makeLog(
              s.turn,
              `🎉 ${finalPlayer.name} از چرخه روزمرگی خارج شد و وارد مسیر سریع گردید! (جریان نقدی مسیر سریع: ${finalPlayer.fastTrackCashFlow} م.ت)`,
              'gold',
              finalPlayer
            )
          );
          nextModal = {
            type: 'ESCAPED_RAT_RACE',
            playerId: finalPlayer.id,
            initialFastTrackCashFlow: finalPlayer.fastTrackInitialCashFlow,
          };
        }

        const players = s.players.map((p, i) => (i === idx ? finalPlayer : p));
        set({
          players,
          activeModal: nextModal,
          logs: logs.slice(0, 80),
        });
        return {};
      },

      passCurrentOpportunity: () => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY') return;
        const player = s.players.find((p) => p.id === modal.playerId);
        set({
          activeModal: null,
          logs: [
            makeLog(
              s.turn,
              `${player?.name ?? 'بازیکن'} از فرصت‌های این نوبت صرف‌نظر کرد.`,
              'info',
              player
            ),
            ...s.logs,
          ].slice(0, 80),
        });
      },

      sellOpportunityToPlayer: (buyerId, fee) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY') {
          return { error: 'معامله فعالی وجود ندارد.' };
        }
        const card = modal.cards[modal.selectedIndex];
        const sellerIdx = s.players.findIndex((p) => p.id === modal.playerId);
        const buyerIdx = s.players.findIndex((p) => p.id === buyerId);
        if (sellerIdx === -1 || buyerIdx === -1 || sellerIdx === buyerIdx) {
          return { error: 'خریدار نامعتبر است.' };
        }
        const cleanFee = Math.max(0, roundMoney(fee));
        const buyer = s.players[buyerIdx];
        if (buyer.cash < cleanFee) {
          return { error: 'خریدار نقدینگی کافی برای پرداخت حق معرفی ندارد.' };
        }

        const seller = {
          ...s.players[sellerIdx],
          cash: roundMoney(s.players[sellerIdx].cash + cleanFee),
        };
        const buyerAfterFee = {
          ...buyer,
          cash: roundMoney(buyer.cash - cleanFee),
        };

        const players = s.players.map((p, i) => {
          if (i === sellerIdx) return seller;
          if (i === buyerIdx) return buyerAfterFee;
          return p;
        });

        set({
          players,
          activeModal: {
            type: 'OPPORTUNITY',
            playerId: buyer.id,
            cards: [card],
            selectedIndex: 0,
            haggleAttempted: false,
            discountPercent: 0,
          },
          logs: [
            makeLog(
              s.turn,
              `${seller.name} کارت فرصت «${card.title}» را با حق معرفی ${cleanFee} م.ت به ${buyer.name} واگذار کرد.`,
              'gold',
              seller
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      sellAssetOnMarket: (assetId) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'MARKET') return { error: 'کارت بازار فعال نیست.' };
        const responderId = modal.responderIds[modal.currentResponderIndex];
        const idx = s.players.findIndex((p) => p.id === responderId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const asset = s.players[idx].assets.find((a) => a.id === assetId);
        const { player: updated, netProceeds, error } = sellAssetToMarket(
          s.players[idx],
          assetId,
          modal.card,
          s.inflationIndex
        );
        if (error) return { error };

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(updated, s.turn) : p
        );
        set({
          players,
          logs: [
            makeLog(
              s.turn,
              `${updated.name} دارایی «${asset?.title ?? ''}» را در بازار فروخت (+${netProceeds} م.ت خالص).`,
              'positive',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      finishMarketResponderTurn: () => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'MARKET') return;

        const nextIdx = modal.currentResponderIndex + 1;
        if (nextIdx >= modal.responderIds.length) {
          set({ activeModal: null });
        } else {
          set({
            activeModal: {
              ...modal,
              currentResponderIndex: nextIdx,
            },
          });
        }
      },

      resolveDoodad: (choice) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'DOODAD') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const logs = [...s.logs];

        if (choice === 'INSTALLMENT') {
          const opt = modal.card.installmentOption ?? {
            label: 'پرداخت اقساطی / چکی',
            debtAmount: roundMoney(modal.card.cost * 1.4),
            monthlyPayment: Math.max(1, roundMoney(modal.card.cost * 0.15)),
          };
          player = {
            ...player,
            liabilities: [
              ...player.liabilities,
              {
                id: `${player.id}-doodad-${Date.now()}`,
                title: `اقساط ${modal.card.title}`,
                balance: opt.debtAmount,
                monthlyPayment: opt.monthlyPayment,
              },
            ],
          };
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} «${modal.card.title}» را قسطی/چکی پرداخت کرد (+${opt.debtAmount} م.ت بدهی، قسط ${opt.monthlyPayment} م.ت/ماه).`,
              'negative',
              player
            )
          );
        } else if (choice === 'FRUGAL') {
          // Smart frugal alternative: pay 60% cash, 50% chance to save cleanly, 50% chance +1M minor fix
          const baseReduced = roundMoney(modal.card.cost * 0.6);
          const extra = Math.random() < 0.5 ? 0 : 1;
          const finalCost = roundMoney(baseReduced + extra);
          player = {
            ...player,
            cash: roundMoney(player.cash - finalCost),
          };
          logs.unshift(
            makeLog(
              s.turn,
              `💡 ${player.name} با مدیریت هزینه برای «${modal.card.title}» فقط ${finalCost} م.ت پرداخت کرد (صرفه‌جویی ${roundMoney(
                modal.card.cost - finalCost
              )} م.ت).`,
              'info',
              player
            )
          );
        } else {
          player = {
            ...player,
            cash: roundMoney(player.cash - modal.card.cost),
          };
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} بابت «${modal.card.title}» مبلغ ${modal.card.cost} م.ت نقدی پرداخت کرد.`,
              'negative',
              player
            )
          );
        }

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(player, s.turn) : p
        );

        const nextModal: ActiveModal | null =
          player.cash < 0
            ? {
                type: 'BANKRUPTCY_RESCUE',
                playerId: player.id,
                deficit: Math.abs(player.cash),
              }
            : null;

        set({
          players,
          activeModal: nextModal,
          logs: logs.slice(0, 80),
        });
      },

      resolveMacroEvent: (acceptLoan = false) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'MACRO_EVENT') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let players = [...s.players];
        let player = players[idx];
        const card = modal.card;
        const logs = [...s.logs];
        let inflationIndex = s.inflationIndex;
        let inflationWaveCount = s.inflationWaveCount;

        if (card.effectType === 'CASH_BONUS' && card.amount) {
          player = { ...player, cash: roundMoney(player.cash + card.amount) };
          players[idx] = player;
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} از رویداد «${card.title}» مبلغ +${card.amount} م.ت دریافت کرد.`,
              'positive',
              player
            )
          );
        } else if (card.effectType === 'CASH_TAX') {
          const tax = card.percentOfCash
            ? Math.max(
                card.amount ?? 5,
                roundMoney(Math.max(0, player.cash) * card.percentOfCash)
              )
            : card.amount ?? 10;
          player = { ...player, cash: roundMoney(player.cash - tax) };
          players[idx] = player;
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} بابت «${card.title}» مبلغ ${tax} م.ت مالیات پرداخت کرد.`,
              'negative',
              player
            )
          );
        } else if (
          card.effectType === 'LOW_INTEREST_LOAN' &&
          acceptLoan &&
          card.loanAmount &&
          card.loanMonthlyPayment
        ) {
          player = takeCustomLoan(
            player,
            card.title,
            card.loanAmount,
            card.loanMonthlyPayment
          );
          players[idx] = player;
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} وام کم‌بهره ${card.loanAmount} م.ت (قسط ${card.loanMonthlyPayment} م.ت/ماه) را دریافت کرد.`,
              'gold',
              player
            )
          );
        } else if (card.effectType === 'INFLATION_SURGE') {
          if (s.difficulty === 'IRAN_REALISTIC') {
            const rate = card.inflationRate ?? 0.1;
            inflationIndex = roundMoney(inflationIndex * (1 + rate));
            inflationWaveCount += 1;
            players = players.map((p) => applyInflationWave(p, rate));
            player = players[idx];
            logs.unshift(
              makeLog(
                s.turn,
                `شوک ارزی! هزینه‌های زندگی و اجاره ۱۰٪ افزایش یافت.`,
                'negative'
              )
            );
          }
        }

        players[idx] = recordHistory(players[idx], s.turn);
        const nextModal: ActiveModal | null =
          players[idx].cash < 0
            ? {
                type: 'BANKRUPTCY_RESCUE',
                playerId: players[idx].id,
                deficit: Math.abs(players[idx].cash),
              }
            : null;

        set({
          players,
          inflationIndex,
          inflationWaveCount,
          activeModal: nextModal,
          logs: logs.slice(0, 80),
        });
      },

      resolveCharity: (accept) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'CHARITY') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const logs = [...s.logs];

        if (accept && player.cash >= modal.cost) {
          player = {
            ...player,
            cash: roundMoney(player.cash - modal.cost),
            charityTurnsLeft: player.charityTurnsLeft + 3,
          };
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} مبلغ ${modal.cost} م.ت کار خیر انجام داد و تا ۳ نوبت می‌تواند ۲ تاس بیندازد!`,
              'gold',
              player
            )
          );
        }

        const players = s.players.map((p, i) => (i === idx ? player : p));
        set({ players, activeModal: null, logs: logs.slice(0, 80) });
      },

      resolveBaby: (smartBudget) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'BABY') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const logs = [...s.logs];

        if (!modal.maxReached) {
          if (smartBudget && player.cash >= 10) {
            player = {
              ...player,
              cash: roundMoney(player.cash - 10),
              childrenCount: player.childrenCount + 1,
              childCostMultiplier: Math.min(player.childCostMultiplier ?? 1, 0.75),
            };
            logs.unshift(
              makeLog(
                s.turn,
                `👶 ${player.name} با برنامه‌ریزی هوشمند (۱۰ م.ت)، هزینه ماهانه فرزندان را ۲۵٪ کاهش داد!`,
                'gold',
                player
              )
            );
          } else {
            player = {
              ...player,
              childrenCount: player.childrenCount + 1,
            };
            logs.unshift(
              makeLog(
                s.turn,
                `👶 فرزند جدید به خانواده ${player.name} اضافه شد (+${modal.baseChildCost} م.ت هزینه ماهانه).`,
                'gold',
                player
              )
            );
          }
        }

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(player, s.turn) : p
        );
        set({ players, activeModal: null, logs: logs.slice(0, 80) });
      },

      resolveDownsized: (choice) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'DOWNSIZED') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const logs = [...s.logs];

        if (choice === 'FREELANCE') {
          const halfCost = roundMoney(modal.cost * 0.5);
          player = {
            ...player,
            cash: roundMoney(player.cash - halfCost),
            skippedTurns: player.skippedTurns + 1,
          };
          logs.unshift(
            makeLog(
              s.turn,
              `⚡ ${player.name} در «${modal.label}» با فریلنسری سریع خسارت را نصف کرد (${halfCost} م.ت و فقط ۱ نوبت محرومیت).`,
              'info',
              player
            )
          );
        } else if (choice === 'UPSKILL') {
          const raise = roundMoney(player.profession.salary * 0.15);
          player = {
            ...player,
            cash: roundMoney(player.cash - modal.cost),
            skippedTurns: player.skippedTurns + 1,
            salaryBonus: roundMoney((player.salaryBonus ?? 0) + raise),
          };
          logs.unshift(
            makeLog(
              s.turn,
              `🚀 ${player.name} تهدید «${modal.label}» را به فرصت تبدیل کرد! پرداخت ${modal.cost} م.ت و ۱ نوبت محرومیت، اما حقوق ماهانه +${raise} م.ت رشد کرد!`,
              'gold',
              player
            )
          );
        } else {
          player = {
            ...player,
            cash: roundMoney(player.cash - modal.cost),
            skippedTurns: player.skippedTurns + 2,
          };
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} دچار «${modal.label}» شد: پرداخت ${modal.cost} م.ت و ۲ نوبت محرومیت.`,
              'negative',
              player
            )
          );
        }

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(player, s.turn) : p
        );
        const nextModal: ActiveModal | null =
          player.cash < 0
            ? {
                type: 'BANKRUPTCY_RESCUE',
                playerId: player.id,
                deficit: Math.abs(player.cash),
              }
            : null;

        set({ players, activeModal: nextModal, logs: logs.slice(0, 80) });
      },

      closeSimpleModal: () => {
        set({ activeModal: null });
      },

      resolveFastTrackSpace: (accept) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'FAST_TRACK_SPACE') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const space = modal.space;
        const logs = [...s.logs];
        let nextModal: ActiveModal | null = null;
        let soloBestTurns = s.soloBestTurns;

        if (space.type === 'FAST_TAX' || space.type === 'FAST_LAWSUIT') {
          const loss = roundMoney(player.cash * (space.cashLossPercent ?? 0.5));
          player = { ...player, cash: roundMoney(player.cash - loss) };
          logs.unshift(
            makeLog(
              s.turn,
              `${player.name} در «${space.title}» مبلغ ${loss} م.ت از دست داد.`,
              'negative',
              player
            )
          );
        } else if (space.type === 'FAST_CHARITY' && accept && space.cost) {
          if (player.cash >= space.cost) {
            player = {
              ...player,
              cash: roundMoney(player.cash - space.cost),
              charityTurnsLeft: player.charityTurnsLeft + 3,
            };
            logs.unshift(
              makeLog(s.turn, `${player.name} وقف کلان انجام داد!`, 'gold', player)
            );
          }
        } else if (space.type === 'DREAM' && accept && space.cost) {
          if (player.cash >= space.cost && space.dreamId === player.dreamId) {
            player = {
              ...player,
              cash: roundMoney(player.cash - space.cost),
            };
            const dream = DREAMS.find((d) => d.id === player.dreamId);
            if (s.mode === 'SOLO') {
              soloBestTurns =
                soloBestTurns === null ? s.turn : Math.min(soloBestTurns, s.turn);
            }
            logs.unshift(
              makeLog(
                s.turn,
                `🏆 ${player.name} رویای خود «${dream?.title ?? space.title}» را خرید و برنده بازی شد!`,
                'gold',
                player
              )
            );
            nextModal = {
              type: 'GAME_OVER',
              winnerId: player.id,
              reason: `خرید رویای مالی «${dream?.title ?? space.title}» در دور ${s.turn}!`,
            };
          }
        } else if (
          space.type === 'FAST_DEAL' &&
          accept &&
          space.cost &&
          space.monthlyCashFlow
        ) {
          if (player.cash >= space.cost) {
            player = {
              ...player,
              cash: roundMoney(player.cash - space.cost),
              fastTrackCashFlow: roundMoney(
                player.fastTrackCashFlow + space.monthlyCashFlow
              ),
              fastTrackDealsOwned: [...player.fastTrackDealsOwned, space.title],
            };
            logs.unshift(
              makeLog(
                s.turn,
                `${player.name} معامله کلان «${space.title}» را خرید (+${space.monthlyCashFlow} م.ت جریان نقدی مسیر سریع).`,
                'positive',
                player
              )
            );
            if (checkFastTrackCashFlowWin(player)) {
              if (s.mode === 'SOLO') {
                soloBestTurns =
                  soloBestTurns === null ? s.turn : Math.min(soloBestTurns, s.turn);
              }
              logs.unshift(
                makeLog(
                  s.turn,
                  `🏆 ${player.name} جریان نقدی مسیر سریع را بیش از ۵۰۰ م.ت افزایش داد و برنده بازی شد!`,
                  'gold',
                  player
                )
              );
              nextModal = {
                type: 'GAME_OVER',
                winnerId: player.id,
                reason: `افزایش جریان نقدی مسیر سریع به میزان +۵۰۰ م.ت در دور ${s.turn}!`,
              };
            }
          }
        }

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(player, s.turn) : p
        );
        set({
          players,
          soloBestTurns,
          activeModal: nextModal,
          logs: logs.slice(0, 80),
        });
      },

      playerTakeBankLoan: (playerId, amount) => {
        const s = get();
        const idx = s.players.findIndex((p) => p.id === playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const { player: updated, error } = takeBankLoan(s.players[idx], amount);
        if (error) return { error };

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(updated, s.turn) : p
        );

        let activeModal = s.activeModal;
        if (
          activeModal?.type === 'BANKRUPTCY_RESCUE' &&
          activeModal.playerId === playerId
        ) {
          if (updated.cash >= 0) {
            activeModal = null;
          } else {
            activeModal = { ...activeModal, deficit: Math.abs(updated.cash) };
          }
        }

        set({
          players,
          activeModal,
          logs: [
            makeLog(
              s.turn,
              `${updated.name} مبلغ ${amount} م.ت وام بانکی گرفت (+${roundMoney(
                amount * 0.1
              )} م.ت قسط ماهانه).`,
              'info',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      playerRepayLiability: (playerId, liabilityId, amount) => {
        const s = get();
        const idx = s.players.findIndex((p) => p.id === playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const liab = s.players[idx].liabilities.find((l) => l.id === liabilityId);
        const { player: updated, error } = repayLiability(
          s.players[idx],
          liabilityId,
          amount
        );
        if (error) return { error };

        let finalPlayer = recordHistory(updated, s.turn);
        const summary = calculateFinancialSummary(finalPlayer);
        const logs = [
          makeLog(
            s.turn,
            `${finalPlayer.name} ${amount ?? liab?.balance ?? 0} م.ت از «${
              liab?.title ?? 'بدهی'
            }» را تسویه کرد.`,
            'positive',
            finalPlayer
          ),
          ...s.logs,
        ];

        let activeModal = s.activeModal;
        if (
          !activeModal &&
          finalPlayer.track === 'RAT_RACE' &&
          summary.isOutOfRatRace
        ) {
          finalPlayer = transitionToFastTrack(finalPlayer);
          logs.unshift(
            makeLog(
              s.turn,
              `🎉 با کاهش اقساط بدهی، ${finalPlayer.name} از چرخه روزمرگی خارج شد!`,
              'gold',
              finalPlayer
            )
          );
          activeModal = {
            type: 'ESCAPED_RAT_RACE',
            playerId: finalPlayer.id,
            initialFastTrackCashFlow: finalPlayer.fastTrackInitialCashFlow,
          };
        }

        const players = s.players.map((p, i) => (i === idx ? finalPlayer : p));
        set({ players, activeModal, logs: logs.slice(0, 80) });
        return {};
      },

      playerLiquidateFixedIncome: (playerId, assetId, units) => {
        const s = get();
        const idx = s.players.findIndex((p) => p.id === playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const { player: updated, proceeds, error } = liquidateFixedIncome(
          s.players[idx],
          assetId,
          units
        );
        if (error) return { error };

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(updated, s.turn) : p
        );
        let activeModal = s.activeModal;
        if (
          activeModal?.type === 'BANKRUPTCY_RESCUE' &&
          activeModal.playerId === playerId
        ) {
          activeModal =
            updated.cash >= 0
              ? null
              : { ...activeModal, deficit: Math.abs(updated.cash) };
        }

        set({
          players,
          activeModal,
          logs: [
            makeLog(
              s.turn,
              `${updated.name} صندوق درآمد ثابت خود را نقد کرد (+${proceeds} م.ت).`,
              'info',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      playerEmergencySellAsset: (playerId, assetId) => {
        const s = get();
        const idx = s.players.findIndex((p) => p.id === playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const asset = s.players[idx].assets.find((a) => a.id === assetId);
        const { player: updated, proceeds, error } = emergencySellAsset(
          s.players[idx],
          assetId
        );
        if (error) return { error };

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(updated, s.turn) : p
        );
        let activeModal = s.activeModal;
        if (
          activeModal?.type === 'BANKRUPTCY_RESCUE' &&
          activeModal.playerId === playerId
        ) {
          activeModal =
            updated.cash >= 0
              ? null
              : { ...activeModal, deficit: Math.abs(updated.cash) };
        }

        set({
          players,
          activeModal,
          logs: [
            makeLog(
              s.turn,
              `${updated.name} دارایی «${asset?.title ?? ''}» را به‌صورت اضطراری به نصف قیمت فروخت (+${proceeds} م.ت).`,
              'negative',
              updated
            ),
            ...s.logs,
          ].slice(0, 80),
        });
        return {};
      },

      declareBankruptcy: (playerId) => {
        const s = get();
        const idx = s.players.findIndex((p) => p.id === playerId);
        if (idx === -1) return;

        const isSolo = s.players.length === 1;
        const bankrupt = applyBankruptcy(s.players[idx], isSolo);
        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(bankrupt, s.turn) : p
        );

        const logs = [
          makeLog(
            s.turn,
            `💥 ${bankrupt.name} ورشکست شد! تمام دارایی‌ها مصادره و نیمی از بدهی‌ها بخشیده شد.`,
            'negative',
            bankrupt
          ),
          ...s.logs,
        ];

        const activeModal: ActiveModal | null = isSolo
          ? {
              type: 'GAME_OVER',
              winnerId: null,
              reason: 'ورشکستگی کامل در حالت تک‌نفره. دوباره با مدیریت ریسک بهتر تلاش کنید!',
            }
          : null;

        set({ players, activeModal, logs: logs.slice(0, 80) });
      },

      endTurn: () => {
        const s = get();
        if (!s.hasRolledThisTurn || s.activeModal) return;

        const totalPlayers = s.players.length;
        let nextIdx = (s.currentPlayerIndex + 1) % totalPlayers;
        let nextTurn = s.turn;
        let newGold = s.goldMarketPrice;
        let goldTrend = s.goldPriceTrend;

        if (nextIdx === 0) {
          nextTurn += 1;
          newGold = nextGoldPrice(s.goldMarketPrice, s.inflationIndex);
          goldTrend =
            newGold > s.goldMarketPrice
              ? 'UP'
              : newGold < s.goldMarketPrice
              ? 'DOWN'
              : 'FLAT';
        }

        let guard = 0;
        while (
          s.players[nextIdx]?.isBankruptEliminated &&
          guard < totalPlayers
        ) {
          nextIdx = (nextIdx + 1) % totalPlayers;
          guard++;
        }

        set({
          currentPlayerIndex: nextIdx,
          turn: nextTurn,
          goldMarketPrice: newGold,
          goldPriceTrend: goldTrend,
          hasRolledThisTurn: false,
          usedStrategicActionThisTurn: false,
        });
      },

      runBotTurnStep: () => {
        const s = get();
        if (s.screen !== 'PLAYING' || s.isRollingDice) return;

        if (s.activeModal?.type === 'MARKET') {
          const modal = s.activeModal;
          if (modal.responderIds.length === 0) {
            const owner = s.players.find((p) => p.id === modal.playerId);
            if (owner?.isBot) {
              set({ activeModal: null });
            }
            return;
          }
          const responderId = modal.responderIds[modal.currentResponderIndex];
          const responder = s.players.find((p) => p.id === responderId);
          if (responder?.isBot) {
            const toSell = botSelectAssetsToSell(
              responder,
              modal.card,
              s.inflationIndex
            );
            for (const asset of toSell) {
              get().sellAssetOnMarket(asset.id);
            }
            get().finishMarketResponderTurn();
          }
          return;
        }

        const current = s.players[s.currentPlayerIndex];
        if (!current || !current.isBot) return;

        if (s.activeModal) {
          const m = s.activeModal;
          if (m.type === 'GAME_OVER') return;

          if (m.type === 'CHOOSE_DEAL_TIER') {
            get().chooseDealTier(botChooseDealTier(current));
            return;
          }
          if (m.type === 'OPPORTUNITY') {
            // Bot evaluates all drafted cards and picks the first good one
            for (let i = 0; i < m.cards.length; i++) {
              const decision = botEvaluateOpportunity(
                current,
                m.cards[i],
                s.inflationIndex
              );
              if (decision.action === 'BUY') {
                get().selectOpportunityIndex(i);
                if (decision.neededLoan > 0) {
                  get().playerTakeBankLoan(current.id, decision.neededLoan);
                }
                const res = get().buyCurrentOpportunity(decision.quantity);
                if (!res.error) return;
              }
            }
            get().passCurrentOpportunity();
            return;
          }
          if (m.type === 'DOODAD') {
            const choice = botDecideDoodad(current, m.card);
            get().resolveDoodad(choice);
            return;
          }
          if (m.type === 'MACRO_EVENT') {
            const accept = botDecideLowInterestLoan(current, m.card);
            get().resolveMacroEvent(accept);
            return;
          }
          if (m.type === 'CHARITY') {
            get().resolveCharity(botDecideCharity(current, m.cost));
            return;
          }
          if (m.type === 'BABY') {
            get().resolveBaby(current.cash >= 25);
            return;
          }
          if (m.type === 'DOWNSIZED') {
            get().resolveDownsized('FREELANCE');
            return;
          }
          if (m.type === 'ESCAPED_RAT_RACE') {
            get().closeSimpleModal();
            return;
          }
          if (m.type === 'FAST_TRACK_SPACE') {
            get().resolveFastTrackSpace(botDecideFastTrack(current, m.space));
            return;
          }
          if (m.type === 'BANKRUPTCY_RESCUE') {
            if (!canRecoverFromDeficit(current)) {
              get().declareBankruptcy(current.id);
              return;
            }
            const safeLoan = maxSafeBankLoan(current);
            const needed = Math.ceil(Math.abs(current.cash) / 10) * 10;
            if (safeLoan >= needed) {
              get().playerTakeBankLoan(current.id, needed);
              return;
            }
            if (current.assets.length > 0) {
              get().playerEmergencySellAsset(current.id, current.assets[0].id);
              return;
            }
            get().declareBankruptcy(current.id);
            return;
          }
          return;
        }

        const bankLoan = current.liabilities.find((l) => l.isBankLoan);
        if (bankLoan && current.cash >= 50) {
          const repay = Math.min(
            bankLoan.balance,
            Math.floor((current.cash - 30) / 10) * 10
          );
          if (repay >= 10) {
            get().playerRepayLiability(current.id, bankLoan.id, repay);
          }
        }

        if (!s.hasRolledThisTurn) {
          get().rollDice(current.charityTurnsLeft > 0 ? 2 : 1);
        } else {
          get().endTurn();
        }
      },
    }),
    {
      name: 'exit-the-loop-storage-v2',
      partialize: (state) => ({
        screen: state.screen,
        theme: state.theme,
        mode: state.mode,
        difficulty: state.difficulty,
        turn: state.turn,
        inflationIndex: state.inflationIndex,
        inflationWaveCount: state.inflationWaveCount,
        goldMarketPrice: state.goldMarketPrice,
        goldPriceTrend: state.goldPriceTrend,
        soloBestTurns: state.soloBestTurns,
        players: state.players,
        currentPlayerIndex: state.currentPlayerIndex,
        hasRolledThisTurn: state.hasRolledThisTurn,
        usedStrategicActionThisTurn: state.usedStrategicActionThisTurn,
        lastDice: state.lastDice,
        smallDeck: state.smallDeck,
        bigDeck: state.bigDeck,
        marketDeck: state.marketDeck,
        doodadDeck: state.doodadDeck,
        macroDeck: state.macroDeck,
        activeModal: state.activeModal,
        logs: state.logs,
      }),
    }
  )
);
