import { GameState } from '../../types/state';

export interface TrailerUnit {
  id: string;
  type: string; // 'reefer', 'curtain', 'tanker', 'lowboy', 'flatbed', etc.
  condition: number; // 0..100%
  tiresHealth: number; // 0..100%
  brakesHealth: number; // 0..100%
  reeferFuelLiters?: number; // for reefer trailers (0..200L)
  reeferTempC?: number; // Target temperature (-20..+5 °C)
  location: string;
  attachedTruckId?: number;
}

export const REEFER_FUEL_CAPACITY = 200;
export const REEFER_FUEL_BURN_PER_SIM_HOUR = 2.2; // liters of diesel per hour

/**
 * Trailer Maintenance & Reefer Unit Management Engine.
 * Handles trailer component wear, reefer diesel tank refilling,
 * and temperature integrity during transit.
 */
export const TrailerMaintenance = {
  /**
   * Refills a reefer trailer's auxiliary diesel tank to full (200L).
   */
  refillReeferFuel(S: GameState, trailer: TrailerUnit): string | null {
    if (trailer.type !== 'reefer') return 'Only refrigerated (reefer) trailers have auxiliary diesel tanks.';
    const neededLiters = REEFER_FUEL_CAPACITY - (trailer.reeferFuelLiters ?? 0);
    if (neededLiters <= 0) return 'Reefer fuel tank is already full.';

    const fuelPrice = (S.fuelPrices && S.fuelPrices['Europe']) || 1.55;
    const cost = Math.round(neededLiters * fuelPrice);
    if (S.money < cost) return `Insufficient funds ($${cost.toLocaleString()} required).`;

    S.money -= cost;
    trailer.reeferFuelLiters = REEFER_FUEL_CAPACITY;
    return null;
  },

  /**
   * Services a trailer: replaces worn trailer tires, aligns brakes, and repairs chassis condition.
   */
  serviceTrailer(S: GameState, trailer: TrailerUnit): string | null {
    const totalRepairCost = Math.round(
      (100 - (trailer.condition ?? 100)) * 25 +
      (100 - (trailer.tiresHealth ?? 100)) * 18 +
      (100 - (trailer.brakesHealth ?? 100)) * 15
    );

    if (totalRepairCost <= 0) return 'Trailer is already in 100% pristine condition.';
    if (S.money < totalRepairCost) return `Insufficient funds ($${totalRepairCost.toLocaleString()} required).`;

    S.money -= totalRepairCost;
    trailer.condition = 100;
    trailer.tiresHealth = 100;
    trailer.brakesHealth = 100;
    return null;
  },

  /**
   * Simulates continuous wear & reefer fuel consumption during a travel step.
   */
  processTrailerTravelStep(trailer: TrailerUnit, distanceKm: number, simHoursElapsed: number): { cargoTempSpoiled: boolean } {
    let cargoTempSpoiled = false;

    // Continuous mechanical wear
    const wearRate = distanceKm * 0.008;
    trailer.tiresHealth = Math.max(0, Math.round(((trailer.tiresHealth ?? 100) - wearRate * 1.1) * 10) / 10);
    trailer.brakesHealth = Math.max(0, Math.round(((trailer.brakesHealth ?? 100) - wearRate * 0.9) * 10) / 10);
    trailer.condition = Math.max(0, Math.round(((trailer.condition ?? 100) - wearRate * 0.5) * 10) / 10);

    // Reefer unit diesel burn
    if (trailer.type === 'reefer') {
      const fuelBurn = simHoursElapsed * REEFER_FUEL_BURN_PER_SIM_HOUR;
      const currentFuel = trailer.reeferFuelLiters ?? REEFER_FUEL_CAPACITY;
      const newFuel = Math.max(0, currentFuel - fuelBurn);
      trailer.reeferFuelLiters = Math.round(newFuel * 10) / 10;

      if (newFuel <= 0) {
        // Reefer unit stopped due to empty fuel tank -> cargo temperature spoils
        cargoTempSpoiled = true;
      }
    }

    return { cargoTempSpoiled };
  }
};
