import { fmt } from '../../core/ui';
import { TrailerType } from '../../domain/trucks/trucks.types';
import { TRAILER_CATALOG } from '../../data/dealership.data';
import { getTrailerSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { isRegionUnlocked, getOwnedHubsInRegion, RegionName, REGIONAL_HUBS } from '../../domain/logistics/network';
import { canStoreTrailerInHub } from '../../domain/hubs/hub-facility';

export interface TrailerConfiguratorState {
  selectedTrailerType: TrailerType | null;
  configRegion: RegionName | null;
  configHubId: string;
  configQty: number;
  buyConfirm: boolean;
}

export function renderTrailerConfiguratorModal(S: any, state: TrailerConfiguratorState): string {
  if (!state.selectedTrailerType) return '';
  const item = TRAILER_CATALOG.find(t => t.type === state.selectedTrailerType);
  if (!item) return '';

  const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
  const unlocked = allRegions.filter(r => isRegionUnlocked(S, r));
  const activeUnlocked = unlocked.length > 0 ? unlocked : ['Africa' as RegionName];
  const activeRegion = state.configRegion && activeUnlocked.includes(state.configRegion)
    ? state.configRegion
    : activeUnlocked[0];

  const regionHubs = getOwnedHubsInRegion(S, activeRegion);
  const selectedHub = regionHubs.find(h => h.id === state.configHubId) || regionHubs[0] || null;
  const targetHubId = selectedHub ? selectedHub.id : '';

  const capInfo = targetHubId
    ? canStoreTrailerInHub(S, targetHubId, state.configQty, true)
    : { ok: false, current: 0, pending: 0, capacity: 0 };
  const freeSlots = targetHubId ? Math.max(0, capInfo.capacity - capInfo.current - capInfo.pending) : 0;
  const hasYardSpace = Boolean(targetHubId) && capInfo.ok;

  const totalPrice = item.price * state.configQty;
  const canAfford = (S.money || 0) >= totalPrice;
  const canSubmit = Boolean(targetHubId) && hasYardSpace && canAfford;

  const hubObj = targetHubId ? REGIONAL_HUBS.find(h => h.id === targetHubId) : null;

  return `
    <div style="position:fixed; inset:0; background:rgba(2,6,23,0.72); backdrop-filter:blur(4px); z-index:1500; display:flex; align-items:center; justify-content:center; padding:16px;">
      <div style="background:var(--s1); border:2px solid var(--gold); border-radius:12px; width:100%; max-width:440px; max-height:92vh; overflow-y:auto; padding:18px; position:relative; box-shadow:0 24px 60px rgba(0,0,0,0.28);">
        <button type="button" style="position:absolute; top:12px; right:14px; background:var(--s2); border:none; color:var(--mu); font-size:14px; cursor:pointer; width:28px; height:28px; border-radius:6px; display:grid; place-items:center;" data-act="close-trailer-modal" aria-label="Close">✕</button>

        <!-- Order Header -->
        <div style="border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:14px; padding-right:28px;">
          <div style="font-size:10.5px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
            COMMERCIAL TRAILER PROCUREMENT
          </div>
          <h3 style="margin:2px 0 2px; font-size:16px; font-weight:900; color:var(--tx);">${item.name}</h3>
          <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">
            ${item.category} · Tare ${item.tare} · Max Payload ${item.payload}
          </div>
        </div>

        <!-- Technical Blueprint -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:14px; min-height:66px; display:flex; align-items:center; justify-content:center;">
          ${getTrailerSilhouetteSvg(item.type, 'var(--gold)')}
        </div>

        <!-- 1. Regional Logistics & Hub Yard Destination -->
        <div style="margin-bottom:14px;">
          <div style="font-size:10px; font-weight:800; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px;">
            1. Destination Region &amp; Hub Yard
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <div>
              <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-weight:700;">OPERATING REGION</div>
              <select data-act="trailer-config-region" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:10px; font-weight:700; padding:8px; border-radius:6px; outline:none; appearance:none;">
                ${activeUnlocked.map(r => `
                  <option value="${r}" ${activeRegion === r ? 'selected' : ''}>${r.toUpperCase()}</option>
                `).join('')}
              </select>
            </div>

            <div>
              <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-weight:700;">HUB STORAGE YARD</div>
              <select data-act="trailer-config-hub" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:10px; font-weight:700; padding:8px; border-radius:6px; outline:none; appearance:none;">
                ${regionHubs.length === 0
                  ? `<option value="">NO HUB ACQUIRED IN ${activeRegion.toUpperCase()}</option>`
                  : regionHubs.map(h => {
                      const hCap = canStoreTrailerInHub(S, h.id, 0, true);
                      const free = Math.max(0, hCap.capacity - hCap.current - hCap.pending);
                      return `<option value="${h.id}" ${targetHubId === h.id ? 'selected' : ''}>${h.city} YARD (${free} free)</option>`;
                    }).join('')
                }
              </select>
            </div>
          </div>

          ${regionHubs.length === 0 ? `
            <div style="margin-top:8px; padding:10px; background:rgba(220,38,38,0.08); border:1px solid rgba(220,38,38,0.28); border-radius:6px; font-size:10.5px; color:var(--red); text-align:center;">
              <div style="font-weight:800; text-transform:uppercase; margin-bottom:4px;">NO TERMINAL HUB ACQUIRED IN ${activeRegion.toUpperCase()}</div>
              You hold operating authority in ${activeRegion}, but need a hub yard there to receive trailers.
              <div style="margin-top:6px;">
                <button type="button" class="btn gold" style="padding:4px 10px; font-size:10.5px; font-weight:800;" data-act="tab" data-id="network">
                  ACQUIRE ${activeRegion.toUpperCase()} TERMINAL HUB →
                </button>
              </div>
            </div>
          ` : `
            <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:7px 10px; font-size:10px; font-family:var(--font-mono);">
              <span style="color:var(--mu);">${hubObj ? hubObj.city : 'Hub'} Yard Occupancy</span>
              <span style="color:${hasYardSpace ? 'var(--grn)' : 'var(--red)'}; font-weight:800;">
                ${capInfo.current}${capInfo.pending > 0 ? `+${capInfo.pending} pending` : ''} / ${capInfo.capacity} (${freeSlots} free)
              </span>
            </div>
          `}
        </div>

        <!-- 2. Procurement Quantity Stepper -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="font-size:11px; font-weight:800; color:var(--tx); text-transform:uppercase;">Procurement Quantity</div>
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
                Yard Slots Available: ${freeSlots} unit(s) · 8m Delivery
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <button type="button" class="btn alt" style="width:30px; height:30px; padding:0; font-weight:900;" data-act="trailer-qty-sub">-</button>
              <span style="font-size:16px; font-weight:900; color:var(--gold); font-family:var(--font-mono); min-width:28px; text-align:center;">${state.configQty}</span>
              <button type="button" class="btn alt" style="width:30px; height:30px; padding:0; font-weight:900;" data-act="trailer-qty-add">+</button>
            </div>
          </div>
          <div style="display:flex; gap:6px; margin-top:8px;">
            ${[1, 2, 4].map(preset => `
              <button type="button" class="btn ${state.configQty === preset ? 'gold' : 'alt'}" style="flex:1; padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="trailer-qty-preset" data-qty="${preset}">
                ${preset}x Unit${preset > 1 ? 's' : ''}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Commercial Invoice Breakdown -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px; margin-bottom:16px; font-size:11px; line-height:1.6;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px; border-bottom:1px solid var(--line); padding-bottom:4px;">
            COMMERCIAL INVOICE SUMMARY
          </div>
          <div style="display:flex; justify-content:space-between; color:var(--mu);">
            <span>Unit MSRP (${item.name}):</span>
            <span style="font-family:var(--font-mono); color:var(--tx);">${fmt(item.price)}</span>
          </div>
          <div style="display:flex; justify-content:space-between; color:var(--mu);">
            <span>Order Quantity:</span>
            <span style="font-family:var(--font-mono); color:var(--tx);">${state.configQty}x → ${hubObj ? hubObj.city : 'Unassigned'}</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--tx); border-top:1px solid var(--line); margin-top:6px; padding-top:6px; font-size:12px;">
            <span>Total Capital Investment:</span>
            <span style="font-family:var(--font-mono); color:var(--grn); font-size:14px;">${fmt(totalPrice)}</span>
          </div>
        </div>

        <!-- Order Confirmation CTA -->
        <button
          type="button"
          class="btn ${state.buyConfirm ? 'danger' : 'gold'}"
          style="width:100%; padding:12px; font-size:12px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; ${state.buyConfirm ? 'background:#dc2626; color:#ffffff; border:1px solid #ef4444;' : ''}"
          data-act="execute-trailer-batch-buy"
          ${!canSubmit ? 'disabled' : ''}
        >
          ${!targetHubId
            ? 'SELECT DESTINATION HUB YARD'
            : !hasYardSpace
              ? 'DESTINATION YARD CAPACITY EXCEEDED'
              : !canAfford
                ? 'INSUFFICIENT OPERATING CAPITAL'
                : state.buyConfirm
                  ? `⚠️ CONFIRM PAYMENT OF ${fmt(totalPrice)} (TAP AGAIN)`
                  : `ORDER ${state.configQty}x TRAILER (${fmt(totalPrice)})`}
        </button>
      </div>
    </div>
  `;
}
