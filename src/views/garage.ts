import { action, dur, toast } from '../core/ui';
import { refresh, set } from '../core/store';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../domain/trucks/ev-charging';
import { LOCATIONS, REGIONS, RegionName, resolveTruckRegion } from '../data/world';
import { refuel, inspect, transport, expediteTruckDelivery, expediteTrailerDelivery } from '../systems/fleet';
import { upgradeGarage, upgradeGarageCost } from '../systems/offices';
import { openJobSelector, renderJobSelectorOverlay, activeJobSelectorTruckId } from './garage/job-selector';
import { renderRenameModal } from './garage/rename-modal';
import { recordModalDriverId, transferModalDriverId } from './drivers/actions';
import { renderDriverRecordModal } from './drivers/recordModal';
import { renderTransferModal } from './drivers/transferModal';
import { closeGarageDriverModal, getGarageDriverModalId, openGarageDriverModal, renderGarageDriverModal } from './garage/driver-card-modal';
import { renderTelematicsOverlay } from './telematics-modal';
import { getTruckTelematics, getDrivingStateBadge } from '../domain/trucks/trucks.telematics';
import { FleetService } from '../application/services/fleet';
import { FleetManagement } from '../domain/trucks/fleet-management';
import { Truck } from '../domain/trucks/trucks.types';
import { GameState } from '../types/state';
import { bookMaritimeShipping } from '../domain/fleet/shipping';
import { isRegionUnlocked, REGIONAL_HUBS } from '../domain/logistics/network';
import { getTrucksAtHub, isCityUnlockedHub } from '../domain/hubs/hub-facility';
import { getHubRegisteredDrivers } from '../domain/hubs/hub-drivers';
import { renderHubConsole, activeGarageHubId, setActiveGarageHub } from './garage/hub-console';
import { renderHubDriversView } from './garage/hub-drivers';
import { renderTruckCard } from './garage/truck-card';
import { renderHitchModal } from './garage/hitch-modal';
import { DispatchActions } from '../domain/dispatch/actions';
import { CARGO_TYPES } from '../domain/freight/cargo/registry';
import { renderCargoBadge } from '../domain/freight/cargo/cargo-svgs';

let openId: number | null = null, panel: string | null = null;
let hubViewMode: 'fleet' | 'drivers' = 'fleet';
let garagePage = 1;
const TRUCKS_PER_PAGE = 10;
let activeJobsPage = 1;
const ACTIVE_JOBS_PER_PAGE = 8;
let unstationedPage = 1;
const UNSTATIONED_PER_PAGE = 6;
let garageFilter: 'all' | 'parked' | 'transit' | 'repair' = 'all';
export let garageRegionFilter: RegionName = 'Africa';

export function setGarageRegionFilter(r: RegionName) {
  garageRegionFilter = r;
  hubViewMode = 'fleet';
  setActiveGarageHub(''); // Default to Enroute when changing regions
  garagePage = 1;
  activeJobsPage = 1;
  unstationedPage = 1;
  closeGarageDriverModal(true);
  refresh();
}

export function focusGarageTruck(id: number, region?: RegionName) {
  if (region) {
    garageRegionFilter = region;
  }
  hubViewMode = 'fleet';
  setActiveGarageHub('');
  garageFilter = 'all';
  garagePage = 1;
  openId = id;
  panel = null;
  closeGarageDriverModal(true);
}

const getLocInfo = (locKey: string) => {
  if (!locKey) return null;
  const upper = String(locKey).toUpperCase();
  if (LOCATIONS[upper]) return LOCATIONS[upper];
  for (const k of Object.keys(LOCATIONS)) {
    if (k.toUpperCase() === upper || LOCATIONS[k].name.toUpperCase() === upper) {
      return LOCATIONS[k];
    }
  }
  const reg = resolveTruckRegion(locKey);
  return {
    name: locKey,
    region: reg,
    country: REGIONS[reg]?.countryList?.split(',')[0]?.trim() || reg,
    latLng: [50, 5] as [number, number],
    elevation: 10,
    typicalWeather: 'clear' as const,
    terrain: 'highway' as const,
    avgTemp: 15,
    roadGrade: 1,
    description: `${reg} regional logistics depot`
  };
};

action('toggle-job-events', d => {
  set((S: GameState) => {
    const jobId = +(d as any).jobId;
    const job = (S.active || []).find((j: any) => j.id === jobId) as any;
    if (job) {
      job.showEvents = !job.showEvents;
    }
  });
});

