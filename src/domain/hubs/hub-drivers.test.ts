import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getHubRegisteredTrucks,
  getHubRegisteredDrivers,
  getHubDriverRosterSummary
} from './hub-drivers';
import { FleetManagement } from '../trucks/fleet-management';

function makeBaseState(): any {
  return {
    money: 100000,
    ledger: [],
    leases: [],
    drivers: [
      { id: 1, name: 'Kwame Mensah', skill: 4, fatigue: 25, salary: 300, assignedTruckId: 101 },
      { id: 2, name: 'Tariq Hassan', skill: 3, fatigue: 80, salary: 250, assignedTruckId: 102 },
      { id: 3, name: 'Elena Vance', skill: 5, fatigue: 10, salary: 400, assignedTruckId: 103 },
      { id: 4, name: 'Samir Patel', skill: 2, fatigue: 50, salary: 200, assignedTruckId: 104 }
    ],
    fleet: [
      // Registered to Lagos, has driver 1
      {
        id: 101,
        name: 'Lagos Rig 1',
        modelId: 'scania_s730',
        loc: 'Lagos',
        status: 'idle',
        driverId: 1,
        regNo: 'LOS-101-TR',
        registeredCity: 'LAGOS',
        odometer: 12000,
        price: 150000,
        components: { engine: { health: 95 } }
      },
      // Registered to Lagos, currently busy on road, has driver 2
      {
        id: 102,
        name: 'Lagos Rig 2',
        modelId: 'scania_s730',
        loc: 'Abuja',
        status: 'busy',
        driverId: 2,
        regNo: 'LOS-102-TR',
        registeredCity: 'Lagos',
        odometer: 45000,
        price: 150000,
        components: { engine: { health: 90 } }
      },
      // Parked in Lagos, but UNREGISTERED (no regNo / registeredCity) -> must NOT be pulled
      {
        id: 103,
        name: 'Unregistered Rig',
        modelId: 'scania_s730',
        loc: 'Lagos',
        status: 'idle',
        driverId: 3,
        regNo: '',
        registeredCity: '',
        odometer: 1000,
        price: 150000,
        components: { engine: { health: 100 } }
      },
      // Parked in Lagos, but registered to Nairobi by DMV -> must NOT be pulled for Lagos
      {
        id: 104,
        name: 'Nairobi Rig',
        modelId: 'scania_s730',
        loc: 'Lagos',
        status: 'idle',
        driverId: 4,
        regNo: 'NBO-104-TR',
        registeredCity: 'NAIROBI',
        odometer: 5000,
        price: 150000,
        components: { engine: { health: 100 } }
      },
      // Registered to Lagos, but NO driver assigned
      {
        id: 105,
        name: 'Lagos Rig Unstaffed',
        modelId: 'scania_s730',
        loc: 'Lagos',
        status: 'idle',
        driverId: null,
        regNo: 'LOS-105-TR',
        registeredCity: 'LAGOS',
        odometer: 2000,
        price: 150000,
        components: { engine: { health: 100 } }
      }
    ]
  };
}

describe('Hub DMV-Registered Driver Roster', () => {
  it('pulls only trucks registered to the hub by DMV', () => {
    const S = makeBaseState();
    const lagosTrucks = getHubRegisteredTrucks(S, 'Lagos');
    assert.deepEqual(
      lagosTrucks.map(t => t.id),
      [101, 102, 105]
    );
  });

  it('pulls only drivers assigned to trucks registered to that hub by DMV', () => {
    const S = makeBaseState();
    const entries = getHubRegisteredDrivers(S, 'Lagos');
    assert.equal(entries.length, 2);
    assert.deepEqual(
      entries.map(e => ({ driverId: e.driver.id, truckId: e.truck.id })),
      [
        { driverId: 1, truckId: 101 },
        { driverId: 2, truckId: 102 }
      ]
    );
  });

  it('computes hub driver roster summary metrics accurately', () => {
    const S = makeBaseState();
    const summary = getHubDriverRosterSummary(S, 'Lagos');
    assert.equal(summary.count, 2);
    assert.equal(summary.activeOnRoadCount, 1);
    assert.equal(summary.fatiguedCount, 1);
    assert.equal(summary.avgFatigue, 53); // Math.round((25 + 80) / 2)
    assert.equal(summary.dailyPayroll, 550);
  });

  it('returns empty summary when a hub has no DMV-registered drivers', () => {
    const S = makeBaseState();
    const summary = getHubDriverRosterSummary(S, 'Cairo');
    assert.deepEqual(summary, {
      count: 0,
      activeOnRoadCount: 0,
      fatiguedCount: 0,
      avgFatigue: 0,
      dailyPayroll: 0
    });
  });
});

describe('FleetManagement.sellTruck', () => {
  it('blocks selling a busy, in-repair, or leased truck', () => {
    const S = makeBaseState();
    const busyCheck = FleetManagement.canSellTruck(S, 102);
    assert.equal(busyCheck.ok, false);

    S.fleet[0].status = 'repair';
    const repairCheck = FleetManagement.canSellTruck(S, 101);
    assert.equal(repairCheck.ok, false);

    S.fleet[0].status = 'idle';
    S.leases.push({ truckId: 101 });
    const leaseCheck = FleetManagement.canSellTruck(S, 101);
    assert.equal(leaseCheck.ok, false);
  });

  it('sells an eligible truck, unassigns driver, credits treasury, and removes from fleet', () => {
    const S = makeBaseState();
    const initialMoney = S.money;
    const res = FleetManagement.sellTruck(S, 101);

    assert.equal(res.error, undefined);
    assert.ok((res.resaleValue || 0) > 0);
    assert.equal(S.money, initialMoney + (res.resaleValue || 0));
    assert.equal(S.fleet.some((t: any) => t.id === 101), false);
    assert.equal(S.drivers.find((d: any) => d.id === 1).assignedTruckId, null);
  });
});
