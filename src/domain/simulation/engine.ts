/**
 * NexHaul Logistics - Authoritative Simulation Engine
 * Coordinates authoritative simulation step execution across domain subsystems:
 * Economics, Deliveries, Driver Fatigue & HOS, AI Automation, and Market Orders.
 * 
 * Following NexHaul Engineering Constitution Sections 3.2, 6.1, 6.3, 6.4, & 6.6.
 */

import { completeJobs, processEconomics, replenish } from '../../systems/jobs';
import { fillDriverPool } from '../drivers/drivers.engine';
import { completeRepairs } from '../../systems/maintenance';
import { processLimitOrders, setActiveCryptoStoreRef } from '../finance/markets/crypto';
import { tickCryptoAutomation } from '../finance/markets/crypto-automation';
import { processCryptoLoansTick } from '../finance/markets/loans';
import { processPendingFuelDeliveries, getHubFacility } from '../hubs/hub-facility';
import { buildPendingRoadEvent } from './road-events-choices';
import { TRAILERS } from '../trucks/trucks.data';

export function processPendingTrailerDeliveries(S: any, now: number = Date.now()): void {
  if (!S.pendingTrailers || !S.pendingTrailers.length) return;
  if (!S.trailers) S.trailers = [];

  const remaining: any[] = [];
  for (const item of S.pendingTrailers) {
    if (now >= item.availableAt) {
      const hubId = item.hubId || 'hub_lagos';
      const facility = getHubFacility(S, hubId);
      if (!Array.isArray(facility.trailers)) facility.trailers = [];
      facility.trailers.push(item.type);
      if (S.trailers !== facility.trailers) {
        S.trailers.push(item.type);
      }

      const name = TRAILERS[item.type as keyof typeof TRAILERS] || item.type;
      pushNote(S, `🚢 TRAILER ARRIVAL: Purchased ${name} has arrived at ${hubId.toUpperCase()} Storage Yard.`, {
        title: 'TRAILER DELIVERED',
        type: 'ops'
      });
      toast(`Purchased ${name} arrived at Hub Storage Yard!`, 'success');
    } else {
      remaining.push(item);
    }
  }
  S.pendingTrailers = remaining;
}
import { advanceJourney, FIRST_JOBS_TIME_SCALE, FIRST_JOBS_BOOST_LIMIT } from '../trucks/trucks.journey';
import { settleExpiredTenders, tenderLoadsDue } from '../contracts/tenders';
import { onTruckArrival } from '../../systems/fleet';
import { runAiAutoDispatch, runAiFleetMaintenance, runAiExecutiveStrategy } from '../ai/ai.engine';
import { runAiCryptoTradingTick } from '../ai/ai.quant';
import { AI_SUBSCRIPTION_PLANS } from '../ai/ai.config';
import { pushNote } from '../../systems/notify';
import { toast } from '../../core/ui';
import { calculateIncomeStatement, calculateWeeklyAccounting, calculateMonthlyAccounting, calculateDailyFleetDepreciation, CORPORATE_TAX_RATE } from '../finance/accounting';
import { recordTransaction } from '../../core/ledger';
import { getDailyAccountingMessage } from '../notifications/templates/dailyAccounting';
import { getWeeklyAccountingMessage } from '../notifications/templates/weeklyAccounting';
import { getMonthlyAccountingMessage } from '../notifications/templates/monthlyAccounting';

export interface SimulationTickResult {
  doneCount: number;
  auctionsChanged: boolean;
  bidChanged: boolean;
  repairsCount: number;
  dispatchedCount: number;
  botTraded: boolean;
  maintenanceCount: number;
  hasStructuralChange: boolean;
  activeDeliveriesRemaining: number;
}

let lastFreightReplenishTime = 0;
let lastTenderReplenishTime = 0;
let catchingUp = false;
const OFFLINE_CATCHUP_MAX_MS = 24 * 3600 * 1000;

