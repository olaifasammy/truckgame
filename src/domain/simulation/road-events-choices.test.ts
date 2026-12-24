import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPendingRoadEvent, resolvePendingRoadEventChoice } from './road-events-choices';

describe('En-route interactive road event choices', () => {
  it('builds 2 choices for tire blowout and resolves paid fast repair', () => {
    const ev = buildPendingRoadEvent(
      {
        type: 'tire_blowout',
        category: 'mechanical',
        severity: 'major',
        title: 'Tire Blowout',
        description: 'Rear drive tire blew out on corridor.',
        km: 140,
        at: 1000,
      },
      10,
      1,
      'Volvo FH16',
      'J. Carter',
      1000
    );

    assert.equal(ev.choices.length, 2);
    assert.equal(ev.choices[0].id, 'fast');
    assert.equal(ev.choices[1].id, 'safe');

    const S: any = {
      money: 2000,
      active: [{ id: 10, truck: 1, driver: 5, kmTravelled: 140 }],
      fleet: [{ id: 1, components: { tires: { health: 50 } } }],
      drivers: [{ id: 5, fatigue: 20 }],
      pendingRoadEvent: ev,
    };

    const res = resolvePendingRoadEventChoice(S, 'fast');
    assert.equal(res.ok, true);
    assert.equal(res.paidUsd, 420);
    assert.equal(S.money, 1580);
    assert.equal(S.fleet[0].components.tires.health, 62);
    assert.equal(S.pendingRoadEvent, null);
  });

  it('falls back to safe limp-mode choice when player cannot afford fast fix', () => {
    const ev = buildPendingRoadEvent(
      {
        type: 'engine_overheat',
        category: 'mechanical',
        severity: 'major',
        title: 'Engine Overheat',
        description: 'Coolant temp spiked.',
        km: 200,
        at: 2000,
      },
      11,
      2,
      'Scania S500',
      'M. Ali',
      2000
    );

    const S: any = {
      money: 50,
      active: [{ id: 11, truck: 2, driver: 6, kmTravelled: 200 }],
      fleet: [{ id: 2, components: { engine: { health: 60 } } }],
      drivers: [{ id: 6, fatigue: 10 }],
      pendingRoadEvent: ev,
    };

    const res = resolvePendingRoadEventChoice(S, 'fast');
    assert.equal(res.ok, true);
    assert.equal(res.paidUsd, 0);
    assert.equal(S.active[0].speedCapKmH, 55);
    assert.equal(S.active[0].speedCapUntilKm, 350);
    assert.equal(S.pendingRoadEvent, null);
  });
});
