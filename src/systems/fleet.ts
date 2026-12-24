import { vehiclePurchaseTemplate } from '../domain/notifications/templates';
import { set } from '../core/store';
import { toast } from '../core/ui';
import { TRUCK_MODELS, TRAILERS, TRAILER_PRICES } from '../domain/trucks/trucks.data';
import { TrailerType } from '../domain/trucks/trucks.types';
import { stats, distKm, tripMs, applyWear, syncUsage, getRouteEnv } from './calc';
import { pushNote } from './notify';
import { processScheduledRepair } from './maintenance';
import { disc } from './perks';
import { slots } from './offices';
import { createTruck } from '../domain/trucks/trucks.physics';
import { LOCATIONS } from '../data/world';
import { getHubFacilityForCity, getHubBerthOccupancy, OVERFLOW_HUB_PARKING_DAILY_FEE, getHubFacility, canStoreTrailerInHub, isCityUnlockedHub } from '../domain/hubs/hub-facility';

import { recordTransaction, LedgerCategory } from '../core/ledger';
import { getRegionalRetailFuelPrice } from '../domain/economy/fuel-market';
import { VehicleMaintenance } from '../domain/trucks/maintenance';
import { initJourney } from '../domain/trucks/trucks.journey';
import {
  evaluateEvRoutePlan,
  getCityChargingAccess,
  getEvBatteryCapacityKwh,
  isElectricTruckModel
} from '../domain/trucks/ev-charging';
import {
  evaluateHydrogenRefuelAccess,
  getHydrogenTankCapacityKg,
  isHydrogenTruckModel
} from '../domain/trucks/hydrogen';

export const inspectCost = () => Math.round(500 * disc('scanner'));

export const refuelCost = (t: any, S?: any) => {
  const model = TRUCK_MODELS[t.modelId] || { tankSize: 800 };
  if (isElectricTruckModel(model)) {
    const capKwh = getEvBatteryCapacityKwh(model);
    const neededKwh = Math.max(0, capKwh - (t.fluids?.fuel || 0));
    if (neededKwh <= 0) return 0;
    const access = getCityChargingAccess(t.loc, S);
    const rate = access.canCharge ? access.ratePerKwh : 0.30;
    return Math.round(neededKwh * rate);
  }
  if (isHydrogenTruckModel(model)) {
    const capKg = getHydrogenTankCapacityKg(model);
    const neededKg = Math.max(0, capKg - (t.fluids?.fuel || 0));
    if (neededKg <= 0) return 0;
    const access = evaluateHydrogenRefuelAccess(S, t.loc);
    const cashKg = Math.max(0, neededKg - access.hubStoredKg);
    return Math.round(cashKg * access.retailPricePerKg);
  }
  const needed = Math.max(0, model.tankSize - (t.fluids?.fuel || 0));
  if (needed <= 0) return 0;
  const hubFacility = S ? getHubFacilityForCity(S, t.loc) : null;
  const hubTankLiters = hubFacility?.fuelLiters || 0;
  const atHomeCity = Boolean(S?.homeCity && (t.loc || '').toUpperCase() === S.homeCity.toUpperCase());
  const bunkerLiters = hubTankLiters > 0
    ? hubTankLiters
    : (atHomeCity ? (S?.fuelBunker?.currentLiters || 0) : 0);
  const cashNeeded = Math.max(0, needed - bunkerLiters);
  const retailPrice = getRegionalRetailFuelPrice(t.loc, S);
  return Math.round(cashNeeded * retailPrice * disc('fuelcard'));
};

export const repairCost = (t: any, S?: any) => {
  let total = 0;
  Object.values(t.components).forEach((c: any) => {
    total += (100 - c.health) * 50;
  });
  const locMult = S ? VehicleMaintenance.getRepairFacilityInfo(S, t).costMultiplier : 1.0;
  return Math.round(total * disc('service') * locMult);
};

export const upgradeCost = (k: string, l: number) => 5000 * (l + 1);

export const newTruck = (S: any, modelId: string, trailerType: TrailerType | null = null, loc = 'LAGOS') => {
  const m = TRUCK_MODELS[modelId];
  return createTruck(S.nextId++, modelId, `${m.brand} ${m.name} #${S.fleet.length + 1}`, loc, trailerType);
};