action('garage-page-prev', () => {
  if (garagePage > 1) {
    garagePage--;
    refresh();
  }
});

action('garage-page-next', () => {
  garagePage++;
  refresh();
});

action('garage-active-page-prev', () => {
  if (activeJobsPage > 1) {
    activeJobsPage--;
    refresh();
  }
});

action('garage-active-page-next', () => {
  activeJobsPage++;
  refresh();
});

action('garage-unstationed-page-prev', () => {
  if (unstationedPage > 1) {
    unstationedPage--;
    refresh();
  }
});

action('garage-unstationed-page-next', () => {
  unstationedPage++;
  refresh();
});

action('garage-filter', d => {
  garageFilter = (d as any).filter || 'all';
  garagePage = 1;
  refresh();
});

action('garage-region', d => {
  const reg = (d as any).region || 'Africa';
  garageRegionFilter = reg as RegionName;
  hubViewMode = 'fleet';
  setActiveGarageHub('');
  garagePage = 1;
  activeJobsPage = 1;
  unstationedPage = 1;
  refresh();
});

action('garage-region-select', d => {
  const val = (d as any).value || 'Africa';
  garageRegionFilter = val as RegionName;
  hubViewMode = 'fleet';
  setActiveGarageHub('');
  garagePage = 1;
  activeJobsPage = 1;
  unstationedPage = 1;
  refresh();
});

action('set-garage-hub-view', d => {
  hubViewMode = (d as any).view === 'drivers' ? 'drivers' : 'fleet';
  refresh();
});

action('truck-toggle', d => { openId = openId === +(d as any).id ? null : +(d as any).id; panel = null; refresh(); });
action('panel', d => { panel = panel === (d as any).kind ? null : (d as any).kind; refresh(); });
action('refuel', d => refuel(+(d as any).id));
action('set-truck-color', d => FleetService.setTruckColor(+(d as any).id, (d as any).color));

action('set-powertrain-gearbox', d => FleetService.setGearbox(+(d as any).id, (d as any).gearbox));
action('set-powertrain-axle', d => FleetService.setAxleRatio(+(d as any).id, (d as any).ratio));
action('set-powertrain-tires', d => FleetService.setTires(+(d as any).id, (d as any).compound));
action('top-up-consumables', d => FleetService.serviceConsumables(+(d as any).id));

action('repair', d => {
  const S = (window as any).__getStore?.();
  if (S) {
    const id = +(d as any).id;
    const t = (S.fleet || []).find((x: any) => x.id === id);
    const hub = t ? REGIONAL_HUBS.find(h => h.city === t.loc && (S.depots || []).includes(h.id)) : null;
    S.repairHubId = hub ? hub.id : null;
    S.repairTruckId = id;
    S.workshopTab = 'bay';
    S.tab = 'repair';
    refresh();
  }
});
action('open-workshop-scan', d => {
  const S = (window as any).__getStore?.();
  if (S) {
    S.repairHubId = (d as any).hubId || activeGarageHubId || null;
    S.repairTruckId = null;
    S.workshopTab = 'scan';
    S.tab = 'repair';
    refresh();
  }
});
action('hoist-truck-to-bay', d => {
  const S = (window as any).__getStore?.();
  if (S) {
    const id = +(d as any).id;
    const t = (S.fleet || []).find((x: any) => x.id === id);
    const hub = t ? REGIONAL_HUBS.find(h => h.city === t.loc && (S.depots || []).includes(h.id)) : null;
    S.repairHubId = hub ? hub.id : null;
    S.repairTruckId = id;
    S.workshopTab = 'bay';
    S.tab = 'repair';
    refresh();
  }
});
action('upgrade-truck', d => {
  const S = (window as any).__getStore?.();
  if (S) {
    const id = +(d as any).id;
    const t = (S.fleet || []).find((x: any) => x.id === id);
    const hub = t ? REGIONAL_HUBS.find(h => h.city === t.loc && (S.depots || []).includes(h.id)) : null;
    S.repairHubId = hub ? hub.id : null;
    S.repairTruckId = id;
    S.workshopTab = 'upgrade';
    S.tab = 'repair';
    refresh();
  }
});
action('inspect', d => inspect(+(d as any).id));
action('dispatch', d => openJobSelector(+(d as any).id));
action('assign', d => FleetService.assignDriver(+(d as any).id, (d as any).driver ? +(d as any).driver : null));
action('move', d => transport(+(d as any).id, (d as any).city));
action('upgrade-garage', () => upgradeGarage());