/**
 * Offline catch-up: the browser is suspended when the game isn't open, so no ticks run.
 * On the first tick after a gap we replay the missing time in coarse steps (sim clock + Date.now are
 * pinned to each step) so journeys, deliveries and - if the Offline Dispatcher add-on is active - AI
 * dispatching all happen as if the game had been running.
 */
function runOfflineCatchUp(st: any, now: number) {
  const last = st.lastTickAt;
  if (!last || now - last < 20000) return;
  const from = Math.max(last, now - OFFLINE_CATCHUP_MAX_MS);
  const gap = now - from;
  const step = gap > 2 * 3600 * 1000 ? 120000 : 60000;
  const realNow = Date.now;
  catchingUp = true;
  try {
    for (let t = from + step; t < now; t += step) {
      Date.now = () => t;
      st.__offlineAiAllowed = !!(st.aiState?.offlineDispatchActive && t < (st.aiState?.offlineExpiresTimestamp || 0));
      try { executeSimulationStep(st, t); } catch (e) { console.error('Simulation: offline step error', e); break; }
    }
  } finally {
    Date.now = realNow;
    catchingUp = false;
    delete st.__offlineAiAllowed;
  }
}

/**
 * Executes a single authoritative simulation tick step.
 * Modifies state in place deterministically.
 */
