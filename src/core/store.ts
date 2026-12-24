import { createTruck } from '../domain/trucks/trucks.physics';
import { LOCATIONS } from '../data/world';
import { DEFAULT_AI_STATE } from '../domain/ai/ai.config';
import { ensureHubFacilities } from '../domain/hubs/hub-facility';
import { ensureHubRoutes } from '../domain/hubs/routes';
import { REGIONAL_HUBS, RegionName } from '../domain/logistics/network';
import { db } from '../db/db';

const KEY = 'sam.v3';

export const DEF = () => ({
  company: 'NexHaul Logistics',
  isAuthenticated: false,
  money: 165000, 
  coins: 0,
  companyTier: 0, // 0 = Newbie, 1 = Professional, 2 = Expert, 3..132 = VIP 1..130
  vip: 1,
  xp: 0,
  reputation: 100,
  loads: 0,
  tab: 'home',
  nextId: 100,
  jobs: [] as any[],
  hubJobs: {} as Record<string, any[]>,
  active: [] as any[],
  notes: [{ id: '1', title: 'Welcome', msg: 'Welcome to NexHaul Logistics Management System.', at: Date.now(), read: false, type: 'system', priority: 1 }] as any[],
  pool: [] as any[],
  drivers: [{ id: 1, name: 'Sam Okafor', skill: 3 }],
  perks: {} as Record<string, number>,
  offices: [] as string[],
  garageLevel: 0,
  aiState: { ...DEFAULT_AI_STATE },
  aiCryptoBot: {
    enabled: false,
    strategy: 'momentum',
    allocatedUsd: 10000,
    totalProfitUsd: 0,
    lastTradeTimestamp: 0
  },
  stats: { earned: 0, km: 0 },
  repairs: [] as any[],
  repairTruckId: null as number | null,
  licenses: ['standard'] as string[],
  trailers: ['curtain'] as string[],
  pendingTrailers: [] as { type: string, availableAt: number }[],
  partsInventory: {
    oil: 5,
    adBlue: 5
  } as Record<string, number>,
  fleet: [createTruck(1, 'scania_s730', 'Flagship S730 #1', REGIONAL_HUBS[0].city)],
  loans: [] as any[],
  leases: [] as any[],
  insurance: { liability: true, collision: true, cargo: false, claimsCount: 0, totalPaidOut: 0 },
  fuelBunker: { currentLiters: 4500, maxCapacity: 12000, avgCostPerLiter: 0.95 },
  fuelBunkerLevel: 0,
  depots: [] as string[],
  hqCity: '',
  unlockedRegions: [] as ('Africa' | 'Europe' | 'America' | 'Asia')[],
  hubRoutes: {} as Record<string, any[]>,
  routeDailyUsage: {} as Record<string, { day: number; jobsUsed: number; tonnageUsed: number }>,
  warehouseUpgrades: { cross_docking: false, cold_vault: false, gantry_crane: false } as Record<string, boolean>,
  corporateTenders: [] as any[],
  tenderListingLimit: {
    count: 0,
    windowStart: Date.now(),
    premiumActive: false,
    premiumExpiresAt: 0
  },
  dailyStats: { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 },
  violations: [] as any[],
  ezPass: false,
  ezPassExpiresAt: 0,
  customsBond: false,
  settings: {
    mapMode: '2d',
    soundEnabled: true,
    telemetryLive: true,
    autoSave: true,
    distanceUnit: 'km',
    floatingAiWidget: true,
    simTickSpeed: 1
  },
  simulationDay: 1,
  simClockMs: 0,
  lastAccountingDayTimestamp: Date.now(),
  lastTick: Date.now(),
  lastSimTick: Date.now(),
  lastEconomyTick: Date.now()
});

let S: any;
const subs = new Set<(state: any) => void>();

