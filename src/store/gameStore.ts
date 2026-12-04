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
  doesAssetMatchMarketCard,
  emergencySellAsset,
  liquidateFixedIncome,
  maxSafeBankLoan,
  repayLiability,
  roundMoney,
  sellAssetToMarket,
  takeBankLoan,
  takeCustomLoan,
  transitionToFastTrack,
} from '../engine/financeEngine';
import type {
  DoodadCard,
  MacroEventCard,
  MarketCard,
  OpportunityCard,
} from '../types/cards';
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

interface GameState {
  screen: 'SETUP' | 'PLAYING';
  theme: 'dark' | 'light';
  mode: GameMode;
  difficulty: GameDifficulty;
  turn: number;
  inflationIndex: number; // starts at 1.0, grows by 10% on each inflation wave
  inflationWaveCount: number;

  players: Player[];
  currentPlayerIndex: number;
  hasRolledThisTurn: boolean;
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

  // Modal & Card Actions
  chooseDealTier: (tier: 'SMALL' | 'BIG') => void;
  buyCurrentOpportunity: (quantity?: number) => { error?: string };
  passCurrentOpportunity: () => void;
  sellOpportunityToPlayer: (
    buyerId: string,
    fee: number
  ) => { error?: string };

  sellAssetOnMarket: (assetId: string) => { error?: string };
  finishMarketResponderTurn: () => void;

  resolveDoodad: (useInstallment: boolean) => void;
  resolveMacroEvent: (acceptLoan?: boolean) => void;
  resolveCharity: (accept: boolean) => void;
  closeSimpleModal: () => void;
  resolveFastTrackSpace: (accept: boolean) => void;

  // Financial Management Actions (anytime on player's turn or rescue)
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
      mode: 'VS_AI',
      difficulty: 'IRAN_REALISTIC',
      turn: 1,
      inflationIndex: 1,
      inflationWaveCount: 0,