const idle = (S: any, id: number) => {
  const t = S.fleet.find((x: any) => x.id === id);
  if (!t || t.status !== 'idle') { toast('Truck is busy'); return null; }
  return t;
};
const pay = (S: any, c: number, purpose: string, category: LedgerCategory = 'expense_other') => {
  if (S.money < c) { toast('Not enough cash'); return false; }
  recordTransaction(S, category, -c, purpose);
  pushNote(S, `Transaction: ${purpose} (-$${c.toLocaleString()})`, {
    title: 'Financial Transaction',
    type: 'finance',
    body: `Payment authorized for: ${purpose}\nAmount: $${c.toLocaleString()}\nTimestamp: ${new Date().toLocaleString()}`
  });
  return true;
};

export const refuel = (id: number) => set(S => {
  const t = idle(S, id);
  if (!t) return;
  const model = TRUCK_MODELS[t.modelId] || { tankSize: 800 };

  if (isElectricTruckModel(model)) {
    const capKwh = getEvBatteryCapacityKwh(model);
    const neededKwh = Math.max(0, capKwh - (t.fluids?.fuel || 0));
    if (neededKwh <= 0) return toast('Battery is already at 100% SoC', 'info');

    const access = getCityChargingAccess(t.loc, S);
    if (!access.canCharge) {
      return toast(`No EV charging station at ${t.loc}. Build a Hub Charger or relocate to an MCS city.`, 'err');
    }

    const chargeCost = Math.round(neededKwh * access.ratePerKwh);
    const srcLabel = access.source === 'hub' ? `${t.loc} Hub EV Station` : `${t.loc} Public MCS`;
    if (chargeCost > 0) {
      if (!pay(S, chargeCost, `EV Charge Unit #${id} (${srcLabel}: ${Math.round(neededKwh)} kWh)`, 'expense_fuel')) return;
      if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
      S.dailyStats.fuel += chargeCost;
    }

    if (access.source === 'hub' && access.hubId && S.hubFacilities?.[access.hubId]) {
      S.hubFacilities[access.hubId].evTotalKwhDispensed =
        (S.hubFacilities[access.hubId].evTotalKwhDispensed || 0) + Math.round(neededKwh);
    }

    if (!t.fluids) t.fluids = { fuel: capKwh };
    t.fluids.fuel = capKwh;
    toast(`⚡ Charged ${t.name}: +${Math.round(neededKwh)} kWh at ${srcLabel} (-$${chargeCost.toLocaleString()})`, 'success');
    return;
  }

  if (isHydrogenTruckModel(model)) {
    const capKg = getHydrogenTankCapacityKg(model);
    const neededKg = Math.max(0, capKg - (t.fluids?.fuel || 0));
    if (neededKg <= 0.1) return toast('Hydrogen tanks are already at 100% capacity', 'info');

    const access = evaluateHydrogenRefuelAccess(S, t.loc);
    if (!access.canRefuel) {
      return toast(`No H₂ refueling station at ${t.loc}.`, 'err');
    }

    const hubFacility = access.hubId ? S.hubFacilities?.[access.hubId] : null;
    let fromTankKg = 0;
    let fromStationKg = neededKg;
    if (hubFacility && (hubFacility.h2StoredKg || 0) > 0) {
      fromTankKg = Math.min(hubFacility.h2StoredKg, neededKg);
      hubFacility.h2StoredKg = Math.max(0, hubFacility.h2StoredKg - fromTankKg);
      fromStationKg = neededKg - fromTankKg;
    }

    const h2Cost = fromStationKg > 0 ? Math.round(fromStationKg * access.retailPricePerKg) : 0;
    if (h2Cost > 0) {
      if (!pay(S, h2Cost, `H₂ Refuel Unit #${id} (${Math.round(fromStationKg)} kg @ $${access.retailPricePerKg.toFixed(2)}/kg)`, 'expense_fuel')) {
        if (hubFacility && fromTankKg > 0) hubFacility.h2StoredKg += fromTankKg;
        return;
      }
      if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
      S.dailyStats.fuel += h2Cost;
    }

    if (!t.fluids) t.fluids = { fuel: capKg, oil: 0, coolant: 100, adBlue: 0 };
    t.fluids.fuel = capKg;
    t.fuelPct = 100;
    const msg = fromTankKg > 0 && fromStationKg > 0
      ? `Refueled H₂: ${Math.round(fromTankKg)} kg hub tank ($0) + ${Math.round(fromStationKg)} kg station (-$${h2Cost.toLocaleString()})`
      : fromTankKg > 0
        ? `Refueled ${Math.round(fromTankKg)} kg H₂ from ${t.loc} Hub Cryo Tank! ($0 cash)`
        : `Refueled ${Math.round(fromStationKg)} kg H₂ @ $${access.retailPricePerKg.toFixed(2)}/kg (-$${h2Cost.toLocaleString()})`;
    toast(`🧪 ${msg}`, 'success');
    return;
  }

  const needed = Math.max(0, model.tankSize - (t.fluids?.fuel || 0));
  if (needed <= 0) return toast('Fuel tank is already at 100% capacity', 'info');

  const hubFacility = getHubFacilityForCity(S, t.loc);
  const atHomeCity = Boolean(S.homeCity && (t.loc || '').toUpperCase() === S.homeCity.toUpperCase());
  let fromTank = 0;
  let sourceName = 'Commercial Station';

  if (hubFacility && hubFacility.fuelLiters > 0) {
    fromTank = Math.min(hubFacility.fuelLiters, needed);
    hubFacility.fuelLiters -= fromTank;
    sourceName = `${t.loc} Hub Fuel Tank`;
  } else if (atHomeCity && S.fuelBunker && S.fuelBunker.currentLiters > 0) {
    fromTank = Math.min(S.fuelBunker.currentLiters, needed);
    S.fuelBunker.currentLiters -= fromTank;
    sourceName = 'HQ Fuel Bunker';
  }

  const remaining = needed - fromTank;
  let cashCost = 0;
  if (remaining > 0) {
    const retailPrice = getRegionalRetailFuelPrice(t.loc, S);
    cashCost = Math.round(remaining * retailPrice * disc('fuelcard'));
    if (!pay(S, cashCost, `Commercial Station Refuel Unit #${id} (${t.name})`, 'expense_fuel')) {
      if (hubFacility && fromTank > 0) hubFacility.fuelLiters += fromTank;
      else if (S.fuelBunker && fromTank > 0) S.fuelBunker.currentLiters += fromTank;
      return;
    }
    if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
    S.dailyStats.fuel += cashCost;
  }

  t.fluids.fuel = model.tankSize;
  if (fromTank > 0 && remaining > 0) {
    toast(`Refueled: ${Math.round(fromTank)}L from ${sourceName} ($0) + ${Math.round(remaining)}L Station ($${cashCost.toLocaleString()})`, 'success');
  } else if (fromTank > 0) {
    toast(`Refueled ${Math.round(fromTank)}L from ${sourceName}! ($0 cash)`, 'success');
  } else {
    toast(`Refueled ${Math.round(needed)}L at Commercial Station (-$${cashCost.toLocaleString()})`, 'success');
  }
});

