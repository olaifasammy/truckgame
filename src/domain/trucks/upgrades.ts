import { AxleConfig, Truck, TruckModel } from './trucks.types';
import { TRUCK_MODELS } from './trucks.data';
import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';

export interface UpgradeOption {
  id: string;
  name: string;
  cost: number;
  description: string;
}

export interface AxleConfigSpec {
  id: AxleConfig;
  name: string;
  cost: number;
  gvwBonusTonnes: number;
  tractionBonus: number;
  description: string;
}

export interface EngineStageSpec {
  stage: number;
  name: string;
  cost: number;
  hpBonusPct: number;
  torqueBonusPct: number;
  description: string;
}

export interface TruckUpgradeLimits {
  classLabel: string;
  maxEngineStage: number;
  maxEcoTuning: number;
  maxPerformanceChip: number;
  allowedAxleConfigs: AxleConfig[];
  allowCrawlerGearbox: boolean;
  isElectric: boolean;
}

export const GEARBOX_UPGRADES: Record<string, UpgradeOption> = {
  '12spd_highway': { id: '12spd_highway', name: '12-Speed Automated Highway Transmission', cost: 0, description: 'Direct drive for fuel-efficient cruising.' },
  '16spd_crawler': { id: '16spd_crawler', name: '16-Speed Heavy Crawler Transmission', cost: 12500, description: 'Heavy-duty crawler gears for high-GVW abnormal loads.' }
};

export const AXLE_RATIO_UPGRADES: Record<string, UpgradeOption> = {
  'highway_eco': { id: 'highway_eco', name: '2.64:1 Long-Haul Highway Eco Ratio', cost: 0, description: 'Optimized for high-speed efficiency.' },
  'heavy_diff_lock': { id: 'heavy_diff_lock', name: '3.42:1 Heavy Ratio with Inter-Axle Diff Lock', cost: 11500, description: 'Maximum traction for heavy haulage.' }
};

export const TIRE_UPGRADES: Record<string, UpgradeOption> = {
  'highway_eco': { id: 'highway_eco', name: 'Low Rolling Resistance Eco Highway Tires', cost: 4500, description: 'Class-A efficiency rating.' },
  'all_terrain_winter': { id: 'all_terrain_winter', name: 'All-Terrain Winter M+S Treads', cost: 6000, description: 'Superior grip in snow and off-road conditions.' }
};

export const AXLE_CONFIG_SPECS: Record<AxleConfig, AxleConfigSpec> = {
  '4x2': {
    id: '4x2',
    name: '4x2 Standard Tractor',
    cost: 0,
    gvwBonusTonnes: 0,
    tractionBonus: 0,
    description: 'Lightweight single-drive axle for regional & highway freight.'
  },
  '6x2': {
    id: '6x2',
    name: '6x2 Mid-Lift / Tag Axle',
    cost: 21500,
    gvwBonusTonnes: 4,
    tractionBonus: 0.04,
    description: '+4t Max GVW & improved braking stability under heavy payloads.'
  },
  '6x4': {
    id: '6x4',
    name: '6x4 Tandem Drive Bogie',
    cost: 32000,
    gvwBonusTonnes: 8,
    tractionBonus: 0.12,
    description: '+8t Max GVW, dual-drive traction & steep grade haulage.'
  },
  '8x4': {
    id: '8x4',
    name: '8x4 Tridem Heavy-Haul Chassis',
    cost: 48500,
    gvwBonusTonnes: 16,
    tractionBonus: 0.20,
    description: '+16t Max GVW for extreme abnormal & oversized heavy haulage.'
  }
};

export const ENGINE_STAGE_SPECS: EngineStageSpec[] = [
  {
    stage: 1,
    name: 'Stage 1: High-Flow Intake & Exhaust',
    cost: 6800,
    hpBonusPct: 0.08,
    torqueBonusPct: 0.09,
    description: '+8% HP, +9% Torque with reduced backpressure.'
  },
  {
    stage: 2,
    name: 'Stage 2: Twin-Scroll Turbocharger',
    cost: 13500,
    hpBonusPct: 0.16,
    torqueBonusPct: 0.18,
    description: '+16% HP, +18% Torque total for sustained hill climbing.'
  },
  {
    stage: 3,
    name: 'Stage 3: Forged Internals & Charge Cooler',
    cost: 22000,
    hpBonusPct: 0.25,
    torqueBonusPct: 0.28,
    description: '+25% HP, +28% Torque total — flagship heavy-haul output.'
  }
];

