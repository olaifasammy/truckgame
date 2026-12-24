import { GameState } from '../../types/state';
import { pushNote } from '../../systems/notify';
import { toast, rnd } from '../../core/ui';
import { TRUCK_MODELS, TRAILERS } from '../trucks/trucks.data';
import { CARGO_TYPES } from '../freight/cargo/registry';
import { distKm, getRouteEnv, stats, tripMs, syncUsage, applyWear } from '../../systems/calc';
import { consumeBidDispatchQuota } from '../freight/bids/quota';
import { getCompanyProgression, addCompanyXp } from '../company/progression';
import { BiddingEngine } from '../freight/bids/engine';
import { TRAIT_REGISTRY } from '../drivers/drivers.names';
import { processScheduledRepair } from '../../systems/maintenance';
import { vehicleDeliveryTemplate } from '../notifications/templates';
import { getDispatchEligibilityError } from './validation';
import { FreightEngine } from '../freight/engine/generator';
import { LOCATIONS, resolveTruckRegion } from '../../data/world';
import { recordHubJobDispatched } from '../hubs/characteristics';
import { recordRouteJobDispatched } from '../hubs/routes';
import { isCityUnlockedHub, getHubForCity, getHubFacilityForCity, getHubFacility } from '../hubs/hub-facility';
import { REGIONAL_HUBS } from '../logistics/network';
import { calculateTripToll } from '../economy/tolls';
import { getRegionalRetailFuelPrice } from '../economy/fuel-market';
import { InsuranceEngine } from '../finance/insurance';
import { getDriverPerKmRate, evaluateDriverProgression } from '../drivers/drivers.engine';
import { recordDriverIncident, recordDriverTripCompletion, isFaultIncidentType } from '../drivers/drivers.record';
import { GOV_FEES, getTruckCode, recordViolation } from '../trucks/registration';
import { CustomsEngine } from './customs';

import { getDispatchNeuralNetwork } from '../ai/neuralNetwork';
import { initJourney, SIM_HOUR_MS } from '../trucks/trucks.journey';
import { settleTripIncidents } from './incidentSettlement';
import {
  getCityChargingAccess,
  getEvBatteryCapacityKwh,
  isElectricTruckModel
} from '../trucks/ev-charging';

/**
 * Authoritative engine for dispatch lifecycle.
 * Following Engineering Constitution Section 6.4 (Logistics and Dispatch).
 */
import { recordTransaction } from '../../core/ledger';

