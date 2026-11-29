import { action, toast } from '../../core/ui';
import { set, refresh } from '../../core/store';
import { GameState } from '../../types/state';
import { TRAILERS, getTrailerIcon } from '../../domain/trucks/trucks.data';
import { HubFacility, getHubFacility } from '../../domain/hubs/hub-facility';
import { PART_LABELS } from '../../systems/calc';
import { expediteTrailerDelivery } from '../../systems/fleet';
import { getOwnedHubs } from '../../domain/logistics/network';
import { getTrailerResaleValue, getTrailerTransferQuote, sellHubTrailer, transferHubTrailer } from '../../domain/fleet/trailer-logistics';

let sellTrailerConfirmKey: string | null = null;
let sellTrailerTimeout: ReturnType<typeof setTimeout> | null = null;

const PART_ICONS: Record<string, string> = {
  tires: '🛞',
  brakes: '🛑',
  oilFilter: '🛢️',
  fuelFilter: '⛽',
  airFilter: '💨',
  oil: '🧴',
  coolant: '❄️',
  adBlue: '💧',
  suspension: '🔩',
  windshield: '🪟',
  engine: '⚙️',
  transmission: '🕹️'
};

let hubStorageTab: 'overview' | 'yard' | 'parts' = 'overview';

export function getHubStorageTab(): 'overview' | 'yard' | 'parts' {
  return hubStorageTab;
}

action('hub-storage-tab', d => {
  hubStorageTab = ((d as any).tab || 'overview') as 'overview' | 'yard' | 'parts';
  refresh();
});

action('hub-couple-trailer', d => {
  const selectEl = (d as any).selectId ? (document.getElementById((d as any).selectId) as HTMLSelectElement | null) : null;
  const truckId = Number((d as any).truckId || selectEl?.value || 0);
  const trailerType = (d as any).trailer;
  const hubId = (d as any).hubId;
  if (!truckId) return toast('Select an idle tractor at this hub first', 'err');

  set(S => {
    const t = (S.fleet || []).find((x: any) => x.id === truckId);
    if (!t) return toast('Tractor not found', 'err');
    const fac = getHubFacility(S, hubId);
    if (!Array.isArray(fac.trailers)) fac.trailers = [];
    const idx = fac.trailers.indexOf(trailerType);
    if (idx === -1) return toast('Trailer not available in this hub yard', 'err');

    fac.trailers.splice(idx, 1);
    if (S.trailers && S.trailers !== fac.trailers) {
      const gIdx = S.trailers.indexOf(trailerType);
      if (gIdx !== -1) S.trailers.splice(gIdx, 1);
    }

    if (t.trailer) {
      fac.trailers.push(t.trailer);
      if (S.trailers && S.trailers !== fac.trailers) {
        S.trailers.push(t.trailer);
      }
    }

    t.trailer = trailerType;
    toast(`Coupled ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType} to Unit #${truckId}`, 'success');
  });
  refresh();
});

action('hub-sell-trailer', d => {
  const hubId = (d as any).hubId;
  const trailerType = (d as any).trailer;
  if (!hubId || !trailerType) return;

  const confirmKey = `${hubId}:${trailerType}`;
  if (sellTrailerConfirmKey !== confirmKey) {
    const payout = getTrailerResaleValue(trailerType);
    const label = (TRAILERS as any)[trailerType] || trailerType;
    toast(`⚠️ Tap SELL again within 4s to confirm selling ${label} for $${payout.toLocaleString()} (70% resale)`, 'err');
    sellTrailerConfirmKey = confirmKey;
    if (sellTrailerTimeout) clearTimeout(sellTrailerTimeout);
    sellTrailerTimeout = setTimeout(() => {
      sellTrailerConfirmKey = null;
      refresh();
    }, 4000);
    refresh();
    return;
  }

  sellTrailerConfirmKey = null;
  if (sellTrailerTimeout) clearTimeout(sellTrailerTimeout);
  set(S => {
    const res = sellHubTrailer(S, hubId, trailerType);
    if (!res.success) toast(res.reason || 'Unable to sell trailer', 'err');
  });
  refresh();
});