export const ECO_TUNING_COST_PER_LEVEL = 4200;
export const PERFORMANCE_CHIP_COST_PER_LEVEL = 5500;
export const HEAVY_DUTY_SUSPENSION_COST = 16500;

const AXLE_ORDER: AxleConfig[] = ['4x2', '6x2', '6x4', '8x4'];

/**
 * Determines realistic mechanical upgrade limits for a truck model
 * based on its engine block, chassis class, and stock axle configuration.
 */
export function getTruckUpgradeLimits(model?: TruckModel): TruckUpgradeLimits {
  if (!model) {
    return {
      classLabel: 'Standard Class',
      maxEngineStage: 2,
      maxEcoTuning: 3,
      maxPerformanceChip: 2,
      allowedAxleConfigs: ['4x2', '6x2', '6x4'],
      allowCrawlerGearbox: true,
      isElectric: false
    };
  }

  const isElectric = model.fuelType === 'Electric';
  const baseHp = model.engine?.hp || model.hp || 400;
  const stockAxle: AxleConfig = model.axle || '4x2';
  const stockAxleIdx = AXLE_ORDER.indexOf(stockAxle);

  if (isElectric) {
    return {
      classLabel: 'EV Powertrain',
      maxEngineStage: 0,
      maxEcoTuning: 2,
      maxPerformanceChip: 2,
      allowedAxleConfigs: AXLE_ORDER.slice(Math.max(0, stockAxleIdx), Math.min(3, Math.max(2, stockAxleIdx + 1))),
      allowCrawlerGearbox: false,
      isElectric: true
    };
  }

  if (baseHp < 400 || (model.maxGVW || 40) <= 36) {
    return {
      classLabel: 'Light / Regional Class',
      maxEngineStage: 1,
      maxEcoTuning: 2,
      maxPerformanceChip: 2,
      allowedAxleConfigs: AXLE_ORDER.slice(Math.max(0, stockAxleIdx), Math.max(stockAxleIdx + 1, 2)), // up to 6x2
      allowCrawlerGearbox: false,
      isElectric: false
    };
  }

  if (baseHp < 560 && stockAxle !== '6x4' && stockAxle !== '8x4') {
    return {
      classLabel: 'Linehaul Class',
      maxEngineStage: 2,
      maxEcoTuning: 3,
      maxPerformanceChip: 3,
      allowedAxleConfigs: AXLE_ORDER.slice(Math.max(0, stockAxleIdx), 3), // up to 6x4
      allowCrawlerGearbox: true,
      isElectric: false
    };
  }

  return {
    classLabel: 'Heavy / Flagship Class',
    maxEngineStage: 3,
    maxEcoTuning: 3,
    maxPerformanceChip: 3,
    allowedAxleConfigs: AXLE_ORDER.slice(Math.max(0, stockAxleIdx)), // up to 8x4
    allowCrawlerGearbox: true,
    isElectric: false
  };
}

/**
 * Computes effective live truck specifications after installed upgrades.
 */