export function executeSimulationStep(st: any, now: number): SimulationTickResult {
  if (!st || !st.isAuthenticated) {
    return {
      doneCount: 0,
      auctionsChanged: false,
      bidChanged: false,
      repairsCount: 0,
      dispatchedCount: 0,
      botTraded: false,
      maintenanceCount: 0,
      hasStructuralChange: false,
      activeDeliveriesRemaining: 0
    };
  }

  if (!catchingUp) runOfflineCatchUp(st, now);
  const simTickSpeed = Math.min(5, Math.max(0.5, Number(st.settings?.simTickSpeed) || 1));
  const prevTickAt = Number(st.lastTickAt) || now;
  const tickDeltaMs = Math.max(0, Math.min(60_000, now - prevTickAt));
  st.lastTickAt = now;

  // Advance authoritative simulation day clock scaled by user's simTickSpeed setting
  st.simulationDay = st.simulationDay || 1;
  st.lastAccountingDayTimestamp = st.lastAccountingDayTimestamp || now;
  if (typeof st.simClockMs !== 'number' || !Number.isFinite(st.simClockMs)) {
    const elapsedSinceAnchor = Math.max(0, now - st.lastAccountingDayTimestamp);
    st.simClockMs = elapsedSinceAnchor % 43200000;
  } else {
    st.simClockMs += tickDeltaMs * simTickSpeed;
  }

  // 1. Authoritative Economic Simulation Tick (Passive revenues, warehouse cross-docking, debt service, mining yield)
  try {
    processEconomics(st, now);
    fillDriverPool(st, 2, 12, now);
  } catch (e) {
    console.error('Simulation: Economy error', e);
  }

  // 2. Spot Exchange Limit Orders Processing
  try {
    setActiveCryptoStoreRef(st);
    processLimitOrders(st);
    tickCryptoAutomation(st);
  } catch (e) {
    console.error('Simulation: Limit orders error', e);
  }

  // 2.5 Authoritative Fleet & Active Job Integrity Audit (Self-Healing)
  // Ensures S.active only contains valid jobs for existing trucks, and no duplicates.
  const validFleetIds = new Set((st.fleet || []).map((t: any) => t.id));
  const processedTruckIds = new Set<number>();
  const trucksWithJobs = new Set<number>();
  
  if (st.active) {
    st.active.forEach((a: any) => trucksWithJobs.add(a.truck));
  }

  // Reset "busy" status for trucks that have no active assignments (Self-healing)
  if (st.fleet) {
    st.fleet.forEach((t: any) => {
      // "delivering" is a transient state for new purchases, don't reset it
      if (t.status === 'busy' && !trucksWithJobs.has(t.id)) {
        console.warn(`Simulation: Resetting stuck truck status for Unit #${t.id} (Busy with no active job)`);
        t.status = 'idle';
      }
    });
  }

  if (st.active && st.active.length > 0) {
    st.active = st.active.filter((a: any) => {
      // 1. Purge jobs for non-existent trucks
      if (!validFleetIds.has(a.truck)) return false;
      
      // 2. Prevent duplicate active jobs for the same truck (Zombie job cleanup)
      if (processedTruckIds.has(a.truck)) {
        console.warn(`Simulation: Purged duplicate active job for Truck #${a.truck}`);
        return false;
      }
      
      processedTruckIds.add(a.truck);

      // 3. Status Synchronization: Ensure truck is marked 'busy' if it has an active job
      const truck = st.fleet.find((t: any) => t.id === a.truck);
      if (truck && truck.status === 'idle') {
        truck.status = 'busy';
      }

      // 4. Journey simulation (single authority: stages, speed, fuel, fatigue, HOS rests, ETA)
      if (truck) {
        a.simDay = st.simulationDay || 1;
        const driver = (st.drivers || []).find((d: any) => d.id === truck.driverId)
          || (st.drivers || []).find((d: any) => d.assignedTruckId === a.truck);
        const starterScale = (st.loads || 0) < FIRST_JOBS_BOOST_LIMIT ? FIRST_JOBS_TIME_SCALE : 1;
        const effectiveScale = (a.timeScale ?? starterScale) * simTickSpeed;
        advanceJourney(a, truck, driver, now, {
          timeScale: effectiveScale,
          onRest: (drv: any, restType?: 'break' | 'full') => {
            const msg = restType === 'break'
              ? `${drv.name} pulled over for a 45-minute fatigue break.`
              : `${drv.name} reached the 11h HOS limit / high fatigue and pulled into a sleeper berth for mandatory rest.`;
            pushNote(st, msg, {
              title: restType === 'break' ? 'FATIGUE BREAK' : 'HOS SAFETY REST',
              type: 'ops'
            });
          },
          onIncident: (inc, trk, drv) => {
            const prefix = inc.category === 'accident' ? '💥' : inc.category === 'regulatory' ? '🚨' : inc.category === 'mechanical' ? '🔧' : '🚧';
            pushNote(st, `${prefix} ${trk.name}${drv ? ` (${drv.name})` : ''}: ${inc.description}`, {
              title: inc.title,
              type: inc.category === 'regulatory' ? 'compliance' : 'ops',
              priority: inc.severity === 'critical' || inc.severity === 'major' ? 1 : 0
            });
            // Surface actionable 2-choice popup for meaningful non-info incidents (one at a time)
            if (!st.pendingRoadEvent && inc.severity !== 'info' && !st.aiState?.enabled) {
              st.pendingRoadEvent = buildPendingRoadEvent(
                inc,
                Number(a.id) || 0,
                Number(trk?.id) || 0,
                trk?.name || 'Truck',
                drv?.name || 'Driver',
                now
              );
              if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('nexhaul:sfx', { detail: 'alert' }));
              }
            }
          }
        });
      }

      return true;
    });
    st.lastSimTick = now;
  }

  // 3. Freight Consignment Arrivals & Job Completions
  let done: any[] = [];
  let auctionChanged = false;
  let bidChanged = false;

  // Purge expired spot jobs so stale loads do not accumulate on the freight board
  if (Array.isArray(st.jobs) && st.jobs.length > 0) {
    st.jobs = st.jobs.filter((j: any) => !j.deadline || j.deadline > now || j.tenderId || j.isAuctionWon);
  }

  // Purge expired hub jobs
  if (st.hubJobs) {
    Object.keys(st.hubJobs).forEach(hubId => {
      st.hubJobs[hubId] = st.hubJobs[hubId].filter((j: any) => !j.deadline || j.deadline > now || j.tenderId || j.isAuctionWon);
    });
  }

  // EMERGENCY CLEANUP: If the board is overwhelmed (e.g. from legacy state or bugs), 
  // truncate it immediately to maintain performance and UI sanity.
  if (st.jobs && st.jobs.length > 20) {
    const secured = st.jobs.filter((j: any) => j.isAuctionWon || j.tenderId);
    const regular = st.jobs.filter((j: any) => !j.isAuctionWon && !j.tenderId);
    st.jobs = [...secured, ...regular.slice(0, Math.max(0, 17 - secured.length))];
  }

  try {
    settleExpiredTenders(st, now);
  } catch (e) {
    console.error('Simulation: Tender expiry error', e);
  }

  const prevAuctionCount = (st.auctions || []).length;
  const prevJobCount = (st.jobs || []).length;

  try {
    const jobResult = completeJobs(st, now) || {};
    done = jobResult.done || [];
    auctionChanged = !!jobResult.auctionChanged;
    bidChanged = !!jobResult.bidChanged;
    
    if (done.length > 0) {
      // _finalizeJob already handles status=idle and processScheduledRepair
      if (!catchingUp) toast(`Delivered ${done.length} consignment${done.length > 1 ? 's' : ''}`, 'success');
    }
  } catch (e) {
    console.error('Simulation: Complete jobs error', e);
  }

  // 4. Workshop Hoist Repairs Completion
  let repCount = 0;
  try {
    repCount = completeRepairs(st, now) || 0;
  } catch (e) {
    console.error('Simulation: Repairs error', e);
  }

  // Process wholesale fuel tanker deliveries
  try {
    processPendingFuelDeliveries(st, now);
  } catch (e) {
    console.error('Simulation: Pending fuel deliveries error', e);
  }

  // Process pending trailer equipment deliveries
  try {
    processPendingTrailerDeliveries(st, now);
  } catch (e) {
    console.error('Simulation: Pending trailer deliveries error', e);
  }

  // 5. Driver fatigue & HOS rests are simulated inside advanceJourney (step 2.5).

  // 6. AI Dispatch Automation (Continuous background matching when subscribed)
  let dispatchedCount = 0;
  let isAiSubscribed = !!(
    (st.aiState?.subscriptionActive && now < (st.aiState?.expiresTimestamp || 0)) ||
    (st.aiState?.offlineDispatchActive && now < (st.aiState?.offlineExpiresTimestamp || 0))
  );

  // Seamless auto-renewal: If subscription expired but auto-renew is enabled or positive treasury balance exists
  if (!isAiSubscribed && st.aiState?.subscriptionActive && (st.aiState?.autoRenew || st.aiState?.planId === 'auto' || (st.money || 0) >= 5000)) {
    const planId = st.aiState.planId || 'auto';
    const plan = AI_SUBSCRIPTION_PLANS[planId] || AI_SUBSCRIPTION_PLANS['auto'];
    const renewCost = plan?.priceUsd || 145000;
    if ((st.money || 0) >= renewCost) {
      recordTransaction(st, 'expense_other', -renewCost, `AI Enterprise License Auto-Renewal (${plan?.days || 30}d)`);
      st.aiState.expiresTimestamp = now + (plan?.days || 30) * 86400 * 1000;
      isAiSubscribed = true;
      pushNote(st, `🔄 AI Enterprise License auto-renewed for ${plan?.days || 30} days (-$${renewCost.toLocaleString()}). Neural dispatching uninterrupted.`, {
        title: 'LICENSE AUTO-RENEWED',
        type: 'finance'
      });
    } else if ((st.money || 0) >= 5000) {
      const dailyCost = 5000;
      recordTransaction(st, 'expense_other', -dailyCost, 'Tactical 24h AI Dispatch Extension');
      st.aiState.expiresTimestamp = now + 86400 * 1000;
      isAiSubscribed = true;
      pushNote(st, `⚡ Tactical 24h AI Dispatch extension applied (-$${dailyCost.toLocaleString()}). Operations maintained.`, {
        title: 'TACTICAL DISPATCH EXTENSION',
        type: 'finance'
      });
    }
  }

  // While replaying offline time, only dispatch if the Offline Dispatcher add-on covers that moment
  if (catchingUp && !st.__offlineAiAllowed) isAiSubscribed = false;
  if (isAiSubscribed && st.aiState?.filters?.enabled !== false) {
    try {
      const dispatchRes = runAiAutoDispatch(st, now);
      dispatchedCount = dispatchRes.dispatchedCount || 0;
    } catch (e) {
      console.error('Simulation: AI Dispatch error', e);
    }
  }

  // 7. AI Crypto Quant Trading Bot Tick & Collateral Loans Margin Desk
  let botTraded = false;
  try {
    processCryptoLoansTick(st);
  } catch (e) {
    console.error('Simulation: Loans Margin Desk error', e);
  }

  const isQuantSubscribed = !!(st.aiState?.quantTraderActive && now < (st.aiState?.quantTraderExpiresTimestamp || 0));

  if (st.aiCryptoBot?.enabled) {
    if (!isQuantSubscribed) {
      st.aiCryptoBot.enabled = false;
      pushNote(st, 'AI Quant Trading Bot paused. Subscription expired or inactive.', {
        title: 'TRADER BOT EXPIRED',
        type: 'finance'
      });
      toast('AI Quant Bot paused (Subscription Required)', 'err');
    } else {
      try {
        const botRes = runAiCryptoTradingTick(st);
        botTraded = !!botRes.executed;
      } catch (e) {
        console.error('Simulation: AI Quant Bot error', e);
      }
    }
  }

  // 8. AI Fleet Maintenance Automation (Autonomous workshop servicing)
  let maintCount = 0;
  const isMaintActive = !!(st.aiState?.maintenanceAddonActive && now < (st.aiState?.maintenanceExpiresTimestamp || 0));
  if (isMaintActive) {
    try {
      maintCount = runAiFleetMaintenance(st) || 0;
    } catch (e) {
      console.error('Simulation: Fleet Maintenance error', e);
    }
  }

  // AI Executive Strategy Engine: Autonomous Company Operations
  const isExecActive = !!(st.aiState?.executiveAutopilotActive && now < (st.aiState?.executiveExpiresTimestamp || 0));
  if (isExecActive) {
    try {
      runAiExecutiveStrategy(st);
    } catch (e) {
      console.error('Simulation: AI Executive Strategy error', e);
    }
  }

  // 9. Periodic Freight Market Replenishment (Every 30s or if board drops below 3 contracts)
  // Contract loads are listed as soon as they're due (checked at most every 5 s), not on the 30 s board cycle
  const tenderDue = now - lastTenderReplenishTime > 5000 && tenderLoadsDue(st, now);
  if (now - lastFreightReplenishTime > 30000 || (st.jobs && st.jobs.length < 3) || tenderDue) {
    if (tenderDue) lastTenderReplenishTime = now;
    try {
      replenish(st);
      lastFreightReplenishTime = now;
    } catch (e) {
      console.error('Simulation: Replenish error', e);
    }
  }

  // 10. Automated Accounting Statements (Daily, Weekly, Monthly)
  // 12 real-world hours per simulation day at 1x speed (scales with simTickSpeed)
  if (st.simClockMs >= 43200000 || now - st.lastAccountingDayTimestamp >= 43200000) {
    st.simulationDay += 1;
    st.simClockMs = (st.simClockMs || 0) >= 43200000 ? st.simClockMs % 43200000 : 0;
    st.lastAccountingDayTimestamp = now;
    
    // Daily Accounting & Corporate Tax Accrual (Net Taxable Operating Profit after Non-Cash Depreciation)
    const daily = calculateIncomeStatement(st);
    const dailyDepreciation = calculateDailyFleetDepreciation(st);
    const dailyTaxableIncome = (daily.freightRevenueUsd + daily.warehouseInflowUsd)
      - (daily.driverPayrollUsd + daily.fuelExpenseUsd + daily.maintenanceExpenseUsd + daily.insuranceExpenseUsd + daily.debtServiceUsd + daily.leaseExpenseUsd + dailyDepreciation);
    st.taxAccrualUsd = (st.taxAccrualUsd || 0) + dailyTaxableIncome;

    const dailyMsg = getDailyAccountingMessage(st, {
      dayNumber: st.simulationDay,
      grossRevenue: daily.totalGrossRevenueUsd,
      freightInflow: daily.expectedFreightInflowUsd + daily.freightRevenueUsd,
      warehouseInflow: daily.warehouseInflowUsd,
      driverWages: daily.driverPayrollUsd,
      fuelExpense: daily.fuelExpenseUsd,
      maintenanceExpense: daily.maintenanceExpenseUsd,
      insuranceExpense: daily.insuranceExpenseUsd,
      debtService: daily.debtServiceUsd,
      leaseExpense: daily.leaseExpenseUsd,
      netDailyCashflow: daily.netDailyCashflowUsd
    });
    pushNote(st, dailyMsg.msg, { title: dailyMsg.title, type: 'finance', priority: 1, body: dailyMsg.body });

    // Weekly Accounting (Every 7 days)
    if (st.simulationDay % 7 === 0) {
      const weeklyNum = Math.floor(st.simulationDay / 7);
      const weekly = calculateWeeklyAccounting(st);
      const weeklyMsg = getWeeklyAccountingMessage({
        weekNumber: weeklyNum,
        grossRevenue: weekly.grossRevenueUsd,
        totalOpex: weekly.totalOpexUsd,
        ebitda: weekly.ebitdaUsd,
        netWeeklyProfit: weekly.netWeeklyProfitUsd,
        netMarginPct: weekly.netMarginPct
      });
      pushNote(st, weeklyMsg.msg, { title: weeklyMsg.title, type: 'finance', priority: 2, body: weeklyMsg.body });
    }

    // Monthly Accounting & Corporate Income Tax Settlement (Every 30 days)
    if (st.simulationDay % 30 === 0) {
      const monthlyNum = Math.floor(st.simulationDay / 30);
      const accruedTaxable = st.taxAccrualUsd || 0;
      if (accruedTaxable > 0) {
        const taxDue = Math.round(accruedTaxable * CORPORATE_TAX_RATE);
        if (taxDue > 0) {
          recordTransaction(st, 'expense_finance', -taxDue, `Monthly Corporate Income Tax (21% on $${Math.round(accruedTaxable).toLocaleString()} taxable profit)`);
          pushNote(st, `🏛️ Monthly Corporate Income Tax assessed: -$${taxDue.toLocaleString()} (21% on $${Math.round(accruedTaxable).toLocaleString()} net profit).`, {
            title: 'CORPORATE TAX ASSESSED',
            type: 'finance'
          });
        }
        st.taxAccrualUsd = 0;
      }

      const monthly = calculateMonthlyAccounting(st);
      const monthlyMsg = getMonthlyAccountingMessage({
        monthNumber: monthlyNum,
        grossRevenue: monthly.grossRevenueUsd,
        totalOpex: monthly.totalOpexUsd,
        ebitda: monthly.ebitdaUsd,
        corporateTax: monthly.corporateTaxUsd,
        netMonthlyProfit: monthly.netMonthlyProfitUsd,
        netMarginPct: monthly.netMarginPct
      });
      pushNote(st, monthlyMsg.msg, { title: monthlyMsg.title, type: 'finance', priority: 2, body: monthlyMsg.body });
    }
  }

  const currentAuctionCount = (st.auctions || []).length;
  const currentJobCount = (st.jobs || []).length;
  const boardStructurallyChanged = prevAuctionCount !== currentAuctionCount || prevJobCount !== currentJobCount || auctionChanged;

  const hasStructuralChange = 
    done.length > 0 ||
    repCount > 0 ||
    dispatchedCount > 0 ||
    maintCount > 0 ||
    boardStructurallyChanged;

  return {
    doneCount: done.length,
    auctionsChanged: boardStructurallyChanged,
    bidChanged,
    repairsCount: repCount,
    dispatchedCount,
    botTraded,
    maintenanceCount: maintCount,
    hasStructuralChange,
    activeDeliveriesRemaining: (st.active || []).length
  };
}
