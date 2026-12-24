import { getHubCharacteristics } from '../../domain/hubs/characteristics';
import { getHubReachProfile, getOpenedRoutesForHub } from '../../domain/hubs/routes';
import { getHubCountry } from '../../domain/logistics/network';
import { LOCATIONS } from '../../data/world';
import { renderJobCard } from '../home/job-card';
import { HUB_JOB_REFRESH_FEE, HUB_JOB_REFRESH_INTERVAL_MS } from '../../domain/freight/engine/generator';

export function renderHubJobsView(S: any, hub: any): string {
  const jobs = S.hubJobs?.[hub.id] || [];
  const nextRefreshAt = S.hubJobsNextRefreshAt?.[hub.id] || (Date.now() + HUB_JOB_REFRESH_INTERVAL_MS);
  const diffSec = Math.max(0, Math.floor((nextRefreshAt - Date.now()) / 1000));
  const refreshEtaStr = `${Math.floor(diffSec / 60)}:${(diffSec % 60).toString().padStart(2, '0')}`;
  const char = getHubCharacteristics(hub.id);
  const reach = getHubReachProfile(S, hub.id);
  const openedRoutes = getOpenedRoutesForHub(S, hub.id);
  const country = getHubCountry(hub, LOCATIONS);
  const cityName = LOCATIONS[hub.city]?.name || hub.city;

  return `
    <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
      <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
        <div class="flex items-start justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0b1220] border border-slate-800 grid place-items-center text-[22px] shrink-0">
              ${hub.icon}
            </div>
            <div class="min-w-0">
              <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">${hub.name} Dispatch Office</h2>
              <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                ${cityName}, ${country} · ${hub.region} · ${char.tierLabel}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-act="view-hub-routes"
              data-id="${hub.id}"
              class="min-h-[40px] px-3.5 rounded-xl bg-amber-400/12 border border-amber-400/35 text-[12px] font-bold text-amber-300 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap"
            >
              Routes (${openedRoutes.length}/${reach.maxOpenRoutes})
            </button>
            <button
              type="button"
              data-act="close-hub-jobs"
              class="min-h-[40px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 text-[12px] font-bold text-slate-200 hover:border-slate-600 cursor-pointer whitespace-nowrap"
            >
              ← Back to Network
            </button>
          </div>
        </div>

        <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
          <div class="pr-3">
            <div class="text-[10.5px] text-slate-400">Available Loads</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">${jobs.length} / 10</div>
          </div>
          <div class="px-3">
            <div class="text-[10.5px] text-slate-400">Opened Routes</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-sky-400">${openedRoutes.length} / ${reach.maxOpenRoutes} (${reach.maxRangeKm.toLocaleString()} km)</div>
          </div>
          <div class="pl-3">
            <div class="text-[10.5px] text-slate-400">Tonnage Capacity</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-emerald-400">${char.dailyTonnageCapacity} T/d</div>
          </div>
        </div>
      </header>

      <div class="flex items-center justify-between gap-3 px-1">
        <div>
          <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">
            Terminal Freight Manifests <span class="font-mono tabular-nums text-slate-400 font-semibold">(${jobs.length})</span>
          </h3>
          <p class="m-0 text-[11px] text-slate-400 mt-0.5">
            Next auto-refresh in <b class="text-amber-300 font-mono tabular-nums" data-job-refresh-eta="${nextRefreshAt}">${refreshEtaStr}</b> · Originating loads queued at this hub
          </p>
        </div>

        <button
          type="button"
          data-act="refresh-hub-jobs"
          data-id="${hub.id}"
          class="min-h-[40px] px-3.5 rounded-xl bg-amber-400/12 border border-amber-400/35 text-[12px] font-bold text-amber-300 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap shrink-0"
        >
          Refresh Board ($${HUB_JOB_REFRESH_FEE})
        </button>
      </div>

      ${jobs.length > 0 ? `
        <div class="space-y-3">
          ${jobs.map((j: any) => renderJobCard(S, j)).join('')}
        </div>
      ` : `
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-8 text-center space-y-3">
          <div class="text-[13px] font-semibold text-slate-300">No hub-originated loads currently posted at this terminal.</div>
          <p class="m-0 text-[11.5px] text-slate-400">Request a fresh batch of local manifests from regional shippers.</p>
          <button
            type="button"
            data-act="refresh-hub-jobs"
            data-id="${hub.id}"
            class="min-h-[42px] px-5 rounded-xl bg-amber-400 text-slate-950 text-[12.5px] font-extrabold hover:bg-amber-300 cursor-pointer"
          >
            Generate Loads ($${HUB_JOB_REFRESH_FEE})
          </button>
        </div>
      `}
    </div>
  `;
}