action('hub-transfer-trailer', d => {
  const hubId = (d as any).hubId;
  const trailerType = (d as any).trailer;
  const selectEl = (d as any).selectId ? (document.getElementById((d as any).selectId) as HTMLSelectElement | null) : null;
  const toHubId = (d as any).toHubId || selectEl?.value;
  if (!hubId || !trailerType) return;
  if (!toHubId) return toast('Select a destination hub first', 'err');
  set(S => {
    const res = transferHubTrailer(S, hubId, toHubId, trailerType);
    if (!res.success) toast(res.reason || 'Unable to transfer trailer', 'err');
  });
  refresh();
});

action('hub-expedite-trailer', d => {
  expediteTrailerDelivery(Number((d as any).idx));
  refresh();
});

export function renderHubStorageSection(
  S: GameState,
  hubId: string,
  hubCity: string,
  facility: HubFacility
): string {
  const yardTrailers = facility.trailers || [];
  const yardCap = facility.trailerYardCapacity || (facility.level || 1) * 4;
  const partsObj = facility.partsInventory || {};
  const totalPartsCount = Object.values(partsObj).reduce(
    (sum: number, q: any) => sum + (typeof q === 'number' ? q : 0),
    0
  );
  const partsCap = facility.partsRackCapacity || (facility.level || 1) * 20;

  const pendingForHub = (S.pendingTrailers || [])
    .map((pt: any, idx: number) => ({ ...pt, idx }))
    .filter((pt: any) => (pt.hubId || S.depots?.[0] || 'hub_lagos') === hubId);

  const idleTrucksAtHub = (S.fleet || []).filter(
    (f: any) => f.status === 'idle' && (f.loc === hubCity || !f.loc)
  );

  // Group trailers by type
  const groupedTrailers: Record<string, number> = {};
  yardTrailers.forEach((tr: string) => {
    groupedTrailers[tr] = (groupedTrailers[tr] || 0) + 1;
  });

  return `
    <div style="margin-top:10px; border-top:1px solid #1e293b; padding-top:10px; max-width:100%; overflow:hidden;">
      <!-- Sub-tabs inside Hub Console -->
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:4px; margin-bottom:10px;">
        <button class="btn ${hubStorageTab === 'overview' ? 'gold' : 'alt'}" style="padding:6px 4px; font-size:8.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" data-act="hub-storage-tab" data-tab="overview">
          🏢 OVERVIEW
        </button>
        <button class="btn ${hubStorageTab === 'yard' ? 'gold' : 'alt'}" style="padding:6px 4px; font-size:8.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" data-act="hub-storage-tab" data-tab="yard">
          🚛 YARD (${yardTrailers.length}/${yardCap})
        </button>
        <button class="btn ${hubStorageTab === 'parts' ? 'gold' : 'alt'}" style="padding:6px 4px; font-size:8.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" data-act="hub-storage-tab" data-tab="parts">
          🔧 PARTS (${totalPartsCount}/${partsCap})
        </button>
      </div>

      ${hubStorageTab === 'yard' ? `
        <div style="background:#080c16; border:1px solid #1a2336; border-radius:8px; padding:8px; box-sizing:border-box; max-width:100%;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
            <span style="font-size:9.5px; font-weight:800; color:var(--gold); text-transform:uppercase; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${hubCity} YARD (${yardTrailers.length}/${yardCap})
            </span>
            <button class="btn gold" style="padding:4px 8px; font-size:8px; font-weight:900; flex-shrink:0;" data-act="open-trailer-depot">
              + BUY
            </button>
          </div>

          ${pendingForHub.length > 0 ? `
            <div style="background:#0f172a; border:1px solid #3b82f6; border-radius:6px; padding:7px; margin-bottom:8px;">
              <div style="font-size:8.5px; font-weight:800; color:#60a5fa; margin-bottom:4px;">🚢 EN-ROUTE (${pendingForHub.length})</div>
              ${pendingForHub.map((pt: any) => {
                const mins = Math.ceil(Math.max(0, pt.availableAt - Date.now()) / 60000);
                const name = TRAILERS[pt.type as keyof typeof TRAILERS] || pt.type;
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:9px; padding:3px 0;">
                    <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><b>${name}</b> <span style="color:var(--mu); font-family:monospace;">(${mins}m)</span></span>
                    <button class="btn gold" style="padding:2px 6px; font-size:7.5px; font-weight:900; flex-shrink:0;" data-act="hub-expedite-trailer" data-idx="${pt.idx}">
                      ⚡ $2.5k
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          ${yardTrailers.length === 0 ? `
            <div style="text-align:center; padding:12px; font-size:9.5px; color:var(--mu);">
              No unhitched trailers staged in ${hubCity} yard.
            </div>
          ` : `
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${Object.entries(groupedTrailers).map(([type, count]) => `
                <div style="display:flex; flex-direction:column; gap:6px; background:#0e1320; border:1px solid #1e2638; border-radius:6px; padding:8px; box-sizing:border-box; max-width:100%;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                      <span style="font-size:16px; flex-shrink:0;">${getTrailerIcon(type as any)}</span>
                      <div style="min-width:0;">
                        <div style="font-size:10.5px; font-weight:800; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${TRAILERS[type as keyof typeof TRAILERS] || type}</div>
                      </div>
                    </div>
                    <span style="background:rgba(193,154,91,0.15); border:1px solid var(--gold); border-radius:4px; padding:1px 6px; font-size:8.5px; font-weight:900; color:var(--gold); font-family:monospace; flex-shrink:0;">
                      ${count}x Staged
                    </span>
                  </div>
                  <div style="display:flex; align-items:center; gap:5px; width:100%;">
                    <select id="hub-couple-${hubId}-${type}" style="flex:1; min-width:0; width:100%; background:#070a12; color:var(--tx); border:1px solid #1e2638; border-radius:4px; padding:4px 6px; font-size:9px; font-family:monospace; text-overflow:ellipsis;">
                      <option value="">-- Select Tractor --</option>
                      ${idleTrucksAtHub.map((f: any) => `
                        <option value="${f.id}">#${f.id} ${f.name}</option>
                      `).join('')}
                    </select>
                    <button class="btn gold" style="padding:4px 8px; font-size:8px; font-weight:900; flex-shrink:0; white-space:nowrap;" data-act="hub-couple-trailer" data-hub-id="${hubId}" data-trailer="${type}" data-select-id="hub-couple-${hubId}-${type}">
                      🔗 COUPLE
                    </button>
                    <button class="btn alt" style="padding:4px 8px; font-size:8px; font-weight:800; color:${sellTrailerConfirmKey === `${hubId}:${type}` ? '#ef4444' : 'var(--grn)'}; border-color:${sellTrailerConfirmKey === `${hubId}:${type}` ? 'rgba(239,68,68,0.65)' : 'rgba(34,197,94,0.35)'}; background:${sellTrailerConfirmKey === `${hubId}:${type}` ? 'rgba(239,68,68,0.14)' : 'transparent'}; flex-shrink:0; white-space:nowrap;" data-act="hub-sell-trailer" data-hub-id="${hubId}" data-trailer="${type}">
                      ${sellTrailerConfirmKey === `${hubId}:${type}` ? `⚠️ CONFIRM SELL ($${getTrailerResaleValue(type as any).toLocaleString()})` : `💰 SELL ($${getTrailerResaleValue(type as any).toLocaleString()})`}
                    </button>
                  </div>
                  ${(() => {
                    const otherHubs = getOwnedHubs(S).filter(h => h.id !== hubId);
                    if (otherHubs.length === 0) return '';
                    return `
                      <div style="display:flex; align-items:center; gap:5px; width:100%;">
                        <select id="hub-transfer-${hubId}-${type}" style="flex:1; min-width:0; width:100%; background:#070a12; color:var(--tx); border:1px solid #1e2638; border-radius:4px; padding:4px 6px; font-size:9px; font-family:monospace; text-overflow:ellipsis;">
                          <option value="">-- Move / Ship to Hub --</option>
                          ${otherHubs.map(h => {
                            const q = getTrailerTransferQuote(hubId, h.id, type as any);
                            if (!q) return '';
                            const tag = q.mode === 'maritime_roro' ? '🚢 Ro-Ro' : '🚛 Road';
                            return `<option value="${h.id}">${h.city} [${h.region}] · ${tag} $${q.cost.toLocaleString()}</option>`;
                          }).join('')}
                        </select>
                        <button class="btn alt" style="padding:4px 8px; font-size:8px; font-weight:800; color:#38bdf8; border-color:rgba(56,189,248,0.4); flex-shrink:0; white-space:nowrap;" data-act="hub-transfer-trailer" data-hub-id="${hubId}" data-trailer="${type}" data-select-id="hub-transfer-${hubId}-${type}">
                          ↪ MOVE
                        </button>
                      </div>
                    `;
                  })()}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : ''}

      ${hubStorageTab === 'parts' ? `
        <div style="background:#080c16; border:1px solid #1a2336; border-radius:8px; padding:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div>
              <span style="font-size:10px; font-weight:800; color:#60a5fa; text-transform:uppercase;">
                ${hubCity} SPARE PARTS WAREHOUSE (${totalPartsCount}/${partsCap} UNITS)
              </span>
              <div style="font-size:8.5px; color:var(--mu); font-family:monospace; margin-top:1px;">
                Used automatically during repairs at this hub (labor-only fee)
              </div>
            </div>
            <button class="btn gold" style="padding:4px 10px; font-size:8.5px; font-weight:900;" data-act="store-open" data-id="parts">
              + BUY PARTS (STORE)
            </button>
          </div>

          ${(() => {
            const stockedEntries = Object.entries(partsObj).filter(([, qty]) => typeof qty === 'number' && qty > 0);
            if (stockedEntries.length === 0) {
              return `
                <div style="text-align:center; padding:14px; font-size:10px; color:var(--mu);">
                  No spare parts currently stored in ${hubCity} warehouse racks. Visit the OEM Parts Store to stock wholesale parts here.
                </div>
              `;
            }
            return `
              <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(112px, 1fr)); gap:8px;">
                ${stockedEntries.map(([partKey, qty]) => {
                  const icon = PART_ICONS[partKey] || '🔧';
                  return `
                    <div style="background:#0e1320; border:1px solid #1e2638; border-radius:8px; padding:10px 8px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:5px; position:relative;">
                      <span style="position:absolute; top:6px; right:6px; background:rgba(193,154,91,0.16); border:1px solid var(--gold); border-radius:4px; padding:1px 5px; font-size:9px; font-weight:900; color:var(--gold); font-family:monospace;">
                        ${qty}x
                      </span>
                      <div style="width:34px; height:34px; background:rgba(59,130,246,0.1); border:1px solid rgba(59,130,246,0.25); border-radius:8px; display:grid; place-items:center; font-size:18px; margin-top:4px;">
                        ${icon}
                      </div>
                      <div style="font-size:10px; font-weight:800; color:var(--tx); line-height:1.2;">
                        ${PART_LABELS[partKey] || partKey}
                      </div>
                      <div style="font-size:8px; color:var(--grn); font-family:monospace;">
                        In Rack
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          })()}
        </div>
      ` : ''}
    </div>
  `;
}
