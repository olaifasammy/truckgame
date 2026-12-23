import { action, toast } from '../../../core/ui';
import { refresh } from '../../../core/store';
import { getCryptoMarketData, getOrderBookDepth, Timeframe, CryptoLimitOrder, resolveCryptoAsset } from '../../../domain/finance/markets/crypto';
import { getTechnicalIndicators } from '../../../domain/finance/markets/crypto-indicators';
import { formatCryptoQty } from '../../../domain/finance/markets/mining';
import { borrowCryptoCollateral, repayCryptoCollateral } from '../../../domain/finance/markets/loans';

let activeOrderType: 'buy' | 'sell' = 'buy';
let selectedTimeframe: Timeframe = '15m';

action('set-chart-timeframe', d => {
  selectedTimeframe = (d as any).tf as Timeframe;
  refresh();
});

action('set-limit-order-type', d => {
  activeOrderType = (d as any).type as ('buy' | 'sell');
  refresh();
});

action('place-limit-order', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;

  const assetId = (d as any).id;
  const targetPriceInput = document.getElementById('limit-target-price-input') as HTMLInputElement | null;
  const usdInput = document.getElementById('limit-usd-amount-input') as HTMLInputElement | null;

  const targetPrice = targetPriceInput ? parseFloat(targetPriceInput.value) : 0;
  const usdAmount = usdInput ? parseFloat(usdInput.value) : 0;

  if (isNaN(targetPrice) || targetPrice <= 0) {
    return toast('Enter a valid target limit price', 'err');
  }
  if (isNaN(usdAmount) || usdAmount <= 0) {
    return toast('Enter a valid order USD value', 'err');
  }

  const tokenQty = usdAmount / targetPrice;

  if (activeOrderType === 'buy') {
    if (S.money < usdAmount) {
      return toast(`Insufficient cash balance for $${Math.round(usdAmount).toLocaleString()} limit buy`, 'err');
    }
    S.money -= usdAmount;
  } else {
    const available = assetId === 'flb' ? (S.coins || 0) : ((S.cryptoHoldings && S.cryptoHoldings[assetId]) || 0);
    if (available < tokenQty) {
      return toast(`Insufficient ${assetId.toUpperCase()} balance (requires ${tokenQty.toFixed(4)})`, 'err');
    }
    if (assetId === 'flb') {
      S.coins -= tokenQty;
    } else {
      S.cryptoHoldings[assetId] -= tokenQty;
    }
  }

  const order: CryptoLimitOrder = {
    id: 'ORD-' + Math.floor(100000 + Math.random() * 900000),
    assetId,
    type: activeOrderType,
    targetPrice,
    usdAmount,
    tokenQty,
    createdAt: Date.now()
  };

  if (!S.cryptoLimitOrders) S.cryptoLimitOrders = [];
  S.cryptoLimitOrders.push(order);

  toast(`Limit ${activeOrderType.toUpperCase()} Order #${order.id} Placed!`, 'success');
  refresh();
});

action('cancel-limit-order', d => {
  const S = (window as any).__getStore?.();
  if (!S || !S.cryptoLimitOrders) return;

  const orderId = (d as any).id;
  const idx = S.cryptoLimitOrders.findIndex((o: any) => o.id === orderId);
  if (idx === -1) return;

  const order: CryptoLimitOrder = S.cryptoLimitOrders[idx];

  if (order.type === 'buy') {
    S.money += order.usdAmount;
  } else {
    if (order.assetId === 'flb') {
      S.coins = (S.coins || 0) + order.tokenQty;
    } else {
      if (!S.cryptoHoldings) S.cryptoHoldings = {};
      S.cryptoHoldings[order.assetId] = (S.cryptoHoldings[order.assetId] || 0) + order.tokenQty;
    }
  }

  S.cryptoLimitOrders.splice(idx, 1);
  toast(`Order #${order.id} cancelled. Funds returned.`, 'info');
  refresh();
});

action('borrow-collateral-loan', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;

  const assetId = (d as any).id;
  const input = document.getElementById('collateral-pledge-qty-input') as HTMLInputElement | null;
  const qty = input ? parseFloat(input.value) : 0;

  if (isNaN(qty) || qty <= 0) {
    return toast('Enter a valid collateral token quantity', 'err');
  }

  if (borrowCryptoCollateral(S, assetId, qty)) {
    refresh();
  }
});

action('repay-collateral-loan', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const loanId = (d as any).id;
  if (repayCryptoCollateral(S, loanId)) {
    refresh();
  }
});

