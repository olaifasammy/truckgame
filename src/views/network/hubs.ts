import { fmtCompact } from '../../core/ui';
import { REGIONAL_HUBS, RegionName, getHubCountry, isRegionUnlocked } from '../../domain/logistics/network';
import { getHubCharacteristics } from '../../domain/hubs/characteristics';
import { getHubReachProfile, getOpenedRoutesForHub } from '../../domain/hubs/routes';
import { LOCATIONS } from '../../data/world';

const HUBS_PER_PAGE = 8;

function escapeHtmlAttr(val: string): string {
  return String(val || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface HubViewParams {
  filterRegion: string;
  ownershipFilter: 'all' | 'owned' | 'available';
  searchQuery: string;
  page: number;
}

export function renderHubsTab(S: any, params: HubViewParams): string {
  const unlockedRegions = (
    Array.isArray(S.unlockedRegions) && S.unlockedRegions.length > 0 ? S.unlockedRegions : ['Africa']
  ) as RegionName[];
  const depots: string[] = Array.isArray(S.depots) ? S.depots : [];

  const activeRegion =
    params.filterRegion !== 'ALL' && !unlockedRegions.includes(params.filterRegion as RegionName)
      ? 'ALL'
      : params.filterRegion;

  const q = params.searchQuery.trim().toLowerCase();

  const regionFilteredHubs = REGIONAL_HUBS.filter(hub => {
    if (!isRegionUnlocked(S, hub.region)) return false;
    if (activeRegion !== 'ALL' && hub.region !== activeRegion) return false;
    return true;
  });

  const ownedInScope = regionFilteredHubs.filter(h => depots.includes(h.id)).length;
  const availableInScope = regionFilteredHubs.length - ownedInScope;

  const filteredHubs = regionFilteredHubs.filter(hub => {
    const isOwned = depots.includes(hub.id);
    if (params.ownershipFilter === 'owned' && !isOwned) return false;
    if (params.ownershipFilter === 'available' && isOwned) return false;
    if (q) {
      const country = getHubCountry(hub, LOCATIONS);
      const cityName = LOCATIONS[hub.city]?.name || hub.city;
      return (
        hub.name.toLowerCase().includes(q) ||
        hub.city.toLowerCase().includes(q) ||
        cityName.toLowerCase().includes(q) ||
        country.toLowerCase().includes(q) ||
        hub.desc.toLowerCase().includes(q) ||
        hub.region.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Sort owned hubs first when viewing 'all' so operational bases stay at hand
  const sortedHubs = [...filteredHubs].sort((a, b) => {
    const aOwned = depots.includes(a.id) ? 0 : 1;
    const bOwned = depots.includes(b.id) ? 0 : 1;
    if (aOwned !== bOwned) return aOwned - bOwned;
    return a.cost - b.cost;
  });

  const totalMatches = sortedHubs.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / HUBS_PER_PAGE));
  const safePage = Math.min(Math.max(1, params.page), totalPages);
  const startIdx = (safePage - 1) * HUBS_PER_PAGE;
  const pageHubs = sortedHubs.slice(startIdx, startIdx + HUBS_PER_PAGE);

  return `
    <div class="space-y-3">
      <!-- Filter & Search Controls -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div class="sm:col-span-7">
            <input
              id="network-hub-search"
              type="text"
              value="${escapeHtmlAttr(params.searchQuery)}"
              data-act="set-hub-search"
              placeholder="Search hub name, city, country, or region..."
              class="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-800 text-[12.5px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div class="sm:col-span-5 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0b1220] border border-slate-800">
            ${([
              { id: 'all', label: `All (${regionFilteredHubs.length})` },
              { id: 'owned', label: `Owned (${ownedInScope})` },
              { id: 'available', label: `Open (${availableInScope})` }
            ] as const).map(opt => `
              <button
                type="button"
                data-act="set-hub-ownership"
                data-ownership="${opt.id}"
                class="min-h-[34px] px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap truncate ${params.ownershipFilter === opt.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
              >
                ${opt.label}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          ${(['ALL', ...unlockedRegions] as const).map(r => {
            const count = r === 'ALL'
              ? REGIONAL_HUBS.filter(h => isRegionUnlocked(S, h.region)).length
              : REGIONAL_HUBS.filter(h => h.region === r).length;
            return `
              <button
                type="button"
                data-act="set-hub-filter"
                data-region="${r}"
                class="min-h-[38px] px-3 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-all shrink-0 ${activeRegion === r ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
              >
                ${r === 'ALL' ? 'All Unlocked' : r} <span class="font-mono tabular-nums opacity-75">(${count})</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Hub Grid -->
      ${pageHubs.length === 0 ? `
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-8 text-center space-y-2.5">
          <div class="text-[13px] font-semibold text-slate-300">No regional terminals match your current filter.</div>
          <button
            type="button"
            data-act="reset-hub-filters"
            class="min-h-[40px] px-4 rounded-xl bg-slate-800 text-slate-200 text-[12px] font-bold cursor-pointer hover:bg-slate-700"
          >
            Reset Filters
          </button>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${pageHubs.map(hub => {
            const isOwned = depots.includes(hub.id);
            const char = getHubCharacteristics(hub.id);
            const country = getHubCountry(hub, LOCATIONS);
            const cityName = LOCATIONS[hub.city]?.name || hub.city;
            const canAfford = (S.money || 0) >= hub.cost;
            const tierTone = char.tier === 1 ? 'text-amber-300' : char.tier === 2 ? 'text-sky-400' : 'text-slate-400';

            const reach = getHubReachProfile(S, hub.id);
            const openedRoutes = isOwned ? getOpenedRoutesForHub(S, hub.id) : [];

            return `
              <article class="rounded-2xl bg-[#11192b] border ${isOwned ? 'border-emerald-500/35' : 'border-slate-800'} p-4 flex flex-col justify-between gap-3.5">
                <div class="space-y-3">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-start gap-3 min-w-0">
                      <div class="w-10 h-10 rounded-xl bg-[#0b1220] border border-slate-800 grid place-items-center text-[20px] shrink-0">
                        ${hub.icon}
                      </div>
                      <div class="min-w-0">
                        <div class="text-[11px] font-mono ${tierTone} font-semibold truncate">
                          ${char.tierLabel} · ${cityName}, ${country} · ${hub.region}
                        </div>
                        <h4 class="m-0 mt-0.5 text-[14px] font-extrabold text-slate-100 leading-snug">
                          ${hub.name}
                        </h4>
                      </div>
                    </div>

                    ${isOwned ? `
                      <span class="text-[11.5px] font-bold text-emerald-400 shrink-0">Operational</span>
                    ` : ''}
                  </div>

                  <p class="m-0 text-[12px] text-slate-400 leading-relaxed">
                    ${hub.desc}
                  </p>

                  <!-- Capacity Strip -->
                  <div class="grid grid-cols-2 gap-2 rounded-xl bg-[#0b1220] border border-slate-800 p-3 text-[11.5px]">
                    <div>
                      <div class="text-[10.5px] text-slate-400">Max Reach &amp; Access</div>
                      <div class="mt-0.5 font-mono tabular-nums font-bold text-sky-400">${reach.maxRangeKm.toLocaleString()} km · T${reach.tier === 1 ? '1–3' : reach.tier === 2 ? '2–3+T1' : '2–3'}</div>
                    </div>
                    <div>
                      <div class="text-[10.5px] text-slate-400">${isOwned ? 'Opened Routes' : 'Route Slot Cap'}</div>
                      <div class="mt-0.5 font-mono tabular-nums font-bold text-amber-300">${isOwned ? `${openedRoutes.length} / ${reach.maxOpenRoutes} Routes` : `${reach.maxOpenRoutes} Routes`}</div>
                    </div>
                    <div>
                      <div class="text-[10.5px] text-slate-400">Payload Capacity</div>
                      <div class="mt-0.5 font-mono tabular-nums font-bold text-emerald-400">${char.dailyTonnageCapacity} T/day</div>
                    </div>
                    <div>
                      <div class="text-[10.5px] text-slate-400">Berths &amp; Fuel</div>
                      <div class="mt-0.5 font-mono tabular-nums font-bold text-slate-100">${char.baseBerths}B · ${Math.round(char.baseFuelTankLiters / 1000)}kL</div>
                    </div>
                  </div>

                  <!-- Cargo Specialties -->
                  <div class="text-[11.5px] text-slate-400 leading-relaxed">
                    <span class="text-slate-500 font-semibold">Specialties:</span>
                    ${char.specialties.map(spec => `
                      <span class="text-slate-200 font-medium">${spec.name}</span> <span class="font-mono tabular-nums text-emerald-400 font-semibold">(+${spec.rateBonusPct}%)</span>
                    `).join(' · ')}
                  </div>
                </div>

                <div class="pt-3 border-t border-slate-800 flex items-center justify-between gap-2.5">
                  ${isOwned ? `
                    <button
                      type="button"
                      data-act="view-hub-routes"
                      data-id="${hub.id}"
                      class="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0b1220] border border-slate-700 text-slate-100 text-[12px] font-bold hover:border-amber-400/60 cursor-pointer whitespace-nowrap"
                    >
                      Routes (${openedRoutes.length}/${reach.maxOpenRoutes})
                    </button>
                    <button
                      type="button"
                      data-act="view-hub-jobs"
                      data-id="${hub.id}"
                      class="flex-1 min-h-[42px] px-3 rounded-xl bg-amber-400 text-slate-950 text-[12px] font-extrabold hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      Hub Jobs
                    </button>
                  ` : `
                    <div>
                      <div class="text-[10.5px] text-slate-400">Acquisition Cost</div>
                      <div class="font-mono tabular-nums text-[14px] font-extrabold ${canAfford ? 'text-slate-100' : 'text-rose-400'}">
                        ${fmtCompact(hub.cost)}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-act="buy-regional-hub"
                      data-id="${hub.id}"
                      ${!canAfford ? 'disabled' : ''}
                      class="min-h-[42px] px-4 rounded-xl bg-amber-400 text-slate-950 text-[12.5px] font-extrabold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      Acquire Terminal
                    </button>
                  `}
                </div>
              </article>
            `;
          }).join('')}
        </div>

        <!-- Pagination Footer -->
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-[12px] text-slate-400">
          <div class="font-mono tabular-nums">
            Showing ${startIdx + 1}–${Math.min(startIdx + HUBS_PER_PAGE, totalMatches)} of ${totalMatches} terminals
          </div>

          ${totalPages > 1 ? `
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                data-act="set-hub-page"
                data-page="${safePage - 1}"
                ${safePage <= 1 ? 'disabled' : ''}
                class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] font-semibold text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:border-slate-700"
              >
                Prev
              </button>
              <span class="px-2 font-mono tabular-nums text-[12px] text-slate-300">
                ${safePage} / ${totalPages}
              </span>
              <button
                type="button"
                data-act="set-hub-page"
                data-page="${safePage + 1}"
                ${safePage >= totalPages ? 'disabled' : ''}
                class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] font-semibold text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:border-slate-700"
              >
                Next
              </button>
            </div>
          ` : ''}
        </div>
      `}
    </div>
  `;
}