export const DispatchExecution = {
  /**
   * Executes the dispatch of a truck for a specific job.
   */
  takeJob(state: GameState, jobId: number, truckId?: number, silent: boolean = false): { success: boolean; reason?: string } {
    const S = state as any;
    
    // Find job in global board or hub boards
    let j = S.jobs?.find((x: any) => x.id === jobId);
    let foundInHubId: string | null = null;

    if (!j && S.hubJobs) {
      for (const hId in S.hubJobs) {
        j = S.hubJobs[hId].find((x: any) => x.id === jobId);
        if (j) {
          foundInHubId = hId;
          break;
        }
      }
    }

    if (!j) return { success: false, reason: 'Job not found' };

    // VIP Eligibility Check (hub board freight is always open; only explicit VIP-gated global contracts require Tier 3+)
    const prog = getCompanyProgression(S);
    const isEligible = j.isAuctionWon || !!foundInHubId || !j.vip || prog.tier >= 3;
    if (!isEligible) {
      const err = `VIP Exclusive Contract: Requires VIP Rank 1 (Tier 3+, 3,500 XP). Current: ${prog.title} (${(prog.xp || 0).toLocaleString()} XP)`;
      if (!silent) toast(err, 'err');
      return { success: false, reason: err };
    }
    
    // Find/Validate Truck
    let t: any;
    if (truckId) {
      t = S.fleet.find((x: any) => x.id === truckId);
      const err = t && getDispatchEligibilityError(S, t, j, S.drivers.find((d: any) => d.id === t.driverId));
      if (!t || err) {
        if (!silent) toast(err || 'No truck', 'err');
        return { success: false, reason: err || 'Truck ineligible' };
      }
    } else {
      // Find nearest eligible truck (Legacy blocker/findTruck logic simplified)
      t = S.fleet
        .filter((truck: any) => !getDispatchEligibilityError(S, truck, j, S.drivers.find((d: any) => d.id === truck.driverId)))
        .sort((a: any, b: any) => distKm(a.loc, j.from) - distKm(b.loc, j.from))[0];
      
      if (!t) {
        const err = 'No eligible idle truck found with required trailer/endorsements.';
        if (!silent) toast(err, 'err');
        return { success: false, reason: err };
      }
    }
    
    const cargo = CARGO_TYPES.find(c => c.id === j.cargoId);

    // 1. Auto-Refuel
    this._handleAutoRefuel(S, t);

    // 2. Bidding Quota
    let quotaNote = '';
    if (j.isAuctionWon) {
      const quotaRes = consumeBidDispatchQuota(S);
      if (!quotaRes.success) {
        if (!silent) toast(quotaRes.message, 'err');
        return { success: false, reason: quotaRes.message };
      }
      if (quotaRes.costPaid > 0) {
        quotaNote = ' (Paid 4 Gold Coins)';
        pushNote(S, `4 Gold Coins paid for bidded consignment #${j.id}.`, { title: 'EXPEDITED DISPATCH', type: 'finance' });
      }
    }

    // 3. Physical Dispatch
    const now = Date.now(), dh = distKm(t.loc, j.from);
    const simDay = S.simulationDay || 1;
    const routeEnv = getRouteEnv(j.from, j.to, 0, j.km, now, simDay);
    const st = stats(S, t, j.weight, routeEnv);
    
    // For Round Trips, Segment 1 is from -> to with baseKm.
    // If it's not a round trip, j.km is the total distance.
    const leg1Km = j.isRoundTrip ? (j.baseKm || j.km / 2) : j.km;
    const totalKm = leg1Km + dh;
    
    // Rough first estimate only; initJourney() replaces `end` with the live ETA
    // (deadhead + loading + driving + unloading + predicted rests/fuel stops).
    const duration = tripMs(totalKm, st.topSpeed, routeEnv);

    const isHazmatJob = cargo?.isHazmat || (cargo?.trailer === 'tanker') || (cargo?.trailer === 'hazmat');
    const trailerType = cargo?.trailer || (j as any).trailer || 'curtain';
    let previousTrailer = null;

    if (t.trailer !== trailerType) {
      const storageIdx = (S.trailers || []).indexOf(trailerType);
      if (!isHazmatJob && storageIdx < 0) {
        const msg = `No ${trailerType} trailer available in company yard.`;
        if (!silent) toast(msg, 'err');
        return { success: false, reason: msg };
      }
      if (t.trailer) {
        if (!S.trailers) S.trailers = [];
        S.trailers.push(t.trailer);
        previousTrailer = t.trailer;
      }
      if (storageIdx >= 0) {
        S.trailers.splice(storageIdx, 1);
      }
      t.trailer = trailerType;
      pushNote(S, `Coupled ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType} for dispatch manifest.`, { title: 'TRAILER COUPLED', type: 'ops' });
    } else {
      previousTrailer = t.trailer;
    }

    // 4. Execution & Finalization
    if (foundInHubId) {
      S.hubJobs[foundInHubId] = S.hubJobs[foundInHubId].filter((x: any) => x.id !== jobId);
    } else {
      S.jobs = S.jobs.filter((x: any) => x.id !== jobId);
    }
    
    // Record origin hub daily job count & payload tonnage usage
    const dispatchedTonnes = (j as any).weightTonnes || (j as any).weight || 20;
    recordHubJobDispatched(S, j.from, dispatchedTonnes);
    recordRouteJobDispatched(S, j.from, j.to, dispatchedTonnes, j);

    // 4.1 Cross-Border Customs & Operating Authority Enforcement
    const hadCashForFine = (S.money || 0) >= 650;
    const customsCheck = CustomsEngine.checkBorderCustoms(S, j.from, j.to);
    const borderHoldHours = customsCheck.cleared ? 0 : (customsCheck.borderDelayHours || 4);

    if (!customsCheck.cleared) {
      const drv = (S.drivers || []).find((d: any) => d.id === t.driverId);
      recordViolation(S, {
        type: 'customs',
        truckId: t.id,
        truckCode: getTruckCode(t),
        driverName: drv?.name,
        fine: customsCheck.customsFineUsd,
        reason: customsCheck.message,
        paid: hadCashForFine
      });
      pushNote(
        S,
        `🛂 ${customsCheck.message}${!hadCashForFine ? ' (Unpaid citation logged in Ministry of Transport)' : ''}`,
        { title: 'BORDER CUSTOMS HOLD', type: 'compliance', priority: 1 }
      );
    }

    const activeEntry: any = { 
      ...j, 
      cargo: cargo?.name || j.cargo || 'Freight', 
      truck: t.id, 
      originHub: isCityUnlockedHub(S, t.loc) ? t.loc : (isCityUnlockedHub(S, j.from) ? j.from : (S.hqCity || t.loc)),
      dh, 
      start: now, 
      end: now + duration, 
      env: routeEnv,
      simDay,
      isShipperTanker: isHazmatJob, 
      unhitchedTrailer: previousTrailer,
      km: leg1Km,
      pay: j.isRoundTrip ? (j.leg1Pay || Math.round(j.pay / 2.2)) : j.pay
    };

    if (borderHoldHours > 0) {
      activeEntry.borderHoldHours = borderHoldHours;
      activeEntry.borderHoldReason = customsCheck.message;
      activeEntry.borderFromCountry = customsCheck.fromCountry;
      activeEntry.borderToCountry = customsCheck.toCountry;
    }

    if (j.isRoundTrip) {
      activeEntry.currentLeg = 1;
    }

    // Boots the stage machine: deadhead -> loading -> driving -> unloading, with live fuel/ETA.
    // (Fuel was topped up above, so the tank snapshot taken here is the real departure level.)
    const simTickSpeed = Math.min(5, Math.max(0.5, Number(S?.settings?.simTickSpeed) || 1));
    const starterScale = (S.loads || 0) < 2 ? 6 : 1;
    (activeEntry as any).runtimeScale = Math.max(0.5, ((activeEntry as any).timeScale ?? starterScale) * simTickSpeed);
    initJourney(activeEntry, t, now);

    S.active.push(activeEntry);

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('nexhaul:sfx', { detail: 'dispatch' }));
    }
    
    t.status = 'busy';
    pushNote(S, `Consignment Dispatched: ${cargo?.name || 'Cargo'} · ${j.from} → ${j.to}${quotaNote}`, { title: 'DISPATCH CONFIRMATION', type: 'ops' });
    if (!silent) {
      if (!customsCheck.cleared) {
        toast(`Dispatched with Customs Border Hold (+${borderHoldHours}h, -$${customsCheck.customsFineUsd}): Missing Border Pass`, 'err');
      } else {
        toast('Dispatched: ' + (cargo?.name || 'Load'), 'success');
      }
    }
    return { success: true };
  },

  /**
   * Internal helper for refueling / EV depot charging before departure.
   */
  _handleAutoRefuel(S: any, t: any): void {
    const model = TRUCK_MODELS[t.modelId];
    if (isElectricTruckModel(model)) {
      const batteryKwh = getEvBatteryCapacityKwh(model);
      const currentKwh = t.fluids?.fuel ?? batteryKwh;
      const neededKwh = Math.max(0, batteryKwh - currentKwh);
      if (neededKwh <= 0) return;

      const access = getCityChargingAccess(t.loc, S);
      if (!access.canCharge) {
        pushNote(S, `⚡ ${t.name}: No EV charger at ${t.loc}. Departing with ${Math.round((currentKwh / batteryKwh) * 100)}% battery.`, { title: 'EV DEPARTURE', type: 'ops' });
        return;
      }

      const chargeCost = Math.round(neededKwh * access.ratePerKwh);
      if (S.money < chargeCost) {
        pushNote(S, `⚡ ${t.name}: Insufficient cash ($${chargeCost}) for pre-departure EV charge at ${t.loc}.`, { title: 'EV CHARGE SKIPPED', type: 'ops' });
        return;
      }

      if (chargeCost > 0) {
        const srcLabel = access.source === 'hub' ? `${t.loc} Hub EV Station` : `${t.loc} Public MCS`;
        recordTransaction(S, 'expense_fuel', -chargeCost, `Pre-trip EV Charge (${srcLabel}: ${Math.round(neededKwh)} kWh @ $${access.ratePerKwh.toFixed(2)}/kWh)`);
        if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
        S.stats.spent = (S.stats.spent || 0) + chargeCost;
        if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
        S.dailyStats.fuel += chargeCost;
      }

      if (access.source === 'hub' && access.hubId && S.hubFacilities?.[access.hubId]) {
        S.hubFacilities[access.hubId].evTotalKwhDispensed =
          (S.hubFacilities[access.hubId].evTotalKwhDispensed || 0) + Math.round(neededKwh);
      }

      if (!t.fluids) t.fluids = { fuel: batteryKwh };
      t.fluids.fuel = batteryKwh;
      const label = access.source === 'hub' ? `${t.loc} Hub EV Charger` : `${t.loc} Public MCS`;
      pushNote(S, `⚡ ${t.name}: Charged +${Math.round(neededKwh)} kWh at ${label} (-$${chargeCost.toLocaleString()}).`, { title: 'AUTO-CHARGE', type: 'ops' });
      return;
    }

    const tankCapacity = (model as any)?.tankSize || 800;
    const currentFuel = t.fluids?.fuel ?? tankCapacity;
    const neededFuel = Math.max(0, tankCapacity - currentFuel);
    if (neededFuel <= 0) return;

    // Check if the truck is departing from an owned hub with a fuel tank
    const hubFacility = getHubFacilityForCity(S, t.loc);
    let fromBunker = 0;
    let fuelSourceLabel = 'Depot Fuel Bunker';

    if (hubFacility && hubFacility.fuelLiters > 0) {
      fromBunker = Math.min(neededFuel, hubFacility.fuelLiters);
      hubFacility.fuelLiters -= fromBunker;
      fuelSourceLabel = `${t.loc} Hub Fuel Tank`;
    } else if (S.fuelBunker && S.fuelBunker.currentLiters > 0) {
      fromBunker = Math.min(neededFuel, S.fuelBunker.currentLiters);
      S.fuelBunker.currentLiters -= fromBunker;
    }
    
    if (fromBunker > 0) {
      t.fluids.fuel = Math.min(tankCapacity, (t.fluids.fuel ?? 0) + fromBunker);
      pushNote(S, `${t.name}: Filled ${Math.round(fromBunker)}L from ${fuelSourceLabel} ($0 cash).`, { title: 'AUTO-REFUEL', type: 'ops' });
    }
  },

  /**
   * Ticks the dispatch system to complete arrived jobs and deliveries.
   */
  completeJobs(state: GameState, now: number): any {
    const S = state as any;
    
    // 1. Process Asset Deliveries
    this._processAssetDeliveries(S, now);

    // 2. Process Job Completions
    const aucRes = BiddingEngine.tickAuctions(S, now);
    const auctionChanged = aucRes.listChanged;
    const bidChanged = aucRes.bidChanged;
    const isDone = (a: any) => a.stage === 'done' || (a.stage === undefined && a.end <= now);
    const done: any[] = S.active.filter(isDone);
    
    if (done.length > 0) {
      S.active = S.active.filter((a: any) => !isDone(a));
      for (const job of done) {
        this._finalizeJob(S, job, now);
      }
    }

    return { done, auctionChanged, bidChanged };
  },

  _processAssetDeliveries(S: any, now: number): void {
    const arrivedTrucks = S.fleet.filter((t: any) => t.status === 'delivering' && t.availableAt <= now);
    for (const t of arrivedTrucks) {
      t.status = 'idle';
      delete t.availableAt;
      if (t.shippingMode === 'maritime_roro') {
        pushNote(S, `🚢 Vessel arrived! ${t.name} safely discharged at ${t.loc} deepwater terminal. Cleared international customs and ready for commercial dispatch.`, {
          title: 'OVERSEAS RO-RO ARRIVAL',
          type: 'ops'
        });
        delete t.shippingMode;
        delete t.shippingVessel;
        delete t.shippingOrigin;
      } else {
        const tpl = vehicleDeliveryTemplate(t.id, t.name, t.loc || 'Terminal');
        pushNote(S, tpl.msg, { title: tpl.title, type: tpl.type, priority: tpl.priority, body: tpl.body });
      }
    }

    const arrivedTrailers = (S.pendingTrailers || []).filter((p: any) => p.availableAt <= now);
    if (arrivedTrailers.length > 0) {
      if (!S.trailers) S.trailers = [];
      for (const p of arrivedTrailers) {
        const hubId = p.hubId || 'hub_lagos';
        const facility = getHubFacility(S, hubId);
        if (!Array.isArray(facility.trailers)) facility.trailers = [];
        facility.trailers.push(p.type);
        if (S.trailers !== facility.trailers) {
          S.trailers.push(p.type);
        }
        const label = TRAILERS[p.type as keyof typeof TRAILERS] || p.type;
        pushNote(S, `${label} delivered to ${hubId.replace('hub_', '').toUpperCase()} Yard.`, { title: 'TRAILER DELIVERED', type: 'ops' });
      }
      S.pendingTrailers = S.pendingTrailers.filter((p: any) => p.availableAt > now);
    }
  },

  _finalizeJob(S: any, a: any, now: number = Date.now()): void {
    const t = S.fleet.find((x: any) => x.id === a.truck);
    const km = a.km + (a.dh || 0);
    const cargo = CARGO_TYPES.find(c => c.id === a.cargoId);

    const isDestinationUnlockedHub = isCityUnlockedHub(S, a.to);
    const destHub = getHubForCity(a.to);

    if (t) {
      const drv = (S.drivers || []).find((x: any) => x.id === t.driverId);
      const st = stats(S, t, a.weight || 0, a.env);
      
      // If destination is an unlocked hub owned by the player, it parks at that hub and awaits new jobs!
      if (isDestinationUnlockedHub) {
        t.loc = a.to; 
      } else {
        // Truck stays at the external city after delivery
        t.loc = a.to;
      }

      // The journey engine already tracked fuel live (burn + mid-route stops). Neutralise syncUsage's
      // own fuel/roadside billing, then restore the real tank level and bill the stations we used.
      const trackedTank = typeof a.tankL === 'number';
      if (trackedTank) t.fluids.fuel = 1e9;
      t._liveFluidsSynced = Boolean(a.liveFluidsSynced);
      syncUsage(t, km, st, a.env, S);
      if (trackedTank) {
        t.fluids.fuel = Math.max(0, Math.round(a.tankL));
        const refuelL = Math.round(a.refuelLiters || 0);
        if (refuelL > 0) {
          const isEv = isElectricTruckModel(TRUCK_MODELS[t.modelId]);
          if (isEv) {
            const accFrom = getCityChargingAccess(a.from, S);
            const accTo = getCityChargingAccess(a.to, S);
            const rateFrom = accFrom.canCharge ? accFrom.ratePerKwh : 0.30;
            const rateTo = accTo.canCharge ? accTo.ratePerKwh : 0.30;
            const avgRate = (rateFrom + rateTo) / 2;
            const chargeCost = Math.round(refuelL * avgRate);
            recordTransaction(S, 'expense_fuel', -chargeCost, `En-route EV MCS Charging (${refuelL} kWh @ $${avgRate.toFixed(2)}/kWh)`);
            if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
            S.stats.spent = (S.stats.spent || 0) + chargeCost;
            if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
            S.dailyStats.fuel += chargeCost;
            pushNote(S, `⚡ ${t.name} fast-charged ${refuelL} kWh en-route @ $${avgRate.toFixed(2)}/kWh (-$${chargeCost.toLocaleString()}).`, { title: 'EN-ROUTE EV CHARGE', type: 'ops' });
          } else {
            const priceFrom = getRegionalRetailFuelPrice(a.from, S);
            const priceTo = getRegionalRetailFuelPrice(a.to, S);
            const avgRetailPrice = (priceFrom + priceTo) / 2;
            const stationCost = Math.round(refuelL * avgRetailPrice);
            recordTransaction(S, 'expense_fuel', -stationCost, `En-route diesel (${refuelL}L @ $${avgRetailPrice.toFixed(2)}/L)`);
            if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
            S.stats.spent = (S.stats.spent || 0) + stationCost;
            if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
            S.dailyStats.fuel += stationCost;
            pushNote(S, `${t.name} refueled ${refuelL}L en-route @ $${avgRetailPrice.toFixed(2)}/L (-$${stationCost.toLocaleString()}).`, { title: 'EN-ROUTE FUEL', type: 'ops' });
          }
        }
        const isEvJob = isElectricTruckModel(TRUCK_MODELS[t.modelId]);
        const defL = isEvJob ? 0 : Math.round(a.defAddedL || 0);
        if (defL > 0) {
          const defCost = Math.round(defL * 1.5);
          recordTransaction(S, 'expense_fuel', -defCost, `En-route DEF/AdBlue top-up (${defL}L @ $1.50/L)`);
          if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
          S.stats.spent = (S.stats.spent || 0) + defCost;
          if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
          S.dailyStats.fuel += defCost;
        }
      }
      applyWear(t, km, a.weight || 0, a.env, drv);
      processScheduledRepair(S, t.id);

      if (drv) {
        if (!drv.stats) drv.stats = { tripsCompleted: 0, kmDriven: 0, earned: 0 };
        drv.stats.tripsCompleted++; drv.stats.kmDriven += km;

        // Per-km performance mileage pay (accrued for end-of-week payroll settlement)
        const perKmRate = getDriverPerKmRate(drv.skill || 1);
        const driverTripWage = Math.round(km * perKmRate);
        if (driverTripWage > 0) {
          S.accruedPayroll = (S.accruedPayroll || 0) + driverTripWage;
          drv.stats.earned = (drv.stats.earned || 0) + driverTripWage;
        }

        const tripRouteLabel = `${a.from} → ${a.to}`;
        const tripIncidents: any[] = Array.isArray(a.incidents) ? a.incidents : [];
        const faultIncidents = tripIncidents.filter(
          inc => inc.isPreventable !== false && isFaultIncidentType(inc.kind || inc.type || '')
        );
        const hadFaultIncidents = faultIncidents.some((i: any) => i.severity === 'major' || i.severity === 'critical');
        const wasLate = Boolean(a.deadline && now > a.deadline);
        if (!hadFaultIncidents && !wasLate) {
          drv.morale = Math.min(100, (drv.morale ?? 80) + 4);
          drv.stress = Math.max(0, (drv.stress ?? 10) - 5);
        } else {
          drv.morale = Math.max(5, (drv.morale ?? 80) - 5);
          drv.stress = Math.min(100, (drv.stress ?? 10) + 6);
        }
        evaluateDriverProgression(drv, S);
        
        // Log real fault-based road incidents / accidents from this trip onto the driver's permanent record
        // (Non-preventable events like third-party collisions, wildlife, punctures, construction, and weather are excluded.)
        for (const inc of faultIncidents) {
          recordDriverIncident(drv, {
            ts: inc.at || now,
            type: inc.kind || inc.type || 'road_incident',
            severity: inc.severity === 'critical' ? 'critical' : inc.severity === 'major' ? 'major' : 'minor',
            title: inc.title || 'En-Route Incident',
            detail: inc.detail || inc.message || `Occurred on ${tripRouteLabel}`,
            truckName: t.name || `Unit #${t.id}`,
            route: tripRouteLabel,
            costUsd: inc.costUsd || inc.fineUsd || 0,
            isPreventable: inc.isPreventable
          });
        }

        // HOS Enforcement (only if driver somehow exceeded 11h without resting)
        if ((drv.hosHours || 0) > 11.2) {
          const fine = 1800;
          const liabClaim = InsuranceEngine.processClaim(
            S,
            'liability',
            fine,
            `DOT HOS 11h Citation (${drv.name} on ${tripRouteLabel})`,
            false
          );
          if (liabClaim.outOfPocketUsd > 0) {
            S.money = S.money - liabClaim.outOfPocketUsd;
          }
          recordViolation(S, {
            type: 'hos',
            truckId: t.id,
            truckCode: getTruckCode(t),
            driverName: drv.name,
            fine,
            reason: `HOS 11h limit exceeded (${(drv.hosHours || 0).toFixed(1)}h)`,
            paid: true
          });
          recordDriverIncident(drv, {
            ts: now,
            type: 'hos_violation',
            severity: 'major',
            title: 'DOT HOS 11h Limit Exceeded',
            detail: `Logged ${(drv.hosHours || 0).toFixed(1)}h driving without mandatory 10h rest.`,
            truckName: t.name || `Unit #${t.id}`,
            route: tripRouteLabel,
            costUsd: liabClaim.outOfPocketUsd
          });
          pushNote(
            S,
            liabClaim.payoutUsd > 0
              ? `${drv.name} HOS fine: $${fine.toLocaleString()} ($${liabClaim.payoutUsd.toLocaleString()} covered by Liability Insurance; $${liabClaim.deductiblePaidUsd.toLocaleString()} deductible).`
              : `${drv.name} HOS violation fine: $${fine.toLocaleString()}`,
            { title: 'DOT CITATION', type: 'compliance' }
          );
        }

        // Record real trip telemetry (fuel economy, on-time status, truck condition after trip)
        const comp = t.components || {};
        const compVals = ['engine', 'brakes', 'tires', 'suspension', 'transmission']
          .map(k => comp[k]?.health)
          .filter((v): v is number => typeof v === 'number');
        const truckHealthAfter = compVals.length > 0
          ? Math.round(compVals.reduce((s, v) => s + v, 0) / compVals.length)
          : Math.round(t.cond ?? 100);
        const fuelBurned = Math.round(a.fuelBurned || (km * 0.34));
        const avgFuelLPer100km = km > 0 ? Number(((fuelBurned / km) * 100).toFixed(1)) : 0;

        const wasEarly = !wasLate && typeof a.deadline === 'number' && (a.deadline - now) >= 15 * 60 * 1000;

        recordDriverTripCompletion(drv, {
          ts: now,
          route: tripRouteLabel,
          km: Math.round(km),
          truckName: t.name || `Unit #${t.id}`,
          early: wasEarly,
          onTime: !wasLate,
          hadIncident: faultIncidents.length > 0,
          fuelLiters: fuelBurned,
          avgFuelLPer100km,
          truckHealthAfter,
          payoutUsd: a.pay || 0
        });
      }

      // Unregistered Commercial Operation Enforcement
      if (!t.regNo && !a.reposition) {
        const fine = GOV_FEES.UNREGISTERED_FINE;
        const code = getTruckCode(t);
        recordViolation(S, {
          type: 'unregistered',
          truckId: t.id,
          truckCode: code,
          driverName: drv?.name,
          fine,
          reason: `Operating unregistered commercial vehicle (${code}) on ${a.from} → ${a.to}`,
          paid: false
        });
        pushNote(S, `🚨 DOT WEIGHBRIDGE CITATION: Unit ${code} operated without registration plates! $${fine.toLocaleString()} fine issued (pay in Ministry of Transport).`, {
          title: 'UNREGISTERED UNIT CITATION',
          type: 'compliance',
          priority: 1
        });
      }

      // Handle Round Trip Leg Transition (2-way contract: deliver, load the backhaul, drive home)
      if (!isDestinationUnlockedHub && a.isRoundTrip && a.currentLeg === 1) {
        const simDay = S.simulationDay || 1;
        const routeEnvLeg2 = getRouteEnv(a.to, a.from, 0, a.km, now, simDay);
        const leg2: any = {
          ...a,
          currentLeg: 2,
          cargoId: a.returnCargoId || a.cargoId,
          cargo: a.returnCargoName || a.cargo,
          from: a.to,
          to: a.from,
          dh: 0,
          start: now,
          env: routeEnvLeg2,
          simDay,
          pay: (a.leg2Pay || Math.round(a.pay * 1.1)) + (a.turnaroundBonus || 0),
          km: a.km // baseKm
        };
        t.fluids.fuel = Math.max(0, Math.round(a.tankL ?? t.fluids.fuel)); // carry the real tank into leg 2
        initJourney(leg2, t, now); // fresh stage machine: load backhaul -> drive -> unload
        S.active.push(leg2);

        t.status = 'busy';
        t.loc = a.to; // Turnaround point
      } else if (!isDestinationUnlockedHub && a.kind !== 'move') {
        // Delivered to an external city on a no-return job (or after round-trip leg 2):
        // instantly start a deadhead return to the nearest user-owned hub.
        const ownedHubs = (S.depots || []).map((depotId: string) => {
          const hub = REGIONAL_HUBS.find(h => h.id === depotId);
          return hub ? hub.city : null;
        }).filter(Boolean) as string[];

        const destRegion = resolveTruckRegion(a.to);
        const regionalOwnedHubs = ownedHubs.filter(
          (h: string) => (LOCATIONS[h]?.region || resolveTruckRegion(h)) === destRegion
        );

        // Prefer the nearest user-owned hub in the destination's region/area.
        // If no user-owned hub exists in that area, return to the hub where the job was taken from.
        const originHubFallback =
          a.originHub ||
          (isCityUnlockedHub(S, a.from) ? a.from : undefined) ||
          S.hqCity ||
          ownedHubs.slice().sort((a_hub: string, b_hub: string) => distKm(a.to, a_hub) - distKm(a.to, b_hub))[0] ||
          a.from;

        const nearestHub = regionalOwnedHubs.length > 0
          ? regionalOwnedHubs
              .slice()
              .sort((a_hub: string, b_hub: string) => distKm(a.to, a_hub) - distKm(a.to, b_hub))[0]
          : originHubFallback;

        const dhKm = distKm(a.to, nearestHub);
        S.nextId = S.nextId || 1;

        const returnLeg: any = {
          id: S.nextId++,
          kind: 'move',
          cargo: 'Terminal Return (Deadhead)',
          from: a.to,
          to: nearestHub,
          dh: 0,
          km: dhKm,
          pay: 0,
          truck: t.id,
          start: now,
          end: now,
          env: getRouteEnv(a.to, nearestHub, 0, dhKm, now, S.simulationDay || 1),
          simDay: S.simulationDay || 1,
          status: 'returning'
        };
        initJourney(returnLeg, t, now); // empty run: short staging, drive, shutdown
        S.active.push(returnLeg);

        t.status = 'busy';
        t.loc = a.to; // Logically at destination before starting return
        pushNote(S, `⚠️ ${t.name} delivered to external city (${a.to}). Unit is deadheading to nearest terminal (${nearestHub}).`, {
          title: 'AUTO-RETURN DISPATCH',
          type: 'ops',
          priority: 1
        });
      } else {
        // Destination is an unlocked player hub (or a finished repositioning move)
        t.status = 'idle';
        t.loc = a.to;
        if (a.isShipperTanker) t.trailer = null;
        
        pushNote(S, `🏢 Unit #${t.id} (${t.name}) docked at ${destHub?.name || a.to} Terminal Hub. Tractor parked at berth and awaiting new outbound freight consignments.`, {
          title: 'HUB ARRIVAL & DOCKING',
          type: 'ops',
          priority: 1
        });
      }
    }

    if (a.kind === 'move') return;

    // --- LOGISTICS ANALYTICS: ENSURE WE DON'T DOUBLE-COUNT DEADHEADS ---
    S.loads++;
    // -----------------------------------------------------------------

    // Financials
    let finalPay = a.pay;

    // Settle en-route road events, citations, breakdowns & accidents
    if (Array.isArray(a.incidents) && a.incidents.length > 0) {
      const unitCode = getTruckCode(t);
      const incidentDriver = t.driverId ? (S.drivers || []).find((d: any) => d.id === t.driverId) : null;
      settleTripIncidents(S, a, t, unitCode, incidentDriver?.name);
    }

    // Delivery SLA / Deadline Enforcement
    if (a.deadline && !a.reposition) {
      if (now <= a.deadline) {
        if (a.vip || a.kind === 'Emergency' || a.tenderId) {
          const slaBonus = Math.round(finalPay * 0.05);
          finalPay += slaBonus;
          pushNote(S, `⏱️ On-Time SLA Bonus (${a.from} → ${a.to}): +$${slaBonus.toLocaleString()}`, {
            title: 'ON-TIME DELIVERY BONUS',
            type: 'finance'
          });
        }
      } else {
        const hoursLate = (now - a.deadline) / SIM_HOUR_MS;
        const penaltyPct = Math.min(0.30, Math.max(0.05, Math.round(hoursLate * 5) / 100));
        const latePenalty = Math.round(finalPay * penaltyPct);
        finalPay = Math.max(0, finalPay - latePenalty);
        pushNote(S, `⚠️ Late Delivery (${hoursLate.toFixed(1)}h past SLA on ${a.from} → ${a.to}): -$${latePenalty.toLocaleString()} (${Math.round(penaltyPct * 100)}% penalty).`, {
          title: 'SLA BREACH PENALTY',
          type: 'finance',
          priority: 1
        });
      }
    }

    if ((a.cargoDamagePct || 0) > 0) {
      const damagePct = Math.min(30, a.cargoDamagePct);
      const grossLoss = Math.round(finalPay * (damagePct / 100));
      const cargoClaim = InsuranceEngine.processClaim(
        S,
        'cargo',
        grossLoss,
        `Freight damage claim (${damagePct}%) on ${a.from} → ${a.to}`,
        false
      );
      if (cargoClaim.policyActive) {
        finalPay = Math.max(0, finalPay - cargoClaim.outOfPocketUsd);
        pushNote(
          S,
          cargoClaim.payoutUsd > 0
            ? `🛡️ Cargo Insurance covered $${cargoClaim.payoutUsd.toLocaleString()} of ${damagePct}% freight damage on ${a.from} → ${a.to} ($${cargoClaim.deductiblePaidUsd.toLocaleString()} deductible).`
            : `🛡️ Cargo Claim (${damagePct}%): $${cargoClaim.outOfPocketUsd.toLocaleString()} within deductible.`,
          { title: 'INSURANCE CLAIM COVERED', type: 'finance' }
        );
      } else {
        finalPay = Math.max(0, finalPay - grossLoss);
        pushNote(S, `📉 Freight claim (${damagePct}% cargo damage): -$${grossLoss.toLocaleString()} deducted from payout.`, {
          title: 'CARGO DAMAGE DEDUCTION',
          type: 'finance'
        });
      }
    }
    
    // Tolls & Customs Tariff Calculation
    const cargoWeight = a.weight || (cargo as any)?.weight || 18;
    const hasActiveEzPass = Boolean(
      (S.ezPass && (!S.ezPassExpiresAt || now <= S.ezPassExpiresAt)) ||
      S.licenses?.includes('ez_pass') ||
      (t as any).upgrades?.ezPass
    );
    const tollResult = calculateTripToll(a.km, cargoWeight, a.from, a.to, hasActiveEzPass, Boolean(S.customsBond));
    if (tollResult.totalTollCost > 0) {
      recordTransaction(S, 'expense_toll', -tollResult.totalTollCost, `Highway tolls & border tariffs: ${a.from} to ${a.to}`);
      if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
      S.stats.spent = (S.stats.spent || 0) + tollResult.totalTollCost;
      pushNote(S, `🛣️ Highway Tolls & Customs Tariffs (${a.km} km, ${cargoWeight}t): -$${tollResult.totalTollCost.toLocaleString()} ${tollResult.discountApplied ? '(EZ-Pass 30% Off)' : ''}`, {
        title: 'TOLL & BORDER TARIFF',
        type: 'finance'
      });
    }

    if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
    recordTransaction(S, 'revenue_freight', finalPay, `Consignment Payment: ${cargo?.name || 'Freight'} (${a.from} to ${a.to})`);
    S.stats.earned += finalPay;
    S.stats.km += a.km;
    
    if (isDestinationUnlockedHub && !a.isRoundTrip) {
      S.reputation = (S.reputation || 0) + (a.isAuctionWon ? 45 : 20);
      pushNote(S, `Consignment Delivered to ${destHub?.name || a.to} Hub: +$${finalPay.toLocaleString()}`, { title: 'PAYMENT REMITTANCE', type: 'finance' });

      // Generate immediate outbound consignments departing from this new hub
      if (t && a.to && (S.jobs || []).length < 17) {
        const destRegion = resolveTruckRegion(a.to);
        try {
          const outboundJob = FreightEngine.generate(S, {
            forceRegion: destRegion,
            forceFrom: a.to
          });
          if (outboundJob) {
            if (!S.jobs) S.jobs = [];
            S.jobs.unshift(outboundJob);
            pushNote(S, `Freight manifest ready at ${destHub?.name || a.to}: outbound to ${LOCATIONS[outboundJob.to]?.name || outboundJob.to}. Available on Freight Board.`, {
              title: 'OUTBOUND MANIFEST READY',
              type: 'ops'
            });
          }
        } catch (e) {
          console.error('Failed to generate outbound haul', e);
        }
      }
    } else if (a.isRoundTrip) {
      if (a.currentLeg === 1) {
        S.reputation = (S.reputation || 0) + 15;
        pushNote(S, `🔄 Round-Trip Segment 1 Completed: ${a.from} → ${a.to}. Outbound freight delivered. Commencing return leg with ${a.returnCargoName || 'Backhaul'}. Payment: +$${finalPay.toLocaleString()}`, {
          title: 'ROUND-TRIP LEG 1 COMPLETE',
          type: 'ops'
        });
      } else {
        S.reputation = (S.reputation || 0) + 30;
        pushNote(S, `🔄 Round-Trip Finalized: ${a.from} → ${a.to}. Net Return: +$${finalPay.toLocaleString()} (Includes Turnaround Bonus).`, {
          title: 'ROUND-TRIP TURNAROUND SUCCESS',
          type: 'ops'
        });
      }
    } else {
      S.reputation = (S.reputation || 0) + (a.isAuctionWon ? 45 : 15);
      pushNote(S, `Payment for ${cargo?.name || 'Freight'}: +$${finalPay.toLocaleString()}`, { title: 'PAYMENT REMITTANCE', type: 'finance' });

      // Deadhead return leg is dispatched automatically in the truck block above.
    }

    // PoD Bonus
    const podBonus = parseFloat((0.05 + (a.km / 1000) * 0.05).toFixed(2));
    S.coins = (S.coins || 0) + podBonus;

    const xpEarned = 25 + Math.round(a.km * 0.02);
    addCompanyXp(S, xpEarned, `Delivery: ${cargo?.name || 'Freight'}`);

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('nexhaul:celebration', {
        detail: {
          title: 'DELIVERY COMPLETE',
          subtitle: `${a.from} → ${a.to}`,
          amountLabel: `+$${Math.round(finalPay).toLocaleString()}`,
          metaChips: [`+${xpEarned} XP`, `+${podBonus} FLB`, `${Math.round(a.km)} km`],
          accent: 'gold'
        }
      }));
    }

    // Reclaim expired leased tractor once final delivery completes
    if (t && Array.isArray(S.leases)) {
      const leaseIdx = S.leases.findIndex((l: any) => l.truckId === t.id && l.pendingReturn);
      if (leaseIdx !== -1) {
        const lease = S.leases[leaseIdx];
        S.leases.splice(leaseIdx, 1);
        if (t.driverId) {
          const drv = (S.drivers || []).find((d: any) => d.id === t.driverId);
          if (drv) drv.assignedTruckId = null;
        }
        S.fleet = (S.fleet || []).filter((ft: any) => ft.id !== t.id);
        pushNote(S, `📄 Expired leased tractor (${lease.modelId}, Unit #${t.id}) returned to lessor after final delivery.`, {
          title: 'LEASED UNIT RETURNED',
          type: 'finance'
        });
      }
    }
    
    // Corporate Tender Milestone Progression
    if (a.tenderId && S.corporateTenders) {
      const tnd = S.corporateTenders.find((ct: any) => ct.id === a.tenderId);
      if (tnd) {
        tnd.completedLoads = (tnd.completedLoads || 0) + 1;
        tnd.loadsRemaining = Math.max(0, (tnd.totalLoads || 10) - tnd.completedLoads);
        if (tnd.completedLoads >= tnd.totalLoads && !tnd.bonusAwarded) {
          tnd.bonusAwarded = true;
          recordTransaction(S, 'revenue_bonus', tnd.bonusPayout, `30-Day Tender Performance Bonus: ${tnd.client}`);
          if (S.stats) S.stats.earned += tnd.bonusPayout;
          pushNote(S, `🎉 30-Day Tender Completed: ${tnd.client}! SLA threshold of ${tnd.slaTarget}% fulfilled. Awarded +$${tnd.bonusPayout.toLocaleString()} volume bonus to treasury!`, {
            title: 'ENTERPRISE TENDER COMPLETED',
            type: 'tender',
            priority: 1
          });
        } else {
          pushNote(S, `Tender consignment delivered for ${tnd.client} (${tnd.completedLoads}/${tnd.totalLoads} completed).`, {
            title: 'TENDER CONSIGNMENT DELIVERED',
            type: 'tender'
          });
        }
      }
    }

    // Neural Network Reinforcement Learning (Experience Feedback)
    try {
      const net = getDispatchNeuralNetwork(S.aiState?.neuralWeights);
      const deadheadKm = a.dh || 0;
      const totalKm = a.km + deadheadKm;
      const fuelCostEst = totalKm * 0.42 * 1.25;
      const netProfit = finalPay - fuelCostEst;
      const profitRatio = Math.max(0, Math.min(1, netProfit / Math.max(1, finalPay)));
      const dhEfficiency = Math.max(0, 1 - (deadheadKm / Math.max(1, totalKm)));
      const targetReward = (profitRatio * 0.65) + (dhEfficiency * 0.35);

      const features = [
        Math.min(1, finalPay / 40000),
        Math.min(1, (finalPay / Math.max(1, a.km)) / 30),
        dhEfficiency,
        Math.min(1, (a.weight || 10) / 44),
        0.85,
        profitRatio,
        0.8,
        Math.min(1, (a.isAuctionWon ? 45 : 15) / 50)
      ];

      net.train(features, targetReward, 0.05);
      if (S.aiState) {
        S.aiState.neuralWeights = net.toJSON();
        S.aiState.neuralTrainingEpochs = (S.aiState.neuralTrainingEpochs || 0) + 1;
      }
    } catch (e) {}
  }
};
