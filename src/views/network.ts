import { ic } from '../core/icons';
import { recordTransaction } from '../core/ledger';
import { action, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { REGIONAL_HUBS, REGION_AUTHORITIES, RegionName } from '../domain/logistics/network';
import { signCorporateTender } from '../domain/contracts/tenders';
import { ensureHubFacilities } from '../domain/hubs/hub-facility';
import {
  closeHubRoute,
  ensureHubRoutes,
  getOpenedRoutesForHub,
  openHubRoute,
  promoteHubTier,
  upgradeHubRoute
} from '../domain/hubs/routes';
import { replenishHub } from '../systems/jobs';
import { HUB_JOB_REFRESH_FEE } from '../domain/freight/engine/generator';
import { closeTruckSelector } from './home/truck-selector';

import { renderRegionsTab } from './network/regions';
import { renderHubsTab } from './network/hubs';
import { renderCorridorsTab, CorridorStatusFilter } from './network/corridors';
import { renderTendersTab } from './network/tenders';
import { renderHubJobsView } from './network/hubJobs';
import { renderHubRoutesView } from './network/hubRoutes';

let hubTab: 'regions' | 'hubs' | 'routes' | 'tenders' = 'regions';
let hubFilterRegion: string = 'ALL';
let hubOwnershipFilter: 'all' | 'owned' | 'available' = 'all';
let hubSearchQuery: string = '';
let hubPage: number = 1;
let corridorRegion: string = 'ALL';
let corridorStatus: CorridorStatusFilter = 'all';
let selectedHubForJobs: string | null = null;
let selectedHubForRoutes: string | null = null;
let routeSearchQuery: string = '';
let routeFilter: 'all' | 'reachable' | 'locked' = 'all';
let routePage: number = 1;

action('set-hub-tab', d => {
  hubTab = (d as any).tab || 'regions';
  refresh();
});

action('set-hub-tab-filter', d => {
  hubTab = ((d as any).tab || 'hubs') as any;
  hubFilterRegion = (d as any).region || 'ALL';
  hubPage = 1;
  refresh();
});

action('set-hub-filter', d => {
  hubFilterRegion = (d as any).region || 'ALL';
  hubPage = 1;
  refresh();
});

action('set-hub-ownership', d => {
  hubOwnershipFilter = ((d as any).ownership || 'all') as 'all' | 'owned' | 'available';
  hubPage = 1;
  refresh();
});

action('set-hub-page', d => {
  const nextPage = Number((d as any).page);
  if (Number.isFinite(nextPage) && nextPage >= 1) {
    hubPage = Math.floor(nextPage);
    refresh();
  }
});

action('reset-hub-filters', () => {
  hubFilterRegion = 'ALL';
  hubOwnershipFilter = 'all';
  hubSearchQuery = '';
  hubPage = 1;
  refresh();
});

action('set-hub-search', d => {
  if ((d as any).value === undefined) return;
  hubSearchQuery = String((d as any).value || '');
  hubPage = 1;
  refresh();
  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const el = document.getElementById('network-hub-search') as HTMLInputElement | null;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  }
});

action('set-corridor-region', d => {
  corridorRegion = (d as any).region || 'ALL';
  refresh();
});

action('set-corridor-status', d => {
  corridorStatus = ((d as any).status || 'all') as CorridorStatusFilter;
  refresh();
});

action('view-hub-jobs', d => {
  selectedHubForJobs = (d as any).id || null;
  selectedHubForRoutes = null;
  refresh();
});

action('close-hub-jobs', () => {
  selectedHubForJobs = null;
  refresh();
});

action('view-hub-routes', d => {
  selectedHubForRoutes = (d as any).id || null;
  selectedHubForJobs = null;
  routePage = 1;
  refresh();
});

action('close-hub-routes', () => {
  selectedHubForRoutes = null;
  refresh();
});

action('open-hub-route-manager', d => {
  const hubId = (d as any).hubId || null;
  closeTruckSelector();
  set(S => {
    S.tab = 'network';
  });
  hubTab = 'hubs';
  selectedHubForJobs = null;
  selectedHubForRoutes = hubId;
  routePage = 1;
  refresh();
});

action('set-route-filter', d => {
  routeFilter = ((d as any).filter || 'all') as 'all' | 'reachable' | 'locked';
  routePage = 1;
  refresh();
});

action('set-route-page', d => {
  const nextPage = Number((d as any).page);
  if (Number.isFinite(nextPage) && nextPage >= 1) {
    routePage = Math.floor(nextPage);
    refresh();
  }
});

