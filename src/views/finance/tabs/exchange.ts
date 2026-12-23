import { getGoldMarketData } from '../../../domain/finance/banking';
import {
  getCryptoMarketData,
  getTotalCryptoValue,
  getAllTradableCryptoAssets,
  setActiveCryptoStoreRef
} from '../../../domain/finance/markets/crypto';
import { calculateMiningStats, getVipLevel, MiningSubscription } from '../../../domain/finance/markets/mining';
import { getQuantSmartLevelInfo } from '../../../domain/ai/ai.quant';
import { renderOrderBookDepth, renderLimitOrderDesk, renderCollateralLoanDesk } from './exchange-orderbook';
import { renderExchangeSpotSubtab } from './exchange-spot';
import { renderExchangeFlbSubtab } from './exchange-flb';
import { renderExchangeMiningSubtab } from './exchange-mining';

export function renderExchangeTab(S: any) {
  setActiveCryptoStoreRef(S);
  const goldMarket = getGoldMarketData(S);
  const trendPositive = goldMarket.trend === 'bullish';

  const activeSubTab = (window as any).cryptoSubTab || 'spot';
  const currentSubTab = (activeSubTab === 'exchange' || activeSubTab === 'spot') ? 'spot' : activeSubTab;
  const tradeSide: 'buy' | 'sell' = (window as any).cryptoTradeSide === 'sell' ? 'sell' : 'buy';
  const selectedAssetId = (window as any).selectedCryptoAsset || 'btc';
  const miningTargetCoin = (window as any).miningTargetCoin || 'btc';
  const miningSelectedDuration = (window as any).miningSelectedDuration || 7;

  const assetData = getCryptoMarketData(selectedAssetId)!;
  const userCryptoHoldings = S.cryptoHoldings || {};
  const currentAssetQty = userCryptoHoldings[selectedAssetId] || 0;
  const currentAssetUsdVal = currentAssetQty * assetData.sellPrice;
  const totalCryptoPortfolioVal = getTotalCryptoValue(S);
  const quantSmart = getQuantSmartLevelInfo(S.aiCryptoBot);
  const isQuantSubscribed = !!(S.aiState?.quantTraderActive && Date.now() < (S.aiState?.quantTraderExpiresTimestamp || 0));

  const playerVip = getVipLevel(S);
  const userCoins = S.coins || 0;
  const cryptoFlbQty = (S.cryptoHoldings && S.cryptoHoldings['flb']) || 0;
  const miningStats = calculateMiningStats(S);
  const activeSubscriptions: MiningSubscription[] = (S.mining?.subscriptions || []).filter(
    (s: any) => s.active && Date.now() < s.expiresAt
  );
  const userUpgrades = S.mining?.upgrades || {};
  const pendingYield = S.mining?.pendingYield || {};

  let totalPendingUsd = 0;
  for (const [coinId, qty] of Object.entries(pendingYield)) {
    const q = qty as number;
    if (q > 0) {
      const mkt = getCryptoMarketData(coinId);
      totalPendingUsd += q * (mkt ? mkt.sellPrice : 0);
    }
  }

  const minableAssets = getAllTradableCryptoAssets(S).filter(a => a.id !== 'usdc');

  const subTabs = [
    { id: 'spot', label: 'Spot Trade' },
    { id: 'flb', label: 'FLB Bonds' },
    { id: 'orderbook', label: 'Orderbook' },
    { id: 'mining', label: 'Mining' }
  ];

  let activeContent = '';
  if (currentSubTab === 'flb') {
    activeContent = renderExchangeFlbSubtab({
      S,
      goldMarket,
      userCoins,
      cryptoFlbQty,
      stakedBonds: miningStats.stakedBonds,
      stakingApyPct: miningStats.stakingApyPct,
      dailyStakingYieldUsd: miningStats.dailyStakingYieldUsd
    });
  } else if (currentSubTab === 'spot') {
    activeContent = renderExchangeSpotSubtab({
      S,
      selectedAssetId,
      tradeSide,
      assetData,
      currentAssetQty,
      currentAssetUsdVal,
      cryptoFlbQty
    });
  } else if (currentSubTab === 'orderbook') {
    activeContent = `
      <div class="space-y-3">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
          ${renderOrderBookDepth(selectedAssetId)}
          ${renderLimitOrderDesk(S, selectedAssetId)}
        </div>
        ${renderCollateralLoanDesk(S, selectedAssetId)}
      </div>
    `;
  } else {
    activeContent = renderExchangeMiningSubtab({
      S,
      miningStats,
      playerVip,
      userCoins,
      miningTargetCoin,
      miningSelectedDuration,
      minableAssets,
      pendingYield,
      totalPendingUsd,
      activeSubscriptions,
      userUpgrades
    });
  }

  const botActive = !!S.aiCryptoBot?.enabled;
  const botDaily = S.aiCryptoBot?.dailyProfitUsd || 0;
  const botTotal = S.aiCryptoBot?.totalProfitUsd || 0;

  return `
    <div class="space-y-3">
      <!-- Markets Executive Bar -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="grid grid-cols-3 gap-4 flex-1 min-w-[220px] font-mono tabular-nums">
            <div>
              <div class="text-[10.5px] text-slate-400 uppercase font-sans font-semibold">FLB Bond</div>
              <div class="text-[14px] font-extrabold ${trendPositive ? 'text-emerald-400' : 'text-rose-400'}">
                $${goldMarket.buyPrice.toLocaleString()}
              </div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 uppercase font-sans font-semibold">Portfolio</div>
              <div class="text-[14px] font-extrabold text-emerald-400">
                $${Math.round(totalCryptoPortfolioVal).toLocaleString()}
              </div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 uppercase font-sans font-semibold">Yield Ready</div>
              <div class="text-[14px] font-extrabold text-amber-300" data-mining-pending-usd>
                $${Math.round(totalPendingUsd).toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-act="claim-mining-rewards"
            class="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] whitespace-nowrap cursor-pointer shrink-0"
          >
            Claim Yield
          </button>
        </div>

        <!-- 4-Way Markets Sub-Navigation -->
        <div class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0b1220] border border-slate-800">
          ${subTabs.map(t => `
            <button
              type="button"
              data-act="crypto-sub-tab"
              data-tab="${t.id}"
              class="min-h-[38px] px-2 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-all ${currentSubTab === t.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
            >
              ${t.label}
            </button>
          `).join('')}
        </div>

        <!-- AI Quant Bot Summary Strip -->
        <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap text-[12px]">
              <span class="font-extrabold text-slate-100">AI Quant Bot</span>
              <span class="font-mono text-[11px] font-bold text-amber-300">Lv.${quantSmart.level} · ${quantSmart.title}</span>
              <span class="font-mono text-[11px] font-bold ${botActive ? 'text-emerald-400' : 'text-slate-400'}">
                ${botActive ? 'Running' : (!isQuantSubscribed && botActive ? 'Paused (Sub Needed)' : 'Paused')}
              </span>
            </div>
            <div class="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5 truncate">
              Acc ${quantSmart.accuracyPct}% · Win ${quantSmart.winRatePct}% · Day ${botDaily >= 0 ? '+' : ''}$${Math.round(botDaily).toLocaleString()} · Total +$${Math.round(botTotal).toLocaleString()}
            </div>
          </div>

          <button
            type="button"
            data-act="open-ai-dispatch"
            class="min-h-[36px] px-3 rounded-lg bg-[#141d31] border border-slate-700 hover:border-amber-400/50 text-amber-300 text-[11.5px] font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            Bot Console →
          </button>
        </div>
      </section>

      ${activeContent}
    </div>
  `;
}
