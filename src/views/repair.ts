import { ic } from '../core/icons';
import { action, fmt, dur, toast } from '../core/ui';
import { refresh, set } from '../core/store';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../domain/trucks/ev-charging';
import { PART_ICONS, PART_LABELS } from '../systems/calc';
import { LOCATIONS, RegionName, resolveTruckRegion } from '../data/world';
import { renderDiagnosticTable } from './repair/diagnostic-table';
import { renderUpgradesAndConsumablesPanel } from './repair/upgrades-panel';
import { VehicleMaintenance, WHOLESALE_PART_DISCOUNT, WHOLESALE_BULK_DISCOUNT } from '../domain/trucks/maintenance';
import { calculateRepairDurationMs, getPartEffectiveCost, PART_BASE_PRICES, startRepair } from '../systems/maintenance';
import { FleetService } from '../application/services/fleet';
import { GameState } from '../types/state';
import { Truck } from '../domain/trucks/trucks.types';
import { getOwnedHubsInRegion, isRegionUnlocked, REGIONAL_HUBS } from '../domain/logistics/network';
import { canStorePartsInHub, getHubFacility } from '../domain/hubs/hub-facility';
import { recordTransaction } from '../core/ledger';

let selectedPartsSet = new Set<string>();
let workshopTab: 'scan' | 'bay' | 'upgrade' | 'queue' | 'parts' = 'scan';
let lastScanTimestamp: number = Date.now();
let isScanningAnimation: boolean = false;
export let repairRegionFilter: RegionName = 'Africa';
let repairHubId: string | null = null;

function getHubCode(city: string): string {
  return String(city || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'HUB';
}

action('repair-region', d => {
  const region = (d as any).region as RegionName | undefined;
  if (region) {
    repairRegionFilter = region;
    repairHubId = null;
    const S = (window as any).__getStore?.();
    if (S) S.repairHubId = null;
  }
  refresh();
});

action('repair-hub', d => {
  const hubId = (d as any).hubId as string | undefined;
  repairHubId = hubId || null;
  const S = (window as any).__getStore?.();
  if (S) {
    S.repairHubId = repairHubId;
    S.repairTruckId = null;
  }
  refresh();
});

action('back-to-garage', () => {
  const S = (window as any).__getStore?.();
  if (S) {
    S.tab = 'garage';
    refresh();
  }
});

action('set-workshop-mode', d => {
  workshopTab = (d as any).tab as ('scan' | 'bay' | 'upgrade' | 'queue' | 'parts');
  const S = (window as any).__getStore?.();
  if (S) S.workshopTab = workshopTab;
  refresh();
});

action('workshop-buy-part', d => {
  const hubId = (d as any).hubId as string;
  const partKey = (d as any).part as string;
  const qty = Math.max(1, parseInt((d as any).qty || '1', 10));
  if (!hubId || !partKey) return;

  set(S => {
    const cap = canStorePartsInHub(S, hubId, qty);
    if (!cap.ok) {
      toast(`Parts Rack Full (${cap.current}/${cap.capacity}). Upgrade Hub Level for more storage.`, 'err');
      return;
    }
    const base = PART_BASE_PRICES[partKey] || 1000;
    const rate = qty >= 4 ? WHOLESALE_BULK_DISCOUNT : WHOLESALE_PART_DISCOUNT;
    const totalCost = Math.round(base * rate * qty);
    if ((S.money || 0) < totalCost) {
      toast(`Insufficient funds. Requires $${totalCost.toLocaleString()}.`, 'err');
      return;
    }
    const fac = getHubFacility(S, hubId);
    if (!fac.partsInventory) fac.partsInventory = {};
    fac.partsInventory[partKey] = (fac.partsInventory[partKey] || 0) + qty;
    recordTransaction(S, 'expense_purchase', -totalCost, `Wholesale Parts (${qty}x ${PART_LABELS[partKey] || partKey}) → ${hubId}`);
    toast(`Stocked ${qty}x ${PART_LABELS[partKey] || partKey} in hub parts rack (-$${totalCost.toLocaleString()}).`, 'success');
  });
  refresh();
});

action('hoist-truck-to-bay', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const id = +(d as any).id;
  S.repairTruckId = id;
  workshopTab = 'bay';
  S.workshopTab = 'bay';
  selectedPartsSet.clear();
  
  // Auto-select components that need repair for convenience
  const truck = S.fleet?.find((t: any) => t.id === id);
  if (truck) {
    const isEv = isElectricTruckModel(TRUCK_MODELS[truck.modelId]);
    Object.entries(truck.components || {}).forEach(([p, comp]: [string, any]) => {
      if (isEv && (p === 'fuelFilter' || p === 'airFilter' || p === 'oilFilter')) return;
      const h = typeof comp === 'number' ? comp : comp?.health ?? 100;
      if (h < 90) selectedPartsSet.add(p);
    });
    if (!isEv && (truck.fluids?.oil || 40) < 25) selectedPartsSet.add('oil');
    if ((truck.fluids?.coolant || 100) < 60) selectedPartsSet.add('coolant');
    if (!isEv && (truck.fluids?.adBlue || 100) < 50) selectedPartsSet.add('adBlue');
  }
  refresh();
});

