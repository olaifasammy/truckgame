export interface EmergingCoinSpec {
  id: string;
  symbol: string;
  name: string;
  icon: string;
  launchPrice: number;
  baseVolatility: number;
  color: string;
  narrative: string;
  hypeTier: 'HIGH CONVICTION' | 'SPECULATIVE GEM' | 'DEGEN 100x';
}

export interface UpcomingCoinWatchItem extends EmergingCoinSpec {
  launchesAtMs: number;
  countdownText: string;
  projectedVolatilityPct: number;
}

export const EMERGING_COIN_POOL: EmergingCoinSpec[] = [
  {
    id: 'frgt',
    symbol: 'FRGT',
    name: 'FreightChain',
    icon: '◈',
    launchPrice: 0.45,
    baseVolatility: 0.72,
    color: '#38bdf8',
    narrative: 'Decentralized bill-of-lading & cross-border customs settlement rollup.',
    hypeTier: 'HIGH CONVICTION'
  },
  {
    id: 'nxai',
    symbol: 'NXAI',
    name: 'NexAI Compute',
    icon: '❖',
    launchPrice: 1.15,
    baseVolatility: 0.88,
    color: '#a855f7',
    narrative: 'Autonomous route-optimization GPU cluster token with surging institutional demand.',
    hypeTier: 'DEGEN 100x'
  },
  {
    id: 'h2ox',
    symbol: 'H2OX',
    name: 'HydroFuel DAO',
    icon: '💧',
    launchPrice: 0.85,
    baseVolatility: 0.65,
    color: '#06b6d4',
    narrative: 'Green hydrogen corridor credits for heavy long-haul zero-emission fleets.',
    hypeTier: 'SPECULATIVE GEM'
  },
  {
    id: 'orbt',
    symbol: 'ORBT',
    name: 'Orbital DePIN',
    icon: '🛰️',
    launchPrice: 2.20,
    baseVolatility: 0.78,
    color: '#f59e0b',
    narrative: 'Low-earth-orbit telematics mesh network powering off-grid fleet GPS.',
    hypeTier: 'HIGH CONVICTION'
  },
  {
    id: 'aero',
    symbol: 'AERO',
    name: 'AeroSwap',
    icon: '🌀',
    launchPrice: 0.32,
    baseVolatility: 0.95,
    color: '#ec4899',
    narrative: 'High-speed L2 liquidity aggregator with aggressive token burn mechanics.',
    hypeTier: 'DEGEN 100x'
  },
  {
    id: 'qntm',
    symbol: 'QNTM',
    name: 'QuantumBridge',
    icon: '⚛️',
    launchPrice: 1.65,
    baseVolatility: 0.70,
    color: '#6366f1',
    narrative: 'Post-quantum cryptographic settlement bridge for sovereign treasury rails.',
    hypeTier: 'HIGH CONVICTION'
  },
  {
    id: 'vltz',
    symbol: 'VLTZ',
    name: 'VoltGrid',
    icon: '⚡',
    launchPrice: 0.72,
    baseVolatility: 0.82,
    color: '#eab308',
    narrative: 'Megawatt truck-stop charging & battery-swap microgrid network.',
    hypeTier: 'SPECULATIVE GEM'
  },
  {
    id: 'strm',
    symbol: 'STRM',
    name: 'StreamPay',
    icon: '🌊',
    launchPrice: 1.05,
    baseVolatility: 0.76,
    color: '#10b981',
    narrative: 'Real-time per-kilometer driver payroll & instant freight factoring protocol.',
    hypeTier: 'SPECULATIVE GEM'
  },
  {
    id: 'mtrk',
    symbol: 'MTRK',
    name: 'MetroTrack',
    icon: '⬢',
    launchPrice: 0.55,
    baseVolatility: 0.90,
    color: '#f97316',
    narrative: 'Smart-container IoT telemetry oracle backed by major port authorities.',
    hypeTier: 'DEGEN 100x'
  },
  {
    id: 'pyro',
    symbol: 'PYRO',
    name: 'PyroLayer',
    icon: '🔥',
    launchPrice: 1.40,
    baseVolatility: 0.85,
    color: '#ef4444',
    narrative: 'Hyper-deflationary execution L1 burning 40% of gas fees per block.',
    hypeTier: 'DEGEN 100x'
  }
];

// 1 new emerging token launches every 8 hours (real time), keeping 3 active emerging coins live
const ROTATION_WINDOW_MS = 8 * 60 * 60 * 1000;
const ACTIVE_EMERGING_COUNT = 3;
const WATCHLIST_COUNT = 1;

export function getActiveEmergingCoins(nowMs: number = Date.now()): EmergingCoinSpec[] {
  const slot = Math.floor(nowMs / ROTATION_WINDOW_MS);
  const startIdx = slot % EMERGING_COIN_POOL.length;
  const result: EmergingCoinSpec[] = [];
  for (let i = 0; i < ACTIVE_EMERGING_COUNT; i++) {
    result.push(EMERGING_COIN_POOL[(startIdx + i) % EMERGING_COIN_POOL.length]);
  }
  return result;
}

export function getCoinsToWatch(nowMs: number = Date.now()): UpcomingCoinWatchItem[] {
  const slot = Math.floor(nowMs / ROTATION_WINDOW_MS);
  const nextBoundaryMs = (slot + 1) * ROTATION_WINDOW_MS;
  const activeStartIdx = slot % EMERGING_COIN_POOL.length;
  const watchStartIdx = (activeStartIdx + ACTIVE_EMERGING_COUNT) % EMERGING_COIN_POOL.length;

  const items: UpcomingCoinWatchItem[] = [];
  for (let i = 0; i < WATCHLIST_COUNT; i++) {
    const spec = EMERGING_COIN_POOL[(watchStartIdx + i) % EMERGING_COIN_POOL.length];
    const launchesAtMs = nextBoundaryMs + Math.floor(i / ACTIVE_EMERGING_COUNT) * ROTATION_WINDOW_MS;
    const diffMs = Math.max(0, launchesAtMs - nowMs);
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    const countdownText = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;

    items.push({
      ...spec,
      launchesAtMs,
      countdownText,
      projectedVolatilityPct: Math.round(spec.baseVolatility * 100)
    });
  }
  return items;
}

export function findEmergingCoinById(id: string): EmergingCoinSpec | undefined {
  return EMERGING_COIN_POOL.find(c => c.id === id);
}