let recallTruckConfirmId: number | null = null;
let recallTruckTimeout: any = null;

action('recall-truck', d => {
  const truckId = +(d as any).id;

  if (recallTruckConfirmId !== truckId) {
    recallTruckConfirmId = truckId;
    if (recallTruckTimeout) clearTimeout(recallTruckTimeout);
    
    toast(`⚠️ Tap RECALL again within 4s to confirm recalling Truck #${truckId}.`, 'err');

    recallTruckTimeout = setTimeout(() => {
      recallTruckConfirmId = null;
    }, 4000);
    return;
  }

  // Confirmed
  recallTruckConfirmId = null;
  if (recallTruckTimeout) clearTimeout(recallTruckTimeout);

  set((S: GameState) => {
    DispatchActions.recallTruck(S, truckId);
    toast(`Truck #${truckId} recalled to garage.`, 'success');
  });
});

let sellTruckConfirmId: number | null = null;
let sellTruckTimeout: any = null;

action('sell-truck', d => {
  const truckId = +(d as any).id;
  if (sellTruckConfirmId !== truckId) {
    let blockedReason = '';
    let resaleValue = 0;
    set((S: GameState) => {
      const check = FleetManagement.canSellTruck(S, truckId);
      if (!check.ok) {
        blockedReason = check.error;
        return;
      }
      resaleValue = check.resaleValue;
    });
    if (blockedReason) { toast(blockedReason, 'err'); return; }
    toast(`⚠️ Tap SELL again within 4s to confirm selling Truck #${truckId} for $${resaleValue.toLocaleString()} (depreciated value)`, 'err');

    sellTruckConfirmId = truckId;
    if (sellTruckTimeout) clearTimeout(sellTruckTimeout);
    sellTruckTimeout = setTimeout(() => {
      sellTruckConfirmId = null;
    }, 4000);
  } else {
    sellTruckConfirmId = null;
    if (sellTruckTimeout) clearTimeout(sellTruckTimeout);

    FleetService.sellTruck(truckId);
    refresh();
  }
});

action('expedite-trailer-delivery', d => {
  expediteTrailerDelivery(Number((d as any).idx));
  refresh();
});

action('book-roro-shipping', d => {
  const truckId = +(d as any).id;
  const destCity = (d as any).city;
  set(S => {
    bookMaritimeShipping(S, truckId, destCity);
  });
  refresh();
});

action('expedite-delivery', d => {
  expediteTruckDelivery(+(d as any).id);
  refresh();
});

action('goto-driver-profile', d => {
  const id = +(d as any).id;
  openGarageDriverModal(id);
});

