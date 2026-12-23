import {
  CRYPTO_ASSETS,
  getCryptoMarketData,
  resolveCryptoAsset
} from '../../../domain/finance/markets/crypto';
import {
  MINING_RIG_TYPES,
  MINING_ADDITIONS,
  MINING_DURATIONS,
  getSubstationUpgradeCost,
  getSubscriptionCost,
  calculateRigDailyCoinYield,
  MiningSubscription,
  formatCryptoQty
} from '../../../domain/finance/markets/mining';
import { renderNextGenHardwareShop, renderNextGenAestheticBay } from './nextgen-shop';

export interface MiningTabParams {
  S: any;
  miningStats: any;
  playerVip: number;
  userCoins: number;
  miningTargetCoin: string;
  miningSelectedDuration: number;
  minableAssets: any[];
  pendingYield: Record<string, number>;
  totalPendingUsd: number;
  activeSubscriptions: MiningSubscription[];
  userUpgrades: Record<string, boolean>;
}

export function renderExchangeMiningSubtab(params: MiningTabParams): string {
  const {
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
  } = params;

  const nextSubstationCost = getSubstationUpgradeCost(miningStats.substationLevel);
  const pendingEntries = Object.entries(pendingYield).filter(([, qty]) => Number(qty) > 0);

  return `
    <div class="space-y-3">
      <!-- Telemetry & Substation Terminal -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
        <div class="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide ${miningStats.activeSubsCount > 0 ? 'text-emerald-400' : 'text-slate-400'}">
              ${miningStats.activeSubsCount > 0 ? 'Operational' : 'Standby'}
            </div>
            <h3 class="m-0 text-[15px] font-extrabold text-slate-100 mt-0.5">Mining Telemetry Terminal</h3>
          </div>
          <button
            type="button"
            data-act="claim-mining-rewards"
            class="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12px] cursor-pointer shrink-0"
          >
            Claim Yield
          </button>
        </div>

        <!-- Pending Yields -->
        <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 space-y-2">
          <div class="flex items-center justify-between text-[11.5px]">
            <span class="font-bold uppercase tracking-wide text-amber-300">Unclaimed Yield</span>
            <span class="font-mono tabular-nums font-bold text-emerald-400" data-mining-pending-usd>$${Math.round(totalPendingUsd).toLocaleString()}</span>
          </div>

          ${pendingEntries.length === 0 ? `
            <div class="text-[12px] text-slate-400">No pending yield accrued yet. Deploy a hosting contract below.</div>
          ` : `
            <div class="flex gap-2 overflow-x-auto pb-1">
              ${pendingEntries.map(([coinId, qty]) => {
                const q = Number(qty);
                const coin = resolveCryptoAsset(coinId)!;
                const valUsd = q * (getCryptoMarketData(coinId)?.sellPrice || (coinId === 'flb' ? 5000 : 0));
                return `
                  <div class="flex-none min-w-[105px] rounded-lg bg-[#141d31] border border-slate-800 px-2.5 py-2">
                    <div class="text-[11px] font-bold" style="color:${coin.color};">${coin.icon} ${coin.symbol}</div>
                    <div class="font-mono tabular-nums text-[12.5px] font-extrabold text-slate-100 mt-0.5" data-mining-yield-coin="${coinId}">
                      ${formatCryptoQty(q)}
                    </div>
                    <div class="font-mono tabular-nums text-[10.5px] text-emerald-400">
                      ~$${valUsd < 0.01 ? valUsd.toFixed(4) : valUsd.toFixed(2)}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <!-- Substation Load & Daily Profit -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="rounded-xl bg-[#0b1220] border ${miningStats.isOverloaded ? 'border-rose-500/50' : 'border-slate-800'} p-3 space-y-2">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-semibold uppercase text-slate-400">Substation (Lv.${miningStats.substationLevel})</span>
              <span class="font-mono font-bold ${miningStats.isOverloaded ? 'text-rose-400' : 'text-emerald-400'}" data-mining-status>${miningStats.transformerStatus}</span>
            </div>
            <div class="font-mono tabular-nums text-[14px] font-extrabold text-slate-100" data-mining-power-kw>
              ${miningStats.usedPowerKw.toFixed(1)} kW / ${miningStats.currentPowerKw} kW
            </div>
            <div class="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div data-mining-power-bar class="h-full rounded-full transition-all" style="width:${miningStats.powerUsagePct}%; background:${miningStats.isOverloaded ? '#fb7185' : miningStats.powerUsagePct > 85 ? '#fbbf24' : '#fbbf24'};"></div>
            </div>
          </div>

          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 space-y-1">
            <div class="text-[11px] font-semibold uppercase text-slate-400">Net Daily Profit</div>
            <div class="font-mono tabular-nums text-[14.5px] font-extrabold ${miningStats.netDailyProfitUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
              ${miningStats.netDailyProfitUsd >= 0 ? '+' : ''}$${Math.round(miningStats.netDailyProfitUsd).toLocaleString()}/d
            </div>
            <div class="text-[11px] font-mono tabular-nums text-slate-400">
              Yield <strong class="text-amber-300">${Math.round(miningStats.yieldMultiplier * 100)}%</strong> · Power <strong class="text-emerald-400">${Math.round(miningStats.powerCostMultiplier * 100)}%</strong>
            </div>
          </div>
        </div>

        ${miningStats.isOverloaded ? `
          <div class="rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-[12px] text-rose-200 leading-snug">
            <strong>Substation Overload:</strong> Load (${miningStats.usedPowerKw.toFixed(1)} kW) exceeds transformer limit (${miningStats.currentPowerKw} kW). Breaker triggered 50% thermal throttling.
          </div>
        ` : ''}

        <!-- Power Tuning & Upgrade -->
        <div class="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-[#0b1220] border border-slate-800 p-3">
          <div class="text-[12px] font-mono">
            <span class="text-slate-400 font-semibold">Power Tuning:</span>
            <strong class="text-emerald-400 ml-1">${miningStats.pue} PUE</strong>
          </div>
          <div class="grid grid-cols-3 gap-1">
            <button type="button" data-act="set-mining-tuning" data-profile="eco" class="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${miningStats.tuning === 'eco' ? 'bg-amber-400 text-slate-950' : 'bg-[#141d31] text-slate-300'}">Eco</button>
            <button type="button" data-act="set-mining-tuning" data-profile="balanced" class="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${miningStats.tuning === 'balanced' ? 'bg-amber-400 text-slate-950' : 'bg-[#141d31] text-slate-300'}">Nominal</button>
            <button type="button" data-act="set-mining-tuning" data-profile="overclock" class="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${miningStats.tuning === 'overclock' ? 'bg-rose-500 text-white' : 'bg-[#141d31] text-slate-300'}">Overclock</button>
          </div>
        </div>

        <button
          type="button"
          data-act="upgrade-substation"
          class="w-full min-h-[42px] px-4 rounded-xl bg-[#0b1220] border border-amber-400/40 hover:border-amber-400 text-amber-300 font-bold text-[12px] font-mono tabular-nums cursor-pointer"
        >
          Upgrade Transformer (+350 kW) — ${nextSubstationCost.bondsCost > 0 ? `$${nextSubstationCost.cashCost.toLocaleString()} + ${nextSubstationCost.bondsCost} FLB` : `$${nextSubstationCost.cashCost.toLocaleString()}`}
        </button>
      </section>

      ${renderNextGenAestheticBay(S)}

      <!-- System Additions & Boosters -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">System Additions &amp; Boosters</h3>
        <div class="flex gap-2.5 overflow-x-auto pb-1 snap-x">
          ${MINING_ADDITIONS.map(add => {
            const isInstalled = !!userUpgrades[add.id];
            const canAffordCash = S.money >= add.cashCost;
            const canAffordBonds = userCoins >= add.bondsCost;
            const hasVip = playerVip >= add.requiredVipLevel;
            const canInstall = !isInstalled && canAffordCash && canAffordBonds && hasVip;

            return `
              <div class="flex-none w-[220px] snap-start rounded-xl bg-[#0b1220] border ${isInstalled ? 'border-emerald-500/40' : 'border-slate-800'} p-3 flex flex-col justify-between gap-2.5">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between text-[11px] font-mono">
                    <span class="text-[16px]">${add.icon}</span>
                    <span class="font-bold ${isInstalled ? 'text-emerald-400' : hasVip ? 'text-amber-300' : 'text-rose-400'}">
                      ${isInstalled ? 'Installed' : `VIP ${add.requiredVipLevel}+`}
                    </span>
                  </div>
                  <div class="text-[13px] font-extrabold text-slate-100">${add.name}</div>
                  <p class="m-0 text-[11.5px] text-slate-400 leading-snug line-clamp-3">${add.description}</p>
                </div>

                ${!isInstalled ? `
                  <button
                    type="button"
                    data-act="buy-mining-addition"
                    data-id="${add.id}"
                    class="w-full min-h-[38px] rounded-lg text-[11.5px] font-extrabold cursor-pointer ${canInstall ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-[#141d31] border border-slate-700 text-slate-400'}"
                  >
                    Install (${add.bondsCost > 0 ? `$${add.cashCost.toLocaleString()} + ${add.bondsCost} FLB` : `$${add.cashCost.toLocaleString()}`})
                  </button>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </section>

      ${renderNextGenHardwareShop(S)}

      <!-- Establish Hosting Agreement -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
        <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Deploy Hosting Contract</h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <div class="text-[11px] font-semibold uppercase text-slate-400">1. Target Coin Pool</div>
            <div class="flex gap-1.5 overflow-x-auto pb-1">
              ${minableAssets.map(coin => {
                const isSel = coin.id === miningTargetCoin;
                return `
                  <button
                    type="button"
                    data-act="select-mining-coin"
                    data-id="${coin.id}"
                    class="min-h-[36px] px-2.5 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer shrink-0 ${isSel ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300'}"
                  >
                    ${coin.icon} ${coin.symbol}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-[11px] font-semibold uppercase text-slate-400">2. Contract Term</div>
            <div class="grid grid-cols-3 gap-1.5">
              ${MINING_DURATIONS.map(d => {
                const isSel = d.days === miningSelectedDuration;
                return `
                  <button
                    type="button"
                    data-act="select-mining-duration"
                    data-days="${d.days}"
                    class="min-h-[36px] rounded-lg text-[11.5px] font-bold cursor-pointer ${isSel ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300'}"
                  >
                    ${d.label}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="space-y-2">
          <div class="text-[11px] font-semibold uppercase text-slate-400">3. Select Hardware Tier</div>
          <div class="flex gap-2.5 overflow-x-auto pb-1 snap-x">
            ${MINING_RIG_TYPES.map(rig => {
              const costs = getSubscriptionCost(rig.id, miningSelectedDuration);
              const dailyCoinYield = calculateRigDailyCoinYield(rig.id, miningTargetCoin, S);
              const canAffordCash = S.money >= costs.cashCost;
              const canAffordBonds = userCoins >= costs.bondsCost;
              const hasPower = miningStats.usedPowerKw + rig.powerKw <= miningStats.currentPowerKw;
              const hasVip = playerVip >= rig.requiredVipLevel;
              const isEligible = canAffordCash && canAffordBonds && hasPower && hasVip;
              const targetSymbol = miningTargetCoin.toUpperCase();

              return `
                <div class="flex-none w-[236px] snap-start rounded-xl bg-[#0b1220] border ${rig.category === 'NextGen' ? 'border-sky-500/40' : hasVip ? 'border-slate-800' : 'border-rose-500/35'} p-3 flex flex-col justify-between gap-2.5">
                  <div class="space-y-1">
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-[13px] font-extrabold ${hasVip ? 'text-slate-100' : 'text-slate-500'}">${rig.name}</span>
                      <span class="font-mono text-[11px] font-bold text-amber-300">${rig.hashrate}</span>
                    </div>
                    <div class="text-[11px] text-slate-400 font-mono">
                      ${rig.powerKw} kW ($${rig.dailyPowerCost}/d) · VIP ${rig.requiredVipLevel}+
                    </div>
                    <div class="font-mono tabular-nums text-[12.5px] font-extrabold text-emerald-400 pt-1">
                      ~${formatCryptoQty(dailyCoinYield)} ${targetSymbol}/d
                    </div>
                  </div>

                  <button
                    type="button"
                    data-act="subscribe-mining-contract"
                    data-type-id="${rig.id}"
                    data-coin="${miningTargetCoin}"
                    data-duration="${miningSelectedDuration}"
                    class="w-full min-h-[38px] rounded-lg text-[11.5px] font-extrabold cursor-pointer ${isEligible ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-[#141d31] border border-slate-700 text-slate-400'}"
                  >
                    Sign ${miningSelectedDuration}d (${costs.bondsCost > 0 ? `$${costs.cashCost.toLocaleString()} + ${costs.bondsCost} FLB` : `$${costs.cashCost.toLocaleString()}`})
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>

      <!-- Active Hosting Agreements -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
        <div class="flex items-center justify-between">
          <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Active Hosting Agreements</h3>
          <span class="font-mono tabular-nums text-[12px] text-slate-400">${activeSubscriptions.length} Active</span>
        </div>

        ${activeSubscriptions.length === 0 ? `
          <div class="rounded-xl bg-[#0b1220] border border-dashed border-slate-800 py-6 px-4 text-center text-[12px] text-slate-400">
            No active hosting contracts running. Deploy a tier above to accrue crypto yield.
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${activeSubscriptions.map(sub => {
              const def = MINING_RIG_TYPES.find(t => t.id === sub.typeId) || MINING_RIG_TYPES[0];
              const coin = resolveCryptoAsset(sub.targetAssetId) || CRYPTO_ASSETS[0];
              const msRemaining = Math.max(0, sub.expiresAt - Date.now());
              const daysRemaining = (Math.floor(msRemaining / (1000 * 60 * 60)) / 24).toFixed(1);
              const dailyCoinYield = calculateRigDailyCoinYield(sub.typeId, sub.targetAssetId, S);

              return `
                <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="text-[18px] shrink-0" style="color:${coin.color};">${coin.icon}</span>
                    <div class="min-w-0">
                      <div class="text-[12.5px] font-bold text-slate-100 truncate">${def.name}</div>
                      <div class="text-[11px] font-mono text-slate-400">${coin.symbol} · ${def.hashrate}</div>
                    </div>
                  </div>
                  <div class="text-right font-mono tabular-nums shrink-0">
                    <div class="text-[12px] font-extrabold text-emerald-400">+${formatCryptoQty(dailyCoinYield)} ${coin.symbol}/d</div>
                    <div class="text-[11px] text-amber-300">${daysRemaining}d left</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}