      players: [],
      currentPlayerIndex: 0,
      hasRolledThisTurn: false,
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
          players,
          currentPlayerIndex: 0,
          hasRolledThisTurn: false,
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
                difficulty === 'IRAN_REALISTIC'
                  ? 'اقتصاد واقع‌گرایانه ایران (با تورم)'
                  : 'آموزشی (بدون تورم)'
              }» آغاز شد! هدف: درآمد غیرفعال > کل هزینه‌های ماهانه.`,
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
        if (
          state.hasRolledThisTurn ||
          state.isRollingDice ||
          state.activeModal
        ) {
          return;
        }

        const currentPlayer = state.players[state.currentPlayerIndex];
        if (!currentPlayer || currentPlayer.isBankruptEliminated) return;

        // Handle skipped turns
        if (currentPlayer.skippedTurns > 0) {
          const updatedPlayers = state.players.map((p, idx) =>
            idx === state.currentPlayerIndex
              ? { ...p, skippedTurns: p.skippedTurns - 1 }
              : p
          );
          set({
            players: updatedPlayers,
            hasRolledThisTurn: true,
            logs: [
              makeLog(
                state.turn,
                `${currentPlayer.name} به دلیل محرومیت این نوبت را از دست داد (${
                  currentPlayer.skippedTurns - 1
                } نوبت باقی‌مانده).`,
                'negative',
                currentPlayer
              ),
              ...state.logs,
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

          // ========================================
          // FAST TRACK MOVEMENT
          // ========================================
          if (player.track === 'FAST_TRACK') {
            const oldPos = player.position;
            const newPos = (oldPos + steps) % FAST_TRACK_SPACES.length;
            // Count passing Fast Payday spaces (0, 8, 14)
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

          // ========================================
          // INNER TRACK (RAT RACE) MOVEMENT
          // ========================================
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

          // Check automatic inflation wave every 3 payday crossings in IRAN_REALISTIC mode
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

          // Check if negative cash already after negative payday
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
                        `کارت بازار «${card.title}»: هزینه‌های زندگی و اجاره همه بازیکنان ۱۰٪ رشد کرد!`,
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
                  // Offer card: find players who own matching assets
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
                if (!maxReached) {
                  player = {
                    ...player,
                    childrenCount: player.childrenCount + 1,
                  };
                  players[s.currentPlayerIndex] = player;
                  logs.unshift(
                    makeLog(
                      s.turn,
                      `تبریک! فرزند جدید به خانواده ${player.name} اضافه شد (+${player.profession.costPerChild} م.ت هزینه ماهانه).`,
                      'gold',
                      player
                    )
                  );
                }
                activeModal = {
                  type: 'BABY',
                  playerId: player.id,
                  maxReached,
                  addedCost: maxReached ? 0 : player.profession.costPerChild,
                };
                break;
              }

              case 'DOWNSIZED': {
                const summary = calculateFinancialSummary(player);
                const cost = summary.totalExpenses;
                const label = player.profession.isSelfEmployed
                  ? 'رکود بازار و بی‌مشتری شدن'
                  : 'تعدیل نیرو';
                player = {
                  ...player,
                  cash: roundMoney(player.cash - cost),
                  skippedTurns: player.skippedTurns + 2,
                };
                players[s.currentPlayerIndex] = player;
                logs.unshift(
                  makeLog(
                    s.turn,
                    `${player.name} دچار «${label}» شد: پرداخت ${cost} م.ت و از دست دادن ۲ نوبت.`,
                    'negative',
                    player
                  )
                );
                if (player.cash < 0) {
                  activeModal = {
                    type: 'BANKRUPTCY_RESCUE',
                    playerId: player.id,
                    deficit: Math.abs(player.cash),
                  };
                } else {
                  activeModal = {
                    type: 'DOWNSIZED',
                    playerId: player.id,
                    cost,
                    label,
                  };
                }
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
        }, 420);
      },

      chooseDealTier: (tier) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'CHOOSE_DEAL_TIER') return;

        if (tier === 'SMALL') {
          const { card, nextDeck } = drawFromDeck(s.smallDeck, SMALL_DEALS);
          set({
            smallDeck: nextDeck,
            activeModal: {
              type: 'OPPORTUNITY',
              playerId: modal.playerId,
              card,
            },
          });
        } else {
          const { card, nextDeck } = drawFromDeck(s.bigDeck, BIG_DEALS);
          set({
            bigDeck: nextDeck,
            activeModal: {
              type: 'OPPORTUNITY',
              playerId: modal.playerId,
              card,
            },
          });
        }
      },

      buyCurrentOpportunity: (quantity = 1) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'OPPORTUNITY') return { error: 'معامله فعالی وجود ندارد.' };

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return { error: 'بازیکن یافت نشد.' };

        const { player: updated, totalDownPayment, error } = buyOpportunity(
          s.players[idx],
          modal.card,
          quantity,
          s.inflationIndex
        );

        if (error) return { error };

        let finalPlayer = recordHistory(updated, s.turn);
        const summary = calculateFinancialSummary(finalPlayer);
        const logs = [
          makeLog(
            s.turn,
            `${finalPlayer.name} دارایی «${modal.card.title}»${
              quantity > 1 ? ` (${quantity} واحد)` : ''
            } را با ${totalDownPayment} م.ت خریداری کرد.`,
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
              `${player?.name ?? 'بازیکن'} از فرصت «${modal.card.title}» صرف‌نظر کرد.`,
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
            card: modal.card,
          },
          logs: [
            makeLog(
              s.turn,
              `${seller.name} کارت فرصت «${modal.card.title}» را با حق معرفی ${cleanFee} م.ت به ${buyer.name} واگذار کرد.`,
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

      resolveDoodad: (useInstallment) => {
        const s = get();
        const modal = s.activeModal;
        if (!modal || modal.type !== 'DOODAD') return;

        const idx = s.players.findIndex((p) => p.id === modal.playerId);
        if (idx === -1) return;

        let player = s.players[idx];
        const logs = [...s.logs];

        if (useInstallment && modal.card.installmentOption) {
          const opt = modal.card.installmentOption;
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
              `${player.name} «${modal.card.title}» را قسطی خرید (+${opt.debtAmount} م.ت بدهی، قسط ${opt.monthlyPayment} م.ت/ماه).`,
              'negative',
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
              `${player.name} بابت «${modal.card.title}» مبلغ ${modal.card.cost} م.ت پرداخت کرد.`,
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
                `شوک ارزی! هزینه‌های زندگی و اجاره همه بازیکنان ۱۰٪ افزایش یافت.`,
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
              makeLog(
                s.turn,
                `${player.name} وقف کلان انجام داد!`,
                'gold',
                player
              )
            );
          }
        } else if (space.type === 'DREAM' && accept && space.cost) {
          if (player.cash >= space.cost && space.dreamId === player.dreamId) {
            player = {
              ...player,
              cash: roundMoney(player.cash - space.cost),
            };
            const dream = DREAMS.find((d) => d.id === player.dreamId);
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
              reason: `خرید رویای مالی «${dream?.title ?? space.title}» در مسیر سریع!`,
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
                reason: 'افزایش جریان نقدی مسیر سریع به میزان +۵۰۰ م.ت!',
              };
            }
          }
        }

        const players = s.players.map((p, i) =>
          i === idx ? recordHistory(player, s.turn) : p
        );
        set({
          players,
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
        if (nextIdx === 0) {
          nextTurn += 1;
        }

        // Skip eliminated players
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
          hasRolledThisTurn: false,
        });
      },

      runBotTurnStep: () => {
        const s = get();
        if (s.screen !== 'PLAYING' || s.isRollingDice) return;

        // 1. If a MARKET modal is waiting on a Bot responder
        if (s.activeModal?.type === 'MARKET') {
          const modal = s.activeModal;
          if (modal.responderIds.length === 0) {
            // Only auto-close if current turn player is also a bot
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

        // 2. If there is an active modal for this bot
        if (s.activeModal) {
          const m = s.activeModal;
          if (m.type === 'GAME_OVER') return;

          if (m.type === 'CHOOSE_DEAL_TIER') {
            get().chooseDealTier(botChooseDealTier(current));
            return;
          }
          if (m.type === 'OPPORTUNITY') {
            const decision = botEvaluateOpportunity(
              current,
              m.card,
              s.inflationIndex
            );
            if (decision.action === 'BUY') {
              if (decision.neededLoan > 0) {
                get().playerTakeBankLoan(current.id, decision.neededLoan);
              }
              const res = get().buyCurrentOpportunity(decision.quantity);
              if (res.error) {
                get().passCurrentOpportunity();
              }
            } else {
              get().passCurrentOpportunity();
            }
            return;
          }
          if (m.type === 'DOODAD') {
            const choice = botDecideDoodad(current, m.card);
            get().resolveDoodad(choice === 'INSTALLMENT');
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
          if (
            m.type === 'BABY' ||
            m.type === 'DOWNSIZED' ||
            m.type === 'ESCAPED_RAT_RACE'
          ) {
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
            // Try safe bank loan first
            const safeLoan = maxSafeBankLoan(current);
            const needed = Math.ceil(Math.abs(current.cash) / 10) * 10;
            if (safeLoan >= needed) {
              get().playerTakeBankLoan(current.id, needed);
              return;
            }
            // Otherwise emergency sell first asset
            if (current.assets.length > 0) {
              get().playerEmergencySellAsset(current.id, current.assets[0].id);
              return;
            }
            get().declareBankruptcy(current.id);
            return;
          }
          return;
        }

        // 3. Proactive bank loan repayment by bot if cash surplus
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

        // 4. Roll or End Turn
        if (!s.hasRolledThisTurn) {
          get().rollDice(current.charityTurnsLeft > 0 ? 2 : 1);
        } else {
          get().endTurn();
        }
      },
    }),
    {
      name: 'exit-the-loop-storage-v1',
      partialize: (state) => ({
        screen: state.screen,
        theme: state.theme,
        mode: state.mode,
        difficulty: state.difficulty,
        turn: state.turn,
        inflationIndex: state.inflationIndex,
        inflationWaveCount: state.inflationWaveCount,
        players: state.players,
        currentPlayerIndex: state.currentPlayerIndex,
        hasRolledThisTurn: state.hasRolledThisTurn,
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
