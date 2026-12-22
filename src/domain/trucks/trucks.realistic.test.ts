import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TRUCK_MODELS } from './trucks.data';
import { getRealisticTruckSvg, pickCabSpec } from './trucks.realistic.visuals';
import { REALISTIC_TRAILER_TYPES, trailerLayout } from './trucks.realistic.trailers';
import { getTrailerSilhouetteSvg } from './trucks.visuals';

function assertCleanSvg(svg: string | null, label: string): asserts svg is string {
  assert.ok(svg && typeof svg === 'string', `${label}: expected non-null SVG`);
  assert.match(svg, /<svg[^>]+viewBox="0 0 \d+ 2(?:70|80)"/, `${label}: valid viewBox`);
  assert.ok(svg.includes('</svg>'), `${label}: closing </svg> tag`);
  assert.ok(!/\bNaN\b/.test(svg), `${label}: contains NaN`);
  assert.ok(!/\bundefined\b/.test(svg), `${label}: contains undefined`);
  assert.ok(!/\bInfinity\b/.test(svg), `${label}: contains Infinity`);
  assert.ok(!svg.includes('DEFEDGE'), `${label}: unreplaced DEFEDGE token`);
  assert.ok(!svg.includes('UchromeH'), `${label}: unreplaced UchromeH token`);
}

