import { Truck } from './trucks.types';
import { GameState } from '../../types/state';
import { pushNote } from '../../systems/notify';
import { REGIONAL_HUBS } from '../logistics/network';
import { getHubFacilityForCity } from '../hubs/hub-facility';
import { TRUCK_MODELS } from './trucks.data';
import { isElectricTruckModel } from './ev-charging';
import { recordTransaction } from '../../core/ledger';

export const CONSUMABLES_SERVICE_COST = 350;
export const THIRD_PARTY_REPAIR_SURCHARGE = 1.25; // +25% mobile mechanic / outside dealer markup
export const THIRD_PARTY_DURATION_MULT = 1.25;
export const WHOLESALE_PART_DISCOUNT = 0.55; // 45% off retail when stocked in HQ warehouse
export const WHOLESALE_BULK_DISCOUNT = 0.45; // 55% off retail for bulk 4-pack orders

export function getWholesalePartPrice(partKey: string, qty = 1): number {
  const retail = PART_BASE_PRICES[partKey] || 500;
  const mult = qty >= 4 ? WHOLESALE_BULK_DISCOUNT : WHOLESALE_PART_DISCOUNT;
  return Math.max(25, Math.round(retail * mult));
}

export const PART_BASE_PRICES: Record<string, number> = {
  engine: 11500,
  transmission: 6200,
  brakes: 2700,
  tires: 1950,
  windshield: 900,
  oilFilter: 300,
  fuelFilter: 380,
  airFilter: 270,
  suspension: 3800,
  oil: 120,
  coolant: 80,
  adBlue: 150
};

export interface RepairFacilityInfo {
  city: string;
  atOwnedHub: boolean;
  hubId: string | null;
  workshopLevel: number;
  costMultiplier: number;
  durationMultiplier: number;
  canUseInventory: boolean;
  label: string;
}

/**
 * Authoritative vehicle maintenance and repair logic.
 * Following Engineering Constitution Section 6.1.
 */
