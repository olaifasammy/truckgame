import { REGIONAL_HUBS, RegionalHub, RegionName } from '../../domain/logistics/network';
import {
  HubFacility,
  getHubFacility,
  getHubTotalBerths,
  getTrucksAtHub,
  getHubMaxFacilityLevel,
  upgradeHubFacility,
  expandHubBerths,
  expandHubFuelTank,
  orderHubWholesaleFuel,
  orderHubWholesaleHydrogen,
  getPendingFuelOrdersForHub,
  bulkRefuelHubFleet,
  getHubFacilityUpgradeCost,
  getHubBerthUpgradeCost,
  getHubFuelTankUpgradeCost,
  getHubEvChargerTier,
  getHubEvUpgradeCost,
  getHubElectricityRate,
  upgradeHubEvCharger
} from '../../domain/hubs/hub-facility';
import {
  getHubHydrogenStorageCapacityKg,
  getHubWholesaleHydrogenPrice
} from '../../domain/trucks/hydrogen';
import {
  getHubCharacteristics,
  getHubEffectiveDailyTonnageCapacity,
  getHubDailyUsage,
  getHubEffectiveDailyJobLimit,
  isHubDailyLimitReached
} from '../../domain/hubs/characteristics';
import {
  getHubReachProfile,
  getHubTierPromotionInfo,
  promoteHubTier
} from '../../domain/hubs/routes';
import { action, fmt, toast } from '../../core/ui';
import { renderHubStorageSection } from './hub-storage';
import { set, refresh } from '../../core/store';
import { getHubWholesaleFuelPrice } from '../../domain/economy/fuel-market';
import { renderJobCard } from '../home/job-card';
import { replenishHub } from '../../systems/jobs';
import { HUB_JOB_REFRESH_FEE, HUB_JOB_REFRESH_INTERVAL_MS } from '../../domain/freight/engine/generator';

export let activeGarageHubId: string = ''; // Active unlocked hub ID e.g. 'hub_lagos', 'hub_chicago'
let wholesaleFuelModalHubId: string | null = null;
let wholesaleH2ModalHubId: string | null = null;
let hubConsoleTab: 'overview' | 'energy' | 'jobs' = 'overview';

action('hub-console-tab', d => {
  const next = (d as any).tab;
  if (next === 'overview' || next === 'energy' || next === 'jobs') {
    hubConsoleTab = next;
    showHubJobsBoard = next === 'jobs';
    refresh();
  }
});
let showHubJobsBoard: boolean = false;
let hubSelectorPage: number = 1;
const HUBS_PER_PAGE = 6;

export function setActiveGarageHub(hubId: string) {
  activeGarageHubId = hubId;
  showHubJobsBoard = false;
  if (!hubId) hubSelectorPage = 1;
  refresh();
}

action('garage-hub-page-prev', () => {
  if (hubSelectorPage > 1) {
    hubSelectorPage--;
    refresh();
  }
});

action('garage-hub-page-next', () => {
  hubSelectorPage++;
  refresh();
});

action('garage-hub-select', d => {
  activeGarageHubId = (d as any).hubId || '';
  showHubJobsBoard = false;
  refresh();
});

action('toggle-garage-hub-jobs', () => {
  showHubJobsBoard = !showHubJobsBoard;
  hubConsoleTab = showHubJobsBoard ? 'jobs' : 'overview';
  refresh();
});

