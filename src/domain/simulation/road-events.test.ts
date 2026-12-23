import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRoadEvents, computeCargoShiftCost } from './road-events';

function makeInput(overrides: any = {}) {
  return {
    jobId: 101,
    truckId: 1,
    legKmDone: 25,
    isDeadhead: false,
    isRepositioning: false,
    mode: 'normal' as const,
    weather: 'clear',
    gradePct: 0,
    cargoWeightTonnes: 18,
    riskMod: 1.0,
    driverSkill: 4,
    driverFatigue: 10,
    driverHosHours: 2,
    hasRegNo: true,
    components: { engine: 95, brakes: 95, tires: 95, suspension: 95, windshield: 95 },
    coolant: 95,
    now: 1_000_000,
    ...overrides
  };
}

describe('Ultra-Realistic Road Events, Incidents & Accidents', () => {
  it('never causes preventable driver-fault accidents for a healthy, rested driver in clear weather', () => {
    const truck: any = { components: { engine: { health: 95 }, brakes: { health: 95 }, tires: { health: 95 }, suspension: { health: 95 }, windshield: { health: 95 } } };
    const driver: any = { stress: 10, morale: 90 };

    for (let km = 25; km <= 2500; km += 25) {
      const job: any = {};
      const events = evaluateRoadEvents(makeInput({ legKmDone: km }), job, truck, driver);
      const preventableAccidents = events.filter(e => e.category === 'accident' && e.isPreventable !== false);
      assert.equal(preventableAccidents.length, 0, `Unexpected preventable accident at ${km} km for healthy/rested run`);
    }
  });

  it('produces realistic ambient non-preventable incidents even on healthy, rested trucks', () => {
    const seen = new Set<string>();

    for (let jobId = 1; jobId <= 20; jobId++) {
      for (let km = 25; km <= 5000; km += 25) {
        const truck: any = {
          components: { engine: { health: 95 }, brakes: { health: 95 }, tires: { health: 95 }, suspension: { health: 95 }, windshield: { health: 95 } }
        };
        const driver: any = { stress: 10, morale: 90 };
        const events = evaluateRoadEvents(makeInput({ jobId, legKmDone: km }), {}, truck, driver);
        for (const ev of events) {
          if (ev.isPreventable === false) seen.add(ev.type);
        }
        if (
          seen.has('tire_puncture') &&
          seen.has('windshield_crack') &&
          seen.has('minor_system_fault') &&
          seen.has('third_party_collision') &&
          seen.has('wildlife_strike')
        ) {
          break;
        }
      }
    }

    assert.ok(seen.has('tire_puncture'), 'Expected tire punctures/deflation to occur on healthy trucks');
    assert.ok(seen.has('windshield_crack'), 'Expected windshield rock chips/cracks to occur');
    assert.ok(seen.has('minor_system_fault'), 'Expected minor mechanical/air-line/sensor faults to occur');
    assert.ok(seen.has('third_party_collision'), 'Expected rare non-preventable third-party collisions');
    assert.ok(seen.has('wildlife_strike'), 'Expected rare non-preventable wildlife strikes');
  });

  it('reduces third-party collision rate for higher-skill drivers while keeping debris punctures skill-independent', () => {
    let thirdPartySkill1 = 0;
    let thirdPartySkill5 = 0;
    let puncturesSkill1 = 0;
    let puncturesSkill5 = 0;

    for (let jobId = 1; jobId <= 25; jobId++) {
      for (let km = 25; km <= 4000; km += 25) {
        const mkTruck = () => ({
          components: { engine: { health: 95 }, brakes: { health: 95 }, tires: { health: 95 }, suspension: { health: 95 }, windshield: { health: 95 } }
        });
        const ev1 = evaluateRoadEvents(makeInput({ jobId, legKmDone: km, driverSkill: 1 }), {}, mkTruck(), {});
        const ev5 = evaluateRoadEvents(makeInput({ jobId, legKmDone: km, driverSkill: 5 }), {}, mkTruck(), {});

        if (ev1.some(e => e.type === 'third_party_collision')) thirdPartySkill1++;
        if (ev5.some(e => e.type === 'third_party_collision')) thirdPartySkill5++;
        if (ev1.some(e => e.type === 'tire_puncture')) puncturesSkill1++;
        if (ev5.some(e => e.type === 'tire_puncture')) puncturesSkill5++;
      }
    }

    assert.ok(
      thirdPartySkill1 > thirdPartySkill5,
      `Expected Skill 1 (${thirdPartySkill1}) to have more third-party collisions than Skill 5 (${thirdPartySkill5})`
    );
    assert.equal(
      puncturesSkill1,
      puncturesSkill5,
      'Road debris tire punctures should not depend on driver skill'
    );
  });

  it('triggers risk-driven collisions when fatigue, speeding, bad weather, and worn brakes stack', () => {
    let foundAccident = false;
    for (let km = 25; km <= 3000; km += 25) {
      const truck: any = {
        components: { engine: { health: 90 }, brakes: { health: 18 }, tires: { health: 20 }, suspension: { health: 80 }, windshield: { health: 95 } }
      };
      const driver: any = { stress: 10, morale: 90 };
      const job: any = {};
      const events = evaluateRoadEvents(
        makeInput({
          legKmDone: km,
          mode: 'speeding',
          weather: 'snow',
          riskMod: 1.5,
          driverSkill: 1,
          driverFatigue: 85,
          components: { engine: 90, brakes: 18, tires: 20, suspension: 80, windshield: 95 }
        }),
        job,
        truck,
        driver
      );
      const acc = events.find(e => e.category === 'accident' && e.isPreventable !== false);
      if (acc) {
        foundAccident = true;
        assert.ok(truck.components.windshield.health < 95, 'Accident should damage windshield');
        assert.ok(driver.stress > 10, 'Accident should increase driver stress');
        assert.ok(job.speedCapKmH > 0, 'Accident should apply recovery speed cap');
        break;
      }
    }
    assert.ok(foundAccident, 'Expected at least one preventable collision when severe risk factors stacked');
  });

  it('triggers tire blowout on critically worn tires and applies speed cap', () => {
    let foundBlowout = false;
    for (let km = 25; km <= 2500; km += 25) {
      const truck: any = { components: { tires: { health: 12 }, brakes: { health: 90 }, engine: { health: 90 }, suspension: { health: 90 }, windshield: { health: 90 } } };
      const job: any = {};
      const events = evaluateRoadEvents(
        makeInput({ legKmDone: km, components: { engine: 90, brakes: 90, tires: 12, suspension: 90, windshield: 90 } }),
        job,
        truck,
        {}
      );
      const blowout = events.find(e => e.type === 'tire_blowout');
      if (blowout) {
        foundBlowout = true;
        assert.ok(truck.components.tires.health === 0, 'Blowout should severely degrade tire health');
        assert.equal(job.speedCapKmH, 45);
        break;
      }
    }
    assert.ok(foundBlowout, 'Expected tire blowout when tires at 12%');
  });

  it('scales load shift re-securing fees realistically by cargo weight and contract payout', () => {
    const smallLocal = computeCargoShiftCost(4, 1000);
    const heavyLocal = computeCargoShiftCost(22, 1000);
    const heavyRegional = computeCargoShiftCost(24, 5000);
    const extremeHeavy = computeCargoShiftCost(60, 20000);

    assert.equal(smallLocal, 130, '4t load shift should be modest strap re-securing fee');
    assert.equal(heavyLocal, 220, 'Heavy load on $1,000 job should cap at 22% of payout');
    assert.equal(heavyRegional, 410, '24t regional load should reflect forklift restack cost');
    assert.equal(extremeHeavy, 750, 'Load shift fee should cap at $750 ceiling');
    assert.ok(smallLocal < heavyRegional && heavyRegional < extremeHeavy);
  });
});