export function renderCandlestickChart(assetData: any): string {
  const candles = assetData.candles || [];
  if (candles.length === 0) return '';

  const svgWidth = 330;
  const svgHeight = 130;
  const paddingX = 14;
  const paddingY = 12;

  const highPrices = candles.map((c: any) => c.high);
  const lowPrices = candles.map((c: any) => c.low);
  const maxPrice = Math.max(...highPrices);
  const minPrice = Math.min(...lowPrices);
  const range = maxPrice - minPrice || 1;
  const candleWidth = Math.max(4, Math.floor((svgWidth - paddingX * 2) / candles.length) - 2);
  const indicators = getTechnicalIndicators(candles);

  const rsiVal = indicators.rsi;
  const rsiColorClass = rsiVal <= 30 ? 'text-emerald-400' : rsiVal >= 70 ? 'text-rose-400' : 'text-amber-300';
  const rsiBarColor = rsiVal <= 30 ? 'bg-emerald-400' : rsiVal >= 70 ? 'bg-rose-400' : 'bg-amber-400';
  const rsiLabel = rsiVal <= 30 ? 'Oversold (Buy)' : rsiVal >= 70 ? 'Overbought (Sell)' : 'Neutral';

  const isBullish = indicators.trend === 'strong_bullish' || indicators.trend === 'bullish';
  const trendText = indicators.trend.toUpperCase().replace('_', ' ');

  return `
    <div class="pt-3 mt-3 border-t border-slate-800 space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[11px] font-bold uppercase tracking-wide text-slate-400 mr-1">OHLC</span>
          ${(['15m', '1h', '4h', '1d'] as Timeframe[]).map(tf => `
            <button
              type="button"
              data-act="set-chart-timeframe"
              data-tf="${tf}"
              class="min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono font-bold uppercase cursor-pointer transition-all ${selectedTimeframe === tf ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
            >
              ${tf}
            </button>
          `).join('')}
        </div>
        <div class="font-mono tabular-nums text-[11.5px] text-slate-400">
          High <strong class="text-emerald-400">$${maxPrice.toFixed(2)}</strong> · Low <strong class="text-rose-400">$${minPrice.toFixed(2)}</strong>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2.5 rounded-xl bg-[#0b1220] border border-slate-800 p-3">
        <div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-slate-400 font-semibold">RSI (14)</span>
            <span class="font-mono tabular-nums font-bold ${rsiColorClass}">${rsiVal.toFixed(1)}</span>
          </div>
          <div class="w-full h-1.5 bg-slate-800 rounded-full mt-1.5 overflow-hidden">
            <div class="${rsiBarColor} h-full rounded-full" style="width:${Math.min(100, Math.max(0, rsiVal))}%"></div>
          </div>
          <div class="text-[10.5px] font-semibold ${rsiColorClass} mt-1">${rsiLabel}</div>
        </div>

        <div>
          <div class="text-[11px] text-slate-400 font-semibold">MACD Trend</div>
          <div class="text-[11.5px] font-extrabold mt-0.5 ${isBullish ? 'text-emerald-400' : 'text-rose-400'}">${trendText}</div>
          <div class="text-[10.5px] font-mono tabular-nums text-slate-400 mt-0.5">
            Hist: <span class="font-bold ${indicators.macd.histogram >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${indicators.macd.histogram >= 0 ? '+' : ''}${indicators.macd.histogram.toFixed(2)}</span>
          </div>
        </div>

        <div>
          <div class="text-[11px] text-slate-400 font-semibold">EMA9 &amp; Band</div>
          <div class="text-[11.5px] font-mono tabular-nums font-bold text-amber-300 mt-0.5">$${indicators.ema9.toFixed(2)}</div>
          <div class="text-[10.5px] font-mono tabular-nums text-slate-400 mt-0.5">
            BB ${indicators.bollinger.bandwidth.toFixed(2)}%
          </div>
        </div>
      </div>

      <div class="w-full overflow-hidden rounded-xl bg-[#0b1220] border border-slate-800 p-2">
        <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="w-full h-[130px] block">
          <line x1="${paddingX}" y1="${paddingY}" x2="${svgWidth - paddingX}" y2="${paddingY}" stroke="#1e293b" stroke-dasharray="3,3" />
          <line x1="${paddingX}" y1="${svgHeight / 2}" x2="${svgWidth - paddingX}" y2="${svgHeight / 2}" stroke="#1e293b" stroke-dasharray="3,3" />
          <line x1="${paddingX}" y1="${svgHeight - paddingY}" x2="${svgWidth - paddingX}" y2="${svgHeight - paddingY}" stroke="#1e293b" stroke-dasharray="3,3" />

          ${candles.map((c: any, i: number) => {
            const x = paddingX + i * ((svgWidth - paddingX * 2) / candles.length) + (candleWidth / 2);
            const isGreen = c.close >= c.open;
            const color = isGreen ? '#34d399' : '#fb7185';
            const yHigh = paddingY + (1 - (c.high - minPrice) / range) * (svgHeight - paddingY * 2);
            const yLow = paddingY + (1 - (c.low - minPrice) / range) * (svgHeight - paddingY * 2);
            const yOpen = paddingY + (1 - (c.open - minPrice) / range) * (svgHeight - paddingY * 2);
            const yClose = paddingY + (1 - (c.close - minPrice) / range) * (svgHeight - paddingY * 2);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

            return `
              <g>
                <line x1="${x}" y1="${yHigh.toFixed(1)}" x2="${x}" y2="${yLow.toFixed(1)}" stroke="${color}" stroke-width="1.2" opacity="0.85" />
                <rect x="${(x - candleWidth / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleWidth}" height="${bodyHeight.toFixed(1)}" fill="${color}" rx="1" />
              </g>
            `;
          }).join('')}
        </svg>
      </div>
    </div>
  `;
}

