import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateCityWorldData } from './map2d-city-data';
import {
  checkHighwayMergeClear,
  computeSafeFollowSpeed,
  getBumperExtents,
} from './map2d-traffic';
import { normalizeTrailerKind, resolveTruckCabColor } from './map2d-vehicles';
import { YardTruckRecord, syncPlayerDockAssignments } from './map2d-yard-draw';

describe('2D City HQ world capacity & layout', () => {
  it('provides 24 fleet parking stalls, 6 dock doors, 4 service bays, and 10 trailer stalls', () => {
    const world = generateCityWorldData();
    assert.equal(world.tractorStalls.length, 24);
    assert.equal(world.dockBays.length, 6);
    assert.equal(world.serviceBays.length, 4);
    assert.equal(world.trailerStalls.length, 10);

    // Ensure no two fleet parking stalls overlap
    for (let i = 0; i < world.tractorStalls.length; i++) {
      for (let j = i + 1; j < world.tractorStalls.length; j++) {
        const a = world.tractorStalls[i];
        const b = world.tractorStalls[j];
        assert.ok(Math.hypot(a.cx - b.cx, a.cy - b.cy) >= 24);
      }
    }
  });
});

describe('Collision-free highway & gate spacing math', () => {
  it('stops cleanly at or below minimum bumper gap', () => {
    assert.equal(computeSafeFollowSpeed(22, 14, 14, 60, 20), 0);
    assert.equal(computeSafeFollowSpeed(22, 5, 14, 60, 20), 0);
  });

  it('maintains base speed when well clear of leader', () => {
    assert.equal(computeSafeFollowSpeed(22, 95, 14, 60, 18), 22);
  });

  it('smoothly slows down inside the follow zone without jumping', () => {
    const near = computeSafeFollowSpeed(22, 22, 14, 60, 10);
    const mid = computeSafeFollowSpeed(22, 40, 14, 60, 10);
    assert.ok(near > 0);
    assert.ok(near < mid);
    assert.ok(mid < 22);
  });

  it('blocks outbound merge when a southbound vehicle occupies or approaches the merge zone', () => {
    const lane = [{ y: 1120, front: 8.5, rear: 37.5, dir: 'S' as const }];
    assert.equal(checkHighwayMergeClear(1148, lane, 20, 22), false);
    const farLane = [{ y: 600, front: 8.5, rear: 37.5, dir: 'S' as const }];
    assert.equal(checkHighwayMergeClear(1148, farLane, 20, 22), true);
    // Northbound traffic never blocks southbound merge
    const northLane = [{ y: 1148, front: 8.5, rear: 22, dir: 'N' as const }];
    assert.equal(checkHighwayMergeClear(1148, northLane, 20, 22), true);
  });

  it('reports larger rear bumper extent for double box than standard semi', () => {
    assert.ok(getBumperExtents('double_box').rear > getBumperExtents('box').rear);
  });
});

describe('Vehicle body classification & OEM liveries', () => {
  it('normalizes diverse trailer types accurately', () => {
    assert.equal(normalizeTrailerKind('b-double'), 'double_box');
    assert.equal(normalizeTrailerKind('double_box'), 'double_box');
    assert.equal(normalizeTrailerKind('flatbed'), 'flatbed');
    assert.equal(normalizeTrailerKind('reefer'), 'reefer');
    assert.equal(normalizeTrailerKind('hazmat_tanker'), 'tanker');
    assert.equal(normalizeTrailerKind('iso_container'), 'container');
    assert.equal(normalizeTrailerKind(null), null);
  });

  it('returns deterministic factory hex colors by brand and id', () => {
    const c1 = resolveTruckCabColor('scania_s730', 1);
    const c2 = resolveTruckCabColor('scania_s730', 1);
    assert.equal(c1, c2);
    assert.match(c1, /^#[0-9a-f]{6}$/i);
  });
});

describe('Player warehouse dock bay assignment', () => {
  it('assigns unique bays and preserves bay stability while loading', () => {
    const map = new Map<number, number>();
    const t1: YardTruckRecord = {
      id: 101,
      code: 'TRK-101',
      name: 'Scania S730',
      cabColor: '#dc2626',
      trailerType: 'curtain',
      phase: 'loading',
      loadingProgress: 0.25,
    };
    const t2: YardTruckRecord = {
      id: 102,
      code: 'TRK-102',
      name: 'Volvo FH16',
      cabColor: '#0284c7',
      trailerType: 'flatbed',
      phase: 'loading',
      loadingProgress: 0.1,
    };

    const occ1 = syncPlayerDockAssignments([t1, t2], 6, map);
    assert.equal(occ1.size, 2);
    assert.equal(map.get(101), 0);
    assert.equal(map.get(102), 1);

    // When truck 101 leaves for driving_out, truck 102 stays glued to bay 1
    const t1Out: YardTruckRecord = { ...t1, phase: 'driving_out' };
    const occ2 = syncPlayerDockAssignments([t1Out, t2], 6, map);
    assert.equal(map.has(101), false);
    assert.equal(map.get(102), 1);
    assert.equal(occ2.has(0), false);
    assert.equal(occ2.has(1), true);
  });
});