export function getEffectiveTruckSpecs(truck: Truck, model?: TruckModel) {
  const m = model || TRUCK_MODELS[truck.modelId];
  const limits = getTruckUpgradeLimits(m);
  const stockHp = m?.engine?.hp || m?.hp || 450;
  const stockTorque = m?.engine?.torqueNm || 2200;
  const stockGvw = m?.maxGVW || 40;
  const stockAxle: AxleConfig = m?.axle || '4x2';

  const engineStage = Math.min(limits.maxEngineStage, Number(truck.upgrades?.engineStage) || 0);
  const perfChip = Math.min(limits.maxPerformanceChip, Number(truck.upgrades?.performanceChip) || 0);
  const ecoTuning = Math.min(limits.maxEcoTuning, Number(truck.upgrades?.ecoTuning) || 0);
  const activeAxle: AxleConfig = (truck.upgrades?.axleConfig as AxleConfig) || stockAxle;

  const stageSpec = engineStage > 0 ? ENGINE_STAGE_SPECS[engineStage - 1] : null;
  const hpMult = 1 + (stageSpec ? stageSpec.hpBonusPct : 0) + (perfChip * 0.05);
  const torqueMult = 1 + (stageSpec ? stageSpec.torqueBonusPct : 0) + (perfChip * 0.06);

  const stockBonus = AXLE_CONFIG_SPECS[stockAxle]?.gvwBonusTonnes || 0;
  const activeSpec = AXLE_CONFIG_SPECS[activeAxle] || AXLE_CONFIG_SPECS[stockAxle];
  const netGvwBonus = Math.max(0, activeSpec.gvwBonusTonnes - stockBonus);

  return {
    axle: activeAxle,
    hp: Math.round(stockHp * hpMult),
    torque: Math.round(stockTorque * torqueMult),
    maxGVW: stockGvw + netGvwBonus,
    topSpeedBonusKmH: perfChip * 3,
    ecoFuelMult: 1 - (ecoTuning * 0.035),
    chipFuelMult: 1 + (perfChip * 0.025),
    tractionBonus: activeSpec.tractionBonus,
    engineStage,
    perfChip,
    ecoTuning,
    limits
  };
}

