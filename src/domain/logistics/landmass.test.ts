import test from 'node:test';
import assert from 'node:assert/strict';
import { getCityLandmass, isRoadReachable, getShortSeaCrossing } from './landmass';
import { FreightEngine } from '../freight/engine/generator';

test('Landmass Isolation - blocks deep-sea island crossings while allowing mainland & Ro-Ro corridors', () => {
  assert.equal(getCityLandmass('LAGOS'), 'africa_mainland');
  assert.equal(getCityLandmass('ANTANANARIVO'), 'madagascar');
  assert.equal(getCityLandmass('REYKJAVIK'), 'iceland');
  assert.equal(getCityLandmass('NICOSIA'), 'cyprus');
  assert.equal(getCityLandmass('TOKYO'), 'japan');
  assert.equal(getCityLandmass('LONDON'), 'great_britain');
  assert.equal(getCityLandmass('DUBLIN'), 'ireland');

  // Deep-sea crossings must be blocked
  assert.equal(isRoadReachable('LAGOS', 'ANTANANARIVO'), false);
  assert.equal(isRoadReachable('ROTTERDAM', 'REYKJAVIK'), false);
  assert.equal(isRoadReachable('ROTTERDAM', 'NICOSIA'), false);
  assert.equal(isRoadReachable('SHANGHAI', 'TOKYO'), false);

  // Connected mainland routes must be allowed with no ferry crossing
  assert.equal(isRoadReachable('LAGOS', 'ACCRA'), true);
  assert.equal(getShortSeaCrossing('LAGOS', 'ACCRA'), null);
  assert.equal(isRoadReachable('ROTTERDAM', 'BERLIN'), true);
  assert.equal(isRoadReachable('TOKYO', 'NAGOYA'), true);

  // Short-sea Ro-Ro / Eurotunnel corridors must be allowed with crossing details
  assert.equal(isRoadReachable('LONDON', 'ROTTERDAM'), true);
  const eurotunnel = getShortSeaCrossing('LONDON', 'ROTTERDAM');
  assert.ok(eurotunnel);
  assert.equal(eurotunnel.name, 'Eurotunnel / Dover-Calais Ro-Ro');
  assert.ok(eurotunnel.tollUsd > 0);

  assert.equal(isRoadReachable('LONDON', 'DUBLIN'), true);
  const irishSea = getShortSeaCrossing('LONDON', 'DUBLIN');
  assert.ok(irishSea);
  assert.equal(irishSea.name, 'Irish Sea Ro-Ro Ferry');
});

test('FreightEngine.generate - never generates open-ocean truck routes', () => {
  const S: any = {
    nextId: 1000,
    money: 500000,
    rep: 50,
    depots: ['hub_lagos', 'hub_rotterdam', 'hub_shanghai'],
    unlockedRegions: ['Africa', 'Europe', 'Asia'],
    licenses: ['general', 'heavy', 'cold_chain'],
    fleet: [{ id: 1, loc: 'LAGOS', trailer: 'curtain' }],
    trailers: ['curtain']
  };

  for (let i = 0; i < 40; i++) {
    const job = FreightEngine.generate(S, { forceFrom: 'LAGOS', forceRegion: 'Africa' });
    assert.equal(isRoadReachable(job.from, job.to), true, `Expected ${job.from} -> ${job.to} to be road-reachable`);
  }

  for (let i = 0; i < 40; i++) {
    const job = FreightEngine.generate(S, { forceFrom: 'ROTTERDAM', forceRegion: 'Europe' });
    assert.equal(isRoadReachable(job.from, job.to), true, `Expected ${job.from} -> ${job.to} to be road-reachable`);
  }

  for (let i = 0; i < 40; i++) {
    const job = FreightEngine.generate(S, { forceFrom: 'SHANGHAI', forceRegion: 'Asia' });
    assert.equal(isRoadReachable(job.from, job.to), true, `Expected ${job.from} -> ${job.to} to be road-reachable`);
  }
});
