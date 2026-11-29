import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';

export interface HubOperatingStats {
  dockWorkersCount: number;
  warehouseRackCapacityM3: number;
  usedRackSpaceM3: number;
  dailyStaffPayrollUsd: number;
  dockEfficiencyMult: number; // 0.5 (under-staffed) to 1.45 (automated cross-docking)
}

const WORKER_DAILY_WAGE = 160;
const RACK_EXPANSION_COST = 18000;
const RACK_EXPANSION_M3 = 500;

export const HubOperationsEngine = {
  getHubStats(S: GameState, hubId: string): HubOperatingStats {
    if (!S.hubOperations) S.hubOperations = {};
    const ops = S.hubOperations[hubId] || { dockWorkersCount: 1, warehouseRackCapacityM3: 1000, usedRackSpaceM3: 0 };
    
    const workers = Math.max(0, ops.dockWorkersCount ?? 1);
    const capacityM3 = Math.max(500, ops.warehouseRackCapacityM3 ?? 1000);
    const usedM3 = Math.max(0, ops.usedRackSpaceM3 ?? 0);
    const dailyStaffPayrollUsd = workers * WORKER_DAILY_WAGE;

    // Efficiency scales with staffing: 1 worker = 0.85x, 3 workers = 1.0x (standard), 5+ workers = 1.35x
    let dockEfficiencyMult = 0.50;
    if (workers === 1) dockEfficiencyMult = 0.85;
    else if (workers === 2) dockEfficiencyMult = 0.95;
    else if (workers === 3) dockEfficiencyMult = 1.10;
    else if (workers === 4) dockEfficiencyMult = 1.25;
    else if (workers >= 5) dockEfficiencyMult = 1.45;

    return {
      dockWorkersCount: workers,
      warehouseRackCapacityM3: capacityM3,
      usedRackSpaceM3: usedM3,
      dailyStaffPayrollUsd,
      dockEfficiencyMult
    };
  },

  hireDockWorker(S: GameState, hubId: string): string | null {
    if (!S.hubOperations) S.hubOperations = {};
    if (!S.hubOperations[hubId]) {
      S.hubOperations[hubId] = { dockWorkersCount: 1, warehouseRackCapacityM3: 1000, usedRackSpaceM3: 0 };
    }
    const ops = S.hubOperations[hubId];
    if (ops.dockWorkersCount >= 8) return 'Maximum dock staffing reached (8 workers).';

    ops.dockWorkersCount = (ops.dockWorkersCount || 1) + 1;
    return null;
  },

  expandWarehouseRacks(S: GameState, hubId: string): string | null {
    if (S.money < RACK_EXPANSION_COST) return `Insufficient funds ($${RACK_EXPANSION_COST.toLocaleString()} required).`;

    if (!S.hubOperations) S.hubOperations = {};
    if (!S.hubOperations[hubId]) {
      S.hubOperations[hubId] = { dockWorkersCount: 1, warehouseRackCapacityM3: 1000, usedRackSpaceM3: 0 };
    }
    const ops = S.hubOperations[hubId];

    S.money -= RACK_EXPANSION_COST;
    ops.warehouseRackCapacityM3 = (ops.warehouseRackCapacityM3 || 1000) + RACK_EXPANSION_M3;
    recordTransaction(S, 'expansion', -RACK_EXPANSION_COST, `Expanded warehouse rack storage (+500 m³) at Hub ${hubId}`);
    return null;
  }
};
