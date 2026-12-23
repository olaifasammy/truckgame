import { ic } from '../../core/icons';
import { getDispatchNeuralNetwork } from '../../domain/ai/neuralNetwork';
import { getQuantSmartLevelInfo } from '../../domain/ai/ai.quant';
import { getCryptoMarketData } from '../../domain/finance/markets/crypto';

export function renderBrainTab(S: any, isSubActive: boolean, isQuantSubscribed: boolean): string {
  const aiState = S.aiState || {};
  const quantSmart = getQuantSmartLevelInfo(S.aiCryptoBot);
  const net = getDispatchNeuralNetwork(aiState.neuralWeights);

  const holdingsEntries = Object.entries(S.cryptoPortfolio?.holdings || {}).filter(([, qty]) => (qty as number) > 0);
  const tokensUsd = holdingsEntries.reduce((acc, [id, qty]) => {
    const m = getCryptoMarketData(id, '15m');
    return acc + (qty as number) * (m?.sellPrice || m?.price || 1);
  }, 0);
  const cashUsd = S.cryptoPortfolio?.cash || 10000;
  const totalPortfolioUsd = Math.round(tokensUsd + cashUsd);

  const history = S.aiCryptoBot?.tradeHistory || [];
  let runningPnl = 0;
  const pnlPoints = [...history].reverse().map((tr: any) => {
    runningPnl += tr.profitUsd || 0;
    return { time: tr.time, pnl: runningPnl, symbol: tr.symbol, type: tr.type };
  });
  const minPnl = Math.min(0, ...pnlPoints.map(p => p.pnl));
  const maxPnl = Math.max(100, ...pnlPoints.map(p => p.pnl));
  const range = maxPnl - minPnl || 1;

  return `
    <!-- Neural Network Model Inspector -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Neural Dispatch Engine</h3>
          <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Multi-layer perceptron trained continuously on fleet deliveries</p>
        </div>
        <span class="text-[11px] font-semibold ${isSubActive ? 'text-emerald-400' : 'text-slate-400'}">${isSubActive ? 'Active' : 'Standby'}</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
          <div class="text-[10.5px] text-slate-400">Topology</div>
          <div class="mt-0.5 text-[12px] font-mono font-bold text-amber-300">8→12→8→1</div>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
          <div class="text-[10.5px] text-slate-400">Epochs</div>
          <div class="mt-0.5 text-[13px] font-mono tabular-nums font-bold text-emerald-400">${(aiState.neuralTrainingEpochs || 24).toLocaleString()}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
          <div class="text-[10.5px] text-slate-400">Loss</div>
          <div class="mt-0.5 text-[13px] font-mono tabular-nums font-bold text-slate-100">${(net.totalLoss || 0.021).toFixed(4)}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
          <div class="text-[10.5px] text-slate-400">Latency</div>
          <div class="mt-0.5 text-[13px] font-mono tabular-nums font-bold text-emerald-400">0.31 ms</div>
        </div>
      </div>

      <div class="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
        <div class="text-[11px] font-semibold text-slate-300">8-Feature Logistics Input Vector</div>
        <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-400 font-mono">
          <div>x₀ · Payout USD</div>
          <div>x₁ · Yield ($/km)</div>
          <div>x₂ · Deadhead Ratio</div>
          <div>x₃ · GVW Load Density</div>
          <div>x₄ · Driver HOS Buffer</div>
          <div>x₅ · Net Fuel Margin</div>
          <div>x₆ · Hub Proximity</div>
          <div>x₇ · Company XP Yield</div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-emerald-400 shrink-0">${ic('activity')}</span>
          <div class="text-[11.5px] text-slate-200 truncate">Backpropagation updates weights automatically on delivery.</div>
        </div>
        <span class="text-[11px] font-mono font-bold text-emerald-400 shrink-0">Online</span>
      </div>
    </section>

    <!-- AI Crypto Quant Trading Bot -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">AI Crypto Quant Trader</h3>
          <div class="mt-0.5 text-[11.5px] text-slate-400">
            Lv. ${quantSmart.level} ${quantSmart.title} · IQ ${quantSmart.iqScore}
          </div>
        </div>
        <span class="text-[11.5px] font-bold ${S.aiCryptoBot?.enabled ? 'text-emerald-400' : 'text-rose-400'}" data-ai-bot-status-val>
          ${S.aiCryptoBot?.enabled ? 'Active & Trading' : 'Paused'}
        </span>
      </div>

      <!-- Smart Level Progression -->
      <div class="space-y-2">
        <div class="flex items-center justify-between text-[11.5px]">
          <span class="font-semibold text-amber-300">${quantSmart.nextTierReq}</span>
          <span class="font-mono tabular-nums text-slate-400">${quantSmart.currentXp} / ${quantSmart.nextLevelXp} XP</span>
        </div>
        <div class="h-1.5 rounded-full bg-slate-950 overflow-hidden">
          <div class="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all" style="width:${quantSmart.progressPct}%"></div>
        </div>
        <div class="grid grid-cols-3 gap-2 pt-1 text-center">
          <div class="py-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <div class="text-[10px] text-slate-400">Precision</div>
            <div class="text-[13px] font-mono tabular-nums font-bold text-emerald-400">${quantSmart.accuracyPct}%</div>
          </div>
          <div class="py-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <div class="text-[10px] text-slate-400">Win Rate</div>
            <div class="text-[13px] font-mono tabular-nums font-bold text-amber-300">${quantSmart.winRatePct}%</div>
          </div>
          <div class="py-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <div class="text-[10px] text-slate-400">Trades</div>
            <div class="text-[13px] font-mono tabular-nums font-bold text-slate-100">${quantSmart.totalTrades}</div>
          </div>
        </div>
      </div>

      <!-- Live PnL Metrics -->
      <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80">
        <div>
          <div class="text-[10.5px] text-slate-400">Daily PnL</div>
          <div class="mt-0.5 text-[12.5px] font-mono tabular-nums font-bold ${(S.aiCryptoBot?.dailyProfitUsd || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}" data-ai-daily-pnl-val>
            ${(S.aiCryptoBot?.dailyProfitUsd || 0) >= 0 ? '+' : ''}$${Math.round(S.aiCryptoBot?.dailyProfitUsd || 0).toLocaleString()} USD
          </div>
        </div>
        <div>
          <div class="text-[10.5px] text-slate-400">Total PnL</div>
          <div class="mt-0.5 text-[12.5px] font-mono tabular-nums font-bold ${(S.aiCryptoBot?.totalProfitUsd || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}" data-ai-total-pnl-val>
            ${(S.aiCryptoBot?.totalProfitUsd || 0) >= 0 ? '+' : ''}$${Math.round(S.aiCryptoBot?.totalProfitUsd || 0).toLocaleString()} USD
          </div>
        </div>
        <div class="text-right">
          <div class="text-[10.5px] text-slate-400">Bot Cash</div>
          <div class="mt-0.5 text-[12.5px] font-mono tabular-nums font-bold text-amber-300" data-ai-portfolio-cash-val>
            $${Math.round(cashUsd).toLocaleString()} USD
          </div>
        </div>
      </div>

      <!-- Cumulative PnL Chart -->
      <div class="p-3 rounded-xl bg-slate-950/75 border border-slate-800">
        <div class="flex items-center justify-between text-[11px] mb-2">
          <span class="font-semibold text-slate-300">Cumulative PnL Curve</span>
          <span class="font-mono tabular-nums font-bold ${(S.aiCryptoBot?.totalProfitUsd || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
            ${(S.aiCryptoBot?.totalProfitUsd || 0) >= 0 ? '+' : ''}$${Math.round(S.aiCryptoBot?.totalProfitUsd || 0).toLocaleString()}
          </span>
        </div>
        <div class="h-[88px] flex items-end gap-1 pt-2 border-b border-slate-800">
          ${pnlPoints.length === 0
            ? `<div class="w-full h-full grid place-items-center text-[11.5px] text-slate-500">Awaiting first AI trade execution</div>`
            : pnlPoints.map(pt => {
                const heightPct = Math.max(12, Math.min(100, ((pt.pnl - minPnl) / range) * 88));
                const isPos = pt.pnl >= 0;
                const timeStr = new Date(pt.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return `
                  <div class="flex-1 h-full flex flex-col justify-end items-center" title="${pt.type} ${pt.symbol}: $${pt.pnl.toLocaleString()} (${timeStr})">
                    <div class="w-full max-w-[14px] rounded-t-sm ${isPos ? 'bg-emerald-400' : 'bg-rose-500'}" style="height:${heightPct}%"></div>
                  </div>
                `;
              }).join('')}
        </div>
      </div>

      ${!isQuantSubscribed ? `
        <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30">
          <div class="text-[12px] text-amber-200">
            <strong class="font-semibold text-amber-300">Quant Subscription Inactive.</strong> Activate the Quant Trader add-on to enable automated crypto trades.
          </div>
          <button type="button" data-act="open-ai-subscription" class="shrink-0 min-h-[36px] px-3 rounded-lg bg-amber-400 text-slate-950 text-[11.5px] font-bold cursor-pointer">
            Plans
          </button>
        </div>
      ` : ''}

      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          data-act="ai-toggle-quant"
          ${!isQuantSubscribed && !S.aiCryptoBot?.enabled ? 'disabled' : ''}
          class="min-h-[44px] px-3 rounded-xl font-bold text-[12.5px] cursor-pointer transition-all ${!isQuantSubscribed && !S.aiCryptoBot?.enabled ? 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed' : S.aiCryptoBot?.enabled ? 'bg-slate-800 border border-slate-700 text-slate-100' : 'bg-amber-400 text-slate-950'}"
        >
          ${S.aiCryptoBot?.enabled ? 'Pause Quant Bot' : 'Start Quant Bot'}
        </button>

        <button
          type="button"
          data-act="ai-run-quant-now"
          ${!isQuantSubscribed ? 'disabled' : ''}
          class="min-h-[44px] px-3 rounded-xl font-bold text-[12.5px] cursor-pointer transition-all ${!isQuantSubscribed ? 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'}"
        >
          Execute Trade Now
        </button>
      </div>

      <!-- Quant Strategy Switcher -->
      <div class="space-y-1.5">
        <div class="text-[11px] font-semibold text-slate-400">Trading Strategy</div>
        <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
          ${['conservative', 'momentum', 'high_volatility'].map(strat => {
            const isSelected = (S.aiCryptoBot?.strategy || 'momentum') === strat;
            const label = strat === 'high_volatility' ? 'High Vol' : strat.charAt(0).toUpperCase() + strat.slice(1);
            return `
              <button
                type="button"
                data-act="ai-set-quant-strategy"
                data-strategy="${strat}"
                class="min-h-[36px] rounded-lg text-[11.5px] font-semibold cursor-pointer transition-colors ${isSelected ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800/70'}"
              >
                ${label}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </section>

    <!-- Capital Allocation -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Bot Capital Allocation</h3>
        <span class="font-mono tabular-nums text-[11.5px] text-amber-300">Treasury: $${(S.money || 0).toLocaleString()}</span>
      </div>

      <div class="flex items-center gap-2">
        <div class="relative flex-1 min-w-0">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-mono text-slate-400">$</span>
          <input
            type="number"
            id="quant-capital-input"
            placeholder="Amount"
            class="w-full h-[42px] pl-7 pr-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none"
          />
        </div>
        <button type="button" data-act="ai-deposit-capital" class="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-bold cursor-pointer">
          Deposit
        </button>
        <button type="button" data-act="ai-withdraw-capital" class="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[12px] font-semibold cursor-pointer">
          Withdraw
        </button>
      </div>

      <div class="pt-2 border-t border-slate-800/80 space-y-2">
        <div class="flex items-center justify-between text-[12px]">
          <span class="font-semibold text-slate-300">Active Holdings</span>
          <span class="font-mono tabular-nums font-bold text-emerald-400" data-ai-holdings-val>Total: $${totalPortfolioUsd.toLocaleString()} USD</span>
        </div>

        ${holdingsEntries.length === 0 ? `
          <div class="text-[11.5px] text-slate-500 py-2">No active token positions; bot is holding cash.</div>
        ` : holdingsEntries.map(([id, qty]) => {
          const q = qty as number;
          const m = getCryptoMarketData(id, '15m');
          const price = m?.sellPrice || m?.price || 1;
          const usdVal = Math.round(q * price);
          return `
            <div class="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[12px]">
              <div>
                <span class="font-bold text-slate-100 uppercase">${id}</span>
                <span class="text-slate-400 ml-2 font-mono tabular-nums">${q.toFixed(4)} @ $${price.toLocaleString()}</span>
              </div>
              <span class="font-mono tabular-nums font-bold text-emerald-400">$${usdVal.toLocaleString()}</span>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Trade Feed -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
      <div class="flex items-center justify-between pb-2 border-b border-slate-800/80">
        <h3 class="m-0 text-[14px] font-bold text-slate-100">AI Trade History</h3>
        <span class="font-mono tabular-nums text-[11px] text-slate-400">${history.length} trades</span>
      </div>

      <div class="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
        ${history.length === 0 ? `
          <div class="py-6 text-center text-[12px] text-slate-500">No trades executed yet.</div>
        ` : history.map((tr: any) => {
          const isBuy = tr.type === 'BUY';
          const hasProfit = tr.profitUsd !== undefined;
          return `
            <div class="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[12px]">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="font-bold ${isBuy ? 'text-emerald-400' : 'text-amber-300'}">${tr.type} ${tr.symbol}</span>
                  <span class="text-[11px] text-slate-400">Lv.${tr.smartLevelAtTrade || 1}</span>
                  ${hasProfit ? `<span class="font-mono tabular-nums font-bold text-emerald-400">+$${tr.profitUsd.toLocaleString()}</span>` : ''}
                </div>
                <span class="font-mono tabular-nums text-[11px] text-slate-500">${new Date(tr.time).toLocaleTimeString()}</span>
              </div>
              <div class="flex items-center justify-between text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                <span>${tr.qty.toFixed(4)} @ $${tr.price.toLocaleString()}</span>
                <span class="text-slate-200">$${tr.usd.toLocaleString()} · ${(tr.confidence * 100).toFixed(0)}% conf</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}