function fix(state: any) {
  if (typeof state.money !== 'number' || !Number.isFinite(state.money)) {
    state.money = 165000;
  }
  if (typeof state.coins !== 'number' || !Number.isFinite(state.coins)) {
    state.coins = 0;
  }
  if (typeof state.xp !== 'number' || !Number.isFinite(state.xp)) {
    state.xp = 0;
  }
  if (!state.licenses) state.licenses = ['standard'];
  if (!state.trailers) state.trailers = ['curtain'];
  
  // Fix initial state if legacy or empty
  if ((!state.depots || state.depots.length === 0) && state.isAuthenticated) {
    // If authenticated but no depots, this is likely an old save or newly registered
    // We try to use hqCity if available to repair
    const matchingHub = (state.hqCity ? REGIONAL_HUBS.find(h => h.city === state.hqCity) : undefined) || REGIONAL_HUBS[0];
    if (matchingHub) {
      state.depots = [matchingHub.id];
      state.hqCity = matchingHub.city;
      if (!state.unlockedRegions || state.unlockedRegions.length === 0) {
        state.unlockedRegions = [matchingHub.region];
      }
    }
  }

  if (!state.loans) state.loans = [];
  if (Array.isArray(state.loans)) {
    state.loans.forEach((l: any) => {
      if (l.balance === undefined) {
        l.balance = l.remainingBalance !== undefined ? l.remainingBalance : (l.principal || l.amount || 50000);
      }
      if (l.remainingBalance === undefined) {
        l.remainingBalance = l.balance;
      }
      if (l.principal === undefined) {
        l.principal = l.balance;
      }
      if (l.dailyRate === undefined) {
        l.dailyRate = Math.ceil(l.balance / Math.max(1, l.daysRemaining || 60));
      }
    });
  }
  if (!state.leases) state.leases = [];
  if (!state.insurance) state.insurance = { liability: true, collision: true, cargo: false, claimsCount: 0, totalPaidOut: 0 };
  if (!state.fuelBunker) state.fuelBunker = { currentLiters: 4500, maxCapacity: 12000, avgCostPerLiter: 0.95 };
  if (state.fuelBunkerLevel === undefined) state.fuelBunkerLevel = 0;
  if (!state.depots) state.depots = [REGIONAL_HUBS[0].id];
  if (!state.hqCity) state.hqCity = REGIONAL_HUBS[0].city;
  ensureHubFacilities(state);
  if (!state.unlockedRegions || state.unlockedRegions.length === 0) {
    state.unlockedRegions = [REGIONAL_HUBS[0].region];
  }
  // Dynamically sync unlocked regions based on owned depots in REGIONAL_HUBS
  REGIONAL_HUBS.forEach(h => {
    if (state.depots.includes(h.id) && !state.unlockedRegions.includes(h.region)) {
      state.unlockedRegions.push(h.region);
    }
  });

  // Dynamically ensure every unlocked region has at least its primary hub in state.depots
  (state.unlockedRegions || ['Africa']).forEach((region: RegionName) => {
    const regionalHubs = REGIONAL_HUBS.filter(h => h.region === region);
    const hasHubInRegion = regionalHubs.some(h => state.depots.includes(h.id));
    if (!hasHubInRegion && regionalHubs.length > 0) {
      state.depots.push(regionalHubs[0].id);
    }
  });
  ensureHubRoutes(state);
  if (!state.warehouseUpgrades) state.warehouseUpgrades = { cross_docking: false, cold_vault: false, gantry_crane: false };
  if (!state.tenderListingLimit) {
    state.tenderListingLimit = {
      count: 0,
      windowStart: Date.now(),
      premiumActive: false,
      premiumExpiresAt: 0
    };
  }
  if (!state.pendingTrailers) state.pendingTrailers = [];
  if (!state.settings) {
    state.settings = {
      mapMode: '2d',
      soundEnabled: true,
      telemetryLive: true,
      autoSave: true,
      distanceUnit: 'km',
      floatingAiWidget: true
    };
  } else if (state.settings.floatingAiWidget === undefined) {
    state.settings.floatingAiWidget = true;
  }
  if (!state.notes) state.notes = [];
  // Migrate legacy notes
  if (state.notes.length > 0 && state.notes[0].t !== undefined) {
    state.notes = state.notes.map((n: any, i: number) => ({
      id: 'legacy-' + i + '-' + Date.now(),
      title: 'Legacy Alert',
      msg: n.t,
      at: Date.now() - (i * 60000),
      read: !!n.r,
      type: 'system',
      priority: 0
    }));
  }

  if (!state.partsInventory) {
    state.partsInventory = {
      tires: 4,
      brakes: 2,
      oilFilter: 6,
      fuelFilter: 4,
      airFilter: 4,
      oil: 12,
      coolant: 8,
      adBlue: 10,
      suspension: 1,
      windshield: 1,
      engine: 0,
      transmission: 0
    };
  }
  if (!state.violations) state.violations = [];
  if (!state.drivers) state.drivers = [{ id: 1, name: 'Sam Okafor', region: 'Africa', skill: 3, salary: 250, morale: 95, fatigue: 5, stress: 15, satisfaction: 90, hosHours: 2.5, hosRestUntil: null, trait: 'careful', certifications: ['Cold Chain'], stats: { tripsCompleted: 0, kmDriven: 0, earned: 0 } }];
  if (state.drivers) {
    state.drivers.forEach((d: any) => {
      if (!d.region) d.region = 'Africa';
      if (d.morale === undefined) d.morale = 90;
      if (d.fatigue === undefined) d.fatigue = 10;
      if (d.stress === undefined) d.stress = 15;
      if (d.satisfaction === undefined) d.satisfaction = 90;
      if (d.hosHours === undefined) d.hosHours = 0;
      if (d.hosRestUntil === undefined) d.hosRestUntil = null;
      if (!d.trait) d.trait = 'careful';
      if (!d.certifications) d.certifications = d.id === 1 ? ['Cold Chain'] : [];
      if (!d.salary) d.salary = d.skill * 150 + 100;
      if (!d.stats) d.stats = { tripsCompleted: 0, kmDriven: 0, earned: 0 };
    });
  }
  if (state.drivers && state.fleet) {
    state.drivers.forEach((d: any) => {
      const assigned = state.fleet.find((t: any) => t.id === d.assignedTruckId || t.driverId === d.id);
      if (assigned) {
        d.assignedTruckId = assigned.id;
        assigned.driverId = d.id;
      } else {
        d.assignedTruckId = null;
      }
    });
  }
  if (state.pool) {
    state.pool.forEach((d: any) => {
      if (!d.region) d.region = 'Africa';
      if (!d.trait) d.trait = 'careful';
      if (!d.certifications) d.certifications = d.skill >= 3 ? ['Cold Chain'] : [];
      if (!d.salary) d.salary = d.skill * 150 + 100;
      if (d.morale === undefined) d.morale = 85;
      if (d.stress === undefined) d.stress = 20;
    });
  }
  if (!state.fleet) state.fleet = [];
  state.fleet.forEach((t: any) => {
    if (t.trailer === undefined) t.trailer = 'curtain';
    if (!t.fluids) {
      t.fluids = { fuel: 800, oil: 35, coolant: 100, adBlue: 100, transmissionOil: 100 };
    } else {
      if (t.fluids.transmissionOil === undefined) t.fluids.transmissionOil = 100;
      if (t.fluids.adBlue === undefined) t.fluids.adBlue = 100;
      if (t.fluids.coolant === undefined) t.fluids.coolant = 100;
    }
    if (!t.upgrades) {
      t.upgrades = { ecoTuning: 0, performanceChip: 0, heavyDutySuspension: false, gearbox: '12spd_highway', axleRatio: 'highway_eco', tireCompound: 'highway_eco' };
    } else {
      if (!t.upgrades.gearbox) t.upgrades.gearbox = '12spd_highway';
      if (!t.upgrades.axleRatio) t.upgrades.axleRatio = 'highway_eco';
      if (!t.upgrades.tireCompound) t.upgrades.tireCompound = 'highway_eco';
    }
    if (!t.components) {
      t.components = {
        engine: { health: 100, wearRate: 1 },
        transmission: { health: 100, wearRate: 1 },
        brakes: { health: 100, wearRate: 1 },
        tires: { health: 100, wearRate: 1 },
        windshield: { health: 100, wearRate: 1 },
        oilFilter: { health: 100, wearRate: 1 },
        fuelFilter: { health: 100, wearRate: 1 },
        airFilter: { health: 100, wearRate: 1 },
        suspension: { health: 100, wearRate: 1 }
      };
    } else {
      ['engine', 'transmission', 'brakes', 'tires', 'windshield', 'oilFilter', 'fuelFilter', 'airFilter', 'suspension'].forEach((k: string) => {
        const val = t.components[k];
        if (typeof val === 'number') {
          t.components[k] = { health: val, wearRate: 1 };
        } else if (!val || typeof val.health !== 'number') {
          t.components[k] = { health: 100, wearRate: 1 };
        }
      });
    }
  });
  if (!state.perks) state.perks = {};
  if (!state.offices) state.offices = [];
  if (state.garageLevel === undefined) state.garageLevel = 0;
  if (!state.stats) state.stats = { earned: 0, km: 0 };
  if (!state.reputation) state.reputation = 100;
  if (state.companyTier === undefined) {
    if (!state.loads || state.loads === 0) {
      state.companyTier = 0;
    } else {
      state.companyTier = Math.min(132, state.loads < 2 ? 0 : state.loads < 5 ? 1 : state.loads < 10 ? 2 : 2 + Math.floor((state.loads - 10) / 3) + 1);
    }
  }
  
  if (!state.repairs) state.repairs = [];
  if (state.repairTruckId === undefined) state.repairTruckId = null;
  if (state.lastTick === undefined) state.lastTick = Date.now();
  if (!state.auctions) {
    state.auctions = [];
  } else {
    const now = Date.now();
    state.auctions = state.auctions.filter((a: any) => {
      if (!a || !a.expiresAt || a.expiresAt <= now) return false;
      const locA = LOCATIONS[a.from];
      const locB = LOCATIONS[a.to];
      return locA && locB && locA.region === locB.region;
    });
  }
  if (!state.jobs) state.jobs = [];
  if (!state.hubJobs) state.hubJobs = {};
  if (state.jobs && state.jobs.length > 0) {
    if (!state.jobs[0].cargoId) {
      state.jobs = [];
    } else {
      state.jobs = state.jobs.filter((j: any) => {
        if (j.isAuctionWon || j.tenderId) return true;
        if (!j.vip) return false; // Regular spot jobs live per-hub in state.hubJobs
        const locA = LOCATIONS[j.from];
        const locB = LOCATIONS[j.to];
        return locA && locB && locA.region === locB.region;
      });
      state.jobs.forEach((j: any) => {
        if (j.isAuctionWon) j.vip = false;
      });
    }
  }

  if (state.active && state.active.length > 0) {
    state.active.forEach((a: any) => {
      if (!a.cargo) {
        a.cargo = a.cargoId ? a.cargoId.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) : 'Commercial Freight';
      }
    });
  }
  
  if (!state.aiState) {
    state.aiState = { ...DEFAULT_AI_STATE };
  } else {
    if (!state.aiState.filters) state.aiState.filters = { ...DEFAULT_AI_STATE.filters };
    if (!state.aiState.logs) state.aiState.logs = [];
    if (state.aiState.totalDispatchedCount === undefined) state.aiState.totalDispatchedCount = 0;
    if (state.aiState.totalRevenueGeneratedUsd === undefined) state.aiState.totalRevenueGeneratedUsd = 0;
    if (state.aiState.neuralWeights) {
      const w = state.aiState.neuralWeights;
      if ((w.wih && w.wih.length !== 8) || (w.inputSize && w.inputSize !== 8)) {
        delete state.aiState.neuralWeights;
      }
    }
  }

  if (state.aiCryptoBot?.weights) {
    const w = state.aiCryptoBot.weights;
    if ((w.wih && w.wih.length !== 6) || (w.inputSize && w.inputSize !== 6)) {
      delete state.aiCryptoBot.weights;
    }
  }

  if (!state.dailyStats) {
    state.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
  }
  if (!Array.isArray(state.dailyHistory)) {
    state.dailyHistory = [];
  }

  if (!state.lastTick) state.lastTick = Date.now();
  if (!state.lastSimTick) state.lastSimTick = state.lastTick || Date.now();
  
  // Migration: Fresh start for new physics if old schema found (missing components)
  if (state.fleet && state.fleet.length > 0 && !state.fleet[0].components) {
     state.fleet = [createTruck(1, 'scania_s730', 'Flagship S730 #1', state.hqCity || 'LAGOS')];
     state.money = Math.max(state.money, 165000);
  }
}