export const repair = (id: number) => set(S => {
  const t = idle(S, id);
  if (!t) return;
  const c = repairCost(t, S);
  if (c <= 0 || !pay(S, c, `Repair Service Unit #${id} (${t.name})`, 'expense_maintenance')) return;
  if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
  S.dailyStats.maintenance += c;
  Object.values(t.components).forEach((comp: any) => {
    comp.health = 100;
  });
});

export const inspect = (id: number) => set(S => {
  const t = idle(S, id);
  if (!t) return;
  const cost = inspectCost();
  if (!pay(S, cost, `Safety Inspection Unit #${id} (${t.name})`, 'expense_permit')) return;
  t.lastInspection = { at: Date.now(), components: JSON.parse(JSON.stringify(t.components)) };
});

export const assign = (id: number, did: number | null) => set(S => {
  const t = idle(S, id);
  if (!t) return;
  if (did) {
    const o = S.fleet.find((x: any) => x.driverId === did && x.id !== id);
    if (o && o.status === 'busy') return toast('Driver is on a job');
    if (o) o.driverId = null;
  }
  t.driverId = did || null;

  // Sync assignedTruckId across all drivers
  if (S.drivers && S.fleet) {
    S.drivers.forEach((d: any) => {
      const assigned = S.fleet.find((tr: any) => tr.driverId === d.id);
      d.assignedTruckId = assigned ? assigned.id : null;
    });
  }
});

