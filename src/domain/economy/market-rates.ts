import { GameState } from '../../types/state';

export interface RegionalMarketRate {
  region: string;
  demandIndex: number; // 0.8 (low demand) to 1.45 (peak demand)
  fuelSurchargeRate: number; // $/km extra based on diesel prices
  effectiveBaseRatePerKm: number; // $/km
}

/**
 * Dynamic Freight Market Engine.
 * Evaluates macro fuel spikes, regional demand cycles, and seasonal surges
 * to dynamically price spot freight contracts across all operating regions.
 */
export const DynamicFreightMarket = {
  getRegionalDemandIndex(S: GameState, region: string): number {
    const day = Math.floor((S.simTime || 0) / (24 * 3600 * 1000));
    // Seasonal wave: 14-day macro cycles with region-specific phase shifts
    const phaseShift = region === 'Europe' ? 0 : region === 'America' ? 2.5 : region === 'Africa' ? 4.0 : 5.5;
    const wave = Math.sin((day + phaseShift) / 2.2);
    return Math.round((1.0 + wave * 0.22) * 100) / 100;
  },

  getRegionalMarketRate(S: GameState, region: string): RegionalMarketRate {
    const demandIndex = this.getRegionalDemandIndex(S, region);
    const fuelPrice = (S.fuelPrices && S.fuelPrices[region]) || 1.55;
    
    // Fuel Surcharge: Base fuel is $1.30/L. Every $0.10 above adds $0.035/km fuel surcharge
    const fuelDelta = Math.max(0, fuelPrice - 1.30);
    const fuelSurchargeRate = Math.round((fuelDelta * 0.35) * 100) / 100;

    const baseKmRate = region === 'America' ? 2.85 : region === 'Europe' ? 2.65 : region === 'Africa' ? 2.25 : 2.45;
    const effectiveBaseRatePerKm = Math.round((baseKmRate * demandIndex + fuelSurchargeRate) * 100) / 100;

    return {
      region,
      demandIndex,
      fuelSurchargeRate,
      effectiveBaseRatePerKm
    };
  }
};