describe('Realistic Truck & Trailer SVG Suite', () => {
  it('covers 100% of TRUCK_MODELS with zero fallback and clean SVG geometry', () => {
    const models = Object.values(TRUCK_MODELS);
    assert.ok(models.length >= 90, `Expected full catalog (>=90), got ${models.length}`);

    for (const model of models) {
      const spec = pickCabSpec(model);
      assert.ok(spec, `Model "${model.id}" (${model.name}) missing realistic CabSpec`);
      const svg = getRealisticTruckSvg(model, model.axle || '6x4', null, {
        paint: '#2b4a6f',
        accent: '#c9a24f',
      });
      assertCleanSvg(svg, `bobtail:${model.id}`);
    }
  });

  it('couples all 11 trailer types with exact kingpin lock and fender-clear landing gear across Euro, US & Tesla cabs', () => {
    const testTractors = [
      { id: 'scania_s730', x0: 236, axleKingpins: { '4x2': 290, '6x2': 285, '6x4': 289, '8x4': 290 }, maxFenderEnd: { '4x2': 328, '6x2': 352, '6x4': 354, '8x4': 380 } },
      { id: 'volvo_vnl860', x0: 414, axleKingpins: { '4x2': 456, '6x2': 455, '6x4': 456, '8x4': 456 }, maxFenderEnd: { '4x2': 494, '6x2': 522, '6x4': 522, '8x4': 548 } },
      { id: 'tesla_semi', x0: 414, axleKingpins: { '4x2': 456, '6x2': 455, '6x4': 456, '8x4': 456 }, maxFenderEnd: { '4x2': 494, '6x2': 522, '6x4': 522, '8x4': 548 } },
    ] as const;

    for (const tractor of testTractors) {
      const model = TRUCK_MODELS[tractor.id];
      assert.ok(model, `Missing model ${tractor.id}`);

      for (const axle of ['4x2', '6x2', '6x4', '8x4'] as const) {
        const expectedKp = tractor.axleKingpins[axle];
        const expectedGearX = tractor.x0 < 300 ? tractor.x0 + 164 : tractor.x0 + 150;

        for (const trailerType of REALISTIC_TRAILER_TYPES) {
          const svg = getRealisticTruckSvg(model, axle, trailerType, {
            paint: '#1e3a5f',
            trailerPaint: '#334155',
            accent: '#c9a24f',
            hasCargo: true,
          });
          assertCleanSvg(svg, `${tractor.id}:${axle}:${trailerType}`);

          // Kingpin plate & pin align directly onto fifth-wheel saddle jaws
          assert.ok(
            svg.includes(`<rect x="${expectedKp - 18}" y="169" width="36" height="5"`),
            `${tractor.id}:${axle}:${trailerType} missing aligned upper coupler plate at kp=${expectedKp}`
          );
          assert.ok(
            svg.includes(`<rect x="${expectedKp - 3.5}" y="173" width="7" height="6"`),
            `${tractor.id}:${axle}:${trailerType} missing aligned kingpin at kp=${expectedKp}`
          );

          // Landing gear strictly clears rearmost tractor drive fender
          assert.ok(
            expectedGearX > tractor.maxFenderEnd[axle],
            `${tractor.id}:${axle}:${trailerType} landing gear (${expectedGearX}) collides with fender (${tractor.maxFenderEnd[axle]})`
          );
          assert.ok(
            svg.includes(`<rect x="${expectedGearX}" y="182" width="7.5" height="22"`),
            `${tractor.id}:${axle}:${trailerType} missing landing gear at x=${expectedGearX}`
          );

          // Suzie air/ABS lines anchor to trailer front gladhand box at x0
          assert.ok(
            svg.includes(`<rect x="${tractor.x0 - 2}" y="131" width="6" height="15"`),
            `${tractor.id}:${axle}:${trailerType} missing gladhand box at x0=${tractor.x0}`
          );
        }
      }
    }
  });

  it('renders authentic 4x2, 6x2, 6x4, and 8x4 tridem axle geometry and clears car-carrier & lowboy decks', () => {
    const scania = TRUCK_MODELS.scania_s730;
    const svg4x2 = getRealisticTruckSvg(scania, '4x2', null);
    const svg6x2 = getRealisticTruckSvg(scania, '6x2', null);
    const svg8x4 = getRealisticTruckSvg(scania, '8x4', null);
    assertCleanSvg(svg4x2, 'scania-4x2');
    assertCleanSvg(svg6x2, 'scania-6x2');
    assertCleanSvg(svg8x4, 'scania-8x4');

    // 4x2 has 2 wheels (95, 290); 8x4 tridem has 4 wheels (95, 238, 290, 342)
    assert.equal((svg4x2.match(/translate\(\d+,219\)/g) || []).length, 2);
    assert.equal((svg8x4.match(/translate\(\d+,219\)/g) || []).length, 4);
    // 6x2 includes lift-tag hub marker
    assert.ok(svg6x2.includes('<circle cx="256" cy="219" r="9"'));

    // Rigid 8x4 separates steer from tridem drive (no spanning black bar from x=95 to 366)
    const rigid = TRUCK_MODELS.merc_arocs || TRUCK_MODELS.merc_atego;
    const rigid8x4 = getRealisticTruckSvg(rigid, '8x4', 'rigid_tipper');
    assertCleanSvg(rigid8x4, 'rigid-8x4');
    assert.equal((rigid8x4.match(/translate\(\d+,219\)/g) || []).length, 4);
    assert.ok(!rigid8x4.includes('M57,219'));

    // Lowboy rear tires use 0.88 compact scale seated on y=250 ground line (222.7 + 31*0.88 = 249.98)
    const lowboySvg = getRealisticTruckSvg(scania, '6x4', 'lowboy', { hasCargo: true });
    assertCleanSvg(lowboySvg, 'lowboy-cargo');
    assert.ok(lowboySvg.includes('222.7) scale(0.88)'));

    // Car carrier 3rd lower car sits on stepped raised deck (yBase=166) above rear bogie
    const carrierSvg = getRealisticTruckSvg(scania, '6x4', 'carrier');
    assertCleanSvg(carrierSvg, 'carrier');
    const layout = trailerLayout('carrier', 236);
    assert.ok(carrierSvg.includes(`translate(${236 + 516},${166 - 80})`));
    assert.ok(layout.axles[0] > 236 + 516);
  });

  it('renders standalone trailer silhouettes cleanly with non-negative x bounds', () => {
    for (const type of REALISTIC_TRAILER_TYPES) {
      const svg = getTrailerSilhouetteSvg(type, '#c9a24f');
      assertCleanSvg(svg, `standalone:${type}`);
      if (type === 'reefer') {
        // Thermo King unit at x0 - 18 stays inside positive viewBox (>= 8)
        assert.ok(svg.includes('<rect x="8" y="36" width="18" height="78"'));
      }
    }
  });
});
