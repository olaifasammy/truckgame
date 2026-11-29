import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUCK_MODELS } from './trucks.data';
import { hasRealisticTruck } from './trucks.realistic.visuals';
import { evaluateEvRoutePlan, isElectricTruckModel } from './ev-charging';

test('All Electric truck models use realistic SVG + trailers (no wireframe fallback)', () => {
  const evModels = Object.values(TRUCK_MODELS).filter(m => isElectricTruckModel(m));
  assert.ok(evModels.length >= 4);
  for (const m of evModels) {
    assert.equal(hasRealisticTruck(m, 'curtain'), true, `${m.id} must render realistic SVG + trailer`);
  }
});

test('EV Range & Megawatt Charging Station (MCS) feasibility', () => {
  const truck: any = { id: 1, name: 'Kenworth T680E', modelId: 'kenworth_t680e', fuel: 400 };

  // Short route within single charge -> 0 stops, allowed
  const shortPlan = evaluateEvRoutePlan(truck, 'CHICAGO', 'DETROIT', 220, 12);
  assert.equal(shortPlan.canComplete, true);
  assert.equal(shortPlan.chargingStops, 0);

  // Medium-long MCS corridor -> allowed with Megawatt fast-charging stops
  const mcsPlan = evaluateEvRoutePlan(truck, 'LAGOS', 'ACCRA', 520, 15);
  assert.equal(mcsPlan.canComplete, true);
  assert.ok(mcsPlan.chargingStops >= 1);
  assert.ok(mcsPlan.chargingDelayHours > 0);
  assert.ok(mcsPlan.chargingCostUsd > 0);

  // Extreme corridor beyond 3x single-charge MCS range -> blocked
  const extremePlan = evaluateEvRoutePlan(truck, 'CHICAGO', 'LOS_ANGELES', 3900, 18);
  assert.equal(extremePlan.canComplete, false);
  assert.ok(extremePlan.reason?.includes('EV Range Limit'));
});