export const VehicleMaintenance = {
  /**
   * Returns assigned mechanics count at a hub (prepared for mechanics staff system).
   */
  getHubMechanicCount(state: GameState, hubId: string): number {
    const mechanics = (state as any)?.mechanics;
    if (!Array.isArray(mechanics)) return 0;
    return mechanics.filter((m: any) => m.hubId === hubId && m.status !== 'off_duty').length;
  },

  /**
   * Returns simultaneous hydraulic hoist bay capacity for a hub workshop.
   * Level 1 = 1 bay, Level 2 = 2 bays, Level 3 = 3 bays (+1 per 2 assigned mechanics).
   */
  getHubWorkshopBayCapacity(state: GameState, hubId: string): number {
    const workshopLevel = Math.max(1, Number((state as any).hubFacilities?.[hubId]?.workshopLevel || 1));
    const mechanicBonus = Math.floor(this.getHubMechanicCount(state, hubId) / 2);
    return workshopLevel + mechanicBonus;
  },

  /**
   * Returns active (non-scheduled) repair count currently occupying hoists at a hub.
   */
  getHubActiveHoistCount(state: GameState, hubId: string): number {
    const S = state as any;
    const hub = REGIONAL_HUBS.find(h => h.id === hubId);
    const hubCity = hub?.city?.toUpperCase();
    return (S.repairs || []).filter((r: any) => {
      if (r.scheduled) return false;
      if (r.hubId) return r.hubId === hubId;
      const t = (S.fleet || []).find((x: any) => x.id === r.truckId);
      return Boolean(t && hubCity && String(t.loc || '').toUpperCase() === hubCity);
    }).length;
  },

  /**
   * Resolves whether a truck will be serviced at an owned hub workshop
   * or at a 3rd-party regional dealer (+40% surcharge, no HQ inventory access).
   */
  getRepairFacilityInfo(state: GameState, truck: Truck): RepairFacilityInfo {
    const city = (truck.status === 'busy' && (truck as any).activeJob?.to)
      ? String((truck as any).activeJob.to)
      : String(truck.loc || 'LAGOS');

    const depots = (state as any)?.depots;
    if (!Array.isArray(depots)) {
      return {
        city,
        atOwnedHub: true,
        hubId: null,
        workshopLevel: 1,
        costMultiplier: 1.0,
        durationMultiplier: 1.0,
        canUseInventory: true,
        label: `Owned Hub Workshop (${city})`
      };
    }

    const hub = REGIONAL_HUBS.find(h => h.city.toUpperCase() === city.toUpperCase());
    const atOwnedHub = Boolean(hub && depots.includes(hub.id));

    if (atOwnedHub && hub) {
      const workshopLevel = Number((state as any).hubFacilities?.[hub.id]?.workshopLevel || 1);
      const upgraded = workshopLevel >= 2;
      return {
        city,
        atOwnedHub: true,
        hubId: hub.id,
        workshopLevel,
        costMultiplier: upgraded ? 0.90 : 1.0,
        durationMultiplier: upgraded ? 0.85 : 1.0,
        canUseInventory: true,
        label: upgraded
          ? `Upgraded Hub Workshop (${city}, -10% Cost)`
          : `Owned Hub Workshop (${city})`
      };
    }

    return {
      city,
      atOwnedHub: false,
      hubId: null,
      workshopLevel: 0,
      costMultiplier: THIRD_PARTY_REPAIR_SURCHARGE,
      durationMultiplier: THIRD_PARTY_DURATION_MULT,
      canUseInventory: false,
      label: `3rd-Party Dealer (${city}, +40% Surcharge)`
    };
  },

  /**
   * Performs a comprehensive consumables top-up service.
   */
  serviceConsumables(state: GameState, truckId: number): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const facility = this.getRepairFacilityInfo(state, t);
    const cost = Math.round(CONSUMABLES_SERVICE_COST * facility.costMultiplier);

    if (state.money < cost) {
      return `Insufficient funds for consumables service ($${cost})`;
    }

    recordTransaction(state as any, 'expense_maintenance', -cost, `Consumables service: ${t.name} (${facility.city})`);
    if ((state as any).dailyStats) {
      (state as any).dailyStats.maintenance = ((state as any).dailyStats.maintenance || 0) + cost;
    }
    const model = TRUCK_MODELS[t.modelId];
    const isEv = isElectricTruckModel(model);
    if (!isEv) {
      t.fluids.oil = model?.oilCapacity || 40;
      t.fluids.adBlue = 100;
    } else {
      t.fluids.oil = model?.oilCapacity ?? 0;
      t.fluids.adBlue = 0;
    }
    t.fluids.coolant = 100;
    if (t.fluids.transmissionOil !== undefined) {
      t.fluids.transmissionOil = 100;
    }

    return null;
  },

  /**
   * Refills a single vehicle fluid (oil, coolant, or adBlue) using hub stock or retail pricing.
   */
  refillFluid(state: GameState, truckId: number, fluid: 'oil' | 'coolant' | 'adBlue'): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';
    const model = TRUCK_MODELS[t.modelId];
    const isEv = isElectricTruckModel(model);

    if (isEv && fluid === 'adBlue') {
      return 'Electric trucks do not use DEF / AdBlue.';
    }
    if (isEv && fluid === 'oil' && (model?.oilCapacity ?? 0) === 0) {
      return 'Electric trucks do not use diesel engine oil.';
    }

    const eff = this.getPartEffectiveCost(state, t, fluid);
    if (state.money < eff.cost) {
      return `Insufficient funds to refill ${fluid} ($${eff.cost.toLocaleString()})`;
    }

    const S = state as any;
    if (eff.fromInventory) {
      const hubFac = getHubFacilityForCity(S, t.loc);
      const targetInv = hubFac ? (hubFac.partsInventory || (hubFac.partsInventory = {})) : (S.partsInventory || (S.partsInventory = {}));
      targetInv[fluid] = Math.max(0, (targetInv[fluid] || 0) - 1);
    }

    recordTransaction(S, 'expense_maintenance', -eff.cost, `Fluid refill (${fluid}): ${t.name}`);
    if (S.dailyStats) {
      S.dailyStats.maintenance = (S.dailyStats.maintenance || 0) + eff.cost;
    }

    if (!t.fluids) {
      t.fluids = { fuel: 0, oil: isEv ? 0 : (model?.oilCapacity ?? 40), coolant: 100, adBlue: isEv ? 0 : 100 };
    }
    if (fluid === 'oil') {
      t.fluids.oil = isEv ? (model?.oilCapacity ?? 0) : (model?.oilCapacity || 40);
    } else if (fluid === 'coolant') {
      t.fluids.coolant = 100;
    } else if (fluid === 'adBlue') {
      t.fluids.adBlue = 100;
    }

    return null;
  },

  /**
   * Initiates a workshop repair for a single component.
   */
  repairPart(state: GameState, truckId: number, part: string): string | null {
    return this.startRepair(state, truckId, [part]);
  },

  /**
   * Calculates repair cost for a part based on its current health.
   */
  getPartRepairCost(partKey: string, health: number): number {
    const base = PART_BASE_PRICES[partKey] || 1000;
    if (health >= 100) return 0;
    const damageRatio = (100 - health) / 100;
    return Math.round(base * damageRatio);
  },

  /**
   * Calculates repair duration in milliseconds, adjusted for hub vs. 3rd-party workshop.
   */
  calculateRepairDurationMs(truck: Truck, selectedParts: string[], state?: GameState): number {
    if (!selectedParts || selectedParts.length === 0) return 0;

    let totalMinutes = 0;
    selectedParts.forEach(part => {
      if (['oil', 'coolant', 'adBlue'].includes(part)) {
        totalMinutes += 1;
        return;
      }
      const comp = (truck.components as any)[part];
      const health = typeof comp === 'number' ? comp : comp?.health ?? 100;
      const damage = 100 - health;

      switch (part) {
        case 'engine': totalMinutes += 10 + (damage / 5); break;
        case 'transmission': totalMinutes += 8 + (damage / 6); break;
        case 'suspension': totalMinutes += 6 + (damage / 8); break;
        case 'brakes':
        case 'tires': totalMinutes += 4 + (damage / 10); break;
        default: totalMinutes += 2; break;
      }
    });

    const mult = state ? this.getRepairFacilityInfo(state, truck).durationMultiplier : 1.0;
    // 1:24 time scale: 1 in-game minute = 2.5 real seconds
    return Math.max(10000, Math.round(totalMinutes * 2500 * mult));
  },

  /**
   * Calculates effective repair cost factoring in workshop location and warehouse stock.
   */
  getPartEffectiveCost(state: GameState, truck: Truck, part: string): { cost: number; retailCost: number; fromInventory: boolean } {
    const facility = this.getRepairFacilityInfo(state, truck);
    const hubFac = getHubFacilityForCity(state as any, truck.loc);
    const inv = hubFac?.partsInventory || (state as any).partsInventory || {};
    const stock = facility.canUseInventory ? (inv[part] || 0) : 0;
    let retailCost = 0;

    if (['oil', 'coolant', 'adBlue'].includes(part)) {
      retailCost = Math.round((PART_BASE_PRICES[part] || 150) * facility.costMultiplier);
      if (stock > 0) return { cost: 25, retailCost, fromInventory: true };
      return { cost: retailCost, retailCost, fromInventory: false };
    }

    const comp = (truck.components as any)[part];
    const health = typeof comp === 'number' ? comp : comp?.health ?? 100;
    const basePartCost = this.getPartRepairCost(part, health);
    retailCost = Math.round(basePartCost * facility.costMultiplier);

    if (stock > 0) {
      const laborOnlyCost = Math.min(150, Math.max(25, Math.round(basePartCost * 0.08)));
      return { cost: laborOnlyCost, retailCost, fromInventory: true };
    }
    return { cost: retailCost, retailCost, fromInventory: false };
  },

  /**
   * Authoritative start of a repair process.
   */
  startRepair(state: GameState, truckId: number, selectedParts: string[]): string | null {
    const truck = state.fleet.find(t => t.id === truckId);
    if (!truck) return 'Truck not found';

    const S = state as any;
    if (S.repairs?.some((r: any) => r.truckId === truckId)) {
      return `Truck #${truckId} already has an active service in the queue.`;
    }
    if (truck.status === 'repair') return 'Truck is already undergoing maintenance.';
    if (!selectedParts || selectedParts.length === 0) return 'Select at least one part to service.';

    if (!S.partsInventory) S.partsInventory = {};
    const hubFac = getHubFacilityForCity(S, truck.loc);
    const targetInv = hubFac ? (hubFac.partsInventory || (hubFac.partsInventory = {})) : S.partsInventory;

    const facility = this.getRepairFacilityInfo(state, truck);
    const isScheduled = truck.status === 'busy';

    if (!isScheduled && facility.atOwnedHub && facility.hubId) {
      const bayCapacity = this.getHubWorkshopBayCapacity(state, facility.hubId);
      const activeHoists = this.getHubActiveHoistCount(state, facility.hubId);
      if (activeHoists >= bayCapacity) {
        return `Workshop hoist bays full at ${facility.city} (${activeHoists}/${bayCapacity} bays occupied). Upgrade Workshop or wait for a bay to clear.`;
      }
    }

    let totalCost = 0;
    let retailTotal = 0;
    const partsUsedFromStock: string[] = [];

    selectedParts.forEach(part => {
      const eff = this.getPartEffectiveCost(state, truck, part);
      totalCost += eff.cost;
      retailTotal += eff.retailCost;
      if (eff.fromInventory) {
        partsUsedFromStock.push(part);
        targetInv[part] = Math.max(0, (targetInv[part] || 0) - 1);
      }
    });

    if (state.money < totalCost) {
      partsUsedFromStock.forEach(part => { targetInv[part] = (targetInv[part] || 0) + 1; });
      return `Insufficient funds ($${totalCost.toLocaleString()})`;
    }

    const durationMs = this.calculateRepairDurationMs(truck, selectedParts, state);
    const now = Date.now();

    recordTransaction(S, 'expense_maintenance', -totalCost, `${facility.label}: Unit #${truckId}`);
    if (S.dailyStats) {
      S.dailyStats.maintenance = (S.dailyStats.maintenance || 0) + totalCost;
    }
    const savedAmount = Math.max(0, retailTotal - totalCost);

    pushNote(S, `${facility.label}: Unit #${truckId} (-$${totalCost.toLocaleString()})`, {
      title: 'FINANCIAL TRANSACTION',
      type: 'finance',
      body: `Service authorization for: ${truck.name} (#${truckId})\nFacility: ${facility.label}\nParts/Fluids: ${selectedParts.join(', ')}\nPaid: $${totalCost.toLocaleString()}\nSavings: $${savedAmount.toLocaleString()}\nStatus: ${isScheduled ? 'Scheduled' : 'In Progress'}`
    });

    if (!S.repairs) S.repairs = [];
    S.repairs.push({
      id: S.nextId++,
      truckId: truck.id,
      truckName: truck.name,
      parts: selectedParts,
      cost: totalCost,
      saved: savedAmount,
      facility: facility.label,
      hubId: facility.hubId,
      city: facility.city,
      start: isScheduled ? 0 : now,
      end: isScheduled ? 0 : now + durationMs,
      scheduled: isScheduled,
      durationMs
    });

    if (!isScheduled) truck.status = 'repair';

    return null;
  },

  /**
   * Transitions a scheduled repair to active status.
   */
  processArrival(state: GameState, truckId: number): void {
    const S = state as any;
    if (!S.repairs) return;
    const rep = S.repairs.find((r: any) => r.truckId === truckId && r.scheduled);
    if (rep) {
      const now = Date.now();
      rep.scheduled = false;
      rep.start = now;
      rep.end = now + (rep.durationMs || 10000);
      const truck = state.fleet.find(t => t.id === truckId);
      if (truck) truck.status = 'repair';
    }
  },

  /**
   * Finalizes completed repairs during tick.
   */
  completeRepairs(state: GameState, now: number): number {
    const S = state as any;
    if (!S.repairs || S.repairs.length === 0) return 0;

    const remaining: any[] = [];
    let completedCount = 0;

    for (const rep of S.repairs) {
      if (rep.scheduled) {
        const truck = state.fleet.find(t => t.id === rep.truckId);
        if (truck && truck.status !== 'busy') {
          rep.scheduled = false;
          rep.start = now;
          rep.end = now + (rep.durationMs || 10000);
          truck.status = 'repair';
        }
        remaining.push(rep);
        continue;
      }

      if (now >= rep.end) {
        completedCount++;
        const truck = state.fleet.find(t => t.id === rep.truckId);
        if (truck) {
          truck.status = 'idle';
          const model = TRUCK_MODELS[truck.modelId];
          const isEv = isElectricTruckModel(model);
          rep.parts.forEach((part: string) => {
            if (part === 'oil') {
              truck.fluids.oil = isEv ? (model?.oilCapacity ?? 0) : (model?.oilCapacity || 40);
            } else if (part === 'coolant') {
              truck.fluids.coolant = 100;
            } else if (part === 'adBlue') {
              truck.fluids.adBlue = isEv ? 0 : 100;
            } else if (part === 'transmission') {
              const comp = (truck.components as any).transmission;
              if (comp) comp.health = 100;
              if (truck.fluids) truck.fluids.transmissionOil = 100;
            } else {
              const comp = (truck.components as any)[part];
              if (comp) comp.health = 100;
            }
          });
          pushNote(S, `Workshop service completed for Unit #${truck.id} (${truck.name}).`, {
            title: 'SERVICE COMPLETED',
            type: 'ops'
          });
        }
      } else {
        remaining.push(rep);
      }
    }

    S.repairs = remaining;
    return completedCount;
  }
};
