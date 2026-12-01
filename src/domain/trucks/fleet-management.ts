import { Truck, TrailerType } from './trucks.types';
import { GameState } from '../../types/state';
import { TRUCK_MODELS, TRAILER_PRICES } from './trucks.data';
import { LOCATIONS } from '../../data/world';
import { DRIVER_RELOCATION_FEE } from '../drivers/drivers.engine';
import { Region } from '../drivers/drivers.types';
import { pushNote } from '../../systems/notify';
import { toast } from '../../core/ui';
import { getTruckResaleValue } from '../finance/accounting';
import { recordTransaction } from '../../core/ledger';

/**
 * Authoritative fleet management domain logic.
 * Following Engineering Constitution Section 6.1 and 6.3.
 */
export const FleetManagement = {
  /**
   * Assigns a driver to a truck and ensures bidirectional consistency.
   */
  assignDriver(state: GameState, truckId: number, driverId: number | null): string | null {
    const truck = state.fleet.find(t => t.id === truckId);
    if (!truck) return 'Truck not found';
    if (truck.status !== 'idle') return 'Truck is currently busy';

    if (driverId) {
      const driver = state.drivers.find(d => d.id === driverId) as any;
      if (!driver) return 'Driver not found';

      const truckRegion = LOCATIONS[truck.loc]?.region;
      if (truckRegion && driver.region && driver.region !== truckRegion && !driver.workPermits?.includes(truckRegion)) {
        return `Driver ${driver.name} is licensed for ${driver.region} (Truck is in ${truckRegion}). Relocate driver ($${DRIVER_RELOCATION_FEE.toLocaleString()}) first.`;
      }

      // Check if driver is assigned to another truck
      const otherTruck = state.fleet.find(t => t.driverId === driverId && t.id !== truckId);
      if (otherTruck) {
        if (otherTruck.status !== 'idle') return 'Driver is currently on a job with another vehicle';
        otherTruck.driverId = null;
      }
    }

    truck.driverId = driverId;

    // Sync assignedTruckId for UI/domain consistency
    state.drivers.forEach(d => {
      const assigned = state.fleet.find(tr => tr.driverId === d.id);
      d.assignedTruckId = assigned ? assigned.id : null;
    });

    return null;
  },

  /**
   * Handles trailer hitching/unhitching with chassis compatibility validation.
   */
  hitchTrailer(state: GameState, truckId: number, trailerType: TrailerType | null): string | null {
    const truck = state.fleet.find(t => t.id === truckId);
    if (!truck) return 'Truck not found';
    if (truck.status !== 'idle') return 'Cannot change configuration while unit is busy';

    const model = TRUCK_MODELS[truck.modelId];
    
    // Unhitching current trailer
    if (truck.trailer) {
      if (!state.trailers) (state as any).trailers = [];
      (state as any).trailers.push(truck.trailer);
      truck.trailer = null;
    }

    if (!trailerType) return null;

    // Hitching new trailer
    if (!model.haul.includes(trailerType)) {
      return `Chassis ${model.axle} is not certified to haul ${trailerType} trailers`;
    }

    const yardIndex = (state as any).trailers?.indexOf(trailerType);
    if (yardIndex === -1 || yardIndex === undefined) return 'Trailer not available in HQ Storage Yard';

    (state as any).trailers.splice(yardIndex, 1);
    truck.trailer = trailerType;

    return null;
  },

  /**
   * Relocates a driver to a new operating region (visa, compliance & travel fee).
   */
  relocateDriver(state: GameState, driverId: number, targetRegion: Region): string | null {
    const driver = state.drivers.find(d => d.id === driverId) as any;
    if (!driver) return 'Driver not found';
    if (driver.region === targetRegion) return `Driver is already based in ${targetRegion}`;

    const assignedTruck = state.fleet.find(t => t.driverId === driverId);
    if (assignedTruck && assignedTruck.status !== 'idle') {
      return 'Cannot relocate a driver while their assigned truck is on a job';
    }

    if (state.money < DRIVER_RELOCATION_FEE) {
      return `Insufficient funds for regional relocation ($${DRIVER_RELOCATION_FEE.toLocaleString()})`;
    }

    state.money -= DRIVER_RELOCATION_FEE;
    driver.region = targetRegion;
    if (!driver.workPermits) driver.workPermits = [];
    if (!driver.workPermits.includes(targetRegion)) driver.workPermits.push(targetRegion);

    // Unassign if currently paired with a truck in a different region
    if (assignedTruck && LOCATIONS[assignedTruck.loc]?.region !== targetRegion) {
      assignedTruck.driverId = null;
      driver.assignedTruckId = null;
    }

    return null;
  },

  /**
   * Authoritative calculation for repair costs.
   */
  calculateRepairCost(truck: Truck): number {
    let total = 0;
    Object.values(truck.components).forEach((c: any) => {
      total += (100 - (c.health ?? 100)) * 50;
    });
    return Math.round(total);
  },

  /**
   * Validates whether a truck can be sold and returns either a blocking reason or its resale value.
   */
  canSellTruck(state: GameState, truckId: number): { ok: true; truck: Truck; resaleValue: number } | { ok: false; error: string } {
    const truck = (state.fleet || []).find(t => t.id === truckId);
    if (!truck) return { ok: false, error: `Truck #${truckId} not found.` };
    if (truck.status === 'busy') return { ok: false, error: 'Cannot sell a truck while it is in transit.' };
    if (truck.status === 'repair') return { ok: false, error: 'Cannot sell a truck while it is on a repair hoist.' };
    const isLeased = Boolean((truck as any).leased) || (state.leases || []).some((l: any) => l.truckId === truckId);
    if (isLeased) return { ok: false, error: 'Cannot sell a leased tractor (lessor-owned asset).' };

    return { ok: true, truck, resaleValue: getTruckResaleValue(truck) };
  },

  /**
   * Executes a fleet liquidation sale: unassigns any driver, credits treasury, and removes the truck.
   */
  sellTruck(state: GameState, truckId: number): { error?: string; resaleValue?: number; truckName?: string } {
    const check = this.canSellTruck(state, truckId);
    if (!check.ok) return { error: check.error };

    const { truck, resaleValue } = check;
    const idx = (state.fleet || []).findIndex(t => t.id === truckId);
    if (idx === -1) return { error: `Truck #${truckId} not found.` };

    if (truck.driverId) {
      const drv = (state.drivers || []).find((x: any) => x.id === truck.driverId);
      if (drv) {
        drv.assignedTruckId = null;
      }
    }

    recordTransaction(
      state,
      'revenue_asset',
      resaleValue,
      `Fleet liquidation: ${truck.name} (${Math.round(truck.odometer || 0).toLocaleString()} km)`
    );
    state.fleet.splice(idx, 1);

    return { resaleValue, truckName: truck.name };
  }
};
