import { formatCryptoQty } from '../../../domain/finance/markets/mining';

export interface FlbTreasuryParams {
  S: any;
  goldMarket: { buyPrice: number; sellPrice: number; trend: string };
  userCoins: number;
  cryptoFlbQty: number;
  stakedBonds: number;
  stakingApyPct: number;
  dailyStakingYieldUsd: number;
}

export function renderExchangeFlbSubtab(params: FlbTreasuryParams): string {
  const {
    S,
    goldMarket,
    userCoins,
    cryptoFlbQty,
    stakedBonds,
    stakingApyPct,
    dailyStakingYieldUsd
  } = params;

  const tiers = [
    { req: 5, tag: 'T1 · 5+ FLB', perk: '-10% Fuel' },
    { req: 15, tag: 'T2 · 15+ FLB', perk: '+15% Freight' },
    { req: 35, tag: 'T3 · 35+ FLB', perk: '-50% Labor' },
    { req: 75, tag: 'T4 · 75+ FLB', perk: '-80% Power' }
  ];

  return `
    <div class="space-y-3">
      <!-- Fleet Bond Overview & Trading -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
        <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-800">
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-amber-300">Corporate Reserve</div>
            <h3 class="m-0 text-[15px] font-extrabold text-slate-100 mt-0.5">Fleet Bond (FLB) Market</h3>
          </div>
          <div class="flex items-center gap-4 font-mono tabular-nums text-[12px]">
            <div>
              <div class="text-[10px] text-slate-400 uppercase">Liquid</div>
              <div class="font-bold text-amber-300">${formatCryptoQty(userCoins)} FLB</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase">Staked</div>
              <div class="font-bold text-emerald-400">${formatCryptoQty(stakedBonds)} FLB</div>
            </div>
            ${cryptoFlbQty > 0 ? `
              <div>
                <div class="text-[10px] text-slate-400 uppercase">Wallet</div>
                <div class="font-bold text-sky-400">${formatCryptoQty(cryptoFlbQty)} FLB</div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <!-- Buy FLB -->
          <div class="rounded-xl bg-[#0b1220] border border-emerald-500/30 p-3.5 space-y-2.5">
            <div class="flex items-center justify-between text-[12px]">
              <span class="font-extrabold uppercase text-emerald-400">Buy Fleet Bonds</span>
              <span class="font-mono tabular-nums text-slate-400">$${goldMarket.buyPrice.toLocaleString()}/FLB</span>
            </div>
            <div class="flex gap-2">
              <input
                type="number"
                id="flb-buy-qty-input"
                placeholder="FLB Qty (e.g. 5)"
                min="0.0001"
                step="any"
                class="flex-1 h-[40px] px-3 rounded-lg bg-[#141d31] border border-slate-700 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[12.5px] outline-none"
              />
              <button type="button" data-act="exchange-buy-gold" class="min-h-[40px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] whitespace-nowrap cursor-pointer">
                Buy FLB
              </button>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <button type="button" data-act="exchange-buy-gold" data-qty="1" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">+1</button>
              <button type="button" data-act="exchange-buy-gold" data-qty="5" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">+5</button>
              <button type="button" data-act="exchange-buy-gold" data-qty="10" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">+10</button>
              <button type="button" data-act="exchange-buy-gold" data-qty="${Math.max(1, Math.floor(S.money / goldMarket.buyPrice))}" class="min-h-[34px] rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 font-mono text-[11px] font-extrabold cursor-pointer">Max</button>
            </div>
          </div>

          <!-- Sell FLB -->
          <div class="rounded-xl bg-[#0b1220] border border-rose-500/30 p-3.5 space-y-2.5">
            <div class="flex items-center justify-between text-[12px]">
              <span class="font-extrabold uppercase text-rose-400">Sell Fleet Bonds</span>
              <span class="font-mono tabular-nums text-slate-400">$${goldMarket.sellPrice.toLocaleString()}/FLB</span>
            </div>
            <div class="flex gap-2">
              <input
                type="number"
                id="flb-sell-qty-input"
                placeholder="FLB Qty (e.g. 2)"
                min="0.0001"
                step="any"
                class="flex-1 h-[40px] px-3 rounded-lg bg-[#141d31] border border-slate-700 focus:border-rose-400 text-slate-100 font-mono tabular-nums text-[12.5px] outline-none"
              />
              <button type="button" data-act="exchange-sell-gold" class="min-h-[40px] px-4 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-[12px] whitespace-nowrap cursor-pointer">
                Sell FLB
              </button>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <button type="button" data-act="exchange-sell-gold" data-qty="1" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">1</button>
              <button type="button" data-act="exchange-sell-gold" data-qty="5" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">5</button>
              <button type="button" data-act="exchange-sell-gold" data-qty="10" class="min-h-[34px] rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-mono text-[11px] font-bold cursor-pointer">10</button>
              <button type="button" data-act="exchange-sell-gold" data-qty="${userCoins}" class="min-h-[34px] rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-400 font-mono text-[11px] font-extrabold cursor-pointer">All</button>
            </div>
          </div>
        </div>

        ${cryptoFlbQty > 0 ? `
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 space-y-2">
            <div class="flex items-center justify-between text-[12px]">
              <span class="font-bold text-slate-200">Withdraw FLB from Crypto Wallet to Treasury</span>
              <span class="font-mono tabular-nums text-emerald-400 font-bold">${formatCryptoQty(cryptoFlbQty)} FLB Available</span>
            </div>
            <div class="flex gap-2">
              <input
                type="number"
                id="flb-withdraw-input"
                placeholder="Qty (e.g. ${Math.min(5, Math.ceil(cryptoFlbQty))})"
                min="0.0001"
                step="any"
                class="flex-1 h-[38px] px-3 rounded-lg bg-[#141d31] border border-slate-700 text-slate-100 font-mono tabular-nums text-[12px] outline-none"
              />
              <button type="button" data-act="withdraw-flb-to-bonds" data-input-id="flb-withdraw-input" class="min-h-[38px] px-3.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold text-[12px] cursor-pointer">Withdraw</button>
              <button type="button" data-act="withdraw-flb-to-bonds" data-qty="${cryptoFlbQty}" class="min-h-[38px] px-3 rounded-lg bg-[#141d31] border border-slate-700 text-slate-200 font-bold text-[12px] cursor-pointer">All</button>
            </div>
          </div>
        ` : ''}
      </section>

      <!-- Corporate Treasury Staking -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Corporate Treasury Staking</h3>
          <span class="font-mono tabular-nums text-[12px] font-extrabold text-emerald-400">
            ${stakingApyPct}% APY (~+$${Math.round(dailyStakingYieldUsd).toLocaleString()}/d)
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${tiers.map(t => {
            const unlocked = stakedBonds >= t.req;
            return `
              <div class="rounded-xl p-2.5 border ${unlocked ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-[#0b1220] border-slate-800'}">
                <div class="text-[10.5px] font-mono text-slate-400">${t.tag}</div>
                <div class="text-[12.5px] font-extrabold mt-0.5 ${unlocked ? 'text-emerald-400' : 'text-slate-300'}">${t.perk}</div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button type="button" data-act="stake-flb" data-qty="1" ${userCoins >= 1 ? '' : 'disabled'} class="min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Stake 1</button>
          <button type="button" data-act="stake-flb" data-qty="5" ${userCoins >= 5 ? '' : 'disabled'} class="min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Stake 5</button>
          <button type="button" data-act="unstake-flb" data-qty="1" ${stakedBonds >= 1 ? '' : 'disabled'} class="min-h-[40px] rounded-xl bg-[#0b1220] border border-slate-700 text-slate-200 font-bold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Unstake 1</button>
          <button type="button" data-act="unstake-flb" data-qty="${stakedBonds}" ${stakedBonds > 0 ? '' : 'disabled'} class="min-h-[40px] rounded-xl bg-[#0b1220] border border-slate-700 text-slate-200 font-bold text-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Unstake All</button>
        </div>
      </section>
    </div>
  `;
}
