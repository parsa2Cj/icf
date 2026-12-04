import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Baby,
  Briefcase,
  Check,
  Coins,
  HeartHandshake,
  Landmark,
  Rocket,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingDown,
  Trophy,
  X,
} from 'lucide-react';
import { DREAMS } from '../../data/professions';
import {
  BANK_LOAN_STEP,
  calculateMonthlyROI,
  canRecoverFromDeficit,
  doesAssetMatchMarketCard,
  getInflationAdjustedCost,
  getMarketOfferForAsset,
  maxSafeBankLoan,
  roundMoney,
} from '../../engine/financeEngine';
import { useGameStore } from '../../store/gameStore';
import { InfoTooltip } from '../ui/InfoTooltip';

export const GameModals: React.FC = () => {
  const {
    activeModal,
    players,
    mode,
    inflationIndex,
    chooseDealTier,
    selectOpportunityIndex,
    haggleOpportunity,
    buyCurrentOpportunity,
    passCurrentOpportunity,
    sellOpportunityToPlayer,
    sellAssetOnMarket,
    finishMarketResponderTurn,
    resolveDoodad,
    resolveMacroEvent,
    resolveCharity,
    resolveBaby,
    resolveDownsized,
    closeSimpleModal,
    resolveFastTrackSpace,
    playerTakeBankLoan,
    playerEmergencySellAsset,
    declareBankruptcy,
    resetToSetup,
  } = useGameStore();

  const [quantity, setQuantity] = useState<number>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [haggleMsg, setHaggleMsg] = useState<string | null>(null);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferBuyerId, setTransferBuyerId] = useState<string>('');
  const [transferFee, setTransferFee] = useState<number>(5);

  if (!activeModal) return null;

  // Don't show interactive modals for bot players (bots resolve automatically), except GAME_OVER & ESCAPED_RAT_RACE
  if (
    activeModal.type !== 'GAME_OVER' &&
    activeModal.type !== 'ESCAPED_RAT_RACE'
  ) {
    if (activeModal.type === 'MARKET') {
      if (activeModal.responderIds.length > 0) {
        const resp = players.find(
          (p) =>
            p.id ===
            activeModal.responderIds[activeModal.currentResponderIndex]
        );
        if (resp?.isBot) return null;
      } else {
        const owner = players.find((p) => p.id === activeModal.playerId);
        if (owner?.isBot) return null;
      }
    } else {
      const targetPlayer = players.find((p) => p.id === activeModal.playerId);
      if (targetPlayer?.isBot) return null;
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* 1. CHOOSE DEAL TIER */}
        {activeModal.type === 'CHOOSE_DEAL_TIER' && (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <Briefcase className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black">فرصت سرمایه‌گذاری!</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  نوع کارت معامله را بر اساس نقدینگی و استراتژی خود انتخاب کنید.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setQuantity(1);
                  setErrorMsg(null);
                  setShowTransfer(false);
                  chooseDealTier('SMALL');
                }}
                className="text-right p-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 transition space-y-2 cursor-pointer"
              >
                <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                  معامله کوچک (Small Deal)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  سرمایه زیر ۶۰ م.ت: طلا، ارز، سهام بورس، صندوق درآمد ثابت و کسب‌وکارهای خرد.
                </p>
              </button>

              <button
                onClick={() => {
                  setQuantity(1);
                  setErrorMsg(null);
                  setShowTransfer(false);
                  chooseDealTier('BIG');
                }}
                className="text-right p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 transition space-y-2 cursor-pointer"
              >
                <div className="text-sm font-black text-amber-600 dark:text-amber-400">
                  معامله بزرگ (Big Deal)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  سرمایه بالای ۶۰ م.ت: آپارتمان نقلی، کافه، SaaS، مغازه تجاری و شراکت‌های بزرگ.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* 2. OPPORTUNITY CARD (2-Card Draft + Haggling) */}
        {activeModal.type === 'OPPORTUNITY' && (() => {
          const card = activeModal.cards[activeModal.selectedIndex];
          const player = players.find((p) => p.id === activeModal.playerId)!;
          const adjusted = getInflationAdjustedCost(card, inflationIndex);
          const discountMult = Math.max(0.5, 1 - activeModal.discountPercent);
          const discountedDown = roundMoney(adjusted.downPayment * discountMult);
          const roi = calculateMonthlyROI(card, inflationIndex);
          const totalNeeded = roundMoney(
            discountedDown * (card.tradableUnits ? quantity : 1)
          );
          const totalCashFlow = roundMoney(
            card.monthlyCashFlow * (card.tradableUnits ? quantity : 1)
          );
          const shortfall = roundMoney(totalNeeded - player.cash);
          const neededLoan =
            shortfall > 0
              ? Math.ceil(shortfall / BANK_LOAN_STEP) * BANK_LOAN_STEP
              : 0;
          const otherHumans = players.filter(
            (p) => p.id !== player.id && !p.isBot && !p.isBankruptEliminated
          );

          return (
            <div className="p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              {/* Draft Picker when 2 cards available */}
              {activeModal.cards.length > 1 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    از بین ۲ پیشنهاد موجود، گزینه بهتر را انتخاب و مقایسه کنید:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {activeModal.cards.map((c, idx) => {
                      const isSel = idx === activeModal.selectedIndex;
                      const cAdj = getInflationAdjustedCost(c, inflationIndex);
                      const cRoi = calculateMonthlyROI(c, inflationIndex);
                      return (
                        <button
                          key={c.id}
                          onClick={() => {
                            setQuantity(1);
                            setErrorMsg(null);
                            setHaggleMsg(null);
                            selectOpportunityIndex(idx);
                          }}
                          className={`text-right p-2.5 rounded-xl border transition cursor-pointer ${
                            isSel
                              ? 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                          }`}
                        >
                          <div className="text-xs font-black line-clamp-1">
                            {c.title}
                          </div>
                          <div className="flex items-center justify-between text-[10px] mt-1 tabular-nums text-slate-500 dark:text-slate-300">
                            <span>نقد: {cAdj.downPayment} م.ت</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              {cRoi !== null ? `ROI ${cRoi}%` : 'رشد قیمت'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full mb-1.5 ${
                      card.tier === 'BIG'
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                    }`}
                  >
                    {card.tier === 'BIG' ? 'معامله بزرگ' : 'معامله کوچک'} •{' '}
                    {player.name}
                    {activeModal.discountPercent > 0 && ' • ۱۵٪ تخفیف!'}
                  </span>
                  <h3 className="text-lg font-black">{card.title}</h3>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {card.description}
              </p>

              {/* Math Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                <InfoTooltip
                  title="نقدینگی لازم (Down Payment)"
                  description="مبلغ نقدی که همین الان باید برای خرید این دارایی بپردازید. در معاملات بزرگ، ممکن است بخشی از قیمت کل به‌صورت رهن یا وام متصل به دارایی باشد."
                  wrapperClassName="block"
                >
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5 text-center cursor-help">
                    <div className="text-[10px] text-slate-500">نقدینگی لازم</div>
                    <div className="text-sm font-black text-amber-600 dark:text-amber-400">
                      {totalNeeded} م.ت
                    </div>
                  </div>
                </InfoTooltip>
                <InfoTooltip
                  title="جریان نقدی ماهانه خالص"
                  description="سود نقدی ماهانه‌ای که این دارایی به «درآمد غیرفعال» شما اضافه می‌کند. برای طلا و سهام نوسانی این عدد صفر است و سود از رشد قیمت در کارت بازار به دست می‌آید."
                  wrapperClassName="block"
                >
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5 text-center cursor-help">
                    <div className="text-[10px] text-slate-500">جریان نقدی ماهانه</div>
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {totalCashFlow > 0 ? `+${totalCashFlow}` : '۰'} م.ت
                    </div>
                  </div>
                </InfoTooltip>
                <InfoTooltip
                  title="نرخ بازدهی ماهانه (ROI)"
                  description="نسبت جریان نقدی ماهانه به نقدینگی لازم (درصد بازگشت سرمایه در هر ماه)."
                  tip="اگر ROI بالای ۱۰٪ ماهانه باشد، حتی گرفتن وام بانکی برای خرید این فرصت سودآور خواهد بود!"
                  wrapperClassName="block"
                >
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5 text-center cursor-help">
                    <div className="text-[10px] text-slate-500">بازدهی ماهانه ROI</div>
                    <div className="text-sm font-black text-sky-600 dark:text-sky-400">
                      {roi !== null ? `${roi}%` : 'رشد قیمت'}
                    </div>
                  </div>
                </InfoTooltip>
                <InfoTooltip
                  title="نقدینگی فعلی شما"
                  description="موجودی نقدی که هم‌اکنون در حساب دارید. در صورت کمبود، می‌توانید از دکمه دریافت وام سریع در پایین کارت استفاده کنید."
                  wrapperClassName="block"
                >
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5 text-center cursor-help">
                    <div className="text-[10px] text-slate-500">نقدینگی شما</div>
                    <div className="text-sm font-black">{player.cash} م.ت</div>
                  </div>
                </InfoTooltip>
              </div>

              {card.priceRange && (
                <div className="text-[11px] px-3 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 tabular-nums">
                  بازه تاریخی قیمت بازار: <strong>{card.priceRange[0]}</strong> تا{' '}
                  <strong>{card.priceRange[1]} م.ت</strong> به ازای هر واحد
                </div>
              )}

              {card.tradableUnits && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <span className="text-xs font-bold">تعداد واحد خرید:</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 font-black cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-16 text-center bg-slate-100 dark:bg-slate-800 rounded-lg py-1 text-sm font-black tabular-nums"
                    />
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 font-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {haggleMsg && (
                <div className="text-xs px-3 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 font-bold">
                  {haggleMsg}
                </div>
              )}

              {errorMsg && (
                <div className="text-xs px-3 py-2 rounded-xl bg-rose-500/15 text-rose-500 font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Haggle / Negotiate button */}
              {!activeModal.haggleAttempted && (
                <button
                  onClick={() => {
                    const res = haggleOpportunity();
                    setHaggleMsg(res.message);
                  }}
                  className="w-full py-2 px-3 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs transition cursor-pointer"
                >
                  🤝 چانه‌زنی با فروشنده برای ۱۵٪ تخفیف (۶۰٪ شانس موفقیت | ریسک پریدن معامله)
                </button>
              )}

              {/* Quick Loan Helper if short on cash */}
              {shortfall > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs">
                  <span className="text-amber-700 dark:text-amber-300">
                    کمبود نقدینگی: <strong>{shortfall} م.ت</strong>
                  </span>
                  <button
                    onClick={() => {
                      const res = playerTakeBankLoan(player.id, neededLoan);
                      if (res.error) setErrorMsg(res.error);
                      else setErrorMsg(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer"
                  >
                    گرفتن {neededLoan} م.ت وام
                  </button>
                </div>
              )}

              {/* Pass & Play Card Transfer */}
              {mode === 'PASS_AND_PLAY' && otherHumans.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  {!showTransfer ? (
                    <button
                      onClick={() => {
                        setShowTransfer(true);
                        setTransferBuyerId(otherHumans[0].id);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      فروش این کارت فرصت به بازیکن دیگر
                    </button>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-sky-500/10 p-3">
                      <div className="text-xs font-bold text-sky-600 dark:text-sky-300">
                        واگذاری فرصت به بازیکن دیگر (دریافت حق معرفی)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={transferBuyerId}
                          onChange={(e) => setTransferBuyerId(e.target.value)}
                          className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold"
                        >
                          {otherHumans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (نقدینگی: {p.cash} م.ت)
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={transferFee}
                          onChange={(e) => setTransferFee(Number(e.target.value))}
                          className="w-24 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold tabular-nums"
                          placeholder="حق معرفی"
                        />
                        <button
                          onClick={() => {
                            const res = sellOpportunityToPlayer(
                              transferBuyerId,
                              transferFee
                            );
                            if (res.error) setErrorMsg(res.error);
                            else {
                              setShowTransfer(false);
                              setErrorMsg(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer"
                        >
                          واگذاری
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Main Buttons */}
              <div className="flex gap-2.5 pt-2">
                <button
                  onClick={() => {
                    const res = buyCurrentOpportunity(
                      card.tradableUnits ? quantity : 1
                    );
                    if (res.error) setErrorMsg(res.error);
                    else {
                      setQuantity(1);
                      setErrorMsg(null);
                      setHaggleMsg(null);
                    }
                  }}
                  disabled={shortfall > 0}
                  className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-sm transition cursor-pointer"
                >
                  خرید دارایی ({totalNeeded} م.ت)
                </button>
                <button
                  onClick={() => {
                    setQuantity(1);
                    setErrorMsg(null);
                    setHaggleMsg(null);
                    passCurrentOpportunity();
                  }}
                  className="px-5 py-3 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-sm transition cursor-pointer"
                >
                  رد کردن
                </button>
              </div>
            </div>
          );
        })()}

        {/* 3. MARKET CARD */}
        {activeModal.type === 'MARKET' && (() => {
          const card = activeModal.card;
          const responderId =
            activeModal.responderIds[activeModal.currentResponderIndex];
          const responder = players.find((p) => p.id === responderId);
          const matchingAssets = responder
            ? responder.assets.filter((a) => doesAssetMatchMarketCard(a, card))
            : [];

          return (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-sky-500">
                    رویداد بازار
                  </span>
                  <h3 className="text-lg font-black">{card.title}</h3>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {card.description}
              </p>

              {responder && matchingAssets.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    دارایی‌های واجد شرایط فروش برای {responder.name}:
                  </div>
                  {matchingAssets.map((asset) => {
                    const offer = getMarketOfferForAsset(
                      asset,
                      card,
                      inflationIndex
                    );
                    return (
                      <div
                        key={asset.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 tabular-nums"
                      >
                        <div>
                          <div className="text-xs font-black">
                            {asset.title}{' '}
                            {asset.quantity > 1 && `(×${asset.quantity})`}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-300">
                            فروش ناخالص: {offer.grossPrice} م.ت | دریافتی خالص:{' '}
                            <strong className="text-emerald-500">
                              +{offer.netProceeds} م.ت
                            </strong>
                          </div>
                        </div>
                        <button
                          onClick={() => sellAssetOnMarket(asset.id)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer"
                        >
                          فروش
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-800/70 rounded-xl p-3 text-center">
                  {card.effectType === 'INFLATION_WAVE' ||
                  card.effectType === 'DIVIDEND_BONUS'
                    ? 'اثر این کارت بازار روی همه بازیکنان اعمال شد.'
                    : 'هیچ‌یک از بازیکنان دارایی منطبق با این پیشنهاد بازار را ندارند.'}
                </div>
              )}

              <button
                onClick={finishMarketResponderTurn}
                className="w-full py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-black text-sm cursor-pointer"
              >
                {responder &&
                activeModal.currentResponderIndex + 1 <
                  activeModal.responderIds.length
                  ? 'ادامه به بازیکن بعدی'
                  : 'بستن'}
              </button>
            </div>
          );
        })()}

        {/* 4. DOODAD CARD (3 Real Tactical Choices) */}
        {activeModal.type === 'DOODAD' && (() => {
          const card = activeModal.card;
          const frugalEst = roundMoney(card.cost * 0.6);
          const instOpt = card.installmentOption ?? {
            label: `خرید چکی / اقساطی (${roundMoney(card.cost * 1.4)} م.ت بدهی، قسط ${Math.max(
              1,
              roundMoney(card.cost * 0.15)
            )} م.ت/ماه)`,
            debtAmount: roundMoney(card.cost * 1.4),
            monthlyPayment: Math.max(1, roundMoney(card.cost * 0.15)),
          };

          return (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-rose-500">
                    خرج اضافه — نحوه مدیریت هزینه را انتخاب کنید
                  </span>
                  <h3 className="text-lg font-black">{card.title}</h3>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {card.description}
              </p>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  onClick={() => resolveDoodad('FRUGAL')}
                  className="w-full text-right px-4 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs cursor-pointer"
                >
                  💡 مدیریت هوشمند و گزینه اقتصادی (پرداخت حدود {frugalEst} تا{' '}
                  {roundMoney(frugalEst + 1)} م.ت)
                </button>
                <button
                  onClick={() => resolveDoodad('CASH')}
                  className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs tabular-nums cursor-pointer"
                >
                  پرداخت نقدی کامل ({card.cost} م.ت)
                </button>
                <button
                  onClick={() => resolveDoodad('INSTALLMENT')}
                  className="w-full py-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 font-bold text-xs cursor-pointer"
                >
                  {instOpt.label}
                </button>
              </div>
            </div>
          );
        })()}

        {/* 5. MACRO EVENT */}
        {activeModal.type === 'MACRO_EVENT' && (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-violet-500/15 text-violet-500 flex items-center justify-center">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-black text-violet-500">
                  رویداد اقتصاد کلان
                </span>
                <h3 className="text-lg font-black">{activeModal.card.title}</h3>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeModal.card.description}
            </p>

            {activeModal.card.effectType === 'LOW_INTEREST_LOAN' ? (
              <div className="flex gap-2.5">
                <button
                  onClick={() => resolveMacroEvent(true)}
                  className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
                >
                  دریافت وام کم‌بهره ({activeModal.card.loanAmount} م.ت)
                </button>
                <button
                  onClick={() => resolveMacroEvent(false)}
                  className="px-5 py-3 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-sm cursor-pointer"
                >
                  رد کردن
                </button>
              </div>
            ) : (
              <button
                onClick={() => resolveMacroEvent(false)}
                className="w-full py-3 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-black text-sm cursor-pointer"
              >
                اعمال رویداد
              </button>
            )}
          </div>
        )}

        {/* 6. CHARITY */}
        {activeModal.type === 'CHARITY' && (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-500/15 text-teal-500 flex items-center justify-center">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black">فرصت کار خیر</h3>
                <p className="text-xs text-slate-500">
                  ۱۰٪ از درآمد کل خود را اهدا کنید و تا ۳ نوبت با ۲ تاس سریع‌تر حرکت کنید!
                </p>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button
                onClick={() => resolveCharity(true)}
                className="flex-1 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-sm tabular-nums cursor-pointer"
              >
                اهدای {activeModal.cost} م.ت
              </button>
              <button
                onClick={() => resolveCharity(false)}
                className="px-5 py-3 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-sm cursor-pointer"
              >
                بعداً
              </button>
            </div>
          </div>
        )}

        {/* 7. BABY (Interactive Choice) */}
        {activeModal.type === 'BABY' && (() => {
          const player = players.find((p) => p.id === activeModal.playerId)!;
          return (
            <div className="p-6 space-y-4 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-pink-500/15 text-pink-500 flex items-center justify-center">
                <Baby className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black">
                {activeModal.maxReached
                  ? 'حداکثر تعداد فرزندان (۳ فرزند) تکمیل است!'
                  : 'قدم نو رسیده مبارک!'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {activeModal.maxReached
                  ? 'هزینه جدیدی به مخارج ماهانه شما اضافه نشد.'
                  : 'چطور می‌خواهید بودجه خانواده را برای فرزند جدید مدیریت کنید؟'}
              </p>
              {activeModal.maxReached ? (
                <button
                  onClick={() => resolveBaby(false)}
                  className="w-full py-3 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm cursor-pointer"
                >
                  تایید
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => resolveBaby(true)}
                    disabled={player.cash < 10}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    💡 برنامه‌ریزی هوشمند (پرداخت ۱۰ م.ت الان → کاهش دائمی ۲۵٪ هزینه فرزندان)
                  </button>
                  <button
                    onClick={() => resolveBaby(false)}
                    className="w-full py-2.5 rounded-xl bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/40 text-pink-600 dark:text-pink-300 font-bold text-xs cursor-pointer"
                  >
                    سبک زندگی استاندارد (+{activeModal.baseChildCost} م.ت به هزینه ماهانه)
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* 8. DOWNSIZED (3 Real Tactical Choices) */}
        {activeModal.type === 'DOWNSIZED' && (() => {
          const player = players.find((p) => p.id === activeModal.playerId)!;
          const halfCost = roundMoney(activeModal.cost * 0.5);
          const salaryRaise = roundMoney(player.profession.salary * 0.15);
          return (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                  <TrendingDown className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-rose-500">
                    بحران شغلی — واکنش خود را انتخاب کنید
                  </span>
                  <h3 className="text-lg font-black text-rose-500">
                    {activeModal.label}
                  </h3>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                چگونه این بحران را مدیریت می‌کنید؟ انتخاب شما روی نقدینگی، تعداد نوبت‌های محرومیت و درآمد آینده اثر می‌گذارد:
              </p>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => resolveDownsized('FREELANCE')}
                  className="w-full text-right px-4 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs cursor-pointer"
                >
                  ⚡ فریلنسری و کار موقت سریع: پرداخت فقط {halfCost} م.ت (نصف هزینه) و ۱ نوبت محرومیت
                </button>
                <button
                  onClick={() => resolveDownsized('UPSKILL')}
                  className="w-full text-right px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs cursor-pointer"
                >
                  🚀 تبدیل تهدید به فرصت (آموزش تخصصی): پرداخت {activeModal.cost} م.ت و ۱ نوبت محرومیت، اما حقوق شما برای همیشه +{salaryRaise} م.ت رشد می‌کند!
                </button>
                <button
                  onClick={() => resolveDownsized('CLASSIC')}
                  className="w-full text-right px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs cursor-pointer"
                >
                  استراحت کلاسیک: پرداخت {activeModal.cost} م.ت و ۲ نوبت محرومیت
                </button>
              </div>
            </div>
          );
        })()}

        {/* 9. FAST TRACK SPACE */}
        {activeModal.type === 'FAST_TRACK_SPACE' && (() => {
          const space = activeModal.space;
          const player = players.find((p) => p.id === activeModal.playerId)!;
          const isMyDream =
            space.type === 'DREAM' && space.dreamId === player.dreamId;
          const canAfford = space.cost ? player.cash >= space.cost : true;

          return (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                  {space.type === 'DREAM' ? (
                    <Trophy className="w-6 h-6" />
                  ) : (
                    <Rocket className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-black text-amber-500">
                    مسیر سریع (Fast Track)
                  </span>
                  <h3 className="text-lg font-black">{space.title}</h3>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {space.description}
              </p>

              {space.cost && (
                <div className="grid grid-cols-2 gap-2 text-center tabular-nums">
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500">هزینه ورود</div>
                    <div className="text-sm font-black text-amber-500">
                      {space.cost} م.ت
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500">
                      {space.monthlyCashFlow
                        ? 'جریان نقدی جدید'
                        : 'نقدینگی شما'}
                    </div>
                    <div className="text-sm font-black text-emerald-500">
                      {space.monthlyCashFlow
                        ? `+${space.monthlyCashFlow} م.ت`
                        : `${player.cash} م.ت`}
                    </div>
                  </div>
                </div>
              )}

              {space.type === 'FAST_TAX' || space.type === 'FAST_LAWSUIT' ? (
                <button
                  onClick={() => resolveFastTrackSpace(true)}
                  className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm cursor-pointer"
                >
                  پرداخت ۵۰٪ نقدینگی ({roundMoney(player.cash * 0.5)} م.ت)
                </button>
              ) : space.type === 'DREAM' && !isMyDream ? (
                <button
                  onClick={() => resolveFastTrackSpace(false)}
                  className="w-full py-3 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-sm cursor-pointer"
                >
                  این رویای انتخابی شما نیست (بستن)
                </button>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    onClick={() => resolveFastTrackSpace(true)}
                    disabled={!canAfford}
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    {isMyDream ? '🏆 خرید رویا و پیروزی!' : 'سرمایه‌گذاری'}
                  </button>
                  <button
                    onClick={() => resolveFastTrackSpace(false)}
                    className="px-5 py-3 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-sm cursor-pointer"
                  >
                    رد کردن
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* 10. ESCAPED RAT RACE */}
        {activeModal.type === 'ESCAPED_RAT_RACE' && (() => {
          const player = players.find((p) => p.id === activeModal.playerId);
          const dream = DREAMS.find((d) => d.id === player?.dreamId);
          return (
            <div className="p-6 space-y-4 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Sparkles className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-black text-amber-500">
                🎉 خروج از چرخه روزمرگی!
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                تبریک به <strong>{player?.name}</strong>! درآمد غیرفعال شما از کل هزینه‌های ماهانه فراتر رفت.
                اکنون وارد <strong>مسیر سریع (Fast Track)</strong> شدید و جریان نقدی جدید شما{' '}
                <strong className="text-emerald-500 tabular-nums">
                  {activeModal.initialFastTrackCashFlow} م.ت
                </strong>{' '}
                است.
              </p>
              {dream && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs">
                  هدف نهایی: خرید رویای «{dream.icon} {dream.title}» ({dream.cost} م.ت) یا افزایش +۵۰۰ م.ت جریان نقدی!
                </div>
              )}
              <button
                onClick={closeSimpleModal}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                ورود به مسیر سریع
              </button>
            </div>
          );
        })()}

        {/* 11. BANKRUPTCY RESCUE */}
        {activeModal.type === 'BANKRUPTCY_RESCUE' && (() => {
          const player = players.find((p) => p.id === activeModal.playerId)!;
          const recoverable = canRecoverFromDeficit(player);
          const safeLoan = maxSafeBankLoan(player);
          const neededLoan =
            Math.ceil(Math.abs(player.cash) / BANK_LOAN_STEP) * BANK_LOAN_STEP;

          return (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-rose-500">
                    هشدار کسری نقدینگی!
                  </h3>
                  <p className="text-xs text-slate-500">
                    نقدینگی {player.name} منفی شده است ({player.cash} م.ت).
                  </p>
                </div>
              </div>

              {safeLoan >= BANK_LOAN_STEP && (
                <button
                  onClick={() =>
                    playerTakeBankLoan(
                      player.id,
                      Math.min(safeLoan, Math.max(BANK_LOAN_STEP, neededLoan))
                    )
                  }
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  دریافت وام اضطراری ({Math.min(safeLoan, neededLoan)} م.ت)
                </button>
              )}

              {player.assets.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  <div className="text-xs font-bold text-slate-500">
                    فروش اضطراری دارایی‌ها (۵۰٪ قیمت خرید):
                  </div>
                  {player.assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                    >
                      <span className="font-bold">{asset.title}</span>
                      <button
                        onClick={() =>
                          playerEmergencySellAsset(player.id, asset.id)
                        }
                        className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-bold cursor-pointer"
                      >
                        فروش (+
                        {asset.liquidatableAnytime
                          ? asset.unitCost * asset.quantity
                          : roundMoney(asset.downPayment * 0.5)}{' '}
                        م.ت)
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!recoverable && (
                <div className="text-xs text-rose-500 bg-rose-500/10 p-3 rounded-xl">
                  امکان جبران کسری از طریق وام یا فروش اضطراری وجود ندارد.
                </div>
              )}

              <button
                onClick={() => declareBankruptcy(player.id)}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm cursor-pointer"
              >
                اعلام ورشکستگی (مصادره دارایی‌ها و بخشش ۵۰٪ بدهی)
              </button>
            </div>
          );
        })()}

        {/* 12. GAME OVER */}
        {activeModal.type === 'GAME_OVER' && (() => {
          const winner = activeModal.winnerId
            ? players.find((p) => p.id === activeModal.winnerId)
            : null;
          return (
            <div className="p-7 space-y-5 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                {winner ? (
                  <Trophy className="w-9 h-9" />
                ) : (
                  <AlertTriangle className="w-9 h-9 text-rose-500" />
                )}
              </div>
              <h2 className="text-2xl font-black">
                {winner ? `🏆 پیروزی ${winner.name}!` : 'پایان بازی'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {activeModal.reason}
              </p>
              <button
                onClick={resetToSetup}
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                شروع بازی جدید
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
