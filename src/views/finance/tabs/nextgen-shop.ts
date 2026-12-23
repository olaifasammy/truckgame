import { action, toast } from '../../../core/ui';
import { set } from '../../../core/store';
import {
  NEXT_GEN_HARDWARE,
  getVipLevel,
  calculateMiningStats
} from '../../../domain/finance/markets/mining';

action('buy-nextgen-hardware', d => {
  const hwId = (d as any).hw;
  const hwDef = NEXT_GEN_HARDWARE.find(h => h.id === hwId);
  if (!hwDef) return;

  set(S => {
    if (!S.mining) {
      S.mining = { substationLevel: 0, subscriptions: [], upgrades: {}, pendingYield: {}, tuning: 'balanced', nextGenHardware: {} };
    }
    if (!S.mining.nextGenHardware) {
      S.mining.nextGenHardware = {};
    }

    if (S.mining.nextGenHardware[hwId]) {
      return toast(`${hwDef.name} is already deployed and active in your datacenter`, 'info');
    }

    const playerVip = getVipLevel(S);
    const userCoins = S.coins || 0;

    if (playerVip < hwDef.requiredVipLevel) {
      return toast(`VIP Level ${hwDef.requiredVipLevel}+ required to acquire ${hwDef.codename} (Your rank: VIP ${playerVip})`, 'err');
    }
    if (S.money < hwDef.cashCost) {
      return toast(`Insufficient capital ($${hwDef.cashCost.toLocaleString()} required)`, 'err');
    }
    if (userCoins < hwDef.bondsCost) {
      return toast(`Insufficient Fleet Bonds (${hwDef.bondsCost} FLB required)`, 'err');
    }

    S.money -= hwDef.cashCost;
    S.coins = userCoins - hwDef.bondsCost;
    S.mining.nextGenHardware[hwId] = true;

    if (S.finances && S.finances.ledger && Array.isArray(S.finances.ledger)) {
      S.finances.ledger.unshift({
        id: `tx_${Date.now()}`,
        time: Date.now(),
        type: 'expense',
        category: 'Mining Infrastructure',
        desc: `Next-Gen Hardware: ${hwDef.codename} (${hwDef.name})`,
        amount: hwDef.cashCost
      });
    }

    toast(`Acquired ${hwDef.codename}! +${hwDef.bonusYieldPct}% Hash Yield, +${hwDef.auxiliaryPowerKw} kW Clean Power`, 'success');
  });
});

