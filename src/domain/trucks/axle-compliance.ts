import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';

export interface AxleComplianceResult {
  isOverweight: boolean;
  totalGrossKg: number;
  maxLegalGrossKg: number;
  steerAxleKg: number;
  driveTandemKg: number;
  trailerTandemKg: number;
  fineUsd: number;
  delayHours: number;
  violationMessage: string;
}

export const LEGAL_MAX_GROSS_KG = 36287; // 80,000 lbs (US/EU Highway standard)
export const OVERWEIGHT_PERMIT_COST = 850;

/**
 * Axle Weight & DOT Weigh Station Compliance Engine.
 * Calculates payload weight distribution across Steer, Drive, and Trailer axles
 * and evaluates highway weigh station scale inspections.
 */
export const AxleComplianceEngine = {
  purchaseOverweightPermit(S: GameState, truckId: number): string | null {
    const truck = (S.fleet || []).find((t: any) => t.id === truckId);
    if (!truck) return 'Truck not found.';
    if (S.money < OVERWEIGHT_PERMIT_COST) return `Insufficient funds ($${OVERWEIGHT_PERMIT_COST} required).`;

    S.money -= OVERWEIGHT_PERMIT_COST;
    if (!truck.permits) truck.permits = {};
    truck.permits.overweight = true;
    recordTransaction(S, 'permits', -OVERWEIGHT_PERMIT_COST, `Purchased Overweight DOT Permit for ${truck.name}`);
    return null;
  },

  evaluateWeighStationScale(
    S: GameState,
    truck: any,
    cargoWeightKg: number
  ): AxleComplianceResult {
    const tareKg = (truck.weight || 9.5) * 1000;
    const totalGrossKg = Math.round(tareKg + cargoWeightKg);

    // Distribution: Tare ~ 9,500kg (Steer 4,500kg, Drive 5,000kg). Cargo distributes 45% Drive Tandems, 55% Trailer Tandems.
    const steerAxleKg = Math.round(4500);
    const driveTandemKg = Math.round(5000 + cargoWeightKg * 0.45);
    const trailerTandemKg = Math.round(cargoWeightKg * 0.55);

    const hasPermit = !!(truck.permits && truck.permits.overweight);
    const isOverweight = totalGrossKg > LEGAL_MAX_GROSS_KG && !hasPermit;

    let fineUsd = 0;
    let delayHours = 0;
    let violationMessage = 'DOT Weigh Station Scale: Axle weight within legal limits.';

    if (isOverweight) {
      const overweightKg = totalGrossKg - LEGAL_MAX_GROSS_KG;
      fineUsd = Math.round(600 + (overweightKg / 1000) * 350);
      delayHours = 3; // 3 sim hours offloading & re-scaling delay
      violationMessage = `🚨 DOT Scale Failure! GCWR ${totalGrossKg.toLocaleString()}kg exceeds legal limit (${LEGAL_MAX_GROSS_KG.toLocaleString()}kg) without Overweight Permit. Fine: -$${fineUsd.toLocaleString()}, Delay: +${delayHours}h.`;

      if (S.money >= fineUsd) {
        S.money -= fineUsd;
        recordTransaction(S, 'fines', -fineUsd, `DOT Overweight Citation: ${truck.name}`);
      }
    }

    return {
      isOverweight,
      totalGrossKg,
      maxLegalGrossKg: LEGAL_MAX_GROSS_KG,
      steerAxleKg,
      driveTandemKg,
      trailerTandemKg,
      fineUsd,
      delayHours,
      violationMessage
    };
  }
};