action('run-fleet-scan', () => {
  isScanningAnimation = true;
  refresh();
  setTimeout(() => {
    isScanningAnimation = false;
    lastScanTimestamp = Date.now();
    toast('Fleet OBD-II Diagnostic Scan Completed: All ECU telemetry synchronized!', 'success');
    refresh();
  }, 600);
});

action('toggle-repair-part', d => {
  const part = (d as any).part;
  if (selectedPartsSet.has(part)) {
    selectedPartsSet.delete(part);
  } else {
    selectedPartsSet.add(part);
  }
  refresh();
});

action('select-all-parts', () => {
  const S = (window as any).__getStore?.();
  const truck = S?.fleet?.find((t: any) => t.id === S.repairTruckId);
  if (!truck) return;
  const isEv = isElectricTruckModel(TRUCK_MODELS[truck.modelId]);
  selectedPartsSet.clear();
  Object.keys(truck.components).forEach(p => {
    if (isEv && (p === 'fuelFilter' || p === 'airFilter' || p === 'oilFilter')) return;
    selectedPartsSet.add(p);
  });
  (isEv ? ['coolant'] : ['oil', 'coolant', 'adBlue']).forEach(p => selectedPartsSet.add(p));
  refresh();
});

action('select-worn-parts', () => {
  const S = (window as any).__getStore?.();
  const truck = S?.fleet?.find((t: any) => t.id === S.repairTruckId);
  if (!truck) return;
  const isEv = isElectricTruckModel(TRUCK_MODELS[truck.modelId]);
  selectedPartsSet.clear();
  Object.entries(truck.components).forEach(([k, comp]: [string, any]) => {
    if (isEv && (k === 'fuelFilter' || k === 'airFilter' || k === 'oilFilter')) return;
    const health = typeof comp === 'number' ? comp : comp?.health ?? 100;
    if (health < 95) selectedPartsSet.add(k);
  });
  if (!isEv && (truck.fluids?.oil || 40) < 30) selectedPartsSet.add('oil');
  if ((truck.fluids?.coolant || 100) < 80) selectedPartsSet.add('coolant');
  if (!isEv && (truck.fluids?.adBlue || 100) < 70) selectedPartsSet.add('adBlue');
  refresh();
});

action('clear-repair-parts', () => {
  selectedPartsSet.clear();
  refresh();
});

action('submit-repair', () => {
  const S = (window as any).__getStore?.();
  if (!S || !S.repairTruckId) return;
  const parts = Array.from(selectedPartsSet) as string[];
  const success = startRepair(S, S.repairTruckId, parts);
  if (success) {
    selectedPartsSet.clear();
    workshopTab = 'queue';
    S.workshopTab = 'queue';
    refresh();
  }
});

function calculateTruckHealth(truck: any) {
  const isEv = isElectricTruckModel(TRUCK_MODELS[truck.modelId]);
  const healthValues = Object.entries(truck.components || {})
    .filter(([k]) => !(isEv && (k === 'fuelFilter' || k === 'airFilter' || k === 'oilFilter')))
    .map(([, c]: [string, any]) => typeof c === 'number' ? c : c?.health ?? 100);
  const avgHealth = healthValues.length > 0 ? Math.round(healthValues.reduce((a: number, b: number) => a + b, 0) / healthValues.length) : 100;
  const minHealth = healthValues.length > 0 ? Math.min(...healthValues) : 100;
  const lowFluids = (truck.fluids?.coolant ?? 100) < 40 || (!isEv && ((truck.fluids?.oil ?? 40) < 15 || (truck.fluids?.adBlue ?? 100) < 25));

  let statusTier: 'critical' | 'warning' | 'optimal' = 'optimal';
  if (avgHealth < 50 || minHealth < 35 || (truck.fluids?.coolant ?? 100) < 20) {
    statusTier = 'critical';
  } else if (avgHealth < 80 || minHealth < 60 || lowFluids) {
    statusTier = 'warning';
  }
  return { avgHealth, minHealth, lowFluids, statusTier };
}

