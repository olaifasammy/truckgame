import { fmt } from '../../core/ui';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
import { getHubFacility } from '../../domain/hubs/hub-facility';
import { getTrailerSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { TRAILER_CATALOG } from '../../data/dealership.data';

export function renderTrailerDepot(S: any, selectedTrailerHubId: string | null) {
  return `
    <!-- Hazmat Consignor Supplied Information Notice -->
    <div style="background:linear-gradient(135deg, var(--s1) 0%, rgba(239,68,68,0.12) 100%); border:1px solid rgba(239,68,68,0.35); border-radius:10px; padding:12px 16px; margin-bottom:14px;">
      <div style="display:flex; align-items:flex-start; gap:12px;">
        <span style="font-size:22px; flex-shrink:0;">☣️</span>
        <div>
          <div style="font-size:11px; font-weight:900; color:#ef4444; text-transform:uppercase; letter-spacing:0.5px;">
            ADR HAZMAT & CHEMICAL TANKER LOGISTICS POLICY
          </div>
          <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); line-height:1.4; margin-top:2px;">
            As mandated by international dangerous goods transport protocols, certified <b>Chemical & Petrochemical Tankers</b> are supplied directly by consignor loading terminals at zero capital cost. Carriers only require corporate <b>ADR License Authority</b> and an <b>ADR Certified Driver</b>.
          </div>
        </div>
      </div>
    </div>

    <!-- Destination Hub & Storage Yard Status Bar -->
    ${(() => {
      const ownedIds: string[] = S.depots || ['hub_lagos'];
      const targetHubId = (selectedTrailerHubId && ownedIds.includes(selectedTrailerHubId)) ? selectedTrailerHubId : ownedIds[0];
      const targetHub = REGIONAL_HUBS.find(h => h.id === targetHubId);
      const targetFac = getHubFacility(S, targetHubId);
      const yardCount = (targetFac.trailers || []).length;
      const yardCap = targetFac.trailerYardCapacity || (targetFac.level || 1) * 4;
      return `
    <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:10px; font-family:var(--font-mono);">
      <div style="display:flex; align-items:center; gap:8px;">
        <span style="color:var(--mu);">DELIVER TO HUB:</span>
        <select data-act="select-trailer-hub" style="background:var(--s1); color:var(--gold); border:1px solid var(--gold); border-radius:4px; padding:3px 8px; font-size:10px; font-weight:800; font-family:var(--font-mono);">
          ${ownedIds.map(id => {
            const h = REGIONAL_HUBS.find(x => x.id === id);
            return `<option value="${id}" ${id === targetHubId ? 'selected' : ''}>${h ? h.city : id}</option>`;
          }).join('')}
        </select>
        <span style="color:${yardCount >= yardCap ? '#ef4444' : 'var(--gold)'}; font-weight:800;">
          Yard: ${yardCount} / ${yardCap}
        </span>
      </div>
      <div>
        <span style="color:var(--mu);">OPERATING CAPITAL:</span>
        <b style="color:var(--grn); margin-left:4px;">${fmt(S.money)}</b>
      </div>
    </div>`;
    })()}

    <!-- Trailer Cards List -->
    <div style="display:flex; flex-direction:column; gap:10px;">
      ${TRAILER_CATALOG.map(t => {
        const ownedIds: string[] = S.depots || ['hub_lagos'];
        const targetHubId = (selectedTrailerHubId && ownedIds.includes(selectedTrailerHubId)) ? selectedTrailerHubId : ownedIds[0];
        const targetFac = getHubFacility(S, targetHubId);
        const ownedCount = (targetFac.trailers || []).filter((x: string) => x === t.type).length;
        const canAfford = S.money >= t.price;

        return `
          <div class="card" style="padding:14px; background:var(--s1); border:1px solid var(--line); border-radius:10px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
              <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                <div style="width:40px; height:40px; background:var(--bg); border:1px solid var(--line); border-radius:8px; display:grid; place-items:center; font-size:20px; flex-shrink:0;">
                  ${t.icon}
                </div>
                <div style="min-width:0;">
                  <div style="font-size:9px; color:var(--gold); font-weight:800; font-family:var(--font-mono);">
                    ${t.category}
                  </div>
                  <div style="font-size:14px; font-weight:900; color:var(--tx); margin-top:1px;">
                    ${t.name}
                  </div>
                  <div style="font-size:9px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                    Tare: <b>${t.tare}</b> · Capacity: <b>${t.payload}</b>
                  </div>
                </div>
              </div>

              <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:8px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase;">UNIT PRICE</div>
                <div style="font-size:15px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">
                  ${fmt(t.price)}
                </div>
                <div style="font-size:9px; color:${ownedCount > 0 ? 'var(--gold)' : 'var(--mu)'}; font-family:var(--font-mono); margin-top:2px;">
                  HQ Yard: <b>${ownedCount} owned</b>
                </div>
              </div>
            </div>

            <!-- Technical Commercial Trailer Blueprint Illustration -->
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px 12px; margin-bottom:10px; display:flex; justify-content:center; align-items:center; min-height:60px;">
              ${getTrailerSilhouetteSvg(t.type, 'var(--gold)')}
            </div>

            <div style="font-size:10px; color:var(--mu); background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px 10px; margin-bottom:10px; font-family:var(--font-mono);">
              <span style="color:var(--tx); font-weight:700;">SUITABLE FOR:</span> ${t.suitable}
            </div>

            <button class="btn gold" style="width:100%; padding:8px; font-size:10px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase;" data-act="buy-depot-trailer" data-trailer="${t.type}" ${!canAfford ? 'disabled' : ''}>
              ${canAfford ? `PURCHASE FOR HQ STORAGE YARD (${fmt(t.price)})` : 'INSUFFICIENT FUNDS'}
            </button>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
