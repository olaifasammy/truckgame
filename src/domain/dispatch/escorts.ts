import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';

export interface EscortRequirement {
  requiresLeadPilotCar: boolean;
  requiresRearPilotCar: boolean;
  requiresPoliceEscort: boolean;
  totalEscortCostUsd: number;
}

export const PILOT_CAR_COST = 600;
export const POLICE_ESCORT_COST = 1500;
export const SUPERLOAD_MASS_THRESHOLD_KG = 35000;

export const SuperloadEscortEngine = {
  getEscortRequirements(job: any): EscortRequirement {
    const cargoMass = (job.weight || 0) * 1000;
    const isOversized = !!(job.isOversized || cargoMass >= SUPERLOAD_MASS_THRESHOLD_KG || job.cargoId === 'wind_turbine_blade' || job.cargoId === 'excavator_60t');

    if (!isOversized) {
      return { requiresLeadPilotCar: false, requiresRearPilotCar: false, requiresPoliceEscort: false, totalEscortCostUsd: 0 };
    }

    const requiresLeadPilotCar = true;
    const requiresRearPilotCar = cargoMass >= 42000;
    const requiresPoliceEscort = cargoMass >= 50000;

    const totalEscortCostUsd = (requiresLeadPilotCar ? PILOT_CAR_COST : 0) +
      (requiresRearPilotCar ? PILOT_CAR_COST : 0) +
      (requiresPoliceEscort ? POLICE_ESCORT_COST : 0);

    return {
      requiresLeadPilotCar,
      requiresRearPilotCar,
      requiresPoliceEscort,
      totalEscortCostUsd
    };
  },

  hireEscortsForDispatch(S: GameState, job: any, hiredEscorts: { leadPilot?: boolean; rearPilot?: boolean; police?: boolean }): {
    valid: boolean;
    errorMsg?: string;
  } {
    const req = this.getEscortRequirements(job);
    if (!req.requiresLeadPilotCar) return { valid: true }; // No escorts needed

    if (req.requiresLeadPilotCar && !hiredEscorts.leadPilot) {
      return { valid: false, errorMsg: 'Superload Dispatch Rejected: Lead Escort Pilot Car is required for oversized cargo.' };
    }
    if (req.requiresRearPilotCar && !hiredEscorts.rearPilot) {
      return { valid: false, errorMsg: 'Superload Dispatch Rejected: Rear Escort Pilot Car is required for heavy superload freight.' };
    }
    if (req.requiresPoliceEscort && !hiredEscorts.police) {
      return { valid: false, errorMsg: 'Superload Dispatch Rejected: State Police Highway Patrol Escort is required for 50t+ cargo.' };
    }

    if (S.money < req.totalEscortCostUsd) {
      return { valid: false, errorMsg: `Insufficient funds to hire escort vehicles ($${req.totalEscortCostUsd.toLocaleString()} required).` };
    }

    S.money -= req.totalEscortCostUsd;
    recordTransaction(S, 'permits', -req.totalEscortCostUsd, `Hired Superload Escorts for Job #${job.id || 'Dispatch'}`);
    return { valid: true };
  }
};
