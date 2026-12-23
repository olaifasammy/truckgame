import { ic } from '../../core/icons';
import { fmtCompact } from '../../core/ui';
import { Region, Driver } from '../../domain/drivers/drivers.types';
import { GameState } from '../../types/state';
import { activeTab, selectedRegion, expandedDriverId, transferModalDriverId, recordModalDriverId, currentPage, DRIVERS_PER_PAGE, searchQuery } from './actions';
import { renderEmployedCard } from './employedCard';
import { renderPoolCard } from './poolCard';
import { renderTransferModal } from './transferModal';
import { renderDriverRecordModal } from './recordModal';
import { scoreDriverMatch } from './helpers';
import './actions'; // register actions

export default {
  id: 'drivers',
  icon: 'user',
  label: 'Drivers',
  hidden: true,
  render(S: GameState) {
    const employed: Driver[] = S.drivers || [];
    const pool: Driver[] = (S as any).pool || [];

    const query = searchQuery.toLowerCase().trim();
    const filterAndRank = (arr: Driver[]) => {
      const regionFiltered = arr.filter(d => selectedRegion === 'All' || (d.region || 'Africa') === selectedRegion);
      if (!query) return regionFiltered;
      return regionFiltered
        .map(d => ({ d, score: scoreDriverMatch(d, query) }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(item => item.d);
    };

    const filteredEmployed = filterAndRank(employed);
    const filteredPool = filterAndRank(pool);

    const list = activeTab === 'employed' ? filteredEmployed : filteredPool;
    let page = currentPage;
    const totalPages = Math.ceil(list.length / DRIVERS_PER_PAGE) || 1;
    if (page > totalPages) page = totalPages;
    const paginatedList = list.slice((page - 1) * DRIVERS_PER_PAGE, page * DRIVERS_PER_PAGE);

    const regions: (Region | 'All')[] = ['All', 'America', 'Europe', 'Africa', 'Asia'];
    const transferDriverObj = employed.find((d: any) => d.id === transferModalDriverId);
    const recordDriverObj = employed.find((d: any) => d.id === recordModalDriverId);

    const now = Date.now();
    const refreshTarget = (S as any).driverPoolNextRefreshAt || (now + 10 * 60 * 1000);
    const diffSec = Math.max(0, Math.floor((refreshTarget - now) / 1000));
    const countdownStr = `${Math.floor(diffSec / 60).toString().padStart(2, '0')}:${(diffSec % 60).toString().padStart(2, '0')}`;

    const fleet = S.fleet || [];
    const activeOnRoad = employed.filter(d => {
      const trk = fleet.find((t: any) => t.driverId === d.id || t.id === d.assignedTruckId);
      return trk?.status === 'busy' || trk?.status === 'delivering';
    }).length;
    const dailyPayroll = employed.reduce((sum, d) => sum + (d.salary || 200), 0);

    return `
      <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
        <!-- Workforce Operations Header -->
        <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0 text-[20px]">
                ${ic('user')}
              </div>
              <div class="min-w-0">
                <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">Global Driver Workforce</h2>
                <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  CDL qualifications, HOS wellness &amp; regional dispatch
                </div>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
            <div class="pr-3">
              <div class="text-[10.5px] text-slate-400">Employed</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">${employed.length}</div>
            </div>
            <div class="px-3">
              <div class="text-[10.5px] text-slate-400">On Road</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-emerald-400">${activeOnRoad}</div>
            </div>
            <div class="pl-3">
              <div class="text-[10.5px] text-slate-400">Daily Payroll</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-amber-300">${fmtCompact(dailyPayroll)}</div>
            </div>
          </div>
        </header>

        <!-- Primary Segmented Switch: Roster vs Hire Market -->
        <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800">
          <button
            type="button"
            data-act="driver-tab"
            data-tab="employed"
            class="min-h-[42px] px-3 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${activeTab === 'employed' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'}"
          >
            <span>Active Roster</span>
            <span class="font-mono tabular-nums text-[11px] opacity-80">${employed.length}</span>
          </button>
          <button
            type="button"
            data-act="driver-tab"
            data-tab="pool"
            class="min-h-[42px] px-3 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${activeTab === 'pool' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'}"
          >
            <span>Hire Market</span>
            <span class="font-mono tabular-nums text-[11px] opacity-80">${pool.length}</span>
          </button>
        </div>

        ${activeTab === 'pool' ? `
          <div class="rounded-xl bg-[#11192b] border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-amber-300 text-[14px] shrink-0">${ic('clock')}</span>
              <div class="min-w-0">
                <div class="text-[11px] text-slate-400">Next candidate batch</div>
                <div class="font-mono tabular-nums text-[12.5px] font-bold text-slate-100">${countdownStr}</div>
              </div>
            </div>
            <button
              type="button"
              data-act="refresh-driver-pool"
              class="min-h-[40px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 text-[11.5px] font-extrabold cursor-pointer transition-all shrink-0 tabular-nums"
            >
              Agency Search ($2,500)
            </button>
          </div>
        ` : ''}

        <!-- Region Filter Bar & Search -->
        <div class="space-y-2.5">
          <div class="flex items-center gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800 overflow-x-auto">
            ${regions.map(r => `
              <button
                type="button"
                data-act="driver-region"
                data-region="${r}"
                class="flex-1 min-w-[64px] min-h-[38px] px-2.5 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-all ${selectedRegion === r ? 'bg-slate-800 text-amber-300 border border-amber-400/35' : 'text-slate-400 hover:text-slate-200 border border-transparent'}"
              >
                ${r}
              </button>
            `).join('')}
          </div>

          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-[15px] pointer-events-none">
              ${ic('search')}
            </span>
            <input
              id="driver-search-input"
              type="text"
              data-act="driver-search"
              placeholder="Search driver name, region, or trait..."
              value="${searchQuery.replace(/"/g, '&quot;')}"
              class="w-full h-[44px] pl-10 pr-11 rounded-xl bg-[#0b1220] border border-slate-800 focus:border-amber-400/60 text-slate-100 placeholder:text-slate-500 text-[13px] outline-none"
            />
            ${searchQuery ? `
              <button
                type="button"
                data-act="clear-driver-search"
                aria-label="Clear search"
                class="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 grid place-items-center text-[13px] cursor-pointer"
              >✕</button>
            ` : ''}
          </div>
        </div>

        <!-- Driver Cards -->
        <div class="space-y-2.5">
          ${paginatedList.length === 0 ? `
            <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-6 text-center space-y-3">
              ${activeTab === 'employed' ? `
                <div class="text-[13px] font-bold text-slate-200">No drivers employed in ${selectedRegion === 'All' ? 'any region' : selectedRegion}</div>
                <div class="text-[12px] text-slate-400">Switch to the Hire Market tab to recruit licensed commercial operators.</div>
              ` : `
                <div class="text-[13.5px] font-bold text-slate-100">No candidates available in ${selectedRegion}</div>
                <div class="text-[12px] text-slate-400">
                  Next candidate rotation arrives in <span class="font-mono tabular-nums font-bold text-amber-300">${countdownStr}</span>
                </div>
                <button
                  type="button"
                  data-act="refresh-driver-pool"
                  class="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer transition-all"
                >
                  Pay Agency Search ($2,500)
                </button>
              `}
            </div>
          ` : paginatedList.map((d: any) => {
            if (activeTab === 'employed') {
              const isExpanded = expandedDriverId === d.id;
              return renderEmployedCard(d, S, isExpanded);
            }
            return renderPoolCard(d);
          }).join('')}
        </div>

        <!-- Pagination -->
        ${totalPages > 1 ? `
          <div class="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              data-act="driver-page"
              data-page="${page - 1}"
              ${page === 1 ? 'disabled' : ''}
              class="min-h-[40px] px-4 rounded-xl bg-[#11192b] border border-slate-800 text-[12px] font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Prev
            </button>
            <span class="font-mono tabular-nums text-[12px] font-semibold text-slate-400">
              ${page} / ${totalPages}
            </span>
            <button
              type="button"
              data-act="driver-page"
              data-page="${page + 1}"
              ${page === totalPages ? 'disabled' : ''}
              class="min-h-[40px] px-4 rounded-xl bg-[#11192b] border border-slate-800 text-[12px] font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        ` : ''}

        ${renderTransferModal(transferDriverObj)}
        ${renderDriverRecordModal(recordDriverObj, S)}
      </div>
    `;
  }
};