export function renderNextGenHardwareShop(S: any): string {
  const mining = S.mining || { nextGenHardware: {} };
  const ownedHw = mining.nextGenHardware || {};
  const playerVip = getVipLevel(S);
  const userCoins = S.coins || 0;
  const stats = calculateMiningStats(S);
  const totalInstalled = NEXT_GEN_HARDWARE.filter(h => ownedHw[h.id]).length;

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-800">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-wide text-sky-400">
            Advanced Infrastructure · ${totalInstalled}/${NEXT_GEN_HARDWARE.length} Online
          </div>
          <h3 class="m-0 text-[14.5px] font-extrabold text-slate-100 mt-0.5">
            Next-Gen Datacenter Hardware
          </h3>
        </div>

        <div class="flex items-center gap-4 font-mono tabular-nums text-[12px]">
          <div>
            <div class="text-[10px] text-slate-400 uppercase">Aux Power</div>
            <div class="font-bold text-emerald-400">+${stats.nextGenCleanKw} kW</div>
          </div>
          <div>
            <div class="text-[10px] text-slate-400 uppercase">Yield Boost</div>
            <div class="font-bold text-amber-300">+${stats.nextGenBonusYieldPct}%</div>
          </div>
        </div>
      </div>

      <div class="flex gap-3 overflow-x-auto pb-2 snap-x">
        ${NEXT_GEN_HARDWARE.map(hw => {
          const isInstalled = !!ownedHw[hw.id];
          const hasVip = playerVip >= hw.requiredVipLevel;
          const canAffordCash = S.money >= hw.cashCost;
          const canAffordBonds = userCoins >= hw.bondsCost;
          const canPurchase = !isInstalled && hasVip && canAffordCash && canAffordBonds;

          return `
            <div class="flex-none w-[264px] snap-start rounded-xl bg-[#0b1220] border ${isInstalled ? 'border-emerald-500/45' : 'border-slate-800'} p-3.5 flex flex-col justify-between gap-3">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span class="font-bold text-slate-200">${hw.icon} T${hw.tier} · ${hw.codename}</span>
                  <span class="font-bold ${isInstalled ? 'text-emerald-400' : hasVip ? 'text-slate-400' : 'text-rose-400'}">
                    ${isInstalled ? 'Online' : `VIP ${hw.requiredVipLevel}+`}
                  </span>
                </div>

                <div>
                  <div class="text-[13.5px] font-extrabold text-slate-100">${hw.name}</div>
                  <p class="m-0 text-[11.5px] text-slate-400 mt-0.5 line-clamp-2 leading-snug">${hw.aestheticDesc}</p>
                </div>

                <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 font-mono tabular-nums text-[11.5px]">
                  <div>
                    <div class="text-[10px] text-slate-400">Hash Yield</div>
                    <div class="font-bold text-amber-300">+${hw.bonusYieldPct}%</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400">Power Eff.</div>
                    <div class="font-bold text-emerald-400">-${hw.bonusPowerEfficiencyPct}%</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400">Aux Power</div>
                    <div class="font-bold text-sky-400">+${hw.auxiliaryPowerKw} kW</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400">PUE Drop</div>
                    <div class="font-bold text-slate-200">-${hw.pueReduction.toFixed(2)}</div>
                  </div>
                </div>

                <div class="text-[11px] text-sky-300 font-medium truncate pt-1">
                  ${hw.specialCapability}
                </div>
              </div>

              <div class="pt-2.5 border-t border-slate-800 space-y-2">
                <div class="flex items-center justify-between text-[11.5px] font-mono tabular-nums">
                  <span class="text-slate-400">Cost</span>
                  <span class="font-bold text-slate-100">$${hw.cashCost.toLocaleString()}${hw.bondsCost > 0 ? ` + ${hw.bondsCost} FLB` : ''}</span>
                </div>

                ${isInstalled ? `
                  <button type="button" disabled class="w-full min-h-[38px] rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[12px] font-bold cursor-default">
                    Deployed in Rack
                  </button>
                ` : `
                  <button
                    type="button"
                    data-act="buy-nextgen-hardware"
                    data-hw="${hw.id}"
                    class="w-full min-h-[38px] rounded-lg text-[12px] font-extrabold cursor-pointer transition-all ${canPurchase ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-[#141d31] border border-slate-700 text-slate-400'}"
                  >
                    ${!hasVip ? `VIP ${hw.requiredVipLevel} Required` : !canAffordCash ? 'Insufficient Cash' : !canAffordBonds ? 'Insufficient FLB' : `Deploy ${hw.codename}`}
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

export function renderNextGenAestheticBay(S: any): string {
  const mining = S.mining || { nextGenHardware: {} };
  const ownedHw = mining.nextGenHardware || {};
  const installedHardware = NEXT_GEN_HARDWARE.filter(h => ownedHw[h.id]);
  const stats = calculateMiningStats(S);

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Datacenter Nodes</h3>
        <span class="font-mono tabular-nums text-[11.5px] font-bold text-amber-300">
          ${installedHardware.length} / ${NEXT_GEN_HARDWARE.length} Active
        </span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${NEXT_GEN_HARDWARE.map(hw => {
          const isActive = !!ownedHw[hw.id];
          return `
            <div class="rounded-xl bg-[#0b1220] border ${isActive ? 'border-emerald-500/45' : 'border-slate-800'} p-2.5 space-y-1">
              <div class="flex items-center justify-between text-[11px] font-mono">
                <span>${hw.icon}</span>
                <span class="font-bold ${isActive ? 'text-emerald-400' : 'text-slate-500'}">
                  ${isActive ? 'Online' : 'Standby'}
                </span>
              </div>
              <div class="font-mono text-[12px] font-bold ${isActive ? 'text-slate-100' : 'text-slate-400'} truncate">
                ${hw.codename}
              </div>
              <div class="text-[11px] text-slate-400 truncate">
                ${isActive ? hw.aestheticName : 'Not deployed'}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11.5px] font-mono tabular-nums">
        <div>
          <span class="text-slate-400">Dual-Coin:</span>
          <strong class="${stats.dualMiningUnlocked ? 'text-rose-400' : 'text-slate-400'}">${stats.dualMiningUnlocked ? 'Ready' : 'Off'}</strong>
        </div>
        <div>
          <span class="text-slate-400">Efficiency:</span>
          <strong class="text-emerald-400">${stats.pue} PUE</strong>
        </div>
        <div class="text-right">
          <span class="text-slate-400">Clean:</span>
          <strong class="text-amber-300">+${stats.nextGenCleanKw} kW</strong>
        </div>
      </div>
    </section>
  `;
}