export function load() {
  try {
    const isReset = localStorage.getItem('nexhaul_reset_performed') === 'true';
    if (isReset) {
      localStorage.removeItem('nexhaul_reset_performed');
      try { localStorage.removeItem(KEY); } catch {}
      if (typeof indexedDB !== 'undefined') {
        try { (db as any).state?.clear().catch(() => {}); } catch {}
      }
      S = DEF();
      fix(S);
      save();
      return S;
    }

    const raw = localStorage.getItem(KEY);
    S = { ...DEF(), ...JSON.parse(raw || '{}') };
    fix(S);
    // Always start each app session on the Dashboard rather than resuming the last visited subpage
    S.tab = 'home';
    S.storeSec = null;

    // If localStorage was cleared, try restoring backup from IndexedDB
    if (!raw && typeof indexedDB !== 'undefined') {
      (db as any).state.get('current').then((backup: any) => {
        if (backup && (backup.isAuthenticated || (backup.fleet && backup.fleet.length > 0))) {
          const { id: _id, ...rest } = backup;
          S = { ...DEF(), ...rest };
          fix(S);
          S.tab = 'home';
          S.storeSec = null;
          try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
          subs.forEach(f => f(S));
        }
      }).catch(() => {});
    }
  } catch (e) {
    console.error('Store: Load/Fix failed, using default state', e);
    S = DEF();
    fix(S);
  }
  return S;
}