action('reset-route-filters', () => {
  routeSearchQuery = '';
  routeFilter = 'all';
  routePage = 1;
  refresh();
});

action('set-route-search', d => {
  if ((d as any).value === undefined) return;
  routeSearchQuery = String((d as any).value || '');
  routePage = 1;
  refresh();
  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const el = document.getElementById('network-route-search') as HTMLInputElement | null;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  }
});

action('open-hub-route', d => {
  const hubId = (d as any).hubId;
  const destCity = (d as any).dest;
  if (!hubId || !destCity) return;
  set(S => {
    const res = openHubRoute(S, hubId, destCity);
    if (res.success) {
      replenishHub(S, hubId, 2);
      toast(res.message, 'success');
    } else {
      toast(res.message, 'err');
    }
  });
});

action('upgrade-hub-route', d => {
  const hubId = (d as any).hubId;
  const destCity = (d as any).dest;
  if (!hubId || !destCity) return;
  set(S => {
    const res = upgradeHubRoute(S, hubId, destCity);
    toast(res.message, res.success ? 'success' : 'err');
  });
});

action('quick-upgrade-route', d => {
  const hubId = (d as any).hubId;
  const destCity = (d as any).dest;
  if (!hubId || !destCity) return;
  set(S => {
    const res = upgradeHubRoute(S, hubId, destCity);
    toast(res.message, res.success ? 'success' : 'err');
  });
});

action('close-hub-route', d => {
  const hubId = (d as any).hubId;
  const destCity = (d as any).dest;
  if (!hubId || !destCity) return;
  set(S => {
    const res = closeHubRoute(S, hubId, destCity);
    toast(res.message, res.success ? 'success' : 'err');
  });
});

action('promote-hub-tier', d => {
  const hubId = (d as any).hubId;
  if (!hubId) return;
  set(S => {
    const res = promoteHubTier(S, hubId);
    toast(res.message, res.success ? 'success' : 'err');
  });
});

action('refresh-hub-jobs', d => {
  const hubId = (d as any).id;
  set(S => {
    const cost = HUB_JOB_REFRESH_FEE;
    if (S.money < cost) return toast(`Insufficient funds to refresh hub board. Need $${cost}`, 'err');
    S.money -= cost;
    if (!S.hubJobs) S.hubJobs = {};
    S.hubJobs[hubId] = [];
    replenishHub(S, hubId, 6, true);
    toast(`Hub freight board refreshed ($${cost} fee paid)!`, 'success');
  });
});

action('unlock-region', d => {
  const region = (d as any).region as RegionName;
  const auth = REGION_AUTHORITIES[region];
  if (!auth) return;
  set(S => {
    if (!S.unlockedRegions) S.unlockedRegions = ['Africa'];
    if (S.unlockedRegions.includes(region)) return toast(`${auth.name} already active!`, 'info');
    if (S.money < auth.cost) return toast(`Insufficient capital ($${auth.cost.toLocaleString()}) for ${auth.name}`, 'err');

    recordTransaction(S, 'expense_unlock', -auth.cost, `Operating Authority: ${auth.name} (${region})`);
    S.unlockedRegions.push(region);

    const primaryHub = REGIONAL_HUBS.find(h => h.region === region);
    if (primaryHub) {
      if (!S.depots) S.depots = [];
      if (!S.depots.includes(primaryHub.id)) S.depots.push(primaryHub.id);
    }
    ensureHubFacilities(S);
    ensureHubRoutes(S);

    toast(`Operating Authority Granted! ${auth.name} (${auth.code}) active. Regional freight & terminal unlocked!`, 'success');
  });
});

action('buy-regional-hub', d => {
  const hubId = (d as any).id;
  const hub = REGIONAL_HUBS.find(h => h.id === hubId);
  if (!hub) return;
  set(S => {
    if (!S.unlockedRegions) S.unlockedRegions = ['Africa'];
    if (!S.unlockedRegions.includes(hub.region)) {
      return toast(`Region Locked: Must obtain ${REGION_AUTHORITIES[hub.region].name} before purchasing hubs in ${hub.region}`, 'err');
    }
    if (S.money < hub.cost) return toast(`Insufficient capital ($${hub.cost.toLocaleString()}) to acquire ${hub.name}`, 'err');
    recordTransaction(S, 'expense_unlock', -hub.cost, `Terminal Acquisition: ${hub.name} (${hub.city})`);
    if (!S.depots) S.depots = [];
    if (!S.depots.includes(hubId)) S.depots.push(hubId);
    ensureHubFacilities(S);
    ensureHubRoutes(S);
    replenishHub(S, hubId, 4);
    toast(`${hub.name} acquired! Regional berths (+${hub.berths}) & 2 starter routes active in ${hub.city}.`, 'success');
  });
});