export default {
  id: 'garage',
  icon: 'garage',
  label: 'Garage',
  render(S: GameState) {
    const upCost = upgradeGarageCost(S.garageLevel || 0);
    const canUp = S.money >= upCost;

    const truckNeedsRepair = (t: Truck) => {
      if (t.status === 'repair') return true;
      if ((S as any).repairs?.some((r: any) => r.truckId === t.id)) return true;
      const compValues = Object.values(t.components || {}).map((c: any) => typeof c === 'number' ? c : c?.health ?? 100);
      const minHealth = compValues.length > 0 ? Math.min(...compValues) : 100;
      const avgHealth = compValues.length > 0 ? compValues.reduce((a: number, b: number) => a + b, 0) / compValues.length : 100;
      const isEv = isElectricTruckModel(TRUCK_MODELS[t.modelId]);
      const oilCap = TRUCK_MODELS[t.modelId]?.oilCapacity ?? 40;
      const lowFluids = (t.fluids?.coolant || 100) < 60
        || (!isEv && oilCap > 0 && (t.fluids?.oil || 40) < 25)
        || (!isEv && (t.fluids?.adBlue || 100) < 50);
      return avgHealth < 85 || minHealth < 65 || lowFluids;
    };

    const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
    const unlockedRegions: RegionName[] = allRegions.filter(r => isRegionUnlocked(S, r));
    const activeUnlockedRegions: RegionName[] = unlockedRegions.length > 0 ? unlockedRegions : ['Africa'];

    if (!garageRegionFilter || !activeUnlockedRegions.includes(garageRegionFilter)) {
      garageRegionFilter = activeUnlockedRegions[0];
    }

    const unlockedHubsInRegion = REGIONAL_HUBS.filter(h => h.region === garageRegionFilter && (S.depots || []).includes(h.id));
    const selectedHub = unlockedHubsInRegion.find(h => h.id === activeGarageHubId) || null;

    const now = Date.now();
    const activeList = (S.active || []).filter((a: any) => {
      const truckObj = (S.fleet || []).find((t: any) => t.id === a.truck);
      if (!truckObj) return false;
      const truckReg = resolveTruckRegion(truckObj);
      return truckReg === garageRegionFilter;
    });

    // FIND TRUCKS THAT ARE IDLE OR DELIVERING BUT NOT AT AN OWNED HUB
    const unstationedTrucks = S.fleet.filter((t: any) => {
      if (resolveTruckRegion(t) !== garageRegionFilter) return false;
      
      // If moving cargo, it's already in activeList
      const isEnroute = S.active.some((a: any) => a.truck === t.id);
      if (isEnroute) return false;

      // If at an owned hub, it shows up in the specific hub view
      if (isCityUnlockedHub(S, t.loc)) return false;

      return true;
    });

    let fleetInScope: any[] = [];
    let filteredFleet: any[] = [];
    let totalPages = 1;
    let currentTrucks: any[] = [];
    let readiness = 100;

    if (selectedHub) {
      fleetInScope = getTrucksAtHub(S, selectedHub.city);
      filteredFleet = fleetInScope;
      if (garageFilter === 'parked') filteredFleet = fleetInScope.filter((t: any) => t.status === 'idle');
      else if (garageFilter === 'repair') filteredFleet = fleetInScope.filter((t: any) => truckNeedsRepair(t));

      const hubBusy = fleetInScope.filter((t: any) => t.status === 'busy' || t.status === 'delivering').length;
      readiness = fleetInScope.length > 0 ? Math.round(((fleetInScope.length - hubBusy) / fleetInScope.length) * 100) : 100;

      totalPages = Math.max(1, Math.ceil(filteredFleet.length / TRUCKS_PER_PAGE));
      if (garagePage > totalPages) garagePage = totalPages;
      const startIndex = (garagePage - 1) * TRUCKS_PER_PAGE;
      currentTrucks = filteredFleet.slice(startIndex, startIndex + TRUCKS_PER_PAGE);
    }

    return `
      <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:14px; margin-bottom:12px; box-shadow:0 8px 24px rgba(0,0,0,0.5);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid var(--line); padding-bottom:10px;">
          <div>
            <div style="font-size:10.5px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase; font-family:var(--font-mono);">FLEET LOGISTICS COMMAND</div>
            <h2 style="margin:2px 0 0; font-size:16px; font-weight:900; color:var(--tx);">Commercial Fleet Depot</h2>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800; border-radius:6px; display:flex; align-items:center; gap:4px; border-color:rgba(56,189,248,0.5); color:#38bdf8;" data-act="tab" data-id="dispatch">
              AI Dispatch
            </button>
            ${selectedHub ? (() => {
              const hubDriversCount = getHubRegisteredDrivers(S, selectedHub.city).length;
              return `
                <button class="btn ${hubViewMode === 'drivers' ? 'gold' : 'alt'}" style="padding:5px 10px; font-size:10.5px; font-weight:800; border-radius:6px; display:flex; align-items:center; gap:4px; ${hubViewMode === 'drivers' ? '' : 'border-color:var(--gold); color:var(--gold);'}" data-act="set-garage-hub-view" data-view="${hubViewMode === 'drivers' ? 'fleet' : 'drivers'}">
                  <span>👤</span> ${selectedHub.city} DRIVERS (${hubDriversCount})
                </button>
                <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800; border-radius:6px; display:flex; align-items:center; gap:4px; border-color:var(--gold); color:var(--gold);" data-act="open-workshop-scan" data-hub-id="${selectedHub.id}">
                  <span>🔧</span> ${selectedHub.city} WORKSHOP
                </button>
              `;
            })() : ''}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px;">
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
            <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">REGION UNITS</div>
            <div style="font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono); margin-top:2px;">
              ${S.fleet.filter((t: any) => resolveTruckRegion(t) === garageRegionFilter).length}
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
            <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">PARKED</div>
            <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">
              ${S.fleet.filter((t: any) => resolveTruckRegion(t) === garageRegionFilter && t.status === 'idle').length}
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
            <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">EN-ROUTE</div>
            <div style="font-size:13px; font-weight:900; color:var(--blu); font-family:var(--font-mono); margin-top:2px;">
              ${activeList.length}
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 6px; text-align:center;">
            <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">READINESS</div>
            <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">
              ${selectedHub ? readiness : 100}%
            </div>
          </div>
        </div>
      </div>

      <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:10px;">
        ${activeUnlockedRegions.map(r => {
          const count = S.fleet.filter((t: any) => resolveTruckRegion(t) === r).length;
          return `
            <button class="btn ${garageRegionFilter === r ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap;" data-act="garage-region" data-region="${r}">
              ${r.toUpperCase()} (${count})
            </button>
          `;
        }).join('')}
      </div>

      ${renderHubConsole(S, garageRegionFilter)}

      ${!selectedHub ? `
        <!-- Regional Logistics Strategic Overview -->
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:16px; margin-bottom:14px; position:relative; overflow:hidden;">
          <div style="display:flex; justify-content:space-between; align-items:flex-end;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; font-size:10px; font-weight:800; color:var(--gold); letter-spacing:1.2px; text-transform:uppercase; margin-bottom:4px;">
                <span style="display:inline-block; width:8px; height:8px; background:var(--gold); border-radius:50%; box-shadow:0 0 8px var(--gold);"></span>
                ${garageRegionFilter.toUpperCase()} ACTIVE LOGISTICS NETWORK
              </div>
              <div style="font-size:18px; font-weight:900; color:var(--tx); letter-spacing:-0.2px;">
                Regional Operational Intelligence
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; font-family:var(--font-mono); font-weight:700; letter-spacing:0.5px; margin-bottom:2px;">FLEET DEPLOYMENT</div>
              <div style="font-size:16px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
                ${activeList.length}<span style="font-size:10px; color:var(--mu); font-weight:600; margin-left:4px;">UNITS ACTIVE IN CORRIDOR</span>
              </div>
            </div>
          </div>
          
          <div style="margin-top:12px; display:flex; gap:16px; border-top:1px solid var(--line); padding-top:10px;">
            <div style="display:flex; flex-direction:column;">
              <span style="font-size:10.5px; color:var(--mu); text-transform:uppercase; font-weight:700;">TOTAL CAPACITY</span>
              <span style="font-size:11px; font-weight:800; color:var(--tx); font-family:var(--font-mono);">${S.fleet.filter((t: any) => resolveTruckRegion(t) === garageRegionFilter).length} TRACTORS</span>
            </div>
            <div style="display:flex; flex-direction:column;">
              <span style="font-size:10.5px; color:var(--mu); text-transform:uppercase; font-weight:700;">EXTERNAL STAGING</span>
              <span style="font-size:11px; font-weight:800; color:${unstationedTrucks.length > 0 ? 'var(--red)' : 'var(--grn)'}; font-family:var(--font-mono);">${unstationedTrucks.length} UNSTATIONED</span>
            </div>
            <div style="display:flex; flex-direction:column; margin-left:auto; text-align:right;">
              <span style="font-size:10.5px; color:var(--mu); text-transform:uppercase; font-weight:700;">NETWORK STATUS</span>
              <span style="font-size:10.5px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">✓ OPTIMAL THROUGHPUT</span>
            </div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:20px;">
          <!-- 1. Render Unstationed/Parked-Outside-Hub & Delivering Trucks -->
          ${(() => {
            const totalUnstationedPages = Math.max(1, Math.ceil(unstationedTrucks.length / UNSTATIONED_PER_PAGE));
            if (unstationedPage > totalUnstationedPages) unstationedPage = totalUnstationedPages;
            if (unstationedPage < 1) unstationedPage = 1;
            const pagedUnstationed = unstationedTrucks.slice((unstationedPage - 1) * UNSTATIONED_PER_PAGE, unstationedPage * UNSTATIONED_PER_PAGE);

            const cardsHtml = pagedUnstationed.map((t: any) => {
              const m = TRUCK_MODELS[t.modelId] || TRUCK_MODELS['scania_s730'];
              if (t.status === 'delivering') {
                const isRoRo = t.shippingMode === 'maritime_roro';
                const totalTime = isRoRo ? 180000 : 15 * 60 * 1000;
                const remaining = Math.max(0, (t.availableAt || now) - now);
                const progress = Math.min(100, Math.max(0, 100 - ((remaining / totalTime) * 100)));
                return `
                  <div style="background:var(--bg); border:1px solid var(--gold); border-radius:8px; padding:12px; margin-bottom:8px; cursor:pointer;" data-act="truck-toggle" data-id="${t.id}">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                      <div style="display:flex; align-items:center; gap:8px;">
                        <span style="font-size:16px;">🚚</span>
                        <div>
                          <div style="font-size:12px; font-weight:900; color:var(--tx);">${m.brand} ${m.name} (#${t.id})</div>
                          <div style="font-size:10.5px; color:var(--gold); font-family:var(--font-mono); font-weight:800;">
                            FACTORY-TO-DEPOT LOGISTICS TRANSIT ➔ ${t.loc.toUpperCase()} DEPOT
                          </div>
                        </div>
                      </div>
                      <div style="text-align:right;">
                        <div style="font-size:10px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">${dur(remaining)} REMAINING</div>
                        <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">EST. ARRIVAL: ${new Date(t.availableAt || now).toLocaleTimeString()}</div>
                      </div>
                    </div>
                    <div class="bar" style="height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
                      <div style="width:${progress}%; height:100%; background:linear-gradient(90deg, #f59e0b, #10b981); border-radius:3px;"></div>
                    </div>
                  </div>
                `;
              }
              return `
                <div style="background:rgba(239,68,68,0.05); border:1px dashed #ef444480; border-radius:8px; padding:10px; cursor:pointer;" data-act="truck-toggle" data-id="${t.id}">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <div style="font-size:18px;">⚠️</div>
                      <div>
                        <div style="font-size:12px; font-weight:900; color:var(--tx);">${m.name} (#${t.id})</div>
                        <div style="font-size:10.5px; color:var(--red); font-family:var(--font-mono); font-weight:800;">
                          PARKED AT EXTERNAL TERMINAL: ${t.loc}
                        </div>
                      </div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:10px; font-weight:800; color:var(--mu);">IDLE / NO HUB</div>
                      <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">TAP TO MANAGE</div>
                    </div>
                  </div>
                </div>
              `;
            }).join('');

            const pagerHtml = totalUnstationedPages > 1 ? `
              <div style="display:flex; justify-content:center; align-items:center; margin:6px 0 10px; gap:12px; font-family:var(--font-mono); font-size:10px;">
                <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="garage-unstationed-page-prev" ${unstationedPage <= 1 ? 'disabled style="opacity:0.35;"' : ''}>← PREV</button>
                <span style="color:var(--mu); font-weight:700;">UNSTATIONED PAGE <b style="color:var(--tx);">${unstationedPage}</b> OF ${totalUnstationedPages}</span>
                <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="garage-unstationed-page-next" ${unstationedPage >= totalUnstationedPages ? 'disabled style="opacity:0.35;"' : ''}>NEXT →</button>
              </div>
            ` : '';

            return cardsHtml + pagerHtml;
          })()}

          <!-- 2. Render Active Consignments -->
          ${(() => {
            if (activeList.length === 0) {
              return unstationedTrucks.length === 0 ? `
                <div style="padding:40px 20px; text-align:center; background:var(--bg); border:1px dashed var(--line); border-radius:10px; color:var(--mu); font-family:var(--font-mono); font-size:11px; line-height:1.6;">
                  No trucks currently en-route or unstationed in the ${garageRegionFilter} region.<br>
                  <span style="font-size:10px; color:var(--mu);">Select a terminal hub above to manage stationed fleet units.</span>
                </div>
              ` : '';
            }
            const totalActivePages = Math.max(1, Math.ceil(activeList.length / ACTIVE_JOBS_PER_PAGE));
            if (activeJobsPage > totalActivePages) activeJobsPage = totalActivePages;
            if (activeJobsPage < 1) activeJobsPage = 1;
            const pagedActive = activeList.slice((activeJobsPage - 1) * ACTIVE_JOBS_PER_PAGE, activeJobsPage * ACTIVE_JOBS_PER_PAGE);

            const activeCardsHtml = pagedActive.map((a: any) => {
              const truckObj = (S.fleet || []).find((t: any) => t.id === a.truck);
              const drv = (S.drivers || []).find((d: any) => d.id === truckObj?.driverId);
              const cargoName = a.cargo || CARGO_TYPES.find(c => c.id === a.cargoId)?.name || 'Commercial Freight';
              const remainingMs = Math.max(0, a.end - now);
              const totalDuration = Math.max(1, a.end - a.start);
              const elapsed = Math.max(0, now - a.start);
              const pct = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
              const telem = getTruckTelematics(truckObj, a, drv, now);
              const isPaused = telem.state === 'resting' || telem.state === 'refueling';
              const isDeadhead = a.kind === 'move' || a.stage === 'deadhead' || (a.cargo || '').toLowerCase().includes('deadhead' ) || (a.cargo || '').toLowerCase().includes('return');

              return `
                <div style="background:var(--s1); border:1px solid ${telem.stateBadgeColor}80; border-radius:8px; padding:10px; display:flex; flex-direction:column; gap:6px; cursor:pointer;" data-act="truck-toggle" data-id="${a.truck}">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                      ${isDeadhead ? `
                        <div style="width:30px; height:30px; background:rgba(148,163,184,0.15); border:1px solid rgba(148,163,184,0.4); border-radius:6px; display:flex; align-items:center; justify-content:center; font-size:14px; flex-shrink:0;" title="Deadhead Empty Return">
                          🔄
                        </div>
                      ` : renderCargoBadge(a.cargoId || 'general_freight', { size: 30 })}
                      <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px;">
                          <span style="font-size:12px; font-weight:900; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cargoName}</span>
                          ${getDrivingStateBadge(telem.state, true, isElectricTruckModel(truckObj?.modelId ? TRUCK_MODELS[truckObj.modelId] : undefined))}
                        </div>
                        <div style="font-size:10px; font-family:var(--font-mono); color:var(--gold); font-weight:800; margin-top:1px;">
                          ${a.from} → ${a.to} <span style="color:var(--mu); font-weight:400;">(${a.km}km)</span>
                        </div>
                      </div>
                    </div>
                    <button class="btn alt" style="padding:4px 8px; font-size:10.5px; font-weight:800; color:var(--blu); border-color:rgba(56,189,248,0.3); display:flex; align-items:center; gap:4px; flex-shrink:0;" data-act="open-telematics" data-id="${a.truck}">
                      🛰️ <span data-truck-speed="${a.truck}">${telem.speedKmh > 0 ? `${telem.speedKmh} km/h` : '0 km/h'}</span>
                    </button>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:-2px;">
                    <span>#${a.truck} · ${drv ? drv.name : 'Driver'} · 
                      ${telem.state === 'resting' 
                        ? `<b style="color:#c084fc;">☕ Rest Break (<span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`
                        : telem.state === 'refueling'
                        ? (isElectricTruckModel(truckObj?.modelId ? TRUCK_MODELS[truckObj.modelId] : undefined)
                          ? `<b style="color:var(--blu);">⚡ Charging (<span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`
                          : `<b style="color:#eab308;">⛽ Refueling (<span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`)
                        : `<b style="color:var(--blu);">${telem.phase}</b>`}
                    </span>
                    <span style="color:${isPaused ? 'var(--mu)' : 'var(--gold)'}; font-weight:800;" ${isPaused ? '' : `data-eta="${a.end}"`}>${isPaused ? '--:--' : dur(remainingMs)}</span>
                  </div>
                  <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden;">
                    <div style="width:${pct}%; height:100%; background:${isPaused ? '#64748b' : 'linear-gradient(90deg, #0284c7, var(--blu))'}; transition:${isPaused ? 'none' : 'width 0.5s ease'};"></div>
                  </div>

                  <!-- Live Event Stream Drawer -->
                  <div style="border-top:1px dashed var(--line); padding-top:4px; margin-top:2px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; font-weight:800; color:var(--gold); cursor:pointer;" data-act="toggle-job-events" data-job-id="${a.id}">
                      <span>⚡ Live Event Log (${(a.events || []).length})</span>
                      <span>${a.showEvents ? '▲ Hide' : '▼ Details'}</span>
                    </div>
                    ${a.showEvents ? `
                      <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; margin-top:4px; max-height:130px; overflow-y:auto; display:flex; flex-direction:column; gap:4px;">
                        ${(!a.events || a.events.length === 0) ? `
                          <div style="text-align:center; color:var(--mu); font-size:10.5px; padding:4px;">No live events logged yet.</div>
                        ` : a.events.map((ev: any) => {
                          const timeStr = new Date(ev.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                          const color = ev.type === 'danger' ? '#ef4444' : ev.type === 'warn' ? '#f59e0b' : ev.type === 'success' ? '#10b981' : 'var(--blu)';
                          return `
                            <div style="font-size:10.5px; font-family:var(--font-mono); color:var(--tx); display:flex; align-items:flex-start; gap:6px; border-bottom:1px solid var(--line); padding-bottom:3px;">
                              <span style="color:var(--mu); flex-shrink:0;">[${timeStr}]</span>
                              <span style="flex-shrink:0;">${ev.icon || '📌'}</span>
                              <span style="color:${color}; flex:1; line-height:1.2;">${ev.text}</span>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('');

            const activePagerHtml = totalActivePages > 1 ? `
              <div style="display:flex; justify-content:center; align-items:center; margin:12px 0 4px; gap:12px; font-family:var(--font-mono); font-size:10px;">
                <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="garage-active-page-prev" ${activeJobsPage <= 1 ? 'disabled style="opacity:0.35;"' : ''}>← PREV</button>
                <span style="color:var(--mu); font-weight:700;">ACTIVE JOBS <b style="color:var(--tx);">${activeJobsPage}</b> OF ${totalActivePages}</span>
                <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="garage-active-page-next" ${activeJobsPage >= totalActivePages ? 'disabled style="opacity:0.35;"' : ''}>NEXT →</button>
              </div>
            ` : '';

            return activeCardsHtml + activePagerHtml;
          })()}
        </div>
      ` : hubViewMode === 'drivers' ? renderHubDriversView(S, selectedHub) : `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn ${garageFilter === 'all' ? 'gold' : 'alt'}" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="garage-filter" data-filter="all">ALL (${fleetInScope.length})</button>
            <button class="btn ${garageFilter === 'parked' ? 'gold' : 'alt'}" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="garage-filter" data-filter="parked">PARKED (${fleetInScope.filter((t: any) => t.status === 'idle').length})</button>
            <button class="btn ${garageFilter === 'repair' ? 'gold' : 'alt'}" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="garage-filter" data-filter="repair">SERVICE / REPAIR (${fleetInScope.filter((t: any) => truckNeedsRepair(t)).length})</button>
          </div>
        </div>
        ${currentTrucks.length > 0 ? currentTrucks.map((t: any) => renderTruckCard(S, t, { openId, panel })).join('') : `
          <div style="padding:28px 20px; text-align:center; background:var(--bg); border:1px dashed var(--line); border-radius:10px; color:var(--mu); font-family:var(--font-mono); font-size:11px; line-height:1.6;">
            No tractors currently stationed at <b>${selectedHub.name}</b>.
          </div>
        `}
        ${totalPages > 1 ? `
          <div style="display:flex; justify-content:center; align-items:center; margin:16px 0; gap:12px; font-family:var(--font-mono); font-size:10px;">
            <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="garage-page-prev" ${garagePage <= 1 ? 'disabled style="opacity:0.35;"' : ''}>← PREV</button>
            <span style="color:var(--mu); font-weight:700;">PAGE <b style="color:var(--tx);">${garagePage}</b> OF ${totalPages}</span>
            <button class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="garage-page-next" ${garagePage >= totalPages ? 'disabled style="opacity:0.35;"' : ''}>NEXT →</button>
          </div>
        ` : ''}
      `}

      ${(() => {
        if (openId === null) return '';
        const targetTruck = S.fleet.find((x: any) => x.id === openId);
        if (!targetTruck) return '';
        // If we are in hub view and the truck is already visible in the paged list, don't double-render it
        if (selectedHub && hubViewMode === 'fleet' && currentTrucks.some(ct => ct.id === targetTruck.id)) return '';
        if (selectedHub && hubViewMode === 'drivers') return '';
        return renderTruckCard(S, targetTruck, { openId, panel });
      })()}
      ${activeJobSelectorTruckId !== null ? renderJobSelectorOverlay(S) : ''}
      ${renderHitchModal(S)}
      ${renderRenameModal(S)}
      ${renderTelematicsOverlay(S)}
      ${renderGarageDriverModal(S)}
      ${(() => {
        if (getGarageDriverModalId() === null || (selectedHub && hubViewMode === 'drivers')) return '';
        const recDriver = recordModalDriverId ? (S.drivers || []).find((d: any) => d.id === recordModalDriverId) : null;
        const trfDriver = transferModalDriverId ? (S.drivers || []).find((d: any) => d.id === transferModalDriverId) : null;
        return `${recDriver ? renderDriverRecordModal(recDriver, S) : ''}${renderTransferModal(trfDriver)}`;
      })()}
    `;
  }
};
