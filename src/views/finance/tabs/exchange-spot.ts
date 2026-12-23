import { getCryptoMarketData, getAllTradableCryptoAssets } from '../../../domain/finance/markets/crypto';
import { getCoinsToWatch } from '../../../domain/finance/markets/crypto-watchlist';
import { getCryptoHoldingMetrics } from '../../../domain/finance/markets/cost-basis';
import { formatCryptoQty } from '../../../domain/finance/markets/mining';
import { renderCandlestickChart } from './exchange-orderbook';
import { renderExchangeExtras } from './exchange-extras';

export interface SpotTabParams {
  S: any;
  selectedAssetId: string;
  tradeSide: 'buy' | 'sell';
  assetData: any;
  currentAssetQty: number;
  currentAssetUsdVal: number;
  cryptoFlbQty: number;
}

export function renderExchangeSpotSubtab(params: SpotTabParams): string {
  const {
    S,
    selectedAssetId,
    tradeSide,
    assetData,
    currentAssetQty,
    currentAssetUsdVal,
    cryptoFlbQty
  } = params;

  const isUp = assetData.change24h >= 0;
  const chartColor = isUp ? '#34d399' : '#fb7185';

  const history = assetData.history;
  const minPrice = assetData.low24h;
  const maxPrice = assetData.high24h;
  const priceRange = maxPrice - minPrice || 1;
  const svgWidth = 320;
  const svgHeight = 110;
  const padding = 10;

  const points = history.map((val: number, idx: number) => {
    const x = padding + (idx / (history.length - 1)) * (svgWidth - padding * 2);
    const y = svgHeight - padding - ((val - minPrice) / priceRange) * (svgHeight - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pointsString = points.join(' ');
  const areaPointsString = `${padding},${svgHeight - padding} ${pointsString} ${svgWidth - padding},${svgHeight - padding}`;

  const metrics = getCryptoHoldingMetrics(S, selectedAssetId, assetData.sellPrice);
  const isProfitable = metrics.unrealizedPnl >= 0;
  const pnlSign = isProfitable ? '+' : '';
  const pnlText = `${pnlSign}$${Math.round(metrics.unrealizedPnl).toLocaleString()} (${pnlSign}${metrics.unrealizedPnlPct.toFixed(2)}%)`;

  return `
    <div class="space-y-3">
      <!-- Market Terminal Card -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 overflow-hidden">
        <!-- Asset Selector Strip -->
        <div class="flex items-center gap-1.5 overflow-x-auto p-2.5 bg-[#0b1220] border-b border-slate-800">
          ${getAllTradableCryptoAssets(S).map(asset => {
            const isSel = asset.id === selectedAssetId;
            return `
              <button
                type="button"
                data-act="select-crypto-asset"
                data-id="${asset.id}"
                class="min-h-[38px] px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all shrink-0 ${isSel ? 'bg-amber-400 text-slate-950' : 'bg-[#141d31] border border-slate-800 text-slate-300 hover:border-slate-700'}"
              >
                <span>${asset.icon}</span>
                <span>${asset.symbol}</span>
                ${asset.isEmerging ? `<span class="text-[10px] font-extrabold ${isSel ? 'text-slate-900' : 'text-sky-400'}">NEW</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>

        <!-- Token Price & Charts -->
        <div class="p-4 space-y-3 border-b border-slate-800">
          <div class="flex items-start justify-between gap-3 flex-wrap">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[18px]" style="color:${assetData.color};">${assetData.icon}</span>
                <span class="text-[16px] font-extrabold text-slate-100">${assetData.name}</span>
                <span class="font-mono text-[12px] text-slate-400">${assetData.symbol}/USD</span>
                <span class="text-[11px] font-semibold text-amber-300">${assetData.catalyst || 'Active'}</span>
              </div>
              <div class="font-mono tabular-nums text-[22px] font-extrabold text-slate-100 mt-1">
                $${assetData.price.toLocaleString(undefined, { minimumFractionDigits: assetData.price < 10 ? 2 : 0, maximumFractionDigits: 4 })}
              </div>
              ${assetData.narrative ? `<p class="m-0 text-[11.5px] text-slate-400 mt-1">${assetData.narrative}</p>` : ''}
            </div>

            <div class="text-right font-mono tabular-nums shrink-0">
              <div class="text-[13px] font-extrabold ${isUp ? 'text-emerald-400' : 'text-rose-400'}">
                ${isUp ? '▲' : '▼'} ${Math.abs(assetData.change24h).toFixed(2)}%
              </div>
              <div class="text-[11px] text-slate-400 mt-1">
                H $${assetData.high24h.toLocaleString(undefined, { maximumFractionDigits: 2 })} · L $${assetData.low24h.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
              <div class="text-[11px] text-slate-400 mt-0.5">
                ATH $${(assetData.ath || assetData.high24h).toLocaleString(undefined, { maximumFractionDigits: 2 })} · Vol ${assetData.dynamicVolatilityPct ?? Math.round(assetData.volatility * 100)}%
              </div>
            </div>
          </div>

          <div class="w-full h-[96px] rounded-xl bg-[#0b1220] border border-slate-800 overflow-hidden">
            <svg width="100%" height="100%" viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGrad-${selectedAssetId}" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="${chartColor}" stop-opacity="0.32" />
                  <stop offset="100%" stop-color="${chartColor}" stop-opacity="0.0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="${svgHeight * 0.25}" x2="${svgWidth}" y2="${svgHeight * 0.25}" stroke="#1e293b" stroke-dasharray="2,2" stroke-width="1" />
              <line x1="0" y1="${svgHeight * 0.5}" x2="${svgWidth}" y2="${svgHeight * 0.5}" stroke="#1e293b" stroke-dasharray="2,2" stroke-width="1" />
              <line x1="0" y1="${svgHeight * 0.75}" x2="${svgWidth}" y2="${svgHeight * 0.75}" stroke="#1e293b" stroke-dasharray="2,2" stroke-width="1" />
              <polygon points="${areaPointsString}" fill="url(#chartGrad-${selectedAssetId})" />
              <polyline fill="none" stroke="${chartColor}" stroke-width="2" points="${pointsString}" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>

          ${renderCandlestickChart(assetData)}
        </div>

        <!-- Trade Execution Panel -->
        <div class="p-4 space-y-3">
          ${metrics.qty > 0 ? `
            <div class="rounded-xl bg-[#0b1220] border ${isProfitable ? 'border-emerald-500/35' : 'border-rose-500/35'} p-3 space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-bold uppercase tracking-wide text-slate-300">Position &amp; Cost Basis</span>
                <span class="font-mono tabular-nums text-[12px] font-extrabold ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}">
                  ${isProfitable ? 'Profit' : 'Loss'} ${pnlText}
                </span>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums text-[12px]">
                <div>
                  <div class="text-[10.5px] text-slate-400">Holding</div>
                  <div class="font-bold text-amber-300">${formatCryptoQty(metrics.qty)} ${assetData.symbol}</div>
                </div>
                <div>
                  <div class="text-[10.5px] text-slate-400">Avg Entry</div>
                  <div class="font-bold text-slate-100">$${metrics.avgBuyPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                </div>
                <div>
                  <div class="text-[10.5px] text-slate-400">Cost Basis</div>
                  <div class="font-bold text-slate-100">$${Math.round(metrics.totalCostBasis).toLocaleString()}</div>
                </div>
                <div>
                  <div class="text-[10.5px] text-slate-400">Market Value</div>
                  <div class="font-bold text-emerald-400">$${Math.round(metrics.currentMarketVal).toLocaleString()}</div>
                </div>
              </div>
            </div>
          ` : ''}

          <div class="flex items-center justify-between gap-2 flex-wrap text-[12px] font-mono tabular-nums">
            <div>
              <span class="text-slate-400">Available Cash:</span>
              <strong class="text-emerald-400 ml-1">$${Math.round(S.money || 0).toLocaleString()}</strong>
            </div>
            <div>
              <span class="text-slate-400">${assetData.symbol} Balance:</span>
              <strong class="text-amber-300 ml-1">${formatCryptoQty(currentAssetQty)} ($${Math.round(currentAssetUsdVal).toLocaleString()})</strong>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0b1220] border border-slate-800">
            <button
              type="button"
              data-act="crypto-trade-side"
              data-side="buy"
              class="min-h-[40px] rounded-lg text-[12.5px] font-extrabold cursor-pointer transition-all ${tradeSide === 'buy' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
            >
              Buy ${assetData.symbol}
            </button>
            <button
              type="button"
              data-act="crypto-trade-side"
              data-side="sell"
              class="min-h-[40px] rounded-lg text-[12.5px] font-extrabold cursor-pointer transition-all ${tradeSide === 'sell' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-slate-200'}"
            >
              Sell ${assetData.symbol}
            </button>
          </div>

          ${tradeSide === 'buy' ? `
            <div class="rounded-xl bg-[#0b1220] border border-emerald-500/30 p-3.5 space-y-2.5">
              <div class="flex items-center justify-between text-[12px]">
                <span class="font-extrabold uppercase text-emerald-400">Buy Order</span>
                <span class="font-mono tabular-nums text-slate-400">Ask $${assetData.buyPrice.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
              </div>
              <div class="flex gap-2">
                <div class="relative flex-1 min-w-0">
                  <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-[13px]">$</span>
                  <input
                    type="number"
                    id="crypto-buy-amount-input"
                    placeholder="USD Amount"
                    min="1"
                    step="any"
                    class="w-full h-[42px] pl-7 pr-3 rounded-xl bg-[#141d31] border border-slate-700 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[13px] font-bold outline-none"
                  />
                </div>
                <button
                  type="button"
                  data-act="crypto-buy-usd"
                  data-id="${assetData.id}"
                  class="min-h-[42px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12.5px] whitespace-nowrap cursor-pointer"
                >
                  Buy
                </button>
              </div>
              <div class="grid grid-cols-4 gap-1.5">
                <button type="button" data-act="crypto-buy-usd" data-id="${assetData.id}" data-amount="1000" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 hover:border-amber-400/50 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">+$1k</button>
                <button type="button" data-act="crypto-buy-usd" data-id="${assetData.id}" data-amount="5000" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 hover:border-amber-400/50 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">+$5k</button>
                <button type="button" data-act="crypto-buy-usd" data-id="${assetData.id}" data-amount="25000" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 hover:border-amber-400/50 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">+$25k</button>
                <button type="button" data-act="crypto-buy-usd" data-id="${assetData.id}" data-amount="${Math.floor(S.money)}" class="min-h-[36px] rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 font-mono text-[11.5px] font-extrabold cursor-pointer">Max</button>
              </div>
            </div>
          ` : `
            <div class="rounded-xl bg-[#0b1220] border border-rose-500/30 p-3.5 space-y-2.5">
              <div class="flex items-center justify-between text-[12px]">
                <span class="font-extrabold uppercase text-rose-400">Sell Order</span>
                <span class="font-mono tabular-nums text-slate-400">Bid $${assetData.sellPrice.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
              </div>
              <div class="flex gap-2">
                <div class="relative flex-1 min-w-0">
                  <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-[13px]">$</span>
                  <input
                    type="number"
                    id="crypto-sell-amount-input"
                    placeholder="USD Value"
                    min="1"
                    step="any"
                    class="w-full h-[42px] pl-7 pr-3 rounded-xl bg-[#141d31] border border-slate-700 focus:border-rose-400 text-slate-100 font-mono tabular-nums text-[13px] font-bold outline-none"
                  />
                </div>
                <button
                  type="button"
                  data-act="crypto-sell-custom"
                  data-id="${assetData.id}"
                  class="min-h-[42px] px-5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-[12.5px] whitespace-nowrap cursor-pointer"
                >
                  Sell
                </button>
              </div>
              <div class="grid grid-cols-4 gap-1.5">
                <button type="button" data-act="crypto-sell-pct" data-id="${assetData.id}" data-pct="25" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">25%</button>
                <button type="button" data-act="crypto-sell-pct" data-id="${assetData.id}" data-pct="50" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">50%</button>
                <button type="button" data-act="crypto-sell-pct" data-id="${assetData.id}" data-pct="75" class="min-h-[36px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11.5px] font-bold cursor-pointer">75%</button>
                <button type="button" data-act="crypto-sell-pct" data-id="${assetData.id}" data-pct="100" class="min-h-[36px] rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-400 font-mono text-[11.5px] font-extrabold cursor-pointer">All</button>
              </div>
            </div>
          `}

          ${assetData.id === 'flb' && cryptoFlbQty > 0 ? `
            <div class="rounded-xl bg-[#0b1220] border border-amber-400/35 p-3 space-y-2">
              <div class="flex items-center justify-between text-[11.5px]">
                <span class="font-bold text-amber-300">Transfer FLB to Company Bond Balance</span>
                <span class="font-mono tabular-nums text-emerald-400">${formatCryptoQty(cryptoFlbQty)} FLB</span>
              </div>
              <div class="flex gap-2">
                <input
                  type="number"
                  id="flb-withdraw-input-term"
                  placeholder="Qty"
                  min="0.0001"
                  step="any"
                  class="flex-1 h-[38px] px-3 rounded-lg bg-[#141d31] border border-slate-700 text-slate-100 font-mono tabular-nums text-[12px] outline-none"
                />
                <button type="button" data-act="withdraw-flb-to-bonds" data-input-id="flb-withdraw-input-term" class="min-h-[38px] px-3.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold text-[12px] cursor-pointer">Withdraw</button>
                <button type="button" data-act="withdraw-flb-to-bonds" data-qty="${cryptoFlbQty}" class="min-h-[38px] px-3 rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-bold text-[12px] cursor-pointer">All</button>
              </div>
            </div>
          ` : ''}
        </div>
      </section>

      <!-- Upcoming Token Radar -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h4 class="m-0 text-[13.5px] font-extrabold text-slate-100">Upcoming Market Listings</h4>
            <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Next emerging assets scheduled for spot market listing</p>
          </div>
          <span class="font-mono text-[11px] font-bold text-sky-400">Radar</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${getCoinsToWatch().map(item => {
            const tierColorClass =
              item.hypeTier === 'DEGEN 100x' ? 'text-fuchsia-400' :
              item.hypeTier === 'HIGH CONVICTION' ? 'text-emerald-400' : 'text-amber-300';
            return `
              <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="text-[15px]" style="color:${item.color};">${item.icon}</span>
                    <span class="text-[13px] font-extrabold text-slate-100">${item.symbol}</span>
                    <span class="text-[11.5px] text-slate-400 truncate">${item.name}</span>
                  </div>
                  <span class="font-mono tabular-nums text-[11px] font-bold text-sky-400 shrink-0">T-${item.countdownText}</span>
                </div>
                <p class="m-0 text-[11.5px] text-slate-400 leading-snug">${item.narrative}</p>
                <div class="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums">
                  <span class="text-slate-300">Launch ~$${item.launchPrice.toFixed(2)} · Vol ${item.projectedVolatilityPct}%</span>
                  <span class="font-bold ${tierColorClass}">${item.hypeTier}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      ${renderExchangeExtras(S, assetData)}
    </div>
  `;
}
