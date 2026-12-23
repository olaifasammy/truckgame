import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TRAIT_REGISTRY, TRAIT_KEYS } from './drivers.names';
import { DRIVER_TRAITS } from '../simulation/physics';
import { effectiveWeatherCoeff, formatSkillSummary, getDriverSkillProfile } from './skillProfile';
import { cruiseTarget, computeEta } from '../trucks/trucks.journey';
import { getDriverRecordSummary, recordDriverIncident } from './drivers.record';
import { settleTripIncidents } from '../dispatch/incidentSettlement';

describe('Driver Trait Parity & 1-5★ Skill Performance', () => {
  it('keeps TRAIT_REGISTRY signed deltas strictly synced with live DRIVER_TRAITS multipliers', () => {
    for (const key of TRAIT_KEYS) {
      const reg = TRAIT_REGISTRY[key];
      const phys = DRIVER_TRAITS[key];
      assert.ok(phys, `Missing physics config for trait ${key}`);

      const expectedSpeed = Number((1 + (reg.effect.speedMod ?? 0)).toFixed(4));
      const expectedFuel = Number((1 + (reg.effect.fuelMod ?? 0)).toFixed(4));
      const expectedWear = Number((1 + (reg.effect.wearMod ?? 0)).toFixed(4));
      const expectedRisk = Number((1 + (reg.effect.riskMod ?? 0)).toFixed(4));
      const expectedFatigue = Number((1 + (reg.effect.fatigueMod ?? 0)).toFixed(4));

      assert.equal(Number(phys.speedMod.toFixed(4)), expectedSpeed, `${key} speedMod mismatch`);
      assert.equal(Number(phys.fuelBurnMod.toFixed(4)), expectedFuel, `${key} fuelBurnMod mismatch`);
      assert.equal(Number(phys.wearMod.toFixed(4)), expectedWear, `${key} wearMod mismatch`);
      assert.equal(Number(phys.riskMod.toFixed(4)), expectedRisk, `${key} riskMod mismatch`);
      assert.equal(Number((phys.fatigueMod ?? 1).toFixed(4)), expectedFatigue, `${key} fatigueMod mismatch`);
    }
    assert.equal(DRIVER_TRAITS.night_owl.fatigueMod, 0.8, 'Night Owl must reduce live fatigue by 20%');
  });

  it('scales every skill performance multiplier monotonically from 1★ to 5★', () => {
    const p1 = getDriverSkillProfile(1);
    const p3 = getDriverSkillProfile(3);
    const p5 = getDriverSkillProfile(5);

    assert.ok(p1.speedMult < p3.speedMult && p3.speedMult < p5.speedMult, 'Speed should rise with skill');
    assert.ok(p1.weatherRelief < p3.weatherRelief && p3.weatherRelief < p5.weatherRelief, 'Weather relief should rise');
    assert.ok(p1.fuelMult > p3.fuelMult && p3.fuelMult > p5.fuelMult, 'Fuel burn should fall with skill');
    assert.ok(p1.wearMult > p3.wearMult && p3.wearMult > p5.wearMult, 'Wear should fall with skill');
    assert.ok(p1.fatigueMult > p3.fatigueMult && p3.fatigueMult > p5.fatigueMult, 'Fatigue rate should fall');
    assert.ok(p1.dockMult > p3.dockMult && p3.dockMult > p5.dockMult, 'Dock duration should fall');
    assert.ok(p1.riskMitigation > p3.riskMitigation && p3.riskMitigation > p5.riskMitigation, 'Risk should fall');

    assert.ok(formatSkillSummary(5).includes('Fuel -10%'), 'Summary should show exact fuel reduction');
    assert.ok(formatSkillSummary(5).includes('Risk -45%'), 'Summary should show exact risk reduction');
  });

  it('gives higher-skill drivers meaningfully better cruise speed in bad weather and faster dock ETAs', () => {
    assert.equal(effectiveWeatherCoeff(0.6, 1), 0.6);
    assert.ok(effectiveWeatherCoeff(0.6, 5) > 0.75, '5★ driver should recover part of snow penalty');

    const truck = { id: 1, modelId: 'volvo_fh', targetSpeed: 85 };
    const mech = { maxAttainableSpeed: 100 };
    const jobSnow = { from: 'Berlin', to: 'Munich', weight: 20, km: 500, env: { weather: 'snow', roadGrade: 1 } };

    const c1 = cruiseTarget(jobSnow, truck, { skill: 1, trait: 'STANDARD', fatigue: 0 }, mech);
    const c5 = cruiseTarget(jobSnow, truck, { skill: 5, trait: 'STANDARD', fatigue: 0 }, mech);
    assert.ok(c5.target > c1.target + 10, `Expected meaningful snow pacing advantage (1★=${c1.target}, 5★=${c5.target})`);

    const now = 1_000_000;
    const dockJob = { stage: 'deadhead', dh: 0, km: 0, weight: 24, from: 'Berlin', to: 'Munich', cargoId: 'gen' };
    const eta1 = computeEta(dockJob, truck, { skill: 1, trait: 'STANDARD', fatigue: 0 }, now);
    const eta5 = computeEta(dockJob, truck, { skill: 5, trait: 'STANDARD', fatigue: 0 }, now);
    assert.ok(eta5.stopMs < eta1.stopMs, '5★ driver should complete loading/unloading faster in ETA');
  });

  it('exempts non-preventable collisions and wildlife strikes from driver permanent records', () => {
    const drv: any = { id: 1, name: 'Test Driver', stats: { tripsCompleted: 5, kmDriven: 2000, earned: 10000 } };

    recordDriverIncident(drv, {
      ts: 1000,
      type: 'third_party_collision',
      severity: 'major',
      title: 'NOT-AT-FAULT TRAFFIC COLLISION',
      detail: 'Another motorist cut across lane.',
      truckName: 'Unit #1',
      isPreventable: false
    });
    recordDriverIncident(drv, {
      ts: 2000,
      type: 'minor_collision',
      severity: 'major',
      title: 'NON-PREVENTABLE CONTACT',
      detail: 'Unavoidable road hazard.',
      truckName: 'Unit #1',
      isPreventable: false
    });

    const summary = getDriverRecordSummary(drv);
    assert.equal(summary.incidentsCount, 0);
    assert.equal(summary.accidentsCount, 0);
  });

  it('settles non-preventable third-party collisions and windshield glass with partial coverage', () => {
    const stateUninsured: any = {
      money: 50000,
      ledger: [],
      notifications: [],
      insurance: { liability: true, collision: false, cargo: false },
      stats: { earned: 0, spent: 0, km: 0, jobs: 0 }
    };
    const jobThirdParty = {
      from: 'Lagos',
      to: 'Accra',
      incidents: [
        { type: 'third_party_collision', category: 'accident', severity: 'major', title: 'NOT-AT-FAULT COLLISION', km: 200, cost: 1600, isPreventable: false, thirdPartySharePct: 50 }
      ]
    };
    const resUninsured = settleTripIncidents(stateUninsured, jobThirdParty, { id: 1 }, 'NX-01', 'Test');
    assert.equal(resUninsured.thirdPartyCoveredUsd, 800);
    assert.equal(resUninsured.netOutOfPocketUsd, 800);

    const stateInsured: any = {
      money: 50000,
      ledger: [],
      notifications: [],
      insurance: { liability: true, collision: true, cargo: false },
      stats: { earned: 0, spent: 0, km: 0, jobs: 0 }
    };
    const jobGlass = {
      from: 'Lagos',
      to: 'Accra',
      incidents: [
        { type: 'windshield_crack', category: 'mechanical', severity: 'minor', title: 'WINDSHIELD CRACK', km: 150, cost: 350, isPreventable: false, comprehensiveEligible: true }
      ]
    };
    const resGlass = settleTripIncidents(stateInsured, jobGlass, { id: 1 }, 'NX-01', 'Test');
    assert.equal(resGlass.insuranceCoveredUsd, 175);
    assert.equal(resGlass.netOutOfPocketUsd, 175);
  });
});