export function transportInfo(S: any, t: any, city: string) {
  const km = distKm(t.loc, city), st = stats(S, t), fuelNeeded = (km / 100) * st.fuelConsumption;
  const healthValues = Object.values(t.components).map((c: any) => c.health);
  const avgHealth = healthValues.reduce((a, b) => a + b, 0) / healthValues.length;
  
  const locFrom = LOCATIONS[t.loc];
  const locTo = LOCATIONS[city];
  const isCrossContinent = locFrom && locTo && locFrom.region !== locTo.region;

  const model = TRUCK_MODELS[t.modelId];
  const isEv = isElectricTruckModel(model);
  const currentFuel = Math.max(0, t.fluids?.fuel ?? 0);
  const needsEnRouteRefuel = currentFuel < fuelNeeded;
  let insufficientFuel = false;

  if (isEv) {
    const evPlan = evaluateEvRoutePlan(S, t, t.loc, city, km, 0);
    const destCanChargeOrHub = getCityChargingAccess(city, S).canCharge || isCityUnlockedHub(S, city);
    // Allow EVs to relocate along MCS corridors or back to an owned hub / MCS terminal
    // (en-route MCS or roadside mobile rescue charging handles low-SoC recovery)
    insufficientFuel = !evPlan.canComplete && !destCanChargeOrHub;
  }
  // Diesel/ICE trucks can always depart on relocation trips even on minimal/reserve fuel:
  // trucks.journey.ts automatically pulls into highway travel plazas to refuel en-route.

  const why = t.status !== 'idle' ? 'busy'
    : isCrossContinent ? 'region'
    : insufficientFuel ? 'fuel'
    : avgHealth < 20 ? 'cond' : null;
  return { km, fuel: fuelNeeded, ms: tripMs(km, st.topSpeed), why, needsEnRouteRefuel };
}

export const transport = (id: number, city: string) => set(S => {
  const t = S.fleet.find((x: any) => x.id === id);
  if (!t) return;
  if (!city) return toast('Select a destination terminal first', 'err');
  
  const i = transportInfo(S, t, city);
  if (i.why) {
    if (i.why === 'region') return toast('Cross-continental highway deadhead prohibited (inter-continental transit required)', 'err');
    if (i.why === 'busy') return toast(`Unit #${id} is currently busy. Recall or complete current job first.`, 'err');
    return toast('Truck cannot make this trip: ' + i.why, 'err');
  }
  const now = Date.now();
  const st = stats(S, t);
  const duration = tripMs(i.km, st.topSpeed);
  
  const moveLeg: any = { 
    id: S.nextId++, 
    kind: 'move', 
    cargo: 'Repositioning', 
    from: t.loc, 
    to: city, 
    km: i.km, 
    dh: 0, 
    pay: 0, 
    truck: id, 
    start: now, 
    end: now + duration,
    env: getRouteEnv(t.loc, city, 0, i.km, now, S.simulationDay || 1),
    simDay: S.simulationDay || 1
  };
  initJourney(moveLeg, t, now);
  S.active.push(moveLeg);
  
  t.status = 'busy';
  toast(`Dispatching Unit #${id} deadhead to ${city}...`);
});

export const onTruckArrival = (S: any, truckId: number) => {
  const t = S.fleet.find((x: any) => x.id === truckId);
  if (!t) return;
  
  // Only set to idle if no other active jobs are currently assigned to this truck 
  // (Prevents clearing 'busy' status during Round-Trip Leg transitions)
  const stillActive = (S.active || []).some((a: any) => a.truck === truckId);
  if (!stillActive) {
    t.status = 'idle';
  }
  
  processScheduledRepair(S, truckId);
};