action('garage-refresh-hub-jobs', d => {
  const hubId = (d as any).hubId;
  if (!hubId) return;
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

action('hub-upgrade-facility', d => {
  const hubId = (d as any).hubId;
  set(S => {
    upgradeHubFacility(S, hubId);
  });
  refresh();
});

action('hub-expand-berths', d => {
  const hubId = (d as any).hubId;
  set(S => {
    upgradeHubFacility(S, hubId);
  });
  refresh();
});

action('hub-expand-fuel-tank', d => {
  const hubId = (d as any).hubId;
  set(S => {
    upgradeHubFacility(S, hubId);
  });
  refresh();
});

action('open-hub-fuel-modal', d => {
  wholesaleFuelModalHubId = (d as any).hubId;
  refresh();
});

action('close-hub-fuel-modal', () => {
  wholesaleFuelModalHubId = null;
  refresh();
});

action('open-hub-h2-modal', d => {
  wholesaleH2ModalHubId = (d as any).hubId;
  refresh();
});

action('close-hub-h2-modal', () => {
  wholesaleH2ModalHubId = null;
  refresh();
});

action('noop', () => {});

action('hub-order-wholesale-h2', d => {
  const hubId = (d as any).hubId;
  const presetKg = (d as any).kg ? parseInt((d as any).kg, 10) : 0;
  const inputEl = document.getElementById('wholesale-h2-custom-input') as HTMLInputElement | null;
  const kg = presetKg > 0 ? presetKg : (inputEl ? parseInt(inputEl.value, 10) : 0);
  if (!kg || isNaN(kg) || kg <= 0) {
    toast('Please enter a valid hydrogen quantity in kg', 'err');
    return;
  }
  let ok = false;
  set(S => {
    ok = orderHubWholesaleHydrogen(S, hubId, kg);
  });
  if (ok) {
    wholesaleH2ModalHubId = null;
  }
  refresh();
});

action('hub-h2-preset', d => {
  const kg = parseInt((d as any).kg, 10);
  const inputEl = document.getElementById('wholesale-h2-custom-input') as HTMLInputElement | null;
  const rate = parseFloat(inputEl?.dataset.rate || '6.5');
  if (inputEl && kg > 0) {
    inputEl.value = String(kg);
    updateH2ModalSummary(kg, rate);
  }
});

action('hub-h2-input', d => {
  const val = parseFloat((d as any).value || '0') || 0;
  const rate = parseFloat((d as any).rate || '6.5');
  updateH2ModalSummary(val, rate);
});

function updateH2ModalSummary(val: number, rate: number) {
  const safeVal = Math.max(0, val);
  const cost = Math.round(safeVal * rate);
  const sec = Math.round(Math.max(45000, Math.min(180000, safeVal * 180)) / 1000);
  const lbl = document.getElementById('h2-modal-qty');
  if (lbl) lbl.innerText = Math.round(safeVal).toLocaleString() + ' kg';
  const cEl = document.getElementById('h2-modal-cost');
  if (cEl) cEl.innerText = '$' + cost.toLocaleString();
  const eEl = document.getElementById('h2-modal-eta');
  if (eEl) eEl.innerText = '~' + sec + 's';
}

action('hub-order-wholesale-fuel', d => {
  const hubId = (d as any).hubId;
  const inputEl = document.getElementById('wholesale-fuel-custom-input') as HTMLInputElement;
  const liters = inputEl ? parseInt(inputEl.value, 10) : +(d as any).liters;
  if (!liters || isNaN(liters) || liters <= 0) {
    toast('Please enter a valid fuel quantity in liters', 'err');
    return;
  }
  set(S => {
    orderHubWholesaleFuel(S, hubId, liters);
  });
  wholesaleFuelModalHubId = null;
  refresh();
});

action('hub-fuel-input', d => {
  const val = parseFloat((d as any).value || '0') || 0;
  const rate = parseFloat((d as any).rate || '0.7');
  updateFuelModalSummary(val, rate);
});

action('hub-fuel-preset', d => {
  const liters = parseInt((d as any).liters || '0', 10);
  const inputEl = document.getElementById('wholesale-fuel-custom-input') as HTMLInputElement | null;
  const rate = parseFloat(inputEl?.dataset.rate || '0.7');
  if (inputEl && liters > 0) {
    inputEl.value = String(liters);
    updateFuelModalSummary(liters, rate);
  }
});

function updateFuelModalSummary(val: number, rate: number) {
  const safeVal = Math.max(0, val);
  const cost = Math.round(safeVal * rate);
  const sec = Math.max(45, Math.min(240, Math.round(safeVal * 12)));
  const cEl = document.getElementById('fuel-modal-cost');
  if (cEl) cEl.innerText = '$' + cost.toLocaleString();
  const eEl = document.getElementById('fuel-modal-eta');
  if (eEl) eEl.innerText = '~' + sec + 's';
}

action('hub-bulk-refuel-fleet', d => {
  const hubId = (d as any).hubId;
  set(S => {
    bulkRefuelHubFleet(S, hubId);
  });
  refresh();
});

action('upgrade-hub-ev-charger', d => {
  const hubId = (d as any).hubId;
  set(S => {
    upgradeHubEvCharger(S, hubId);
  });
  refresh();
});

action('hub-promote-tier', d => {
  const hubId = (d as any).hubId;
  if (!hubId) return;
  set(S => {
    const res = promoteHubTier(S, hubId);
    toast(res.message, res.success ? 'success' : 'err');
  });
  refresh();
});

export function renderWholesaleFuelModal(S: any): string {
  if (!wholesaleFuelModalHubId) return '';
  const hub = REGIONAL_HUBS.find(h => h.id === wholesaleFuelModalHubId);
  if (!hub) return '';
  const facility = getHubFacility(S, hub.id);
  const wholesaleRate = getHubWholesaleFuelPrice(hub.id, S);

  const curL = facility.fuelLiters || 0;
  const maxL = facility.fuelCapacity || 15000;
  const pendingOrders = getPendingFuelOrdersForHub(S, hub.id);
  const pendingLiters = pendingOrders.reduce((sum, o) => sum + o.liters, 0);
  const room = Math.max(0, maxL - (curL + pendingLiters));

  const defaultOrderLiters = Math.min(room, 5000);
  const initialCost = Math.round(defaultOrderLiters * wholesaleRate);
  const initialEstSec = Math.max(45, Math.min(240, Math.round(defaultOrderLiters * 12)));

  return `
    <div class="modal-backdrop-sheet">
      <div class="modal-bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
          <div>
            <div style="font-size:10.5px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px; font-family:var(--font-mono);">WHOLESALE TANKER DISPATCH</div>
            <h3 style="margin:2px 0 0; font-size:16px; font-weight:900; color:var(--tx);">${hub.name}</h3>
            <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">Terminal Fuel Tank · Bulk Rate: $${wholesaleRate.toFixed(2)}/L</div>
          </div>
          <button style="background:none; border:none; color:var(--mu); font-size:18px; cursor:pointer;" data-act="close-hub-fuel-modal">✕</button>
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; font-size:10px; font-family:var(--font-mono); margin-bottom:4px;">
            <span style="color:var(--mu);">CURRENT TANK STORAGE</span>
            <span style="color:var(--tx); font-weight:800;">${curL.toLocaleString()} / ${maxL.toLocaleString()} L</span>
          </div>
          <div style="height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
            <div style="width:${Math.min(100, (curL / maxL) * 100)}%; height:100%; background:linear-gradient(90deg, #f59e0b, #10b981); border-radius:3px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:6px;">
            <span>In-Transit Deliveries: <b style="color:var(--gold);">${pendingLiters.toLocaleString()} L</b></span>
            <span>Available Capacity: <b style="color:var(--grn);">${room.toLocaleString()} L</b></span>
          </div>
        </div>

        <!-- CUSTOM QUANTITY INPUT -->
        <div style="margin-bottom:12px;">
          <label style="font-size:10.5px; font-weight:800; color:var(--tx); text-transform:uppercase; display:block; margin-bottom:4px;">Custom Order Liters:</label>
          <div style="display:flex; gap:6px;">
            <input type="number" id="wholesale-fuel-custom-input" min="100" max="${room}" value="${defaultOrderLiters}" data-act="hub-fuel-input" data-rate="${wholesaleRate}"
              style="flex:1; padding:8px 10px; background:var(--bg); border:1px solid var(--gold); border-radius:6px; color:var(--tx); font-family:var(--font-mono); font-size:13px; font-weight:800;"
            />
            <button class="btn alt" style="padding:6px 10px; font-size:10.5px; font-weight:800; font-family:var(--font-mono);" data-act="hub-fuel-preset" data-liters="${room}">
              MAX (${room.toLocaleString()}L)
            </button>
          </div>
        </div>

        <!-- QUICK PRESETS -->
        <div style="display:flex; gap:6px; margin-bottom:14px;">
          <button class="btn alt" style="flex:1; padding:6px; font-size:10.5px; font-weight:800; font-family:var(--font-mono);" data-act="hub-fuel-preset" data-liters="${Math.min(room, 1000)}">1,000 L</button>
          <button class="btn alt" style="flex:1; padding:6px; font-size:10.5px; font-weight:800; font-family:var(--font-mono);" data-act="hub-fuel-preset" data-liters="${Math.min(room, 5000)}">5,000 L</button>
          <button class="btn alt" style="flex:1; padding:6px; font-size:10.5px; font-weight:800; font-family:var(--font-mono);" data-act="hub-fuel-preset" data-liters="${Math.min(room, 10000)}">10,000 L</button>
        </div>

        <!-- REAL-TIME CALCULATION SUMMARY CARD -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="font-size:10px; color:var(--mu);">Wholesale Total Cost:</span>
            <span style="font-size:14px; font-weight:900; color:var(--gold); font-family:var(--font-mono);" id="fuel-modal-cost">$${initialCost.toLocaleString()}</span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">
            <span>Road Tanker Transit Time:</span>
            <span style="color:var(--grn); font-weight:800;" id="fuel-modal-eta">~${initialEstSec}s</span>
          </div>
        </div>

        <div style="display:flex; gap:8px;">
          <button class="btn alt" style="flex:1; padding:8px; font-size:10px; font-weight:800;" data-act="close-hub-fuel-modal">
            CANCEL
          </button>
          <button class="btn gold" style="flex:1; padding:8px; font-size:10px; font-weight:900;" data-act="hub-order-wholesale-fuel" data-hub-id="${hub.id}">
            🚛 DISPATCH TANKER
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderWholesaleH2Modal(S: any): string {
  if (!wholesaleH2ModalHubId) return '';
  const hub = REGIONAL_HUBS.find(h => h.id === wholesaleH2ModalHubId);
  if (!hub) return '';
  const facility = getHubFacility(S, hub.id);
  const wholesaleRate = getHubWholesaleHydrogenPrice(hub.id, S);
  const curKg = Math.round(Number(facility.h2StoredKg) || 0);
  const maxKg = getHubHydrogenStorageCapacityKg(facility);
  const pendingKg = getPendingFuelOrdersForHub(S, hub.id)
    .filter(o => o.fuelKind === 'hydrogen')
    .reduce((sum, o) => sum + o.liters, 0);
  const room = Math.max(0, maxKg - (curKg + pendingKg));
  const defaultOrder = Math.min(room, 250);
  const initialCost = Math.round(defaultOrder * wholesaleRate);
  const initialEstSec = Math.round(Math.max(45000, Math.min(180000, defaultOrder * 180)) / 1000);

  return `
    <div class="modal-backdrop-sheet">
      <div class="modal-bottom-sheet" style="border-color:rgba(56,189,248,0.5);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:12px; font-weight:900; color:#38bdf8; letter-spacing:0.6px;">🧪 ORDER WHOLESALE H₂</span>
          <button class="btn alt" style="padding:2px 7px; font-size:10.5px;" data-act="close-hub-h2-modal">✕</button>
        </div>
        <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-bottom:10px;">
          ${hub.name} Cryo Tank: <b style="color:var(--tx);">${curKg.toLocaleString()} / ${maxKg.toLocaleString()} kg</b> · Room: <b style="color:#38bdf8;">${room.toLocaleString()} kg</b>
        </div>
        <div style="display:flex; gap:6px; margin-bottom:10px; flex-wrap:wrap;">
          ${[100, 250, 500, room].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i).map(qty => `
            <button class="btn alt" style="flex:1; padding:5px 8px; font-size:10.5px; font-weight:800; color:#38bdf8; border-color:rgba(56,189,248,0.4);" data-act="hub-h2-preset" data-kg="${qty}">
              ${qty === room ? `FILL (${qty}kg)` : `+${qty}kg`}
            </button>
          `).join('')}
        </div>
        <input id="wholesale-h2-custom-input" type="number" min="25" max="${Math.max(25, room)}" value="${defaultOrder}" data-act="hub-h2-input" data-rate="${wholesaleRate}" style="width:100%; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 10px; color:var(--tx); font-family:var(--font-mono); font-size:12px; margin-bottom:10px;" />
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px; font-family:var(--font-mono); font-size:10.5px;">
          <div style="display:flex; justify-content:space-between;"><span>Bulk H₂ Rate:</span><b style="color:#38bdf8;">$${wholesaleRate.toFixed(2)}/kg</b></div>
          <div style="display:flex; justify-content:space-between; margin-top:4px;"><span>Est. Total (<span id="h2-modal-qty">${defaultOrder.toLocaleString()} kg</span>):</span><b style="color:var(--gold);" id="h2-modal-cost">$${initialCost.toLocaleString()}</b></div>
          <div style="display:flex; justify-content:space-between; margin-top:4px;"><span>Tube Trailer ETA:</span><b style="color:var(--grn);" id="h2-modal-eta">~${initialEstSec}s</b></div>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn alt" style="flex:1; padding:8px; font-size:10px; font-weight:800;" data-act="close-hub-h2-modal">CANCEL</button>
          <button class="btn gold" style="flex:1; padding:8px; font-size:10px; font-weight:900; background:#0284c7; color:#fff;" data-act="hub-order-wholesale-h2" data-hub-id="${hub.id}">🧪 DISPATCH H₂ TRAILER</button>
        </div>
      </div>
    </div>
  `;
}

export function renderHubConsole(S: any, currentRegion: RegionName): string {
  // STRICT RULE: Only show hubs that the user has unlocked/acquired
  const unlockedHubsInRegion = REGIONAL_HUBS.filter(h => h.region === currentRegion && (S.depots || []).includes(h.id));

  const hasNoHubs = unlockedHubsInRegion.length === 0;
  const totalHubPages = Math.max(1, Math.ceil(unlockedHubsInRegion.length / HUBS_PER_PAGE));
  if (hubSelectorPage > totalHubPages) hubSelectorPage = totalHubPages;
  if (hubSelectorPage < 1) hubSelectorPage = 1;
  const hubStartIdx = (hubSelectorPage - 1) * HUBS_PER_PAGE;
  const pagedHubs = unlockedHubsInRegion.slice(hubStartIdx, hubStartIdx + HUBS_PER_PAGE);
  
  const hubSelectorBar = `
    <!-- LEVEL 2: REGION >> UNLOCKED HUB SELECTOR BAR -->
    <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 12px; margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="font-size:11px;">🏢</span>
          <span style="font-size:10.5px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.8px; font-family:var(--font-mono);">
            ${currentRegion.toUpperCase()} TERMINAL HUBS (${unlockedHubsInRegion.length})
          </span>
        </div>
        ${totalHubPages > 1 ? `
          <div style="display:flex; align-items:center; gap:6px;">
            <button class="btn alt" style="padding:2px 8px; font-size:10.5px; font-weight:800;" data-act="garage-hub-page-prev" ${hubSelectorPage <= 1 ? 'disabled style="opacity:0.35;"' : ''}>←</button>
            <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); font-weight:800;">PAGE ${hubSelectorPage}/${totalHubPages}</span>
            <button class="btn alt" style="padding:2px 8px; font-size:10.5px; font-weight:800;" data-act="garage-hub-page-next" ${hubSelectorPage >= totalHubPages ? 'disabled style="opacity:0.35;"' : ''}>→</button>
          </div>
        ` : `<span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">SELECT OPERATIONAL HUB</span>`}
      </div>

      <!-- Hub Selector Buttons -->
      <div style="display:flex; gap:6px; flex-wrap:wrap; padding-bottom:2px;">
        <button class="btn ${!activeGarageHubId ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap; border-radius:6px; display:flex; align-items:center; gap:6px;" data-act="garage-hub-select" data-hub-id="">
          <span>🛰️</span>
          <span>EN-ROUTE</span>
        </button>
        ${pagedHubs.map(hub => {
          const totalBerths = getHubTotalBerths(S, hub.id);
          const trucksAtThisHub = getTrucksAtHub(S, hub.city);
          const isSelected = activeGarageHubId === hub.id;

          return `
            <button class="btn ${isSelected ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap; border-radius:6px; display:flex; align-items:center; gap:6px;" data-act="garage-hub-select" data-hub-id="${hub.id}">
              <span>${hub.icon}</span>
              <span>${hub.name.split(' ')[0]}</span>
              <span style="font-size:10.5px; font-family:var(--font-mono); background:${isSelected ? 'var(--s1)' : 'rgba(5,150,105,0.12)'}; color:${isSelected ? 'var(--gold)' : 'var(--grn)'}; border:1px solid ${isSelected ? 'rgba(13,148,136,0.4)' : 'rgba(5,150,105,0.35)'}; padding:1px 5px; border-radius:3px; font-weight:800;">
                ${trucksAtThisHub.length}/${totalBerths}
              </span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  if (hasNoHubs && !activeGarageHubId) {
    return hubSelectorBar + `
      <div style="background:var(--bg); border:1px dashed var(--line); border-radius:10px; padding:18px 16px; margin-bottom:14px; text-align:center;">
        <div style="font-size:22px; margin-bottom:6px;">🏢</div>
        <div style="font-size:12px; font-weight:900; color:var(--tx); text-transform:uppercase;">No Terminal Hubs Acquired in ${currentRegion}</div>
        <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin:4px auto 12px; max-width:420px; line-height:1.4;">
          You hold commercial operating authority in ${currentRegion}. Acquire a regional terminal hub in the Network view to unlock parking berths, dedicated fuel bunkers, and local freight staging.
        </div>
        <button class="btn gold" style="padding:6px 16px; font-size:10px; font-weight:900;" data-act="tab" data-id="network">
          ACQUIRE ${currentRegion.toUpperCase()} TERMINAL HUBS
        </button>
      </div>
    `;
  }

  if (!activeGarageHubId) {
    return hubSelectorBar;
  }

  const selectedHub = unlockedHubsInRegion.find(h => h.id === activeGarageHubId);
  if (!selectedHub) return hubSelectorBar; // Fallback if hub somehow not found or not owned

  const facility = getHubFacility(S, selectedHub.id);
  const char = getHubCharacteristics(selectedHub.id);
  const reach = getHubReachProfile(S, selectedHub.id);
  const promo = getHubTierPromotionInfo(S, selectedHub.id);
  const maxLvl = getHubMaxFacilityLevel(selectedHub.id, S);
  const wholesaleRate = getHubWholesaleFuelPrice(selectedHub.id, S);
  const pendingOrders = getPendingFuelOrdersForHub(S, selectedHub.id);
  const facilityCost = getHubFacilityUpgradeCost(facility, S);
  const facilityLvl = facility.level || 1;
  const yieldBonusPct = (facilityLvl - 1) * 4;
  const maxTonnage = getHubEffectiveDailyTonnageCapacity(S, selectedHub.id);
  const extraTonnageCount = (facilityLvl - 1) * 500;
  const isMaxLvl = facilityLvl >= maxLvl;

  const usage = getHubDailyUsage(S, selectedHub.id);
  const maxJobs = getHubEffectiveDailyJobLimit(S, selectedHub.id);
  const limitReached = isHubDailyLimitReached(S, selectedHub.id);
  const usageRatio = maxTonnage > 0 ? (usage.tonnageCount / maxTonnage) : 0;
  const isNearingLimit = usageRatio >= 0.8 && !limitReached;
  const showCapacityBanner = limitReached || isNearingLimit;

  const lastDayTs = S.lastAccountingDayTimestamp || Date.now();
  const nextDayTs = lastDayTs + 43200000;
  const diffMs = Math.max(0, nextDayTs - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  const formattedEta = `${hrs}:${pad(mins)}:${pad(secs)}`;

  return `
    ${hubSelectorBar}

    <!-- COMPACT HUB CONSOLE -->
    <div style="background:var(--s1); border:1px solid rgba(13, 148, 136,0.4); border-radius:10px; padding:10px 12px; margin-bottom:12px; box-shadow:0 6px 20px rgba(0,0,0,0.35);">
      <!-- Hub Header -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid var(--line); padding-bottom:6px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:20px;">${selectedHub.icon}</span>
          <div>
            <div style="display:flex; align-items:center; gap:6px;">
              <h3 style="margin:0; font-size:13.5px; font-weight:900; color:var(--tx);">${selectedHub.name}</h3>
            </div>
          </div>
        </div>
      </div>

      <!-- IN-TRANSIT TANKER DELIVERIES INDICATOR -->
      ${pendingOrders.length > 0 ? `
        <div style="background:var(--bg); border:1px solid var(--gold); border-radius:6px; padding:6px 10px; margin-bottom:8px;">
          ${pendingOrders.map(ord => {
            const remSec = Math.max(0, Math.round((ord.deliverAt - Date.now()) / 1000));
            const isH2Ord = ord.fuelKind === 'hydrogen';
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; font-family:var(--font-mono);">
                <span style="color:${isH2Ord ? '#38bdf8' : 'var(--gold)'}; font-weight:800;">${isH2Ord ? '🧪 H₂ Trailer In-Transit' : '🚛 Tanker In-Transit'}: ${ord.liters.toLocaleString()}${isH2Ord ? ' kg H₂' : 'L'} ordered at $${ord.wholesaleRate}${isH2Ord ? '/kg' : '/L'}</span>
                <span style="color:var(--grn); font-weight:900; font-variant-numeric:tabular-nums;" data-tanker-eta="${ord.deliverAt}">${remSec <= 0 ? 'Arriving...' : `ETA: ~${remSec}s`}</span>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      <!-- DAILY FREIGHT CAPACITY & USAGE STATUS BANNER (Shown only when nearing limit or reached) -->
      ${showCapacityBanner ? `
        <div style="background:${limitReached ? 'rgba(239,68,68,0.12)' : 'rgba(13, 148, 136,0.1)'}; border:1px solid ${limitReached ? 'rgba(239,68,68,0.45)' : 'rgba(13, 148, 136,0.4)'}; border-radius:8px; padding:8px 10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:16px;">${limitReached ? '⚠️' : '⚡'}</span>
            <div>
              <div style="font-size:10.5px; font-weight:900; color:${limitReached ? '#ef4444' : 'var(--gold)'}; text-transform:uppercase; letter-spacing:0.3px;">
                ${limitReached ? `Max Hub payload tonnage reached for today (${usage.tonnageCount.toLocaleString()} / ${maxTonnage.toLocaleString()} Tonnes)` : `Hub Nearing Daily Tonnage Capacity (${Math.round(usageRatio * 100)}% Used)`}
              </div>
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                ${limitReached ? `Dispatches will resume in <b style="color:var(--gold);" data-hub-reset-eta="${nextDayTs}">${formattedEta}</b>` : `Payload: <b style="color:var(--tx);">${usage.tonnageCount.toLocaleString()} / ${maxTonnage.toLocaleString()} Tonnes</b> · Upgrade hub facility to expand capacity.`}
              </div>
            </div>
          </div>
          <div style="font-size:10.5px; font-weight:800; font-family:var(--font-mono); color:${limitReached ? '#ef4444' : 'var(--gold)'}; background:${limitReached ? 'rgba(239,68,68,0.2)' : 'rgba(13, 148, 136,0.2)'}; border:1px solid ${limitReached ? 'rgba(239,68,68,0.5)' : 'rgba(13, 148, 136,0.5)'}; padding:3px 8px; border-radius:4px; white-space:nowrap;">
            ${limitReached ? 'CAPACITY REACHED' : 'NEAR CAPACITY'}
          </div>
        </div>
      ` : ''}

      <!-- UNIFIED HUB FACILITY UPGRADE HEADER CARD -->
      <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <div>
          <div style="font-size:10.5px; font-weight:900; color:var(--tx); text-transform:uppercase; letter-spacing:0.3px;">
            Hub Level ${facilityLvl} / ${maxLvl} · ${reach.tierLabel} · Reach ${reach.maxRangeKm.toLocaleString()} km
          </div>
          <div style="font-size:10.5px; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">
            Yield: <b style="color:var(--gold);">+${yieldBonusPct}% $/km</b> · Max Volume: <b style="color:var(--gold);">${maxTonnage.toLocaleString()} T/day</b>${reach.tier === 3 ? ' · Auto-Tier 2 @ Lvl 3' : reach.tier === 2 ? ' · Auto-Tier 1 @ Lvl 5' : ''}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          ${isMaxLvl ? `
            <span style="font-size:10.5px; font-weight:900; color:var(--grn); background:rgba(16,185,129,0.15); border:1px solid var(--grn); padding:4px 8px; border-radius:4px; font-family:var(--font-mono);">
              ✓ MAX LEVEL REACHED
            </span>
          ` : `
            <button class="btn gold" style="padding:5px 12px; font-size:10.5px; font-weight:900;" data-act="hub-upgrade-facility" data-hub-id="${selectedHub.id}" ${S.money < facilityCost ? 'disabled style="opacity:0.4;"' : ''} title="Upgrade Hub Facility (+2 Berths, +10kL Diesel, +1,000kg H₂, +500 T/day, +4% Yield; auto-promotes Tier at Lvl 3 & 5)">
              🏛️ UPGRADE TO LVL ${facilityLvl + 1} (${fmt(facilityCost)})
            </button>
          `}
        </div>
      </div>

      <!-- Clean Mobile Sub-Tab Switcher -->
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-bottom:10px; background:var(--bg); padding:4px; border-radius:10px; border:1px solid var(--line);">
        <button type="button" data-act="hub-console-tab" data-tab="overview" class="btn ${hubConsoleTab === 'overview' ? 'gold' : 'alt'}" style="min-height:38px; padding:6px 4px; font-size:11px; font-weight:900; border:none;">
          Overview
        </button>
        <button type="button" data-act="hub-console-tab" data-tab="energy" class="btn ${hubConsoleTab === 'energy' ? 'gold' : 'alt'}" style="min-height:38px; padding:6px 4px; font-size:11px; font-weight:900; border:none;">
          Fuel &amp; Power
        </button>
        <button type="button" data-act="hub-console-tab" data-tab="jobs" class="btn ${hubConsoleTab === 'jobs' ? 'gold' : 'alt'}" style="min-height:38px; padding:6px 4px; font-size:11px; font-weight:900; border:none;">
          Jobs (${(S.hubJobs?.[selectedHub.id] || []).length})
        </button>
      </div>

      <!-- Hub Controls Grid: Berths, Fuel Tank, Trailer Yard & Spare Parts Warehouse -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
        
        <!-- CARD 1: BERTHS -->
        ${hubConsoleTab !== 'overview' ? '' : (() => {
          const occ = getTrucksAtHub(S, selectedHub.city).length;
          const cap = getHubTotalBerths(S, selectedHub.id);
          const overflow = Math.max(0, occ - cap);
          return `
        <div style="background:var(--bg); border:1px solid ${overflow > 0 ? 'rgba(239,68,68,0.45)' : 'var(--line)'}; border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">PARKING </span>
            <span style="font-size:10.5px; font-weight:900; color:${overflow > 0 ? '#ef4444' : 'var(--tx)'}; font-family:var(--font-mono);">
              ${occ} / ${cap} Occupied
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${Math.min(100, (occ / Math.max(1, cap)) * 100)}%; height:100%; background:${overflow > 0 ? '#ef4444' : 'var(--gold)'}; border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">Base: ${selectedHub.berths} (+${facility.extraBerths || 0})</div>
            ${overflow > 0
              ? `<span style="font-size:10.5px; font-weight:800; color:#ef4444; font-family:var(--font-mono);">OVERFLOW +${overflow} (-$${overflow * 60}/d)</span>`
              : `<span style="font-size:10.5px; font-weight:800; color:var(--grn); font-family:var(--font-mono);">+2 Berths / Lvl</span>`
            }
          </div>
        </div>`;
        })()}

        <!-- CARD 2: DIESEL TANK -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">DIESEL TANK</span>
            <span style="font-size:10.5px; font-weight:900; color:${(facility.fuelLiters || 0) < 2000 ? '#ef4444' : 'var(--grn)'}; font-family:var(--font-mono);">
              ${Math.round(facility.fuelLiters || 0).toLocaleString()} / ${(facility.fuelCapacity || 15000).toLocaleString()} L
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${Math.min(100, ((facility.fuelLiters || 0) / (facility.fuelCapacity || 15000)) * 100)}%; height:100%; background:linear-gradient(90deg, #f59e0b, #10b981); border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">
              Bulk: <b style="color:var(--tx);">$${wholesaleRate.toFixed(2)}/L</b>
            </div>
            <button class="btn gold" style="padding:2px 8px; font-size:10.5px; font-weight:900;" data-act="open-hub-fuel-modal" data-hub-id="${selectedHub.id}">
              ⛽ ORDER WHOLESALE
            </button>
          </div>
        </div>

        <!-- CARD 3: HUB TRAILER STORAGE YARD -->
        ${hubConsoleTab !== "overview" ? "" : (() => {
          const yardTrailers = facility.trailers || [];
          const yardCap = facility.trailerYardCapacity || (facilityLvl * 4);
          return `
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">TRAILER YARD</span>
            <span style="font-size:10.5px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">
              ${yardTrailers.length} / ${yardCap} 
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${Math.min(100, (yardTrailers.length / Math.max(1, yardCap)) * 100)}%; height:100%; background:var(--gold); border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">Lvl ${facilityLvl} Storage</div>
            <span style="font-size:10.5px; font-weight:800; color:var(--grn); font-family:var(--font-mono);">+4 Slots / Lvl</span>
          </div>
        </div>`;
        })()}

        <!-- CARD 4: HUB SPARE PARTS WAREHOUSE -->
        ${hubConsoleTab !== "overview" ? "" : (() => {
          const partsObj = facility.partsInventory || {};
          const totalPartsCount = Object.values(partsObj).reduce((sum, qty) => sum + (typeof qty === 'number' ? qty : 0), 0);
          const partsCap = facility.partsRackCapacity || (facilityLvl * 20);
          return `
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">STORAGE</span>
            <span style="font-size:10.5px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">
              ${totalPartsCount} / ${partsCap} Units
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${Math.min(100, (totalPartsCount / Math.max(1, partsCap)) * 100)}%; height:100%; background:#3b82f6; border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">Rack Capacity</div>
            <span style="font-size:10.5px; font-weight:800; color:var(--grn); font-family:var(--font-mono);">+20 Units / Lvl</span>
          </div>
        </div>`;
        })()}

        <!-- CARD 5: HUB EV CHARGING STATION -->
        ${hubConsoleTab !== "energy" ? "" : (() => {
          const evTier = getHubEvChargerTier(facility);
          const buildCost = evTier.level === 0 ? getHubEvUpgradeCost(facility) : null;
          const gridRate = getHubElectricityRate(selectedHub.id);
          const evPct = (evTier.level / 3) * 100;
          return `
        <div style="background:var(--bg); border:1px solid ${evTier.level > 0 ? 'rgba(56,189,248,0.3)' : 'var(--line)'}; border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">EV CHARGING</span>
            <span style="font-size:10.5px; font-weight:900; color:${evTier.level > 0 ? 'var(--blu)' : 'var(--mu)'}; font-family:var(--font-mono);">
              ${evTier.shortName}${evTier.bays > 0 ? ` · ${evTier.bays}B` : ''}
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${evPct}%; height:100%; background:var(--blu); border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">
              ${evTier.level > 0 ? `$${gridRate.toFixed(2)}/kWh` : 'Not Built'}
            </div>
            ${buildCost !== null ? `
              <button class="btn alt" style="padding:2px 7px; font-size:10.5px; font-weight:900; color:var(--blu); border-color:rgba(56,189,248,0.45);" data-act="upgrade-hub-ev-charger" data-hub-id="${selectedHub.id}">
                ⚡ BUILD (${fmt(buildCost)})
              </button>
            ` : `
              <span style="font-size:10.5px; font-weight:800; color:var(--grn); font-family:var(--font-mono);">
                ${evTier.level >= 3 ? 'Max MCS' : 'Hub Lvl Sync'}
              </span>
            `}
          </div>
        </div>`;
        })()}

        <!-- CARD 6: HUB HYDROGEN (H₂) CRYO TANK -->
        ${hubConsoleTab !== "energy" ? "" : (() => {
          const h2Cur = Number(facility.h2StoredKg) || 0;
          const h2Cap = getHubHydrogenStorageCapacityKg(facility);
          const h2Rate = getHubWholesaleHydrogenPrice(selectedHub.id, S);
          const h2Pct = Math.min(100, (h2Cur / Math.max(1, h2Cap)) * 100);
          return `
        <div style="background:var(--bg); border:1px solid rgba(56,189,248,0.28); border-radius:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">H₂ CRYO TANK</span>
            <span style="font-size:10.5px; font-weight:900; color:${h2Cur < 100 ? '#ef4444' : '#38bdf8'}; font-family:var(--font-mono);">
              ${Math.round(h2Cur).toLocaleString()} / ${h2Cap.toLocaleString()} kg
            </span>
          </div>
          <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${h2Pct}%; height:100%; background:linear-gradient(90deg, #0284c7, #38bdf8); border-radius:2px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">
              Bulk: <b style="color:var(--tx);">$${h2Rate.toFixed(2)}/kg</b>
            </div>
            <button class="btn alt" style="padding:2px 8px; font-size:10.5px; font-weight:900; color:#38bdf8; border-color:rgba(56,189,248,0.45);" data-act="open-hub-h2-modal" data-hub-id="${selectedHub.id}">
              🧪 ORDER H₂
            </button>
          </div>
        </div>`;
        })()}

      </div>

      <!-- Quick Hub Fleet Action Bar -->
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; background:var(--bg); border:1px solid var(--line); border-radius:5px; padding:6px 8px;">
        <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); display:flex; align-items:center; gap:4px;">
          <span>⚡</span>
          <span>Auto-refuels &amp; charges parked fleet at departure.</span>
        </div>
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <button class="btn alt" style="padding:3px 10px; font-size:10.5px; font-weight:900; color:var(--blu); border-color:rgba(56,189,248,0.45);" data-act="open-hub-route-manager" data-hub-id="${selectedHub.id}">
            🛣️ ROUTES (${(S.hubRoutes?.[selectedHub.id] || []).length})
          </button>
          <button class="btn ${showHubJobsBoard ? 'gold' : 'alt'}" style="padding:3px 10px; font-size:10.5px; font-weight:900; ${showHubJobsBoard ? '' : 'color:var(--gold); border-color:rgba(13, 148, 136,0.5);'}" data-act="toggle-garage-hub-jobs">
            📦 HUB JOBS (${(S.hubJobs?.[selectedHub.id] || []).length})
          </button>
          <button class="btn alt" style="padding:3px 8px; font-size:10.5px; font-weight:800; color:var(--grn); border-color:rgba(16,185,129,0.4);" data-act="hub-bulk-refuel-fleet" data-hub-id="${selectedHub.id}">
            ⚡ SERVICE FLEET (${selectedHub.city})
          </button>
        </div>
      </div>

      ${hubConsoleTab !== "overview" ? "" : renderHubStorageSection(S, selectedHub.id, selectedHub.city, facility)}

      ${showHubJobsBoard ? (() => {
        const hubJobs = S.hubJobs?.[selectedHub.id] || [];
        const nextRefreshAt = S.hubJobsNextRefreshAt?.[selectedHub.id] || (Date.now() + HUB_JOB_REFRESH_INTERVAL_MS);
        const diffSec = Math.max(0, Math.floor((nextRefreshAt - Date.now()) / 1000));
        const rMins = Math.floor(diffSec / 60);
        const rSecs = diffSec % 60;
        const refreshEtaStr = `${rMins}:${rSecs.toString().padStart(2, '0')}`;
        return `
          <div style="margin-top:10px; padding-top:10px; border-top:1px solid rgba(13, 148, 136,0.25);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
              <div>
                <span style="font-size:10px; font-weight:900; color:var(--gold); letter-spacing:0.8px; text-transform:uppercase; font-family:var(--font-mono);">
                  📦 ${selectedHub.city} TERMINAL FREIGHT BOARD (${hubJobs.length} / 10)
                </span>
                <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                  Next auto-refresh in <b style="color:var(--gold); font-variant-numeric:tabular-nums;" data-job-refresh-eta="${nextRefreshAt}">${refreshEtaStr}</b>
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button class="btn alt" style="padding:4px 10px; font-size:10.5px; font-weight:800; border-color:var(--gold); color:var(--gold);" data-act="garage-refresh-hub-jobs" data-hub-id="${selectedHub.id}">
                  🔄 Refresh $${HUB_JOB_REFRESH_FEE}
                </button>
                <button class="btn alt" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="toggle-garage-hub-jobs">
                  ✕
                </button>
              </div>
            </div>

            ${hubJobs.length > 0 ? hubJobs.map((j: any) => renderJobCard(S, j)).join('') : `
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:20px; text-align:center; color:var(--mu); font-size:10px; font-family:var(--font-mono);">
                NO HUB-ORIGINATED LOADS CURRENTLY AVAILABLE AT ${selectedHub.city.toUpperCase()}.
                <br/><br/>
                <button class="btn gold" style="padding:6px 14px; font-size:10.5px; font-weight:900;" data-act="garage-refresh-hub-jobs" data-hub-id="${selectedHub.id}">
                  GENERATE LOADS ($${HUB_JOB_REFRESH_FEE})
                </button>
              </div>
            `}
          </div>
        `;
      })() : ''}
    </div>

    ${renderWholesaleFuelModal(S)}
    ${renderWholesaleH2Modal(S)}
  `;
}
