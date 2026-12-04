import { ic } from '../../core/icons';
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

    return `
      <div class="view" style="padding-bottom:100px;">
        <div class="header-banner" style="background:linear-gradient(135deg, var(--s1), var(--bg)); border:1px solid var(--line); border-radius:12px; padding:16px; margin-bottom:16px;">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
            <div style="font-size:24px; color:var(--gold);">${ic('user')}</div>
            <div>
              <h2 style="margin:0; font-size:18px; color:var(--tx);">Global Driver Workforce</h2>
              <div style="font-size:11px; color:var(--mu);">Manage regional talent, special traits, morale, fatigue, and logistics assignments.</div>
            </div>
          </div>
        </div>

        <!-- Top Navigation Tabs (Employed vs Pool) -->
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
          <button class="btn ${activeTab === 'employed' ? 'gold' : 'alt'}" style="padding:10px; font-weight:800;" data-act="driver-tab" data-tab="employed">
            Employed (${employed.length})
          </button>
          <button class="btn ${activeTab === 'pool' ? 'gold' : 'alt'}" style="padding:10px; font-weight:800;" data-act="driver-tab" data-tab="pool">
            Recruitment Pool (${pool.length})
          </button>
        </div>

        ${activeTab === 'pool' ? `
          <div style="display:flex; justify-content:space-between; align-items:center; background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:12px; font-size:11px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="color:var(--gold); font-weight:800;">🔄 Candidate Market Refresh:</span>
              <span style="color:var(--tx); font-family:var(--font-mono); font-weight:800;">${countdownStr}</span>
            </div>
            <button class="btn gold" style="padding:4px 10px; font-size:10px; font-weight:800;" data-act="refresh-driver-pool">
              Agency Search ($2,500)
            </button>
          </div>
        ` : ''}

        <!-- Region Filter Pills -->
        <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:12px;">
          ${regions.map(r => `
            <button class="btn ${selectedRegion === r ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap;" data-act="driver-region" data-region="${r}">
              ${r.toUpperCase()}
            </button>
          `).join('')}
        </div>

        <!-- Search Bar -->
        <div style="margin-bottom:12px;">
          <div style="position:relative;">
            <div style="position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--mu); font-size:14px;">${ic('search')}</div>
            <input id="driver-search-input" type="text" class="input" style="width:100%; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:8px; padding:0 36px 0 36px; height:40px; font-size:12px; outline:none; box-sizing:border-box;" placeholder="Search by driver name, region or trait..." value="${searchQuery.replace(/"/g, '&quot;')}" data-act="driver-search" />
            ${searchQuery ? `<button class="btn alt" style="position:absolute; right:6px; top:50%; transform:translateY(-50%); padding:2px 7px; font-size:10px; border-radius:4px;" data-act="clear-driver-search">✕</button>` : ''}
          </div>
        </div>

        <!-- Driver List -->
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${paginatedList.length === 0 ? `
            <div class="card" style="padding:24px; text-align:center; color:var(--mu);">
              ${activeTab === 'employed' ? `No drivers employed in ${selectedRegion === 'All' ? 'any region' : selectedRegion}.` : `
                <div style="font-size:13px; font-weight:800; color:var(--tx); margin-bottom:6px;">No candidate drivers currently available in ${selectedRegion.toUpperCase()}</div>
                <div style="font-size:11px; margin-bottom:12px;">Next candidate market batch arrives in <b style="color:var(--gold); font-family:var(--font-mono);">${countdownStr}</b></div>
                <button class="btn gold" style="padding:8px 16px; font-size:11px; font-weight:800;" data-act="refresh-driver-pool">
                  Pay Agency Search Fee ($2,500) to Refresh Instantly
                </button>
              `}
            </div>
          ` : 
            paginatedList.map((d: any) => {
              if (activeTab === 'employed') {
                const isExpanded = expandedDriverId === d.id;
                return renderEmployedCard(d, S, isExpanded);
              } else {
                return renderPoolCard(d);
              }
            }).join('')}
        </div>

        <!-- Pagination -->
        ${totalPages > 1 ? `
          <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin-top:20px; padding:10px;">
            <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="driver-page" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>PREV</button>
            <span style="font-size:11px; font-family:var(--font-mono); color:var(--mu);">PAGE ${page} / ${totalPages}</span>
            <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="driver-page" data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''}>NEXT</button>
          </div>
        ` : ''}

        <!-- Transfer Region Modal -->
        ${renderTransferModal(transferDriverObj)}

        <!-- Driver Performance & Safety Dossier Modal -->
        ${renderDriverRecordModal(recordDriverObj, S)}
      </div>
    `;
  }
};