export const buyTruckBatch = (modelId: string, trailerType: TrailerType | null, quantity: number, destinationCity: string, color?: string) => {
  set(S => {
    const m = TRUCK_MODELS[modelId];
    if (!m) return toast('Invalid model');
    const trailerCost = trailerType ? (TRAILER_PRICES[trailerType] || 15000) : 0;
    const unitPrice = m.price + trailerCost;
    const totalPrice = unitPrice * quantity;

    if (S.fleet.length + quantity > slots(S)) {
      toast(`Garage slots full! Need ${S.fleet.length + quantity} slots (Capacity: ${slots(S)})`, 'err');
      return;
    }
    if (!pay(S, totalPrice, `Fleet Purchase: ${quantity}x ${m.brand} ${m.name}`, 'expense_purchase')) return;

    const deliveryTimeMs = 15 * 60 * 1000; // 15 Minutes Factory-to-Depot Transit
    const arrivalTime = Date.now() + deliveryTimeMs;

    for (let i = 0; i < quantity; i++) {
      const truck = newTruck(S, modelId, trailerType, destinationCity);
      truck.status = 'delivering';
      truck.availableAt = arrivalTime;
      if (color) truck.color = color;
      S.fleet.push(truck);
    }

    const firstUnit = S.fleet[S.fleet.length - quantity];
    const unitLabel = quantity > 1 ? `${quantity}x Units` : `${firstUnit.id}`;
    const tpl = vehiclePurchaseTemplate(unitLabel, `${m.brand} ${m.name}`, totalPrice, destinationCity, 15);
    pushNote(S, tpl.msg, { 
      title: tpl.title, 
      type: tpl.type,
      priority: tpl.priority,
      body: tpl.body
    });
    const berthInfo = getHubBerthOccupancy(S, destinationCity);
    const willOverflow = berthInfo.atOwnedHub && (berthInfo.occupied + quantity > berthInfo.totalBerths);
    toast(`Order Processed: ${quantity} vehicle(s) in transit to ${destinationCity} depot (Est. 15 mins)`, 'success');
    if (willOverflow) {
      toast(`Parking Notice: ${destinationCity} berths full (${berthInfo.occupied + quantity}/${berthInfo.totalBerths}). Overflow yard fee ($${OVERFLOW_HUB_PARKING_DAILY_FEE}/day/truck) applies.`, 'info');
    }
  });
};

export function unhitchTrailer(truckId: number) {
  set(S => {
    const t = S.fleet.find((x: any) => x.id === truckId);
    if (!t) return;
    if (t.status === 'busy') return toast('Cannot unhitch while in transit', 'err');
    if (!t.trailer) return toast('No trailer attached to this tractor', 'info');

    if (!S.trailers) S.trailers = [];
    const detached = t.trailer;
    S.trailers.push(detached);
    t.trailer = null;

    pushNote(S, `Unit #${t.id} unhitched ${TRAILERS[detached as keyof typeof TRAILERS] || detached}. Staged at HQ Storage Yard.`, { title: 'TRAILER DECOUPLED', type: 'ops' });
    toast(`Unhitched ${TRAILERS[detached as keyof typeof TRAILERS] || detached} to HQ Yard`, 'success');
  });
}

export function hitchTrailer(truckId: number, trailerType: TrailerType) {
  set(S => {
    const t = S.fleet.find((x: any) => x.id === truckId);
    if (!t) return;
    if (t.status === 'busy') return toast('Cannot hitch trailer while in transit', 'err');

    const m = TRUCK_MODELS[t.modelId] || TRUCK_MODELS['scania_s730'];
    if (!m.haul.includes(trailerType)) {
      return toast(`Tractor chassis cannot haul ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType}`, 'err');
    }

    if (!S.trailers || !S.trailers.includes(trailerType)) {
      return toast(`No ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType} in HQ Storage Yard`, 'err');
    }

    // If currently has a trailer, unhitch it to storage
    if (t.trailer) {
      S.trailers.push(t.trailer);
    }

    const idx = S.trailers.indexOf(trailerType);
    if (idx >= 0) S.trailers.splice(idx, 1);

    t.trailer = trailerType;
    pushNote(S, `Unit #${t.id} successfully coupled with ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType}.`, { title: 'TRAILER COUPLED', type: 'ops' });
    toast(`Coupled ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType}!`, 'success');
  });
}

