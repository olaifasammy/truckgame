import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recordDriverIncident,
  recordDriverTripCompletion,
  getDriverRecordSummary
} from './drivers.record';

test('Driver Record - tracks clean trips, fuel economy, truck care, and incidents accurately', () => {
  const drv: any = {
    id: 1,
    name: 'Sam Okafor',
    stats: { tripsCompleted: 2, kmDriven: 1000, earned: 5000 }
  };

  recordDriverTripCompletion(drv, {
    ts: 1000,
    route: 'LAGOS → ACCRA',
    km: 500,
    truckName: 'Volvo FH16',
    onTime: true,
    hadIncident: false,
    fuelLiters: 150,
    avgFuelLPer100km: 30,
    truckHealthAfter: 92,
    payoutUsd: 2500
  });

  recordDriverTripCompletion(drv, {
    ts: 2000,
    route: 'ACCRA → KUMASI',
    km: 500,
    truckName: 'Volvo FH16',
    onTime: true,
    hadIncident: false,
    fuelLiters: 150,
    avgFuelLPer100km: 30,
    truckHealthAfter: 90,
    payoutUsd: 2500
  });

  let summary = getDriverRecordSummary(drv);
  assert.equal(summary.onTimeRatePct, 100);
  assert.equal(summary.cleanStreak, 2);
  assert.equal(summary.avgFuelLPer100km, 30);
  assert.equal(summary.avgTruckCarePct, 91);
  assert.equal(summary.tier, 'ELITE');

  // External/mechanical road events (construction, weather, tire blowout, overheat) must NOT go on driver's resume
  recordDriverIncident(drv, {
    ts: 2500,
    type: 'construction_zone',
    severity: 'minor',
    title: 'HIGHWAY CONSTRUCTION ZONE',
    detail: 'Lane reduction delay.',
    truckName: 'Volvo FH16',
    route: 'ACCRA → KUMASI'
  });
  recordDriverIncident(drv, {
    ts: 2600,
    type: 'tire_blowout',
    severity: 'major',
    title: 'STEER TIRE BLOWOUT',
    detail: 'Road debris puncture.',
    truckName: 'Volvo FH16'
  });
  summary = getDriverRecordSummary(drv);
  assert.equal(summary.incidentsCount, 0);
  assert.equal(summary.cleanStreak, 2);
  assert.equal(summary.tier, 'ELITE');

  // Now log a major accident/incident and verify streak resets and score drops
  recordDriverIncident(drv, {
    ts: 3000,
    type: 'accident',
    severity: 'critical',
    title: 'Highway Collision',
    detail: 'Rear-end impact in heavy rain.',
    truckName: 'Volvo FH16',
    route: 'KUMASI → LAGOS',
    costUsd: 4200
  });

  summary = getDriverRecordSummary(drv);
  assert.equal(summary.accidentsCount, 1);
  assert.equal(summary.incidentsCount, 1);
  assert.equal(summary.cleanStreak, 0);
  assert.equal(summary.bestStreak, 2);
  assert.ok(summary.score < 90);
});
