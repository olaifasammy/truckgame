import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';

export interface CargoSecurityCheckResult {
  theftAttempted: boolean;
  theftPrevented: boolean;
  stolenValueUsd: number;
  securityMethodUsed?: string;
  message: string;
}

export const ARMED_SECURITY_ESCORT_COST = 1200;
export const GPS_TRACKER_INSTALL_COST = 850;

export const CargoSecurityEngine = {
  installGpsTracker(S: GameState, truckId: number): string | null {
    const truck = (S.fleet || []).find((t: any) => t.id === truckId);
    if (!truck) return 'Truck not found.';
    if (truck.hasGpsTracker) return `${truck.name} already has a GPS Security Telematics Tracker installed.`;
    if (S.money < GPS_TRACKER_INSTALL_COST) return `Insufficient funds ($${GPS_TRACKER_INSTALL_COST} required).`;

    S.money -= GPS_TRACKER_INSTALL_COST;
    truck.hasGpsTracker = true;
    recordTransaction(S, 'security', -GPS_TRACKER_INSTALL_COST, `Installed GPS Telematics Security Tracker on ${truck.name}`);
    return null;
  },

  hireArmedSecurityEscort(S: GameState, jobId: number): string | null {
    if (S.money < ARMED_SECURITY_ESCORT_COST) return `Insufficient funds ($${ARMED_SECURITY_ESCORT_COST} required).`;
    if (!S.armedEscortJobs) S.armedEscortJobs = {};
    if (S.armedEscortJobs[jobId]) return 'Armed Security Escort already hired for this contract.';

    S.money -= ARMED_SECURITY_ESCORT_COST;
    S.armedEscortJobs[jobId] = true;
    recordTransaction(S, 'security', -ARMED_SECURITY_ESCORT_COST, `Hired Armed Security Escort for Contract #${jobId}`);
    return null;
  },

  evaluateCargoTheftRisk(
    S: GameState,
    truck: any,
    job: any,
    corridorCrimeRisk: number = 0.25 // 0 to 1 scale
  ): CargoSecurityCheckResult {
    const cargoBaseValue = job.baseValue || job.valPerTonne || 15;
    const isHighValue = cargoBaseValue > 35 || job.isHighValue || job.cargoId === 'bullion_vault' || job.cargoId === 'microchips' || job.cargoId === 'vaccines';

    if (!isHighValue) {
      return { theftAttempted: false, theftPrevented: true, stolenValueUsd: 0, message: 'Standard freight: Low theft risk.' };
    }

    const hasArmedEscort = !!(S.armedEscortJobs && S.armedEscortJobs[job.id]);
    const hasGpsTracker = !!truck.hasGpsTracker;

    // Base theft chance = crimeRisk * (cargoValue / 50)
    const rawTheftChance = Math.min(0.60, corridorCrimeRisk * (cargoBaseValue / 40));
    const theftAttempted = Math.random() < rawTheftChance;

    if (!theftAttempted) {
      return { theftAttempted: false, theftPrevented: true, stolenValueUsd: 0, message: 'High-value transit completed safely.' };
    }

    // Protection check
    if (hasArmedEscort) {
      return { theftAttempted: true, theftPrevented: true, stolenValueUsd: 0, securityMethodUsed: 'Armed Security Escort', message: '🛡️ Theft Prevented! Armed Security Escort repelled high-value cargo hijack attempt.' };
    }
    if (hasGpsTracker) {
      return { theftAttempted: true, theftPrevented: true, stolenValueUsd: 0, securityMethodUsed: 'GPS Telematics Tracker', message: '📡 Hijack Thwarted! Live GPS Telematics Tracker alerted highway patrol to intercept hijacked unit.' };
    }

    // Unprotected cargo theft loss
    const cargoPayout = job.pay || 25000;
    const stolenValueUsd = Math.round(cargoPayout * 0.75);

    return {
      theftAttempted: true,
      theftPrevented: false,
      stolenValueUsd,
      message: `🚨 CARGO HIJACKING! High-value shipment stolen in transit (-$${stolenValueUsd.toLocaleString()}). Hire Armed Escorts or install GPS Trackers.`
    };
  }
};