export default {
  id: 'repair',
  icon: 'wrench',
  hidden: true,
  render(S: any) {
    if (S.activeRegionFilter) {
      repairRegionFilter = S.activeRegionFilter;
      delete S.activeRegionFilter;
    }

    const fleet = S.fleet || [];
    if (S.workshopTab) {
      workshopTab = S.workshopTab;
    }

    const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
    const unlockedRegions = allRegions.filter(r => isRegionUnlocked(S, r));
    const regions: RegionName[] = unlockedRegions.length > 0 ? unlockedRegions : ['Africa'];

    if (S.repairHubId) {
      repairHubId = S.repairHubId;
      const targetHub = REGIONAL_HUBS.find(h => h.id === repairHubId);
      if (targetHub && regions.includes(targetHub.region)) {
        repairRegionFilter = targetHub.region;
      }
    }

    if (!regions.includes(repairRegionFilter)) {
      repairRegionFilter = regions[0];
    }

    const fleetInRegion = fleet.filter((t: any) => resolveTruckRegion(t) === repairRegionFilter);
    const ownedHubsInRegion = getOwnedHubsInRegion(S, repairRegionFilter);

    if (!repairHubId || !ownedHubsInRegion.some(h => h.id === repairHubId)) {
      repairHubId = ownedHubsInRegion[0]?.id || null;
      S.repairHubId = repairHubId;
    }

    const selectedHub = repairHubId
      ? ownedHubsInRegion.find(h => h.id === repairHubId) || null
      : null;

    const fleetInScope = selectedHub
      ? fleetInRegion.filter((t: any) => String(t.loc || '').toUpperCase() === selectedHub.city.toUpperCase())
      : [];

    const allRepairs = S.repairs || [];
    const repairsQueue = selectedHub
      ? allRepairs.filter((r: any) => {
          if (r.hubId) return r.hubId === selectedHub.id;
          const rt = fleet.find((x: any) => x.id === r.truckId);
          return rt && String(rt.loc || '').toUpperCase() === selectedHub.city.toUpperCase();
        })
      : [];

    const activeRepairTruckIds = new Set(repairsQueue.map((r: any) => r.truckId));
    const workingBayTrucks = fleetInScope.filter((t: any) => t.status === 'repair' || activeRepairTruckIds.has(t.id));

    let truck = S.repairTruckId
      ? fleetInScope.find((t: any) => t.id === S.repairTruckId) || null
      : null;
    if (!truck && workingBayTrucks.length > 0) {
      truck = workingBayTrucks[0];
    }
    if (S.repairTruckId && !truck) {
      S.repairTruckId = null;
    }
    const availableBayTrucks = workingBayTrucks.some((t: any) => t.id === truck?.id)
      ? workingBayTrucks
      : (truck ? [truck, ...workingBayTrucks] : workingBayTrucks);
    const model = truck ? TRUCK_MODELS[truck.modelId] : null;
    const now = Date.now();

    // Fleet Diagnostic Statistics across units in this hub/scope
    let criticalCount = 0;
    let warningCount = 0;
    let optimalCount = 0;

    fleetInScope.forEach((t: any) => {
      const { statusTier } = calculateTruckHealth(t);
      if (statusTier === 'critical') criticalCount++;
      else if (statusTier === 'warning') warningCount++;
      else optimalCount++;
    });

    // Calculate total cost and duration for selected parts on the active bay truck
    let totalCost = 0;
    let totalSavings = 0;
    const selectedPartsList = Array.from(selectedPartsSet) as string[];
    if (truck && workshopTab === 'bay') {
      selectedPartsList.forEach(part => {
        const eff = getPartEffectiveCost(S, truck, part);
        totalCost += eff.cost;
        totalSavings += Math.max(0, eff.retailCost - eff.cost);
      });
    }
    const durationMs = truck ? calculateRepairDurationMs(truck, selectedPartsList, S) : 0;
    const facilityInfo = truck ? VehicleMaintenance.getRepairFacilityInfo(S, truck) : null;

    return `
      <div class="view" style="padding-bottom:100px;">
        <!-- Top Back Navigation & Facility Banner -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <button class="btn alt" style="padding:6px 12px; font-size:11px; font-weight:800; display:flex; align-items:center; gap:6px;" data-act="back-to-garage">
            ← BACK TO FLEET DEPOT
          </button>
          <span style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">
            CERTIFIED SAE J1939 WORKSHOP
          </span>
        </div>

        <!-- Heavy Fleet Mechanic Workshop Command Header -->
        <div class="header-banner" style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:14px; margin-bottom:12px; box-shadow:0 8px 24px rgba(0,0,0,0.5);">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="width:36px; height:36px; background:var(--gold); color:#0b1120; border-radius:8px; display:grid; place-items:center; font-size:20px; font-weight:900;">
                ${ic('wrench')}
              </div>
              <div>
                <div style="font-size:10.5px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase; font-family:var(--font-mono);">COMMERCIAL FLEET SERVICE</div>
                <h2 style="margin:0; font-size:17px; font-weight:900; color:var(--tx);">Heavy Vehicle Mechanic Workshop</h2>
              </div>
            </div>
            <button class="btn gold" style="padding:6px 12px; font-size:10px; font-weight:900; display:flex; align-items:center; gap:6px;" data-act="run-fleet-scan" ${isScanningAnimation ? 'disabled' : ''}>
              <span>⚡</span> ${isScanningAnimation ? 'SCANNING FLEET...' : 'RUN OBD-II SCAN'}
            </button>
          </div>

          <!-- Diagnostic Health Tiles -->
          <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px;">
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
              <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">UNITS INSPECTED</div>
              <div style="font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono); margin-top:2px;">
                ${fleetInRegion.length} <span style="font-size:10.5px; color:var(--mu);">in ${repairRegionFilter}</span>
              </div>
            </div>
            <div style="background:var(--bg); border:1px solid ${criticalCount > 0 ? 'rgba(239,68,68,0.5)' : 'var(--line)'}; border-radius:8px; padding:8px 6px; text-align:center;">
              <div style="font-size:10.5px; font-weight:800; color:${criticalCount > 0 ? '#ef4444' : 'var(--mu)'}; text-transform:uppercase;">CRITICAL FAULTS</div>
              <div style="font-size:13px; font-weight:900; color:${criticalCount > 0 ? '#ef4444' : 'var(--tx)'}; font-family:var(--font-mono); margin-top:2px;">
                ${criticalCount} <span style="font-size:10.5px; color:var(--mu);">&lt; 50%</span>
              </div>
            </div>
            <div style="background:var(--bg); border:1px solid ${warningCount > 0 ? 'rgba(13, 148, 136,0.5)' : 'var(--line)'}; border-radius:8px; padding:8px 6px; text-align:center;">
              <div style="font-size:10.5px; font-weight:800; color:${warningCount > 0 ? 'var(--gold)' : 'var(--mu)'}; text-transform:uppercase;">SERVICE DUE</div>
              <div style="font-size:13px; font-weight:900; color:${warningCount > 0 ? 'var(--gold)' : 'var(--tx)'}; font-family:var(--font-mono); margin-top:2px;">
                ${warningCount} <span style="font-size:10.5px; color:var(--mu);">Wear</span>
              </div>
            </div>
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
              <div style="font-size:10.5px; font-weight:800; color:var(--grn); text-transform:uppercase;">ROAD READY</div>
              <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">
                ${optimalCount} <span style="font-size:10.5px; color:var(--mu);">Mint</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Region Filter Pills (When inside a hub workshop, only show that hub's region) -->
        ${(() => {
          const visibleRegions = selectedHub ? [selectedHub.region] : regions;
          return `
            <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:8px;">
              ${visibleRegions.map(r => {
                return `
                  <button class="btn ${repairRegionFilter === r ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap;" data-act="repair-region" data-region="${r}">
                    ${r.toUpperCase()}
                  </button>
                `;
              }).join('')}
            </div>
          `;
        })()}

        <!-- Owned Hub Workshop Selector -->
        <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:10px;">
          ${ownedHubsInRegion.map(h => {
            const atHubCount = fleetInRegion.filter((t: any) => String(t.loc || '').toUpperCase() === h.city.toUpperCase()).length;
            const active = repairHubId === h.id;
            const code = getHubCode(h.city);
            return `
              <button class="btn ${active ? 'gold' : 'alt'}" title="${h.name}" style="padding:5px 10px; font-size:10.5px; font-weight:800; white-space:nowrap;" data-act="repair-hub" data-hub-id="${h.id}">
                🏭 ${code} (${atHubCount})
              </button>
            `;
          }).join('')}
        </div>

        ${selectedHub ? (() => {
          const hubFac = getHubFacility(S, selectedHub.id);
          const bayCapacity = VehicleMaintenance.getHubWorkshopBayCapacity(S, selectedHub.id);
          const activeHoists = VehicleMaintenance.getHubActiveHoistCount(S, selectedHub.id);
          const mechanicCount = VehicleMaintenance.getHubMechanicCount(S, selectedHub.id);
          const stockCount = Object.values(hubFac.partsInventory || {}).reduce((sum: number, q: any) => sum + Number(q || 0), 0);
          const hubCode = getHubCode(selectedHub.city);
          return `
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; padding:8px 12px; margin-bottom:12px; background:var(--bg); border:1px solid var(--line); border-radius:8px; font-size:10px; font-family:var(--font-mono);">
              <div title="${selectedHub.name}"><b style="color:var(--gold);">${hubCode}</b> · Workshop Lv.${hubFac.workshopLevel || 1}</div>
              <div style="display:flex; flex-wrap:wrap; gap:12px; color:var(--mu);">
                <span>Hoist Bays: <b style="color:${activeHoists >= bayCapacity ? '#ef4444' : 'var(--grn)'};">${activeHoists}/${bayCapacity}</b></span>
                <span>Parts Rack: <b style="color:var(--tx);">${stockCount} units</b></span>
                <span>Mechanics Crew: <b style="color:var(--blu);">${mechanicCount} assigned</b></span>
              </div>
            </div>
          `;
        })() : ''}

        <!-- Workshop Navigation Tabs -->
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px;">
          <button class="btn ${workshopTab === 'scan' ? 'gold' : 'alt'}" style="flex:1; min-width:120px; padding:8px; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="set-workshop-mode" data-tab="scan">
            <span>🔍</span> FLEET DIAGNOSTIC SCAN
          </button>
          <button class="btn ${workshopTab === 'bay' ? 'gold' : 'alt'}" style="flex:1; min-width:120px; padding:8px; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="set-workshop-mode" data-tab="bay">
            <span>🔧</span> HYDRAULIC LIFT BAY ${truck ? `(#${truck.id})` : ''}
          </button>
          <button class="btn ${workshopTab === 'upgrade' ? 'gold' : 'alt'}" style="padding:8px 12px; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="set-workshop-mode" data-tab="upgrade">
            <span>⚡</span> UPGRADE ${truck ? `(#${truck.id})` : ''}
          </button>
          <button class="btn ${workshopTab === 'parts' ? 'gold' : 'alt'}" style="padding:8px 12px; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="set-workshop-mode" data-tab="parts">
            <span>📦</span> PARTS STORAGE ${selectedHub ? `(${Object.values(getHubFacility(S, selectedHub.id).partsInventory || {}).reduce((s: number, q: any) => s + Number(q || 0), 0)})` : ''}
          </button>
          <button class="btn ${workshopTab === 'queue' ? 'gold' : 'alt'}" style="padding:8px 12px; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="set-workshop-mode" data-tab="queue">
            <span>⏱️</span> ACTIVE QUEUE (${repairsQueue.length})
          </button>
        </div>

        <!-- TAB 1: FLEET DIAGNOSTIC SCAN VIEW -->
        ${workshopTab === 'scan' ? `
          ${renderDiagnosticTable(S, repairsQueue, lastScanTimestamp, repairRegionFilter, fleetInScope)}
        ` : workshopTab === 'bay' ? `
          <!-- TAB 2: ACTIVE HYDRAULIC LIFT & REPAIR BAY -->
          ${!truck ? `
            <div class="card" style="padding:24px; text-align:center; background:var(--bg); border-radius:10px;">
              <div style="font-size:12px; font-weight:900; color:var(--gold); margin-bottom:6px;">🔧 HYDRAULIC LIFT BAY — EMPTY</div>
              <div style="font-size:10px; color:var(--mu); margin-bottom:14px;">
                No truck is currently being worked on at ${selectedHub ? getHubCode(selectedHub.city) : 'this workshop'}. Select a truck from the Fleet Diagnostic Scan to hoist it onto a bay.
              </div>
              <button class="btn gold" style="padding:7px 14px; font-size:10px; font-weight:900;" data-act="set-workshop-mode" data-tab="scan">
                🔍 GO TO DIAGNOSTIC SCAN
              </button>
            </div>
          ` : `
            <!-- Hoist Bay Switcher Bar -->
            <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px 12px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase;">BAY #1 HYDRAULIC HOIST:</span>
                <span style="font-size:12px; font-weight:900; color:var(--tx);">${truck.name}</span>
              </div>
              <div style="display:flex; gap:4px; align-items:center;">
                <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-right:4px;">SWITCH UNIT:</span>
                ${availableBayTrucks.map((flt: any) => `
                  <button class="btn ${flt.id === truck?.id ? 'gold' : 'alt'}" style="padding:2px 8px; font-size:10.5px; font-weight:800;" data-act="hoist-truck-to-bay" data-id="${flt.id}">
                    #${flt.id}
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- Truck In Bay Overview Card -->
            <div class="card" style="margin-bottom:16px; border-color:var(--gold); background:var(--s1);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                  <h3 style="margin:0; font-size:16px; color:var(--tx);">${truck.name}</h3>
                  <div style="font-size:11px; color:var(--gold); font-weight:700; margin-top:2px;">
                    ${model?.brand} ${model?.name} · Odometer: <span data-truck-odo="${truck.id}">${Math.round(truck.odometer).toLocaleString()} km</span> · Base: ${truck.loc}
                  </div>
                  ${facilityInfo ? `
                    <div style="display:inline-flex; align-items:center; gap:6px; margin-top:6px; padding:3px 8px; border-radius:6px; font-size:10px; font-weight:800; background:${facilityInfo.atOwnedHub ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)'}; color:${facilityInfo.atOwnedHub ? 'var(--grn)' : '#f59e0b'}; border:1px solid ${facilityInfo.atOwnedHub ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)'};">
                      ${facilityInfo.atOwnedHub ? '🏭' : '⚠️'} ${facilityInfo.label}${!facilityInfo.atOwnedHub ? ' · HQ Stock Unavailable' : ''}
                    </div>
                  ` : ''}
                </div>
                <div style="text-align:right;">
                  <div style="font-size:11px; font-weight:900; color:${truck.status === 'repair' ? '#ef4444' : 'var(--grn)'}; text-transform:uppercase;">
                    Status: ${truck.status}
                  </div>
                </div>
              </div>

              ${truck.status === 'repair' ? `
                <div style="background:rgba(239,68,68,0.1); border:1px solid #ef4444; border-radius:8px; padding:12px; text-align:center; color:#ef4444; font-weight:700; font-size:12px; margin-bottom:12px;">
                  🛠️ This truck is currently undergoing maintenance on the Hydraulic Lift and is unavailable for dispatch until service completes.
                </div>
              ` : repairsQueue.some((r: any) => r.truckId === truck.id && r.scheduled) ? `
                <div style="background:rgba(56,189,248,0.1); border:1px solid var(--blu); border-radius:8px; padding:12px; text-align:center; color:var(--blu); font-weight:700; font-size:12px; margin-bottom:12px;">
                  🕒 SERVICE PRE-PAID & SCHEDULED: This truck is queued. It will automatically be hoisted into the bay the moment it completes its current transit.
                </div>
              ` : truck.status === 'busy' ? `
                <div style="background:rgba(245,158,11,0.1); border:1px solid #f59e0b; border-radius:8px; padding:10px 14px; text-align:left; color:#f59e0b; font-weight:600; font-size:11px; margin-bottom:12px; display:flex; align-items:center; gap:8px;">
                  <span style="font-size:18px;">🛣️</span>
                  <div>
                    <b style="color:var(--tx);">VEHICLE CURRENTLY EN-ROUTE ON HIGHWAY:</b> Select wear parts below to <b>Pre-Pay & Reserve</b> maintenance. The service bay crew will hoist the rig immediately upon return.
                  </div>
                </div>
              ` : ''}
              ${truck.status === 'repair' || repairsQueue.some((r: any) => r.truckId === truck.id && r.scheduled) ? '' : `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                  <div style="font-size:11px; font-weight:700; color:var(--mu);">Select components to service / repair:</div>
                  <div style="display:flex; gap:6px;">
                    <button class="btn gold" style="font-size:10.5px; padding:4px 8px;" data-act="select-worn-parts">Select Worn Only</button>
                    <button class="btn alt" style="font-size:10.5px; padding:4px 8px;" data-act="select-all-parts">Select All</button>
                    <button class="btn alt" style="font-size:10.5px; padding:4px 8px;" data-act="clear-repair-parts">Clear</button>
                  </div>
                </div>

                <!-- Component Checklist Grid -->
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
                  ${Object.entries(truck.components)
                    .filter(([key]) => !isElectricTruckModel(model) || (key !== 'fuelFilter' && key !== 'airFilter' && !(key === 'oilFilter' && (model?.oilCapacity ?? 0) === 0)))
                    .map(([key, comp]: [string, any]) => {
                    const health = Math.round(typeof comp === 'number' ? comp : comp?.health ?? 100);
                    const isSelected = selectedPartsSet.has(key);
                    const isMint = health >= 100;
                    const eff = getPartEffectiveCost(S, truck, key);
                    const activePartsInv = selectedHub ? (getHubFacility(S, selectedHub.id).partsInventory || {}) : (S.partsInventory || {});
                    const stock = activePartsInv[key] || 0;
                    
                    return `
                      <div class="card" style="padding:10px; border:1px solid ${isSelected ? 'var(--gold)' : 'var(--line)'}; background:${isSelected ? 'rgba(13, 148, 136,0.08)' : 'var(--bg)'}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" data-act="toggle-repair-part" data-part="${key}">
                        <div>
                          <div style="font-size:11px; font-weight:800; color:var(--tx);">${PART_LABELS[key] || key}</div>
                          <div style="font-size:10px; color:${health < 50 ? '#ef4444' : health < 75 ? 'var(--gold)' : 'var(--grn)'}; font-weight:700;">Health: ${health}%</div>
                          ${stock > 0 ? `<div style="font-size:10.5px; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">📦 In Stock: ${stock}</div>` : ''}
                        </div>
                        <div style="text-align:right;">
                          <div style="font-size:11px; font-weight:900; color:${isMint ? 'var(--grn)' : eff.fromInventory ? 'var(--grn)' : 'var(--gold)'};">
                            ${isMint ? 'MINT' : eff.fromInventory ? '$' + eff.cost + ' (Stock)' : '$' + eff.cost.toLocaleString()}
                          </div>
                          <div style="font-size:10.5px; color:var(--accent); font-weight:700; margin-top:2px;">${isSelected ? '☑ SELECTED' : '☐ Select'}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}

                  <!-- Fluid Consumables Checklist -->
                  ${(isElectricTruckModel(model)
                    ? [{ key: 'coolant', label: 'HV Battery Thermal Coolant Flush', val: Math.round(truck.fluids.coolant ?? 100) }]
                    : [
                        { key: 'oil', label: 'Engine Oil Flush & Refill', val: Math.round(((truck.fluids.oil ?? (model?.oilCapacity || 40)) / (model?.oilCapacity || 40)) * 100) },
                        { key: 'coolant', label: 'Heavy Duty Coolant Flush', val: Math.round(truck.fluids.coolant ?? 100) },
                        { key: 'adBlue', label: 'DEF / AdBlue Top-Up', val: Math.round(truck.fluids.adBlue ?? 100) }
                      ]
                  ).map(fluid => {
                    const isSelected = selectedPartsSet.has(fluid.key);
                    const isFull = fluid.val >= 99;
                    const eff = getPartEffectiveCost(S, truck, fluid.key);
                    const activePartsInv = selectedHub ? (getHubFacility(S, selectedHub.id).partsInventory || {}) : (S.partsInventory || {});
                    const stock = activePartsInv[fluid.key] || 0;

                    return `
                      <div class="card" style="padding:10px; border:1px solid ${isSelected ? 'var(--gold)' : 'var(--line)'}; background:${isSelected ? 'rgba(13, 148, 136,0.08)' : 'var(--bg)'}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" data-act="toggle-repair-part" data-part="${fluid.key}">
                        <div>
                          <div style="font-size:11px; font-weight:800; color:var(--tx);">${fluid.label}</div>
                          <div style="font-size:10px; color:${fluid.val < 30 ? '#ef4444' : 'var(--grn)'}; font-weight:700;">Level: ${fluid.val}%</div>
                          ${stock > 0 ? `<div style="font-size:10.5px; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">📦 In Stock: ${stock}</div>` : ''}
                        </div>
                        <div style="text-align:right;">
                          <div style="font-size:11px; font-weight:900; color:${isFull ? 'var(--grn)' : eff.fromInventory ? 'var(--grn)' : 'var(--gold)'};">
                            ${isFull ? 'FULL' : eff.fromInventory ? '$' + eff.cost + ' (Stock)' : '$' + eff.cost}
                          </div>
                          <div style="font-size:10.5px; color:var(--accent); font-weight:700; margin-top:2px;">${isSelected ? '☑ SELECTED' : '☐ Select'}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>

                ${(() => {
                  const isEnRoute = truck.status === 'busy';
                  const isRepairing = truck.status === 'repair';
                  
                  return `
                    <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:14px; display:flex; justify-content:space-between; align-items:center;">
                      <div>
                        <div style="font-size:10px; color:var(--mu); text-transform:uppercase;">${isEnRoute ? 'Scheduled' : 'Estimated'} Service Payout</div>
                        <div style="font-size:20px; font-weight:900; color:var(--gold);">$${totalCost.toLocaleString()}</div>
                        ${totalSavings > 0 ? `<div style="font-size:10.5px; color:var(--grn); font-weight:800;">✓ Saved $${totalSavings.toLocaleString()} using HQ Warehouse inventory stock!</div>` : ''}
                        <div style="font-size:10px; color:var(--accent); font-weight:700; margin-top:2px;">⏱️ Duration: ${Math.round(durationMs / 1000)}s on Hydraulic Lift</div>
                        ${isEnRoute ? `<div style="font-size:10px; color:var(--blu); font-weight:700; margin-top:2px;">🕒 Unit is En-Route. Service will start upon arrival.</div>` : ''}
                      </div>
                      <button class="btn gold" style="padding:10px 20px; font-size:12px; font-weight:900;" data-act="submit-repair" ${totalCost === 0 && selectedPartsSet.size === 0 || isRepairing ? 'disabled' : ''}>
                        ${isEnRoute ? 'PRE-PAY & SCHEDULE' : 'PAY & LOWER HOIST'}
                      </button>
                    </div>
                  `;
                })()}
              `}
            </div>
          `}
        ` : workshopTab === 'upgrade' ? `
          <!-- TAB: SEPARATE UPGRADE & TUNING BAY (SCOPED TO SELECTED TRUCK ONLY) -->
          ${!truck ? `
            <div class="card" style="padding:24px; text-align:center; background:var(--bg); border-radius:10px;">
              <div style="font-size:12px; font-weight:900; color:var(--blu); margin-bottom:6px;">⚡ UPGRADE BAY — NO UNIT SELECTED</div>
              <div style="font-size:10px; color:var(--mu); margin-bottom:14px;">
                Click ⚡ UPGRADE on a specific truck in the Hub Garage or Fleet Diagnostic Scan to upgrade that truck.
              </div>
              <button class="btn gold" style="padding:7px 14px; font-size:10px; font-weight:900;" data-act="set-workshop-mode" data-tab="scan">
                🔍 GO TO DIAGNOSTIC SCAN
              </button>
            </div>
          ` : `
            <div class="card" style="padding:12px 14px; background:var(--s1); margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                  <div style="font-size:10px; color:var(--blu); font-weight:900; text-transform:uppercase;">⚡ UPGRADE & TUNING BAY · UNIT #${truck.id}</div>
                  <div style="font-size:15px; font-weight:900;">${truck.name} <span style="font-size:11px; color:var(--mu); font-weight:600;">(${model?.brand || ''} ${model?.name || ''})</span></div>
                </div>
                <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="set-workshop-mode" data-tab="bay">
                  🔧 SWITCH TO REPAIR BAY
                </button>
              </div>
            </div>
            ${renderUpgradesAndConsumablesPanel(S, truck, TRUCK_MODELS[truck.modelId])}
          `}
        ` : workshopTab === 'parts' ? `
          <!-- TAB 3: HUB SPARE PARTS STORAGE RACK -->
          ${!selectedHub ? `
            <div class="card" style="padding:28px; text-align:center; color:var(--mu); background:var(--bg); border-radius:10px;">
              Select an owned hub above to inspect its local spare parts storage rack.
            </div>
          ` : (() => {
            const hubFac = getHubFacility(S, selectedHub.id);
            const cap = canStorePartsInHub(S, selectedHub.id, 0);
            const inv = hubFac.partsInventory || {};
            const storedParts = Object.entries(inv).filter(([, qty]) => Number(qty) > 0);
            const pct = cap.capacity > 0 ? Math.min(100, Math.round((cap.current / cap.capacity) * 100)) : 0;
            return `
              <div class="card" style="padding:14px; background:var(--s1);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                  <div>
                    <div style="font-size:12px; font-weight:900; color:var(--gold);">📦 ${getHubCode(selectedHub.city)} — Spare Parts Storage Rack</div>
                    <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                      Stored: <b style="color:var(--tx);">${cap.current}/${cap.capacity} units</b> (${pct}%) · Used automatically during repairs at this hub (labor-only fee)
                    </div>
                  </div>
                  <button class="btn gold" style="padding:6px 12px; font-size:10.5px; font-weight:900;" data-act="store-open" data-id="parts">
                    + RESTOCK IN PARTS STORE
                  </button>
                </div>

                <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden; margin-bottom:12px;">
                  <div style="width:${pct}%; height:100%; background:${pct >= 90 ? '#ef4444' : 'var(--grn)'};"></div>
                </div>

                ${storedParts.length === 0 ? `
                  <div style="padding:20px; text-align:center; color:var(--mu); background:var(--bg); border:1px dashed var(--line); border-radius:8px; font-size:11px; font-family:var(--font-mono);">
                    Parts storage rack is empty at ${selectedHub.city}. Purchase wholesale spare parts in the OEM Parts Store to stock this hub.
                  </div>
                ` : `
                  <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(125px, 1fr)); gap:6px;">
                    ${storedParts.map(([partKey, qty]) => {
                      const icon = PART_ICONS[partKey] || '🔧';
                      return `
                        <div style="background:var(--bg); border:1px solid rgba(34,197,94,0.35); border-radius:6px; padding:7px 8px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
                          <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                            <span style="font-size:14px; line-height:1; flex-shrink:0;">${icon}</span>
                            <div style="min-width:0;">
                              <div style="font-size:10px; font-weight:800; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${PART_LABELS[partKey] || partKey}</div>
                              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">In Rack</div>
                            </div>
                          </div>
                          <div style="font-size:12px; font-weight:900; font-family:var(--font-mono); color:var(--grn); flex-shrink:0;">${qty}x</div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                `}
              </div>
            `;
          })()}
        ` : `
          <!-- TAB 4: ACTIVE REPAIR BAY QUEUE -->
          <div class="card" style="padding:14px; background:var(--s1);">
            <div style="font-size:12px; font-weight:800; color:var(--gold); margin-bottom:10px; display:flex; align-items:center; gap:6px;">
              <span>🛠️ Active Hydraulic Lift Maintenance Queue</span>
              <span style="background:var(--bg); padding:2px 6px; border-radius:4px; font-size:10px; color:var(--mu);">${repairsQueue.length} Trucks</span>
            </div>
            ${repairsQueue.length === 0 ? '<div style="font-size:11px; color:var(--mu); text-align:center; padding:24px;">Repair bay is currently clear. No vehicles on hydraulic hoists.</div>' : 
              repairsQueue.map((rep: any) => {
                const isWaiting = rep.scheduled;
                const timeLeft = Math.max(0, rep.end - now);
                const totalDuration = Math.max(1, rep.end - rep.start);
                const pct = isWaiting ? 0 : Math.min(100, Math.max(0, ((now - rep.start) / totalDuration) * 100));
                
                return `
                  <div style="background:var(--bg); border:1px solid ${isWaiting ? 'var(--blu)' : 'var(--line)'}; border-radius:8px; padding:12px; margin-bottom:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                      <div style="font-size:13px; font-weight:800; color:var(--tx);">${rep.truckName}</div>
                      <div style="font-size:11px; font-weight:800; color:${isWaiting ? 'var(--blu)' : 'var(--gold)'};" ${isWaiting ? '' : `data-eta="${rep.end}"`}>
                        ${isWaiting ? '🕒 WAITING FOR ARRIVAL' : `⏱️ ${dur(timeLeft)} remaining`}
                      </div>
                    </div>
                    <div style="font-size:10px; color:var(--mu); margin-bottom:6px;">Services: ${rep.parts.join(', ').toUpperCase()}</div>
                    ${isWaiting ? '' : `<div class="bar" style="height:6px; background:var(--s2); border-radius:3px; overflow:hidden;"><div style="width:${pct}%; height:100%; background:var(--gold); border-radius:3px; transition:width 1s linear;"></div></div>`}
                  </div>
                `;
              }).join('')}
          </div>
        `}
      </div>
    `;
  }
};
