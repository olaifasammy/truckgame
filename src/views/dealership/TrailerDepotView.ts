import { fmt } from '../../core/ui';
import { ic } from '../../core/icons';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
import { getHubFacility, canStoreTrailerInHub } from '../../domain/hubs/hub-facility';
import { getTrailerSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { TRAILER_CATALOG } from '../../data/dealership.data';
import { TrailerType } from '../../domain/trucks/trucks.types';
import { RegionName } from '../../data/world';
import { renderTrailerConfiguratorModal } from './TrailerConfiguratorModal';

export interface TrailerMarketViewState {
  previewHubId: string | null;
  searchText: string;
  categoryFilter: string;
  selectedTrailerType: TrailerType | null;
  configRegion: RegionName | null;
  configHubId: string;
  configQty: number;
  buyConfirm: boolean;
}

const TRAILER_GROUPS: { id: string; label: string; types: TrailerType[] }[] = [
  { id: 'all', label: 'All Trailers', types: [] },
  { id: 'general', label: 'Dry & Intermodal', types: ['box', 'curtain', 'container', 'double_trailer'] },
  { id: 'cold', label: 'Cold & Liquid', types: ['reefer', 'tanker'] },
  { id: 'heavy', label: 'Heavy & Vocational', types: ['flatbed', 'lowboy', 'tipper', 'carrier'] }
];

export function renderTrailerDepot(S: any, stateOrHubId: TrailerMarketViewState | string | null) {
  const state: TrailerMarketViewState = typeof stateOrHubId === 'object' && stateOrHubId !== null && 'configQty' in stateOrHubId
    ? stateOrHubId
    : {
        previewHubId: typeof stateOrHubId === 'string' ? stateOrHubId : null,
        searchText: '',
        categoryFilter: 'all',
        selectedTrailerType: null,
        configRegion: null,
        configHubId: '',
        configQty: 1,
        buyConfirm: false
      };

  const ownedIds: string[] = S.depots || ['hub_lagos'];
  const targetHubId = (state.previewHubId && ownedIds.includes(state.previewHubId)) ? state.previewHubId : ownedIds[0];
  const targetHub = REGIONAL_HUBS.find(h => h.id === targetHubId);
  const yardCapInfo = canStoreTrailerInHub(S, targetHubId, 0, true);
  const targetFac = getHubFacility(S, targetHubId);

  let totalFleetTrailers = 0;
  ownedIds.forEach(id => {
    const f = getHubFacility(S, id);
    totalFleetTrailers += Array.isArray(f.trailers) ? f.trailers.length : 0;
  });
  const pendingTotal = (S.pendingTrailers || []).length;

  const activeGroup = TRAILER_GROUPS.find(g => g.id === state.categoryFilter) || TRAILER_GROUPS[0];
  const q = state.searchText.trim().toLowerCase();
  const filteredCatalog = TRAILER_CATALOG.filter(t => {
    if (activeGroup.id !== 'all' && !activeGroup.types.includes(t.type)) return false;
    if (!q) return true;
    return t.name.toLowerCase().includes(q)
      || t.category.toLowerCase().includes(q)
      || t.suitable.toLowerCase().includes(q);
  });

  return `
    <!-- Standalone Trailer Market Header -->
    <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:14px 16px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
      <div>
        <div style="font-size:9px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
          COMMERCIAL TRAILER MARKET
        </div>
        <div style="font-size:16px; font-weight:900; color:var(--tx); margin-top:2px;">
          Trailers &amp; Specialized Chassis
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:8px; color:var(--mu); text-transform:uppercase; font-family:var(--font-mono);">YARD INVENTORY</div>
        <div style="font-size:12px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
          ${totalFleetTrailers} Staged${pendingTotal > 0 ? ` · <span style="color:var(--gold);">${pendingTotal} In Transit</span>` : ''}
        </div>
      </div>
    </div>

    <!-- Hazmat Consignor Supplied Information Notice -->
    <div style="background:linear-gradient(135deg, var(--s1) 0%, rgba(239,68,68,0.10) 100%); border:1px solid rgba(239,68,68,0.32); border-radius:10px; padding:11px 14px; margin-bottom:12px;">
      <div style="display:flex; align-items:flex-start; gap:10px;">
        <span style="font-size:18px; flex-shrink:0; line-height:1.2;">☣️</span>
        <div>
          <div style="font-size:10px; font-weight:900; color:#ef4444; text-transform:uppercase; letter-spacing:0.5px;">
            ADR Hazmat &amp; Chemical Tanker Policy
          </div>
          <div style="font-size:10px; color:var(--mu); line-height:1.4; margin-top:2px;">
            Certified chemical tankers are supplied directly by consignor loading terminals at zero capital cost when your carrier holds ADR authority.
          </div>
        </div>
      </div>
    </div>

    <!-- Hub Yard Preview & Operating Capital Bar -->
    <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:10px; font-family:var(--font-mono);">
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span style="color:var(--mu);">INSPECT YARD:</span>
        <select data-act="select-trailer-hub" style="background:var(--s1); color:var(--gold); border:1px solid var(--gold); border-radius:6px; padding:4px 8px; font-size:10px; font-weight:800; font-family:var(--font-mono);">
          ${ownedIds.map(id => {
            const h = REGIONAL_HUBS.find(x => x.id === id);
            return `<option value="${id}" ${id === targetHubId ? 'selected' : ''}>${h ? `${h.city} (${h.region})` : id}</option>`;
          }).join('')}
        </select>
        <span style="color:${yardCapInfo.current + yardCapInfo.pending >= yardCapInfo.capacity ? '#ef4444' : 'var(--grn)'}; font-weight:800;">
          ${yardCapInfo.current}${yardCapInfo.pending > 0 ? `+${yardCapInfo.pending}` : ''} / ${yardCapInfo.capacity} Slots
        </span>
      </div>
      <div>
        <span style="color:var(--mu);">CAPITAL:</span>
        <b style="color:var(--grn); margin-left:4px;">${fmt(S.money)}</b>
      </div>
    </div>

    <!-- Search & Category Filters -->
    <div style="margin-bottom:10px; position:relative;">
      <input
        id="trailer-search-input"
        type="text"
        placeholder="Search trailers, payload types, or specs..."
        value="${state.searchText.replace(/"/g, '&quot;')}"
        data-act="trailer-market-search"
        style="width:100%; background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:9px 32px 9px 34px; color:var(--tx); font-size:11px; font-weight:600; outline:none;"
      />
      <div style="position:absolute; left:11px; top:50%; transform:translateY(-50%); color:var(--mu); font-size:13px;">${ic('search')}</div>
      ${state.searchText ? `<button type="button" data-act="trailer-market-clear-search" aria-label="Clear search" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--mu); cursor:pointer; font-size:12px;">✕</button>` : ''}
    </div>

    <div style="display:flex; gap:6px; overflow-x:auto; margin-bottom:12px; padding-bottom:2px;">
      ${TRAILER_GROUPS.map(g => `
        <button
          type="button"
          class="btn ${state.categoryFilter === g.id ? 'gold' : 'alt'}"
          style="padding:6px 11px; font-size:10px; font-weight:800; white-space:nowrap; flex-shrink:0;"
          data-act="trailer-market-category"
          data-category="${g.id}"
        >${g.label}</button>
      `).join('')}
    </div>

    <!-- Trailer Cards List -->
    <div style="display:flex; flex-direction:column; gap:10px;">
      ${filteredCatalog.length === 0 ? `
        <div class="card" style="padding:28px; text-align:center; color:var(--mu); font-size:11px; font-family:var(--font-mono);">
          No commercial trailers match your current search or filter.
        </div>
      ` : filteredCatalog.map(t => {
        const ownedInHub = (targetFac.trailers || []).filter((x: string) => x === t.type).length;
        const canAffordOne = (S.money || 0) >= t.price;

        return `
          <div class="card" style="padding:14px; background:var(--s1); border:1px solid var(--line); border-radius:10px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
              <div style="min-width:0;">
                <div style="font-size:9px; color:var(--gold); font-weight:800; font-family:var(--font-mono);">
                  ${t.category}
                </div>
                <div style="font-size:14px; font-weight:900; color:var(--tx); margin-top:2px;">
                  ${t.name}
                </div>
                <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                  Tare ${t.tare} · Max Payload ${t.payload}
                </div>
              </div>

              <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:8px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase;">UNIT MSRP</div>
                <div style="font-size:15px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">
                  ${fmt(t.price)}
                </div>
                <div style="font-size:9px; color:${ownedInHub > 0 ? 'var(--gold)' : 'var(--mu)'}; font-family:var(--font-mono); margin-top:2px;">
                  ${targetHub ? targetHub.city : 'Hub'}: <b>${ownedInHub} staged</b>
                </div>
              </div>
            </div>

            <!-- Technical Commercial Trailer Blueprint Illustration -->
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 12px; margin-bottom:10px; display:flex; justify-content:center; align-items:center; min-height:62px;">
              ${getTrailerSilhouetteSvg(t.type, 'var(--gold)')}
            </div>

            <div style="font-size:10px; color:var(--mu); background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:7px 10px; margin-bottom:10px; font-family:var(--font-mono);">
              <span style="color:var(--tx); font-weight:700;">SUITABLE FOR:</span> ${t.suitable}
            </div>

            <button
              type="button"
              class="btn ${canAffordOne ? 'gold' : 'alt'}"
              style="width:100%; padding:9px 12px; font-size:10px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase;"
              data-act="inspect-trailer"
              data-trailer="${t.type}"
            >
              SELECT DESTINATION &amp; QUANTITY (${fmt(t.price)} / UNIT) →
            </button>
          </div>
        `;
      }).join('')}
    </div>

    ${renderTrailerConfiguratorModal(S, {
      selectedTrailerType: state.selectedTrailerType,
      configRegion: state.configRegion,
      configHubId: state.configHubId,
      configQty: state.configQty,
      buyConfirm: state.buyConfirm
    })}
    <div style="height:20px;"></div>
  `;
}
