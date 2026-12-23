import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIM_DAY_REAL_MS,
  SIM_DAY_START_HOUR,
  computeDaylightState,
  computeGameSimClock,
  computeRealTimeSolarCoords,
  formatClockHour,
} from './solar';

describe('Real-time UTC solar ephemeris', () => {
  it('places the subsolar point near Tropic of Capricorn on December solstice', () => {
    const decSolstice = Date.UTC(2026, 11, 21, 12, 0, 0);
    const sub = computeRealTimeSolarCoords(decSolstice);
    assert.ok(sub.lat < -22.5 && sub.lat > -23.6, `expected ~-23.4° lat, got ${sub.lat}`);
    assert.ok(Math.abs(sub.lon) < 5, `expected near 0° lon at 12:00 UTC, got ${sub.lon}`);
  });

  it('places the subsolar point near Tropic of Cancer on June solstice', () => {
    const junSolstice = Date.UTC(2026, 5, 21, 12, 0, 0);
    const sub = computeRealTimeSolarCoords(junSolstice);
    assert.ok(sub.lat > 22.5 && sub.lat < 23.6, `expected ~+23.4° lat, got ${sub.lat}`);
  });

  it('places the subsolar point near equator on March equinox', () => {
    const equinox = Date.UTC(2026, 2, 20, 12, 0, 0);
    const sub = computeRealTimeSolarCoords(equinox);
    assert.ok(Math.abs(sub.lat) < 2.0, `expected near 0° lat, got ${sub.lat}`);
  });

  it('places the subsolar point near the antimeridian at 00:00 UTC', () => {
    const midnight = Date.UTC(2026, 2, 20, 0, 0, 0);
    const sub = computeRealTimeSolarCoords(midnight);
    assert.ok(Math.abs(sub.lon) > 175, `expected near ±180° lon at 00:00 UTC, got ${sub.lon}`);
  });
});

describe('Game simulation clock & daylight profile', () => {
  it('starts a fresh simulation day at morning shift start (06:00)', () => {
    const anchor = 1_700_000_000_000;
    const clock = computeGameSimClock({ simulationDay: 3, lastAccountingDayTimestamp: anchor }, anchor);
    assert.equal(clock.simDay, 3);
    assert.equal(clock.simHour, SIM_DAY_START_HOUR);
    assert.equal(clock.formattedTime, '06:00');
  });

  it('advances smoothly across SIM_DAY_REAL_MS and wraps safely', () => {
    const anchor = 1_700_000_000_000;
    const noon = computeGameSimClock(
      { simulationDay: 1, lastAccountingDayTimestamp: anchor },
      anchor + SIM_DAY_REAL_MS * 0.25
    );
    assert.ok(Math.abs(noon.simHour - 12) < 0.01);
    assert.equal(noon.phase, 'day');

    const midnight = computeGameSimClock(
      { simulationDay: 1, lastAccountingDayTimestamp: anchor },
      anchor + SIM_DAY_REAL_MS * 0.75
    );
    assert.ok(Math.abs(midnight.simHour - 0) < 0.01 || Math.abs(midnight.simHour - 24) < 0.01);
    assert.equal(midnight.phase, 'night');

    const wrapped = computeGameSimClock(
      { simulationDay: 1, lastAccountingDayTimestamp: anchor },
      anchor + SIM_DAY_REAL_MS * 1.25
    );
    assert.ok(Math.abs(wrapped.simHour - 12) < 0.01);
  });

  it('transitions realistically across midday, golden hour, and night', () => {
    const noon = computeDaylightState(12);
    const sunset = computeDaylightState(18.0);
    const midnight = computeDaylightState(0);

    assert.ok(noon.elevationDeg > 45);
    assert.equal(noon.nightFactor, 0);
    assert.ok(noon.daylightFactor > 0.99);

    assert.ok(sunset.goldenFactor > 0.5, `expected strong golden hour at 18:00, got ${sunset.goldenFactor}`);
    assert.ok(sunset.sunWashAlpha > 0.1);

    assert.ok(midnight.elevationDeg < -30);
    assert.ok(midnight.nightFactor > 0.98);
    assert.equal(midnight.daylightFactor, 0);
    assert.equal(midnight.shadowAlpha, 0);
  });

  it('formats fractional hours cleanly', () => {
    assert.equal(formatClockHour(0), '00:00');
    assert.equal(formatClockHour(14.5), '14:30');
    assert.equal(formatClockHour(23.99), '23:59');
  });
});
