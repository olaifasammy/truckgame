import { getCryptoMarketData } from '../../../domain/finance/markets/crypto';
import { getCryptoMarketNewsWire } from '../../../domain/finance/markets/crypto-news';
import { STAKABLE_CRYPTO_APYS } from '../../../domain/finance/markets/crypto-automation';

export function renderExchangeExtras(S: any, assetData: any): string {
  const news = getCryptoMarketNewsWire(S);
  const holdings = (S.cryptoHoldings && S.cryptoHoldings[assetData.id]) || 0;
  const stakedQty = (S.cryptoStaked && S.cryptoStaked[assetData.id]) || 0;
  const apy = STAKABLE_CRYPTO_APYS[assetData.id];
  const protection = S.cryptoProtections?.[assetData.id];
  const alerts = Array.isArray(S.cryptoAlerts) ? S.cryptoAlerts : [];

  return `
    <div class="space-y-3">
      <!-- Risk Guard & Staking Vault -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
          <h4 class="m-0 text-[13px] font-extrabold text-slate-100">
            ${assetData.symbol} Stop-Loss &amp; Take-Profit
          </h4>
          ${holdings > 0 ? `
            <p class="m-0 text-[11.5px] text-slate-400">
              Auto-sell ${holdings.toFixed(4)} ${assetData.symbol} when target prices trigger.
            </p>
            ${protection ? `
              <div class="rounded-xl bg-[#0b1220] border border-emerald-500/30 px-3 py-2 text-[12px] font-mono tabular-nums space-y-0.5">
                ${protection.stopLossUsd ? `<div class="text-rose-400 font-bold">Stop-Loss: $${protection.stopLossUsd.toFixed(2)}</div>` : ''}
                ${protection.takeProfitUsd ? `<div class="text-emerald-400 font-bold">Take-Profit: $${protection.takeProfitUsd.toFixed(2)}</div>` : ''}
              </div>
            ` : ''}
            <div class="grid grid-cols-2 gap-2">
              <input
                id="crypto-sl-input"
                type="number"
                step="0.01"
                placeholder="Stop-Loss $"
                value="${protection?.stopLossUsd ?? ''}"
                class="h-[40px] px-3 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[12.5px] outline-none"
              />
              <input
                id="crypto-tp-input"
                type="number"
                step="0.01"
                placeholder="Take-Profit $"
                value="${protection?.takeProfitUsd ?? ''}"
                class="h-[40px] px-3 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[12.5px] outline-none"
              />
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                data-act="set-crypto-protection"
                data-id="${assetData.id}"
                class="flex-1 min-h-[40px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] cursor-pointer"
              >
                Save Guard
              </button>
              <button
                type="button"
                data-act="clear-crypto-protection"
                data-id="${assetData.id}"
                class="min-h-[40px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 text-slate-300 hover:text-slate-100 font-bold text-[12px] cursor-pointer"
              >
                Clear
              </button>
            </div>
          ` : `
            <p class="m-0 text-[12px] text-slate-400">
              Acquire ${assetData.symbol} first to configure automated stop-loss and take-profit levels.
            </p>
          `}
        </section>

        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="m-0 text-[13px] font-extrabold text-slate-100">Staking &amp; Treasury Yield</h4>
            ${apy ? `<span class="font-mono tabular-nums text-[12px] font-extrabold text-emerald-400">${(apy * 100).toFixed(1)}% APY</span>` : ''}
          </div>
          ${apy ? `
            <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-3 py-2.5 text-[12px] font-mono tabular-nums space-y-1">
              <div class="flex justify-between">
                <span class="text-slate-400">Staked Balance</span>
                <span class="font-bold text-sky-400">${stakedQty.toFixed(4)} ${assetData.symbol}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Total Yield Earned</span>
                <span class="font-bold text-emerald-400">$${Math.round(S.cryptoStakingYieldEarnedUsd || 0).toLocaleString()}</span>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-act="stake-crypto"
                data-id="${assetData.id}"
                ${holdings <= 0 ? 'disabled' : ''}
                class="min-h-[40px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Stake 50%
              </button>
              <button
                type="button"
                data-act="unstake-crypto"
                data-id="${assetData.id}"
                ${stakedQty <= 0 ? 'disabled' : ''}
                class="min-h-[40px] px-3 rounded-xl bg-[#0b1220] border border-slate-700 text-slate-200 font-bold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Unstake All
              </button>
            </div>
          ` : `
            <p class="m-0 text-[12px] text-slate-400 leading-relaxed">
              Native staking available on <strong class="text-slate-200">USDC (5.2%)</strong>, <strong class="text-slate-200">ETH (4.1%)</strong>, <strong class="text-slate-200">SOL (6.8%)</strong>, <strong class="text-slate-200">ADA (4.5%)</strong>, <strong class="text-slate-200">AVAX (7.2%)</strong>, and <strong class="text-slate-200">LINK (5.0%)</strong>.
            </p>
          `}
        </section>
      </div>

      <!-- Price Alerts -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h4 class="m-0 text-[13px] font-extrabold text-slate-100">Price Alerts</h4>
          <span class="font-mono tabular-nums text-[11.5px] font-bold ${alerts.length > 0 ? 'text-emerald-400' : 'text-slate-400'}">
            ${alerts.length} / 12 Active
          </span>
        </div>

        <div class="flex flex-col sm:flex-row gap-2">
          <input
            id="crypto-alert-price-input"
            type="number"
            step="0.01"
            placeholder="Target $ for ${assetData.symbol} (Now $${assetData.price.toFixed(2)})"
            class="flex-1 h-[42px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[12.5px] outline-none"
          />
          <div class="grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              data-act="add-crypto-alert"
              data-id="${assetData.id}"
              data-dir="above"
              class="min-h-[42px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] cursor-pointer"
            >
              Above ▲
            </button>
            <button
              type="button"
              data-act="add-crypto-alert"
              data-id="${assetData.id}"
              data-dir="below"
              class="min-h-[42px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 hover:border-slate-600 text-slate-200 font-bold text-[12px] cursor-pointer"
            >
              Below ▼
            </button>
          </div>
        </div>

        ${alerts.length > 0 ? `
          <div class="flex flex-wrap gap-2">
            ${alerts.map((al: any) => {
              const m = getCryptoMarketData(al.assetId);
              return `
                <div class="inline-flex items-center gap-2 rounded-lg bg-[#0b1220] border border-slate-800 pl-3 pr-1.5 py-1 text-[12px] font-mono tabular-nums text-slate-200">
                  <span>${m?.symbol || al.assetId.toUpperCase()} ${al.direction === 'above' ? '≥' : '≤'} $${al.targetPrice}</span>
                  <button
                    type="button"
                    data-act="remove-crypto-alert"
                    data-id="${al.id}"
                    aria-label="Remove alert"
                    class="w-7 h-7 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 grid place-items-center cursor-pointer"
                  >✕</button>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="text-[12px] text-slate-400">No active alerts configured.</div>`}
      </section>

      <!-- Live Market News Wire -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h4 class="m-0 text-[13px] font-extrabold text-slate-100">Market News Wire</h4>
          <span class="font-mono text-[11px] font-bold text-emerald-400">Live Feed</span>
        </div>
        <div class="divide-y divide-slate-800/80 rounded-xl bg-[#0b1220] border border-slate-800 px-3">
          ${news.map(item => {
            const toneClass =
              item.tone === 'bull' ? 'text-emerald-400' :
              item.tone === 'bear' ? 'text-rose-400' :
              item.tone === 'warn' ? 'text-amber-300' : 'text-sky-400';
            return `
              <div class="py-2.5 flex items-baseline gap-2.5 text-[12px]">
                <span class="font-mono text-[10.5px] font-extrabold uppercase shrink-0 ${toneClass}">${item.tag}</span>
                <span class="text-slate-200 leading-snug">${item.headline}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}
