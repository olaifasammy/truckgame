import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTruck } from './trucks.physics';
import { transportInfo } from '../../systems/fleet';
import { advanceJourney, initJourney } from './trucks.journey';

describe('Low-fuel diesel relocation & en-route refueling', () => {
  it('allows redirecting an idle diesel truck back to nearest owned hub even at 0L or minimal fuel', () => {
    const truck = {
      ...createTruck(50, 'scania_s730', 'Scania-Stranded', 'IBADAN', 'curtain'),
      status: 'idle',
      driverId: 1,
      fluids: { fuel: 2, oil: 40, coolant: 100, adBlue: 100, transmissionOil: 100 },
      components: {
        engine: { health: 100, wearRate: 1 },
        transmission: { health: 100, wearRate: 1 },
        brakes: { health: 100, wearRate: 1 },
        tires: { health: 100, wearRate: 1 },
        suspension: { health: 100, wearRate: 1 },
        exhaust: { health: 100, wearRate: 1 },
      },
    };
    const S: any = {
      depots: ['hub_lagos'],
      licenses: ['Africa'],
      trailers: [],
      drivers: [{ id: 1, name: 'Test Driver', status: 'idle', fatigue: 0, hosHours: 0, skill: 3, region: 'Africa' }],
      fleet: [truck],
      hubFacilities: {},
    };

    const info = transportInfo(S, truck, 'LAGOS');
    assert.equal(info.why, null, 'Low-fuel diesel truck must NOT be blocked from returning to hub');
    assert.equal(info.needsEnRouteRefuel, true);

    const zeroFuelTruck = { ...truck, fluids: { ...truck.fluids, fuel: 0 } };
    const zeroInfo = transportInfo(S, zeroFuelTruck, 'LAGOS');
    assert.equal(zeroInfo.why, null, 'Empty-tank diesel truck must still be allowed to depart and refuel en-route');
    assert.equal(zeroInfo.needsEnRouteRefuel, true);
  });

  it('automatically triggers en-route refueling when a very low fuel relocation starts driving', () => {
    const truck = {
      ...createTruck(51, 'scania_s730', 'Scania-Low', 'ABUJA', 'curtain'),
      status: 'busy',
      driverId: 1,
      fluids: { fuel: 3, oil: 40, coolant: 100, adBlue: 100, transmissionOil: 100 },
      components: {
        engine: { health: 100, wearRate: 1 },
        transmission: { health: 100, wearRate: 1 },
        brakes: { health: 100, wearRate: 1 },
        tires: { health: 100, wearRate: 1 },
        suspension: { health: 100, wearRate: 1 },
        exhaust: { health: 100, wearRate: 1 },
      },
    };
    const driver = { id: 1, name: 'Road Runner', fatigue: 0, hosHours: 0, skill: 3, trait: 'normal' };
    const start = 1_700_000_000_000;
    const moveLeg: any = {
      id: 901,
      kind: 'move',
      cargo: 'Repositioning',
      from: 'ABUJA',
      to: 'LAGOS',
      km: 680,
      dh: 0,
      pay: 0,
      truck: truck.id,
      start,
      end: start + 3_600_000,
      env: { weather: 'clear', temp: 28, traffic: 1 },
    };

    initJourney(moveLeg, truck, start);
    let sawRefuel = false;
    // Advance past pre-trip staging (20s) + 5 minutes of driving
    const afterStart = start + 25_000;
    advanceJourney(moveLeg, truck, driver, afterStart, {
      onRefuel: () => { sawRefuel = true; },
    });
    assert.ok(sawRefuel || moveLeg.stage === 'refueling', 'Low-fuel move job should automatically pull in to refuel');

    // Advance enough time to complete the refuel stop
    const afterRefuel = moveLeg.stageEndsAt + 1000;
    advanceJourney(moveLeg, truck, driver, afterRefuel);
    assert.ok((moveLeg.refuelLiters || 0) > 100, 'Refuel stop should replenish tank liters');
    assert.equal(moveLeg.stage, 'driving', 'Truck should resume driving after en-route refuel');
  });
});
