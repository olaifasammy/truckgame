import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateCorridorWeather } from '../weather/weather';
import { calculateMechanicalLimits } from './physics';
import { DriverManagement } from '../drivers/management';
import { evaluateDriverProgression, processDriverLifecycleTick } from '../drivers/drivers.engine';
import { DynamicFreightMarket } from '../economy/market-rates';
import { TrailerMaintenance, TrailerUnit } from '../trucks/trailer-maintenance';

describe('Phase 1 & Phase 2 Dynamic Systems', () => {
  it('Phase 1.1: generates realistic geographical elevation & summit grade along mountain corridors', () => {
    const climbEnv = generateCorridorWeather('MUNICH', 'INNSBRUCK', 50, 200);
    const descentEnv = generateCorridorWeather('INNSBRUCK', 'MUNICH', 160, 200);

    assert.ok((climbEnv.roadGrade ?? 0) > 3.0, 'Mountain ascent should generate steep climb grade (> 3.0%)');
    assert.ok((descentEnv.roadGrade ?? 0) < 0, 'Mountain pass descent should generate negative grade (< 0%)');
  });

  it('Phase 1.2: enforces thermal brake fade and engine overheat ECU derate', () => {
    const baseTruck = {
      modelId: 'volvo_fh16',
      components: { engine: { health: 90 }, brakes: { health: 90 }, tires: { health: 90 } }
    };

    const normalPhysics = calculateMechanicalLimits(baseTruck as any, {
      cargoWeightKg: 20000,
      gradientPct: -4.0,
      weatherCoeff: 1.0,
      brakeTempC: 60,
      engineTempC: 85
    });

    const hotPhysics = calculateMechanicalLimits(baseTruck as any, {
      cargoWeightKg: 20000,
      gradientPct: -4.0,
      weatherCoeff: 1.0,
      brakeTempC: 320, // Thermal brake fade
      engineTempC: 115 // Engine overheat
    });

    assert.ok(hotPhysics.isLimpMode, 'Engine temperature > 105°C should trigger ECU thermal limp mode');
    assert.ok(hotPhysics.maxAttainableSpeed < normalPhysics.maxAttainableSpeed, 'Thermal brake fade & engine derate must cap speed');
  });

  it('Phase 1.3: computes dynamic market salary benchmarks and handles morale raises & training bonds', () => {
    const driver = { id: 101, name: 'Hans', skill: 4, certifications: ['hazmat', 'heavy_haul'], salary: 180, morale: 50 };
    const minSalary = DriverManagement.getBenchmarkSalary(driver as any);
    assert.equal(minSalary, 120 + 4 * 75 + 2 * 45); // $510

    const mockState: any = { drivers: [driver], money: 50000 };
    DriverManagement.grantRaise(mockState, 101);
    assert.equal(driver.salary, minSalary);
    assert.equal(driver.morale, 100);
  });

  it('Phase 1.4: drivers self-fund CDL endorsements on promotion and respect company training bonds', () => {
    const driver: any = {
      id: 102,
      name: 'Elena',
      skill: 1,
      salary: 200,
      morale: 80,
      certifications: [],
      stats: { kmDriven: 5000, tripsCompleted: 5 }
    };

    const promoted = evaluateDriverProgression(driver);
    assert.ok(promoted, 'Driver with 5000km should promote to Skill 2');
    assert.equal(driver.skill, 2);
    assert.ok(driver.certifications.length > 0, 'Promoted driver should self-fund an unearned CDL endorsement at $0 cost to company');

    // Test Training Bond
    const state: any = { drivers: [driver], money: 10000 };
    driver.salary = 100; // Underpaid
    driver.bondDaysRemaining = 30; // Active company training bond

    processDriverLifecycleTick(state, 1);
    assert.equal(driver.wageDemandPending, false, 'Bonded drivers cannot issue wage demands');
    assert.ok(driver.morale >= 80, 'Bonded drivers do not suffer underpayment morale decay');
  });

  it('Phase 2.4: adjusts regional market rates based on dynamic demand cycles and fuel prices', () => {
    const mockState: any = { simTime: 1000000, fuelPrices: { Europe: 1.80 } };
    const mktWithFuel = DynamicFreightMarket.getRegionalMarketRate(mockState, 'Europe');
    const mockStateLowFuel: any = { simTime: 1000000, fuelPrices: { Europe: 1.30 } };
    const mktLowFuel = DynamicFreightMarket.getRegionalMarketRate(mockStateLowFuel, 'Europe');

    assert.ok(mktWithFuel.fuelSurchargeRate > 0, 'Fuel price surge above $1.30/L should add fuel surcharge');
    assert.ok(mktWithFuel.effectiveBaseRatePerKm > mktLowFuel.effectiveBaseRatePerKm, 'Fuel surcharge must increase total rate per km');
  });

  it('Phase 2.6: simulates trailer continuous wear and reefer auxiliary fuel consumption', () => {
    const reefer: TrailerUnit = {
      id: 'tr_01',
      type: 'reefer',
      condition: 100,
      tiresHealth: 100,
      brakesHealth: 100,
      reeferFuelLiters: 1.0, // Almost empty
      location: 'ROTTERDAM'
    };

    // 1 sim hour of transit
    const res = TrailerMaintenance.processTrailerTravelStep(reefer, 80, 1.0);
    assert.ok((reefer.reeferFuelLiters ?? 0) <= 0, 'Reefer fuel should be exhausted after 1 hour');
    assert.ok(res.cargoTempSpoiled, 'Exhausting reefer fuel must spoil perishable cargo');
    assert.ok(reefer.tiresHealth < 100, 'Trailer tires should wear during travel');

    const mockState: any = { money: 5000 };
    TrailerMaintenance.refillReeferFuel(mockState, reefer);
    assert.equal(reefer.reeferFuelLiters, 200, 'Refilling reefer fuel should restore 200L tank');
  });
});