export function buyTrailerToYard(trailerType: TrailerType, hubId: string = 'hub_lagos', quantity: number = 1) {
  set(S => {
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));

    if (trailerType === 'hazmat') {
      toast('ADR Hazmat tankers are provided by consignor terminals on dispatch (no purchase necessary)', 'info');
      return;
    }

    const capCheck = canStoreTrailerInHub(S, hubId, qty, true);
    if (!capCheck.ok) {
      const remainingSlots = Math.max(0, capCheck.capacity - capCheck.current - capCheck.pending);
      toast(
        `Hub Trailer Yard capacity exceeded (${capCheck.current}+${capCheck.pending} pending / ${capCheck.capacity}). ${remainingSlots} slot(s) available.`,
        'err'
      );
      return;
    }

    const unitPrice = TRAILER_PRICES[trailerType] || 15000;
    const totalPrice = unitPrice * qty;
    const trailerName = TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType;
    const destHubLabel = hubId.replace('hub_', '').toUpperCase();

    if (!pay(S, totalPrice, `Trailer Purchase: ${qty}x ${trailerName} → ${destHubLabel} Yard`, 'expense_purchase')) return;

    const deliveryTimeMs = 8 * 60 * 1000; // 8 Minutes Delivery
    const arrivalTime = Date.now() + deliveryTimeMs;

    if (!S.pendingTrailers) S.pendingTrailers = [];
    for (let i = 0; i < qty; i++) {
      S.pendingTrailers.push({ type: trailerType, availableAt: arrivalTime, hubId });
    }

    const unitLabel = qty > 1 ? `${qty}x Yard Assets` : 'Yard Asset';
    const tpl = vehiclePurchaseTemplate(unitLabel, trailerName, totalPrice, `${destHubLabel} Storage Yard`, 8);
    pushNote(S, tpl.msg, {
      title: 'TRAILER ORDER CONFIRMED',
      type: tpl.type,
      priority: tpl.priority,
      body: tpl.body
    });
    toast(`${qty}x ${trailerName} ordered for ${destHubLabel} Hub Yard (-${`$${totalPrice.toLocaleString()}`})`, 'success');
  });
}

export function expediteTrailerDelivery(index: number) {
  set(S => {
    if (!S.pendingTrailers || !S.pendingTrailers[index]) return toast('Pending trailer order not found', 'err');
    const item = S.pendingTrailers[index];
    const cost = 2500;
    if (!pay(S, cost, `Air-Charter Expedited Delivery: ${TRAILERS[item.type as keyof typeof TRAILERS] || item.type}`)) return;

    const hubId = (item as any).hubId || 'hub_lagos';
    const facility = getHubFacility(S, hubId);
    if (!Array.isArray(facility.trailers)) facility.trailers = [];
    facility.trailers.push(item.type);
    if (!S.trailers) S.trailers = [];
    if (S.trailers !== facility.trailers) {
      S.trailers.push(item.type);
    }
    S.pendingTrailers.splice(index, 1);
    toast(`Expedited ${TRAILERS[item.type as keyof typeof TRAILERS] || item.type}! Staged in HQ Yard.`, 'success');
  });
}

export function expediteTruckDelivery(truckId: number) {
  set(S => {
    const t = S.fleet.find((x: any) => x.id === truckId);
    if (!t || t.status !== 'delivering') return;

    const remainingMin = Math.ceil(((t.availableAt || Date.now()) - Date.now()) / 60000);
    const cost = Math.max(1500, remainingMin * 200);

    if (!pay(S, cost, `Expedite Delivery: Unit #${t.id}`)) return;

    t.availableAt = Date.now();
    t.status = 'idle';
    delete t.shippingMode;
    delete t.shippingVessel;
    delete t.shippingOrigin;

    pushNote(S, `Express air-freight charter expedited delivery for Unit #${t.id} (${t.name}). Unit is now ready at terminal ${t.loc || 'HQ'}. Cost: $${cost.toLocaleString()}`, {
      title: 'DELIVERY EXPEDITED',
      type: 'ops',
      priority: 2
    });
    toast(`Vehicle delivery expedited successfully for $${cost.toLocaleString()}!`, 'success');
  });
}