export const VehicleUpgrades = {
  upgradeGearbox(state: GameState, truckId: number, gearboxId: string): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const model = TRUCK_MODELS[t.modelId];
    const limits = getTruckUpgradeLimits(model);
    if (gearboxId === '16spd_crawler' && !limits.allowCrawlerGearbox) {
      return `${limits.classLabel} chassis cannot fit the 16-Speed Heavy Crawler Transmission.`;
    }

    const upgrade = GEARBOX_UPGRADES[gearboxId];
    if (!upgrade) return 'Invalid gearbox configuration';

    if (state.money < upgrade.cost) return `Insufficient funds ($${upgrade.cost.toLocaleString()})`;

    if (upgrade.cost > 0) {
      recordTransaction(state, 'expense_maintenance', -upgrade.cost, `Installed ${upgrade.name} on ${t.name}`);
    }
    if (!t.upgrades) t.upgrades = {} as any;
    t.upgrades.gearbox = gearboxId as any;

    return null;
  },

  upgradeAxle(state: GameState, truckId: number, ratioId: string): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const upgrade = AXLE_RATIO_UPGRADES[ratioId];
    if (!upgrade) return 'Invalid axle ratio configuration';

    if (state.money < upgrade.cost) return `Insufficient funds ($${upgrade.cost.toLocaleString()})`;

    if (upgrade.cost > 0) {
      recordTransaction(state, 'expense_maintenance', -upgrade.cost, `Installed ${upgrade.name} on ${t.name}`);
    }
    if (!t.upgrades) t.upgrades = {} as any;
    t.upgrades.axleRatio = ratioId as any;

    return null;
  },

  upgradeAxleConfig(state: GameState, truckId: number, targetAxle: AxleConfig): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const model = TRUCK_MODELS[t.modelId];
    const limits = getTruckUpgradeLimits(model);
    if (!limits.allowedAxleConfigs.includes(targetAxle)) {
      return `Chassis limit reached: ${model?.name || 'This truck'} supports up to ${limits.allowedAxleConfigs[limits.allowedAxleConfigs.length - 1]}.`;
    }

    const currentAxle: AxleConfig = (t.upgrades?.axleConfig as AxleConfig) || model?.axle || '4x2';
    if (currentAxle === targetAxle) return `Axle configuration is already ${targetAxle}.`;
    if (AXLE_ORDER.indexOf(targetAxle) < AXLE_ORDER.indexOf(currentAxle)) {
      return `Cannot downgrade axle chassis from ${currentAxle} to ${targetAxle}.`;
    }

    const spec = AXLE_CONFIG_SPECS[targetAxle];
    if (!spec) return 'Invalid axle configuration';
    if (state.money < spec.cost) return `Insufficient funds ($${spec.cost.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -spec.cost, `Axle Conversion (${currentAxle} → ${targetAxle}) on ${t.name}`);
    if (!t.upgrades) t.upgrades = {} as any;
    t.upgrades.axleConfig = targetAxle;
    return null;
  },

  upgradeEngineStage(state: GameState, truckId: number): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const model = TRUCK_MODELS[t.modelId];
    const limits = getTruckUpgradeLimits(model);
    if (!t.upgrades) t.upgrades = {} as any;

    const current = Number(t.upgrades.engineStage) || 0;
    if (limits.maxEngineStage === 0) {
      return `${limits.classLabel} does not support diesel engine hardware stages.`;
    }
    if (current >= limits.maxEngineStage) {
      return `Engine hardware limit reached: ${model?.name || 'This model'} caps at Stage ${limits.maxEngineStage}.`;
    }

    const nextSpec = ENGINE_STAGE_SPECS[current];
    if (!nextSpec) return 'Maximum engine stage reached';
    if (state.money < nextSpec.cost) return `Insufficient funds ($${nextSpec.cost.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -nextSpec.cost, `${nextSpec.name} on ${t.name}`);
    t.upgrades.engineStage = nextSpec.stage;
    return null;
  },

  upgradeTires(state: GameState, truckId: number, compoundId: string): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const upgrade = TIRE_UPGRADES[compoundId];
    if (!upgrade) return 'Invalid tire compound';

    if (state.money < upgrade.cost) return `Insufficient funds ($${upgrade.cost.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -upgrade.cost, `Mounted ${upgrade.name} on ${t.name}`);
    if (!t.upgrades) t.upgrades = {} as any;
    t.upgrades.tireCompound = compoundId as any;
    if (t.components?.tires) t.components.tires.health = 100;

    return null;
  },

  upgradeEcoTuning(state: GameState, truckId: number): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const model = TRUCK_MODELS[t.modelId];
    const limits = getTruckUpgradeLimits(model);
    if (!t.upgrades) t.upgrades = {} as any;

    const current = Number(t.upgrades.ecoTuning) || 0;
    if (current >= limits.maxEcoTuning) {
      return `Eco-Tuning ECU is already at max Level ${limits.maxEcoTuning} for this model.`;
    }
    const cost = ECO_TUNING_COST_PER_LEVEL * (current + 1);
    if (state.money < cost) return `Insufficient funds ($${cost.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -cost, `Eco-Tuning ECU Level ${current + 1} on ${t.name}`);
    t.upgrades.ecoTuning = current + 1;
    return null;
  },

  upgradePerformanceChip(state: GameState, truckId: number): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';

    const model = TRUCK_MODELS[t.modelId];
    const limits = getTruckUpgradeLimits(model);
    if (!t.upgrades) t.upgrades = {} as any;

    const current = Number(t.upgrades.performanceChip) || 0;
    if (current >= limits.maxPerformanceChip) {
      return `Performance Chip is already at max Level ${limits.maxPerformanceChip} for this model.`;
    }
    const cost = PERFORMANCE_CHIP_COST_PER_LEVEL * (current + 1);
    if (state.money < cost) return `Insufficient funds ($${cost.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -cost, `Performance Chip Level ${current + 1} on ${t.name}`);
    t.upgrades.performanceChip = current + 1;
    return null;
  },

  upgradeHeavyDutySuspension(state: GameState, truckId: number): string | null {
    const t = state.fleet.find(x => x.id === truckId);
    if (!t) return 'Truck not found';
    if (!t.upgrades) t.upgrades = {} as any;
    if (t.upgrades.heavyDutySuspension) return 'Heavy-Duty Air-Ride Suspension already installed';
    if (state.money < HEAVY_DUTY_SUSPENSION_COST) return `Insufficient funds ($${HEAVY_DUTY_SUSPENSION_COST.toLocaleString()})`;

    recordTransaction(state, 'expense_maintenance', -HEAVY_DUTY_SUSPENSION_COST, `Heavy-Duty Air-Ride Suspension on ${t.name}`);
    t.upgrades.heavyDutySuspension = true;
    if (t.components?.suspension) t.components.suspension.health = 100;
    return null;
  }
};
