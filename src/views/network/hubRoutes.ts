import { fmtCompact } from '../../core/ui';
import { LOCATIONS } from '../../data/world';
import { getHubCountry } from '../../domain/logistics/network';
import {
  getHubReachProfile,
  getOpenedRoutesForHub,
  getRouteAvailability,
  getRouteEffectiveSpecs,
  getRouteUpgradeCost,
  listRouteCandidatesForHub,
  RouteCandidateEval
} from '../../domain/hubs/routes';
import { CustomsEngine } from '../../domain/dispatch/customs';
import { distKm } from '../../systems/calc';

const ROUTES_PER_PAGE = 10;

function escapeHtmlAttr(val: string): string {
  return String(val || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface HubRoutesViewParams {
  searchQuery: string;
  filter: 'all' | 'reachable' | 'locked';
  page: number;
}

export function renderHubRoutesView(S: any, hub: any, params: HubRoutesViewParams): string {
  const reach = getHubReachProfile(S, hub.id);
  const openedRoutes = getOpenedRoutesForHub(S, hub.id);
  const originName = LOCATIONS[hub.city]?.name || hub.city;
  const originCountry = getHubCountry(hub, LOCATIONS);

  const candidates = listRouteCandidatesForHub(S, hub.id).filter(c => !c.alreadyOpened);
  const reachableCount = candidates.filter(c => c.canOpen).length;
  const lockedCount = candidates.filter(c => !c.canOpen).length;

  const q = params.searchQuery.trim().toLowerCase();
  const filteredCandidates = candidates.filter(c => {
    if (params.filter === 'reachable' && !c.canOpen) return false;
    if (params.filter === 'locked' && c.canOpen) return false;
    if (q) {
      return (
        c.destName.toLowerCase().includes(q) ||
        c.destCity.toLowerCase().includes(q) ||
        c.destCountry.toLowerCase().includes(q) ||
        c.destRegion.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalMatches = filteredCandidates.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / ROUTES_PER_PAGE));
  const safePage = Math.min(Math.max(1, params.page), totalPages);
  const startIdx = (safePage - 1) * ROUTES_PER_PAGE;
  const pageCandidates = filteredCandidates.slice(startIdx, startIdx + ROUTES_PER_PAGE);

  const openedMetaList = openedRoutes.map(r => {
    const avail = getRouteAvailability(S, r.originCity, r.destCity, 1);
    const spec = getRouteEffectiveSpecs(S, r);
    const upgradeCost = getRouteUpgradeCost(S, r);
    const borderInfo = CustomsEngine.inspectRoute(S, r.originCity, r.destCity);
    const destLoc = LOCATIONS[r.destCity];
    const distanceKm = Math.max(50, Math.round(distKm(r.originCity, r.destCity)));
    return { route: r, avail, spec, upgradeCost, borderInfo, destLoc, distanceKm };
  });

  const activeTodayCount = openedMetaList.filter(x => !x.avail.paused).length;
  const tierAccessSummary =
    reach.tier === 1
      ? 'Tiers 1–3 (All Trunks)'
      : reach.tier === 2
        ? 'Tiers 2–3 + Reg. Tier 1'
        : 'Tiers 2–3 Only';

  return `
    <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
      <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
        <div class="flex items-start justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0b1220] border border-slate-800 grid place-items-center text-[22px] shrink-0">
              ${hub.icon}
            </div>
            <div class="min-w-0">
              <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">${hub.name} Route Concessions</h2>
              <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                ${originName}, ${originCountry} · ${reach.tierLabel} · Facility Lv.${reach.facilityLevel}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-act="view-hub-jobs"
              data-id="${hub.id}"
              class="min-h-[40px] px-3.5 rounded-xl bg-amber-400/12 border border-amber-400/35 text-[12px] font-bold text-amber-300 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap"
            >
              Hub Dispatch Board
            </button>
            <button
              type="button"
              data-act="close-hub-routes"
              class="min-h-[40px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 text-[12px] font-bold text-slate-200 hover:border-slate-600 cursor-pointer whitespace-nowrap"
            >
              ← Back to Network
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 pt-3 border-t border-slate-800/90 gap-y-2">
          <div class="pr-3">
            <div class="text-[10.5px] text-slate-400">Max Route Range</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-sky-400">${reach.maxRangeKm.toLocaleString()} km</div>
          </div>
          <div class="sm:px-3">
            <div class="text-[10.5px] text-slate-400">Opened Routes</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-amber-300">${openedRoutes.length} / ${reach.maxOpenRoutes}</div>
          </div>
          <div class="sm:px-3">
            <div class="text-[10.5px] text-slate-400">Terminal Access</div>
            <div class="mt-0.5 text-[13px] font-bold text-slate-100">${tierAccessSummary}</div>
          </div>
          <div class="sm:pl-3">
            <div class="text-[10.5px] text-slate-400">Active Today</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-emerald-400">${activeTodayCount} / ${openedRoutes.length}</div>
          </div>
        </div>
      </header>

      <!-- Opened Routes Section -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div>
            <h3 class="m-0 text-[14px] font-extrabold text-slate-100">
              Opened Trade Routes <span class="font-mono tabular-nums text-slate-400">(${openedRoutes.length}/${reach.maxOpenRoutes})</span>
            </h3>
            <p class="m-0 mt-0.5 text-[11.5px] text-slate-400">
              Standard dispatches consume daily route demand. Tenders, auctions &amp; relocations are exempt.
            </p>
          </div>
        </div>

        ${openedMetaList.length === 0 ? `
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-5 text-center text-[12.5px] text-slate-400">
            No routes opened from this terminal yet. Select a reachable destination below to open a concession.
          </div>
        ` : `
          <div class="space-y-2.5">
            ${openedMetaList.map(({ route, avail, spec, upgradeCost, borderInfo, destLoc, distanceKm }) => {
              const destName = destLoc?.name || route.destCity;
              const destCountry = destLoc?.country || 'International';
              const canAffordUpg = (S.money || 0) >= upgradeCost;
              const borderTone = avail.paused ? 'border-rose-500/40' : 'border-slate-800';

              return `
                <article class="rounded-xl bg-[#0b1220] border ${borderTone} p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="min-w-0 space-y-1">
                    <div class="text-[13.5px] font-extrabold text-slate-100 truncate">
                      ${originName} → ${destName}
                    </div>
                    <div class="text-[11.5px] text-slate-400 font-mono tabular-nums">
                      ${destCountry} · ${distanceKm.toLocaleString()} km · ${spec.label} · ${spec.rateMultiplier.toFixed(2)}× Rate${spec.isInterHub ? ' · Inter-Hub (+1 slot)' : ''}${borderInfo.isCrossBorder ? (borderInfo.cleared ? ' · Customs OK' : ' · Border Pass Req') : ''}
                    </div>
                    <div class="text-[11.5px] font-mono tabular-nums">
                      ${avail.paused ? `
                        <span class="text-rose-400 font-bold">Route Daily Demand Exhausted (${avail.jobsUsed}/${avail.dailyLoads} loads) — Resets Day ${avail.resetDay}</span>
                      ` : `
                        <span class="text-emerald-400 font-bold">Active</span>
                        <span class="text-slate-300"> · ${avail.remainingLoads}/${avail.dailyLoads} loads left today · ${avail.tonnageUsed}/${avail.dailyTonnage} t</span>
                      `}
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    ${route.level < 5 ? `
                      <button
                        type="button"
                        data-act="upgrade-hub-route"
                        data-hub-id="${hub.id}"
                        data-dest="${route.destCity}"
                        ${!canAffordUpg ? 'disabled' : ''}
                        class="min-h-[42px] px-3.5 rounded-xl bg-amber-400 text-slate-950 text-[12px] font-extrabold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        Upgrade Lv.${route.level + 1} (${fmtCompact(upgradeCost)})
                      </button>
                    ` : `
                      <span class="text-[12px] font-mono font-bold text-emerald-400 whitespace-nowrap">Max Level 5</span>
                    `}
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- Candidate Terminals Directory -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="space-y-1">
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Open New Route Concessions</h3>
          <p class="m-0 text-[11.5px] text-slate-400">
            ${reach.tier === 3
              ? 'Tier 3 Feeder Depots reach up to 700 km (+150 km/lvl) to Tier 2 &amp; Tier 3 cities. Acquire a Tier 1/2 Hub for flagship gateways.'
              : reach.tier === 2
                ? 'Tier 2 Regional Terminals reach up to 1,500 km (+200 km/lvl) across Tiers 2–3 and same-region Tier 1 gateways.'
                : 'Tier 1 Global Mega-Hubs unlock unrestricted road &amp; ferry trunk corridors up to 2,800 km across unlocked regions.'}
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div class="sm:col-span-7">
            <input
              id="network-route-search"
              type="text"
              value="${escapeHtmlAttr(params.searchQuery)}"
              data-act="set-route-search"
              placeholder="Search destination city, country, or region..."
              class="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-800 text-[12.5px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div class="sm:col-span-5 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0b1220] border border-slate-800">
            ${([
              { id: 'all', label: `All (${candidates.length})` },
              { id: 'reachable', label: `Open (${reachableCount})` },
              { id: 'locked', label: `Locked (${lockedCount})` }
            ] as const).map(opt => `
              <button
                type="button"
                data-act="set-route-filter"
                data-filter="${opt.id}"
                class="min-h-[34px] px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap truncate ${params.filter === opt.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
              >
                ${opt.label}
              </button>
            `).join('')}
          </div>
        </div>

        ${pageCandidates.length === 0 ? `
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-6 text-center space-y-2.5">
            <div class="text-[13px] font-semibold text-slate-300">No destination terminals match your current route filter.</div>
            <button
              type="button"
              data-act="reset-route-filters"
              class="min-h-[40px] px-4 rounded-xl bg-slate-800 text-slate-200 text-[12px] font-bold cursor-pointer hover:bg-slate-700"
            >
              Reset Route Filters
            </button>
          </div>
        ` : `
          <div class="space-y-2">
            ${pageCandidates.map((cand: RouteCandidateEval) => {
              const canAfford = (S.money || 0) >= cand.concessionCost;
              const tierTone = cand.destTier === 1 ? 'text-amber-300' : cand.destTier === 2 ? 'text-sky-400' : 'text-slate-400';

              return `
                <article class="rounded-xl bg-[#0b1220] border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="min-w-0 space-y-1">
                    <div class="text-[13.5px] font-extrabold text-slate-100 truncate">
                      ${originName} → ${cand.destName}
                    </div>
                    <div class="text-[11.5px] font-mono tabular-nums text-slate-400">
                      ${cand.destCountry} · <span class="${tierTone} font-semibold">Tier ${cand.destTier}</span> · ${cand.distanceKm.toLocaleString()} km${cand.isInterHub ? ' · Inter-Hub (+1 slot)' : ''}${cand.isCrossBorder ? ' · Border Pass' : ''}${cand.ferryCrossingName ? ` · ${cand.ferryCrossingName}` : ''}
                    </div>
                    ${cand.canOpen ? `
                      <div class="text-[11.5px] text-emerald-400 font-mono tabular-nums">
                        Level 1 Capacity: ${cand.isInterHub ? 3 : 2} loads/day · ${cand.isInterHub ? 120 : 80} t/day
                      </div>
                    ` : `
                      <div class="text-[11.5px] font-semibold ${!cand.tierAllowed || !cand.regionUnlocked ? 'text-rose-400' : 'text-amber-300'}">
                        ${cand.lockReason}
                      </div>
                    `}
                  </div>

                  <div class="flex items-center gap-3 shrink-0">
                    ${cand.canOpen ? `
                      <div class="text-right">
                        <div class="text-[10px] text-slate-400">Concession</div>
                        <div class="font-mono tabular-nums text-[13px] font-extrabold ${canAfford ? 'text-slate-100' : 'text-rose-400'}">
                          ${fmtCompact(cand.concessionCost)}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-act="open-hub-route"
                        data-hub-id="${hub.id}"
                        data-dest="${cand.destCity}"
                        ${!canAfford ? 'disabled' : ''}
                        class="min-h-[42px] px-4 rounded-xl bg-amber-400 text-slate-950 text-[12px] font-extrabold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        Open Route
                      </button>
                    ` : `
                      <span class="text-[11.5px] font-mono font-bold text-slate-500 whitespace-nowrap">Locked</span>
                    `}
                  </div>
                </article>
              `;
            }).join('')}
          </div>

          ${totalPages > 1 ? `
            <div class="pt-2 flex items-center justify-between gap-3 flex-wrap text-[12px] text-slate-400">
              <div class="font-mono tabular-nums">
                Showing ${startIdx + 1}–${Math.min(startIdx + ROUTES_PER_PAGE, totalMatches)} of ${totalMatches} destinations
              </div>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  data-act="set-route-page"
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
                  data-act="set-route-page"
                  data-page="${safePage + 1}"
                  ${safePage >= totalPages ? 'disabled' : ''}
                  class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] font-semibold text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:border-slate-700"
                >
                  Next
                </button>
              </div>
            </div>
          ` : ''}
        `}
      </section>
    </div>
  `;
}