export const get = () => S;

const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
  if (typeof indexedDB !== 'undefined') {
    try {
      (db as any).state.put({ id: 'current', ...S }).catch(() => {});
    } catch {}
  }
};

export function set(fn: (state: any) => void) {
  const prevMoney = Number.isFinite(S?.money) ? S.money : 165000;
  fn(S);
  if (typeof S.money !== 'number' || !Number.isFinite(S.money)) {
    console.error('Store: Prevented non-finite S.money mutation, restoring previous balance:', S.money);
    S.money = prevMoney;
  }
  save();
  subs.forEach(f => f(S));
}

export const refresh = () => subs.forEach(f => f(S));
export const subscribe = (f: (state: any) => void) => {
  subs.add(f);
  return () => { subs.delete(f); };
};
export const reset = async () => {
  S = DEF();
  fix(S);
  try {
    localStorage.removeItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
  if (typeof indexedDB !== 'undefined') {
    try {
      if ((db as any)?.state) {
        await (db as any).state.clear().catch(() => {});
        await (db as any).state.put({ id: 'current', ...S }).catch(() => {});
      }
    } catch (e) {}
  }
  subs.forEach(f => f(S));
};

export async function hardResetAndReload() {
  try {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nexhaul_reset_performed', 'true');
  } catch (e) {}

  if (typeof indexedDB !== 'undefined') {
    try {
      if ((db as any)?.state) {
        await (db as any).state.clear().catch(() => {});
      }
      if ((db as any)?.delete) {
        await (db as any).delete().catch(() => {});
      }
      if (indexedDB.deleteDatabase) {
        indexedDB.deleteDatabase('SamLogisticsDB');
      }
    } catch (e) {}
  }

  setTimeout(() => {
    window.location.reload();
  }, 100);
}
