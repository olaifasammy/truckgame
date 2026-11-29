import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTruck, calculatePerformance } from './trucks.physics';
import { TRUCK_MODELS } from './trucks.data';
import { VehicleUpgrades, getEffectiveTruckSpecs, getTruckUpgradeLimits } from './upgrades';

describe('Realistic Truck Upgrades, Axle Conversions & Model Limits', () => {
  it('enforces chassis and engine limits on light/regional trucks vs flagship heavy trucks', () => {
    const lightModel = Object.values(TRUCK_MODELS).find(m => (m.engine?.hp || m.hp || 500) < 400);
    const heavyModel = TRUCK_MODELS['scania_770s'];
    assert.ok(lightModel, 'Should have a light/regional truck model');
    assert.ok(heavyModel, 'Should have scania_770s flagship model');

    const lightLimits = getTruckUpgradeLimits(lightModel);
    assert.equal(lightLimits.maxEngineStage, 1);
    assert.equal(lightLimits.allowCrawlerGearbox, false);
    assert.ok(!lightLimits.allowedAxleConfigs.includes('8x4'));

    const heavyLimits = getTruckUpgradeLimits(heavyModel);
    assert.equal(heavyLimits.maxEngineStage, 3);
    assert.equal(heavyLimits.allowCrawlerGearbox, true);
    assert.ok(heavyLimits.allowedAxleConfigs.includes('8x4'));
  });

  it('boosts HP, torque, max GVW, and physics performance on engine/axle upgrades', () => {
    // scania_r500 stock axle is 4x2
    const t = createTruck(1, 'scania_r500', 'Titan', 'LAGOS');
    const state: any = {
      money: 200000,
      fleet: [t],
      ledger: []
    };

    const beforeSpecs = getEffectiveTruckSpecs(t);
    const beforePerf = calculatePerformance(t, 20);

    // Upgrade Engine Stage 1 & 2
    assert.equal(VehicleUpgrades.upgradeEngineStage(state, 1), null);
    assert.equal(VehicleUpgrades.upgradeEngineStage(state, 1), null);
    // Upgrade Performance Chip Lv 1
    assert.equal(VehicleUpgrades.upgradePerformanceChip(state, 1), null);
    // Convert axle to 6x4
    assert.equal(VehicleUpgrades.upgradeAxleConfig(state, 1, '6x4'), null);

    const afterSpecs = getEffectiveTruckSpecs(t);
    assert.ok(afterSpecs.hp > beforeSpecs.hp, 'HP should increase after engine & chip upgrades');
    assert.ok(afterSpecs.torque > beforeSpecs.torque, 'Torque should increase');
    assert.equal(afterSpecs.axle, '6x4');
    assert.ok(afterSpecs.maxGVW > beforeSpecs.maxGVW, '6x4 conversion should increase max GVW');

    const afterPerf = calculatePerformance(t, 20);
    assert.ok(afterPerf.topSpeed > beforePerf.topSpeed, 'Performance chip should increase cruising speed');
    assert.ok(afterPerf.acceleration >= beforePerf.acceleration, 'Higher HP should improve acceleration');
    assert.ok(afterPerf.tractionFactor >= beforePerf.tractionFactor, '6x4 should improve traction');
  });

  it('blocks downgrading axle configuration and exceeding model engine stage cap', () => {
    const t = createTruck(1, 'scania_r500', 'Titan', 'LAGOS');
    const state: any = { money: 300000, fleet: [t], ledger: [] };

    assert.equal(VehicleUpgrades.upgradeAxleConfig(state, 1, '6x4'), null);
    const downgradeErr = VehicleUpgrades.upgradeAxleConfig(state, 1, '4x2');
    assert.ok(downgradeErr && downgradeErr.includes('Cannot downgrade'));

    // scania_r500 caps at Stage 2
    assert.equal(VehicleUpgrades.upgradeEngineStage(state, 1), null);
    assert.equal(VehicleUpgrades.upgradeEngineStage(state, 1), null);
    const capErr = VehicleUpgrades.upgradeEngineStage(state, 1);
    assert.ok(capErr && capErr.includes('limit'));
  });
});
