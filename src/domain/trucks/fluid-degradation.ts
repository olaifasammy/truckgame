import { GameState } from '../../types/state';

export interface FluidDegradationResult {
  oilViscosityPct: number; // 100% (fresh synth oil) down to 0% (sludge) over 30,000 km
  dpfSootPct: number; // 0% (clean) up to 100% (clogged)
  engineFrictionPenalty: number; // 1.0 to 1.08x fuel burn penalty
  isDpfLimpMode: boolean;
}

export const FluidDegradationEngine = {
  processFluidDegradationStep(
    truck: any,
    distanceKm: number,
    speedKmh: number,
    exhaustTempC: number = 320
  ): FluidDegradationResult {
    if (!truck.fluids) {
      truck.fluids = { fuel: 800, adBlue: 100, coolant: 100, oil: 40, oilViscosity: 100, dpfSootPct: 15 };
    }

    const fluids = truck.fluids;
    let oilVisc = fluids.oilViscosity ?? 100;
    let dpfSoot = fluids.dpfSootPct ?? 15;

    // Oil viscosity drops by ~1% every 300 km
    const oilLoss = (distanceKm / 300) * 1.0;
    oilVisc = Math.max(0, Math.round((oilVisc - oilLoss) * 10) / 10);
    fluids.oilViscosity = oilVisc;

    // DPF Soot Regeneration vs Accumulation
    // Highway driving at high speed (> 75 km/h) & hot exhaust (> 350°C) passively burns soot
    if (speedKmh > 75 && exhaustTempC > 350) {
      const burnSoot = (distanceKm / 50) * 2.5; // Passive highway DPF burn
      dpfSoot = Math.max(5, Math.round((dpfSoot - burnSoot) * 10) / 10);
    } else {
      // City idling / slow traffic accumulates soot
      const accumSoot = (distanceKm / 100) * 1.8;
      dpfSoot = Math.min(100, Math.round((dpfSoot + accumSoot) * 10) / 10);
    }
    fluids.dpfSootPct = dpfSoot;

    // Friction penalty if oil viscosity < 40%
    const frictionPenalty = oilVisc < 40 ? 1.0 + ((40 - oilVisc) / 40) * 0.08 : 1.0;
    const isDpfLimpMode = dpfSoot >= 95;

    return {
      oilViscosityPct: oilVisc,
      dpfSootPct: dpfSoot,
      engineFrictionPenalty: frictionPenalty,
      isDpfLimpMode
    };
  },

  performWorkshopDpfRegen(S: GameState, truckId: number): string | null {
    const truck = (S.fleet || []).find((t: any) => t.id === truckId);
    if (!truck) return 'Truck not found.';
    if (truck.status !== 'idle') return `${truck.name} must be idle in workshop for stationary DPF burn.`;

    const cost = 450; // Stationary high-temp DPF regeneration service cost
    if (S.money < cost) return `Insufficient funds ($${cost} required).`;

    S.money -= cost;
    if (!truck.fluids) {
      truck.fluids = { fuel: 800, adBlue: 100, coolant: 100, oil: 40, oilViscosity: 100, dpfSootPct: 15 };
    }
    truck.fluids.dpfSootPct = 5; // Clean DPF
    return null;
  }
};
