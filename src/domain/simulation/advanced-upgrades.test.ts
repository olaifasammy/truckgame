import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CustomsEngine } from '../dispatch/customs';
import { HubOperationsEngine } from '../hubs/hub-operations';
import { TRUCK_MODELS } from '../trucks/trucks.data';
import { MarketShareEngine } from '../competitors/market-share';
import { FluidDegradationEngine } from '../trucks/fluid-degradation';
import { InsuranceEngine } from '../finance/insurance';

describe('All 5 Advanced Logistics Subsystems', () => {
  it('System 1: verifies customs border holds and UN TIR Carnet clearance', () => {
    const mockState: any = { money: 10000, operatingAuthorities: {} };
    
    // Cross-border Europe -> America without authority
    const unauth = CustomsEngine.checkBorderCustoms(mockState, 'ROTTERDAM', 'CHICAGO');
    assert.equal(unauth.cleared, false, 'Missing cabotage/TIR should trigger border hold');
    assert.equal(unauth.borderDelayHours, 4);

    // Purchase UN TIR Carnet
    mockState.operatingAuthorities.tir_carnet_global = true;
    const auth = CustomsEngine.checkBorderCustoms(mockState, 'ROTTERDAM', 'CHICAGO');
    assert.equal(auth.cleared, true, 'Global TIR Carnet must grant express border clearance');
  });

  it('System 2: scales hub dock efficiency with forklift staffing and expands storage racks', () => {
    const mockState: any = { money: 50000, hubOperations: {} };
    const initialStats = HubOperationsEngine.getHubStats(mockState, 'hub_rotterdam');
    assert.equal(initialStats.dockEfficiencyMult, 0.85);

    HubOperationsEngine.hireDockWorker(mockState, 'hub_rotterdam');
    HubOperationsEngine.hireDockWorker(mockState, 'hub_rotterdam');
    const upgradedStats = HubOperationsEngine.getHubStats(mockState, 'hub_rotterdam');
    assert.equal(upgradedStats.dockWorkersCount, 3);
    assert.equal(upgradedStats.dockEfficiencyMult, 1.10);

    HubOperationsEngine.expandWarehouseRacks(mockState, 'hub_rotterdam');
    assert.equal(HubOperationsEngine.getHubStats(mockState, 'hub_rotterdam').warehouseRackCapacityM3, 1500);
  });

  it('System 3: registers alternative powertrain Tesla Semi EV & Nikola Hydrogen tractors', () => {
    const tesla = TRUCK_MODELS['tesla_semi'];
    const nikola = TRUCK_MODELS['nikola_tre_fcev'];

    assert.ok(tesla, 'Tesla Semi EV must exist in TRUCK_MODELS');
    assert.equal(tesla.engine.fuelType, 'Electric');
    assert.ok(nikola, 'Nikola Tre FCEV must exist in TRUCK_MODELS');
    assert.equal(nikola.engine.fuelType, 'Hydrogen');
  });

  it('System 4: computes regional market share dominance and rival acquisition offers', () => {
    const mockState: any = {
      simTime: 1000000,
      money: 500000,
      fleet: [
        { locRegion: 'Europe' }, { locRegion: 'Europe' }, { locRegion: 'Europe' },
        { locRegion: 'Europe' }, { locRegion: 'Europe' }, { locRegion: 'Europe' },
        { locRegion: 'Europe' }, { locRegion: 'Europe' }, { locRegion: 'Europe' },
        { locRegion: 'Europe' }, { locRegion: 'Europe' }, { locRegion: 'Europe' }
      ],
      depots: ['hub_rotterdam', 'hub_hamburg', 'hub_paris']
    };

    const share = MarketShareEngine.getRegionalMarketShare(mockState, 'Europe');
    assert.ok(share.playerSharePct > 50, 'Dominant fleet & depots should command > 50% market share');
    assert.equal(share.marketRivalryLevel, 'Dominant Competitor Buyout Attempt');

    const tick = MarketShareEngine.processCompetitorRivalryTick(mockState);
    assert.ok(tick.buyoutOfferMessage, 'Dominant market share triggers rival buyout offer');
  });

  it('System 5: simulates lube oil viscosity degradation and DPF soot passive highway burn', () => {
    const truck: any = {
      id: 1,
      name: 'Unit 1',
      status: 'idle',
      fluids: { fuel: 800, adBlue: 100, coolant: 100, oil: 40, oilViscosity: 100, dpfSootPct: 40 }
    };

    // City driving accumulates DPF soot and degrades oil
    FluidDegradationEngine.processFluidDegradationStep(truck, 600, 45, 250);
    assert.ok(truck.fluids.oilViscosity < 100, 'Oil viscosity degrades over distance');
    assert.ok(truck.fluids.dpfSootPct > 40, 'Slow city driving accumulates DPF soot');

    // High-speed hot highway driving burns DPF soot
    const initialSoot = truck.fluids.dpfSootPct;
    FluidDegradationEngine.processFluidDegradationStep(truck, 300, 90, 400);
    assert.ok(truck.fluids.dpfSootPct < initialSoot, 'High-speed hot highway transit burns DPF soot');
  });

  it('System 6: adjudicates insurance claims and reimburses collision/cargo/liability losses above deductible', () => {
    const mockState: any = {
      money: 10000,
      insurance: { liability: true, collision: true, cargo: false },
      insuranceClaims: []
    };

    // Collision loss $3,800 under active policy ($1,200 deductible -> $2,600 payout)
    const collisionClaim = InsuranceEngine.processClaim(mockState, 'collision', 3800, 'Highway collision repair');
    assert.equal(collisionClaim.policyActive, true);
    assert.equal(collisionClaim.payoutUsd, 2600);
    assert.equal(mockState.money, 10000 + 2600, 'Insurance payout must credit treasury balance');

    // Cargo loss $5,000 under inactive cargo policy (0 payout, 100% out-of-pocket)
    const cargoClaim = InsuranceEngine.processClaim(mockState, 'cargo', 5000, 'Spoiled cargo claim');
    assert.equal(cargoClaim.policyActive, false);
    assert.equal(cargoClaim.payoutUsd, 0);
  });
});