export function renderOrderBookDepth(assetId: string): string {
  const { bids, asks } = getOrderBookDepth(assetId);
  const mkt = getCryptoMarketData(assetId);
  const maxTotal = Math.max(...asks.map(a => a.total), ...bids.map(b => b.total)) || 1;

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Orderbook Depth</h3>
        <span class="font-mono tabular-nums text-[11px] text-slate-400">
          Spread 0.5% ($${(mkt.buyPrice - mkt.sellPrice).toFixed(2)})
        </span>
      </div>

      <div class="grid grid-cols-3 text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 pb-1 border-b border-slate-800">
        <div>Price ($)</div>
        <div class="text-right">Size (${mkt.symbol})</div>
        <div class="text-right">Total ($)</div>
      </div>

      <div class="space-y-1">
        ${asks.slice(0, 4).reverse().map(ask => {
          const depthPct = Math.min(100, (ask.total / maxTotal) * 100);
          return `
            <div class="relative grid grid-cols-3 items-center py-1 px-1.5 rounded font-mono tabular-nums text-[12px]">
              <div class="absolute inset-y-0 right-0 bg-rose-500/12 rounded" style="width:${depthPct}%"></div>
              <div class="relative font-bold text-rose-400">$${ask.price.toFixed(2)}</div>
              <div class="relative text-right text-slate-200">${ask.size.toFixed(3)}</div>
              <div class="relative text-right text-slate-400">$${Math.round(ask.total).toLocaleString()}</div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-3 py-2 flex items-center justify-between">
        <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Midpoint</span>
        <span class="font-mono tabular-nums text-[14px] font-extrabold text-amber-300">$${mkt.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
      </div>

      <div class="space-y-1">
        ${bids.slice(0, 4).map(bid => {
          const depthPct = Math.min(100, (bid.total / maxTotal) * 100);
          return `
            <div class="relative grid grid-cols-3 items-center py-1 px-1.5 rounded font-mono tabular-nums text-[12px]">
              <div class="absolute inset-y-0 right-0 bg-emerald-500/12 rounded" style="width:${depthPct}%"></div>
              <div class="relative font-bold text-emerald-400">$${bid.price.toFixed(2)}</div>
              <div class="relative text-right text-slate-200">${bid.size.toFixed(3)}</div>
              <div class="relative text-right text-slate-400">$${Math.round(bid.total).toLocaleString()}</div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

export function renderLimitOrderDesk(S: any, assetId: string): string {
  const mkt = getCryptoMarketData(assetId);
  const activeOrders: CryptoLimitOrder[] = S.cryptoLimitOrders || [];

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Limit Order Desk</h3>
        <div class="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#0b1220] border border-slate-800">
          <button
            type="button"
            data-act="set-limit-order-type"
            data-type="buy"
            class="min-h-[34px] px-3 rounded-md text-[11.5px] font-bold cursor-pointer transition-all ${activeOrderType === 'buy' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
          >
            Buy Limit
          </button>
          <button
            type="button"
            data-act="set-limit-order-type"
            data-type="sell"
            class="min-h-[34px] px-3 rounded-md text-[11.5px] font-bold cursor-pointer transition-all ${activeOrderType === 'sell' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-slate-200'}"
          >
            Sell Limit
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div class="space-y-1">
          <label for="limit-target-price-input" class="block text-[11px] font-semibold text-slate-400">Target Price ($)</label>
          <input
            id="limit-target-price-input"
            type="number"
            value="${activeOrderType === 'buy' ? (mkt.buyPrice * 0.98).toFixed(2) : (mkt.sellPrice * 1.02).toFixed(2)}"
            step="any"
            class="w-full h-[42px] px-3 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[13px] outline-none"
          />
        </div>
        <div class="space-y-1">
          <label for="limit-usd-amount-input" class="block text-[11px] font-semibold text-slate-400">Order Value ($ USD)</label>
          <input
            id="limit-usd-amount-input"
            type="number"
            placeholder="e.g. 5000"
            value="2500"
            step="any"
            class="w-full h-[42px] px-3 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[13px] outline-none"
          />
        </div>
      </div>

      <button
        type="button"
        data-act="place-limit-order"
        data-id="${assetId}"
        class="w-full min-h-[42px] px-4 rounded-xl text-[12.5px] font-extrabold cursor-pointer transition-all ${activeOrderType === 'buy' ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-rose-500 hover:bg-rose-400 text-white'}"
      >
        Place ${activeOrderType === 'buy' ? 'Buy' : 'Sell'} Limit for ${mkt.symbol}
      </button>

      ${activeOrders.length > 0 ? `
        <div class="pt-3 border-t border-slate-800 space-y-2">
          <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Working Orders (${activeOrders.length})
          </div>
          <div class="space-y-2">
            ${activeOrders.map(ord => {
              const ordMkt = resolveCryptoAsset(ord.assetId) || mkt;
              const isBuy = ord.type === 'buy';
              return `
                <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-2.5 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 text-[11.5px] font-mono">
                      <span class="font-extrabold ${isBuy ? 'text-emerald-400' : 'text-rose-400'}">${ord.type.toUpperCase()} ${ordMkt.symbol}</span>
                      <span class="text-slate-500">#${ord.id}</span>
                    </div>
                    <div class="text-[11.5px] font-mono tabular-nums text-slate-300 mt-0.5 truncate">
                      Limit $${ord.targetPrice.toLocaleString()} · $${Math.round(ord.usdAmount).toLocaleString()} (${ord.tokenQty.toFixed(3)} ${ordMkt.symbol})
                    </div>
                  </div>
                  <button
                    type="button"
                    data-act="cancel-limit-order"
                    data-id="${ord.id}"
                    class="min-h-[36px] px-3 rounded-lg bg-[#141d31] border border-slate-700 hover:border-rose-500/50 text-rose-400 text-[11.5px] font-bold cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </section>
  `;
}

export function renderCollateralLoanDesk(S: any, assetId: string): string {
  const mkt = getCryptoMarketData(assetId);
  const userQty = assetId === 'flb' ? (S.coins || 0) : ((S.cryptoHoldings && S.cryptoHoldings[assetId]) || 0);
  const activeLoans: any[] = S.cryptoLoans || [];

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-wide text-sky-400">Crypto Credit Line</div>
          <h3 class="m-0 text-[14.5px] font-extrabold text-slate-100 mt-0.5">Asset-Backed Working Capital</h3>
        </div>
        <div class="text-right shrink-0">
          <div class="font-mono tabular-nums text-[13.5px] font-extrabold text-emerald-400">4.5% APR</div>
          <div class="text-[11px] text-slate-400">Max 65% LTV</div>
        </div>
      </div>

      <p class="m-0 text-[12px] text-slate-400 leading-relaxed">
        Pledge ${mkt.symbol} holdings to unlock instant working capital without selling your position.
      </p>

      <div class="flex flex-col sm:flex-row gap-2">
        <input
          id="collateral-pledge-qty-input"
          type="number"
          placeholder="Pledge ${mkt.symbol} (Max ${formatCryptoQty(userQty)})"
          max="${userQty}"
          step="any"
          class="flex-1 h-[42px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[13px] outline-none"
        />
        <button
          type="button"
          data-act="borrow-collateral-loan"
          data-id="${assetId}"
          class="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12.5px] whitespace-nowrap cursor-pointer shrink-0"
        >
          Borrow Cash (65% LTV)
        </button>
      </div>

      ${activeLoans.length > 0 ? `
        <div class="pt-3 border-t border-slate-800 space-y-2">
          <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Active Collateral Lines (${activeLoans.length})
          </div>
          <div class="space-y-2">
            ${activeLoans.map(loan => {
              const loanAsset = resolveCryptoAsset(loan.assetId) || mkt;
              return `
                <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-[12px] font-mono font-bold text-slate-100 truncate">
                      #${loan.id} · Pledged <span class="text-amber-300">${loan.collateralQty.toFixed(4)} ${loanAsset.symbol}</span>
                    </div>
                    <div class="text-[11.5px] font-mono tabular-nums text-slate-400 mt-0.5">
                      Borrowed $${Math.round(loan.borrowedCash).toLocaleString()} · Repay <span class="text-emerald-400 font-bold">$${Math.round(loan.repayAmount).toLocaleString()}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-act="repay-collateral-loan"
                    data-id="${loan.id}"
                    class="min-h-[38px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11.5px] font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    Repay &amp; Release
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </section>
  `;
}
