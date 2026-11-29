import { GameState } from '../../types/state';
import { recordTransaction } from '../../core/ledger';
import { Driver } from './drivers.types';

export interface EldLogbookStatus {
  drivingHoursToday: number;
  dutyHoursToday: number;
  lastRestSimTime: number;
  isOutOfService: boolean;
  oosRemainingHours: number;
  violationMessage?: string;
}

export const MAX_DAILY_DRIVING_HOURS = 11.0;
export const MAX_DAILY_DUTY_HOURS = 14.0;
export const REQUIRED_REST_HOURS = 10.0;
export const HOS_VIOLATION_FINE = 550;

/**
 * Electronic Logging Device (ELD) & FMCSA HOS Audit Engine.
 * Enforces the 11-hour driving and 14-hour duty windows and puts
 * non-compliant drivers on Out-of-Service (OOS) hold.
 */
export const EldLogbookEngine = {
  processEldStep(
    S: GameState,
    driver: Driver,
    simHoursElapsed: number,
    isDriving: boolean
  ): EldLogbookStatus {
    if (!driver.eldLog) {
      driver.eldLog = { drivingHoursToday: 0, dutyHoursToday: 0, lastRestSimTime: S.simTime || Date.now(), isOutOfService: false, oosRemainingHours: 0 };
    }

    const log = driver.eldLog;

    // Handle active OOS hold
    if (log.isOutOfService) {
      log.oosRemainingHours = Math.max(0, log.oosRemainingHours - simHoursElapsed);
      if (log.oosRemainingHours <= 0) {
        log.isOutOfService = false;
        log.drivingHoursToday = 0;
        log.dutyHoursToday = 0;
      }
      return {
        drivingHoursToday: log.drivingHoursToday,
        dutyHoursToday: log.dutyHoursToday,
        lastRestSimTime: log.lastRestSimTime,
        isOutOfService: log.isOutOfService,
        oosRemainingHours: log.oosRemainingHours,
        violationMessage: `Driver ${driver.name} is on mandatory FMCSA Out-of-Service Hold (${Math.ceil(log.oosRemainingHours)}h remaining).`
      };
    }

    log.dutyHoursToday += simHoursElapsed;
    if (isDriving) {
      log.drivingHoursToday += simHoursElapsed;
    }

    const hosViolation = log.drivingHoursToday > MAX_DAILY_DRIVING_HOURS || log.dutyHoursToday > MAX_DAILY_DUTY_HOURS;

    if (hosViolation) {
      log.isOutOfService = true;
      log.oosRemainingHours = REQUIRED_REST_HOURS;
      
      if (S.money >= HOS_VIOLATION_FINE) {
        S.money -= HOS_VIOLATION_FINE;
        recordTransaction(S, 'fines', -HOS_VIOLATION_FINE, `FMCSA/ELD Tachograph Citation: Driver ${driver.name}`);
      }

      return {
        drivingHoursToday: log.drivingHoursToday,
        dutyHoursToday: log.dutyHoursToday,
        lastRestSimTime: log.lastRestSimTime,
        isOutOfService: true,
        oosRemainingHours: REQUIRED_REST_HOURS,
        violationMessage: `🚨 ELD HOS VIOLATION! ${driver.name} exceeded 11h driving / 14h duty limit without sleeper berth rest. Placed on Out-of-Service Hold (${REQUIRED_REST_HOURS}h). Fine: -$${HOS_VIOLATION_FINE}.`
      };
    }

    return {
      drivingHoursToday: log.drivingHoursToday,
      dutyHoursToday: log.dutyHoursToday,
      lastRestSimTime: log.lastRestSimTime,
      isOutOfService: false,
      oosRemainingHours: 0
    };
  },

  performMandatoryRest(driver: Driver) {
    if (!driver.eldLog) driver.eldLog = { drivingHoursToday: 0, dutyHoursToday: 0, lastRestSimTime: Date.now(), isOutOfService: false, oosRemainingHours: 0 };
    driver.eldLog.drivingHoursToday = 0;
    driver.eldLog.dutyHoursToday = 0;
    driver.eldLog.isOutOfService = false;
    driver.eldLog.oosRemainingHours = 0;
    driver.fatigue = 0;
    driver.morale = Math.min(100, (driver.morale ?? 80) + 15);
  }
};