action('sign-tender', d => {
  const tenderId = (d as any).id;
  set(S => {
    const success = signCorporateTender(S, tenderId);
    if (!success) {
      toast('Cannot execute tender: verify minimum fleet size, driver certifications, or carrier rating.', 'err');
    } else {
      const tnd = S.corporateTenders?.find((t: any) => t.id === tenderId);
      toast(`Enterprise Agreement Executed: ${tnd?.client || 'Client'}! Linehaul consignments active on freight board.`, 'success');
    }
  });
});

action('cancel-tender', d => {
  const tenderId = (d as any).id;
  set(S => {
    if (!S.corporateTenders) return;
    S.corporateTenders = S.corporateTenders.filter((t: any) => t.id !== tenderId);
    toast('Tender contract terminated.', 'info');
  });
});

export default {
  id: 'network',
  icon: 'route',
  label: 'Network & Hubs',
  hidden: true,
  render: (S: any) => {
    if (selectedHubForRoutes) {
      const hub = REGIONAL_HUBS.find(h => h.id === selectedHubForRoutes);
      if (hub && (S.depots || []).includes(hub.id)) {
        return renderHubRoutesView(S, hub, {
          searchQuery: routeSearchQuery,
          filter: routeFilter,
          page: routePage
        });
      }
      selectedHubForRoutes = null;
    }

    if (selectedHubForJobs) {
      const hub = REGIONAL_HUBS.find(h => h.id === selectedHubForJobs);
      if (hub) {
        return renderHubJobsView(S, hub);
      }
      selectedHubForJobs = null;
    }

    const unlockedCount = (S.unlockedRegions || ['Africa']).length;
    const ownedHubsCount = (S.depots || []).length;
    const totalOpenedRoutes = (S.depots || []).reduce(
      (sum: number, id: string) => sum + getOpenedRoutesForHub(S, id).length,
      0
    );
    const activeTendersCount = (S.corporateTenders || []).length;

    const tabs: { id: 'regions' | 'hubs' | 'routes' | 'tenders'; label: string }[] = [
      { id: 'regions', label: `Regions (${unlockedCount}/4)` },
      { id: 'hubs', label: `Hubs (${ownedHubsCount})` },
      { id: 'routes', label: `Routes (${totalOpenedRoutes})` },
      { id: 'tenders', label: `Tenders (${activeTendersCount})` }
    ];

    return `
      <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
        <!-- Global Network Executive Header -->
        <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0 text-[20px]">
                ${ic('globe')}
              </div>
              <div class="min-w-0">
                <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">Global Network &amp; Regional Hubs</h2>
                <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  Operating authorities, regional depots, corridors &amp; shipper tenders
                </div>
              </div>
            </div>

            <button
              type="button"
              data-act="tab"
              data-id="company"
              class="min-h-[40px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 text-[12px] font-bold text-slate-200 hover:border-slate-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              ← Carrier HQ
            </button>
          </div>

          <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
            <div class="pr-3">
              <div class="text-[10.5px] text-slate-400">Operating Regions</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">${unlockedCount} / 4</div>
            </div>
            <div class="px-3">
              <div class="text-[10.5px] text-slate-400">Owned Terminals</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-emerald-400">${ownedHubsCount}</div>
            </div>
            <div class="pl-3">
              <div class="text-[10.5px] text-slate-400">Active Tenders</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-amber-300">${activeTendersCount}</div>
            </div>
          </div>
        </header>

        <!-- Primary Segmented Subpage Switcher -->
        <nav class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800">
          ${tabs.map(t => `
            <button
              type="button"
              data-act="set-hub-tab"
              data-tab="${t.id}"
              class="min-h-[42px] px-2 rounded-lg text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap truncate ${hubTab === t.id ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'}"
            >
              ${t.label}
            </button>
          `).join('')}
        </nav>

        <main class="space-y-3">
          ${hubTab === 'regions' ? renderRegionsTab(S) : ''}
          ${hubTab === 'hubs' ? renderHubsTab(S, {
            filterRegion: hubFilterRegion,
            ownershipFilter: hubOwnershipFilter,
            searchQuery: hubSearchQuery,
            page: hubPage
          }) : ''}
          ${hubTab === 'routes' ? renderCorridorsTab(S, corridorRegion, corridorStatus) : ''}
          ${hubTab === 'tenders' ? renderTendersTab(S) : ''}
        </main>
      </div>
    `;
  }
};
