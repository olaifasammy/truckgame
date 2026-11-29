import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AxleComplianceEngine, LEGAL_MAX_GROSS_KG } from '../trucks/axle-compliance';
import { SuperloadEscortEngine } from '../dispatch/escorts';
import { CargoSecurityEngine } from '../freight/cargo-security';
import { EldLogbookEngine } from '../drivers/eld-logbook';
import { CreditBureauEngine } from '../finance/credit-bureau';

describe('5 Additional Advanced Logistics & Financial Subsystems', () => {
  it('System 1: evaluates DOT weigh station axle compliance and overweight permits', () => {
    const mockState: any = { money: 10000, fleet: [{ id: 1, name: 'Unit 1', weight: 9.5 }] };
    const truck = mockState.fleet[0];

    // Cargo 30,000kg -> Gross 39,500kg (Over 36,287kg limit)
    const overweightResult = AxleComplianceEngine.evaluateWeighStationScale(mockState, truck, 30000);
    assert.equal(overweightResult.isOverweight, true, '39.5t gross weight without permit should fail weigh station scale');
    assert.ok(overweightResult.fineUsd > 0);

    // Purchase Overweight Permit
    AxleComplianceEngine.purchaseOverweightPermit(mockState, 1);
    const permittedResult = AxleComplianceEngine.evaluateWeighStationScale(mockState, truck, 30000);
    assert.equal(permittedResult.isOverweight, false, 'Overweight permit grants weigh station clearance');
  });

  it('System 2: enforces certified pilot cars and police escorts for superload cargo', () => {
    const mockState: any = { money: 10000 };
    const superloadJob = { id: 501, weight: 52, isOversized: true }; // 52t cargo

    const reqs = SuperloadEscortEngine.getEscortRequirements(superloadJob);
    assert.equal(reqs.requiresLeadPilotCar, true);
    assert.equal(reqs.requiresRearPilotCar, true);
    assert.equal(reqs.requiresPoliceEscort, true);

    const unhired = SuperloadEscortEngine.hireEscortsForDispatch(mockState, superloadJob, { leadPilot: true });
    assert.equal(unhired.valid, false, 'Dispatching 52t cargo without police escort must be rejected');

    const hiredAll = SuperloadEscortEngine.hireEscortsForDispatch(mockState, superloadJob, { leadPilot: true, rearPilot: true, police: true });
    assert.equal(hiredAll.valid, true);
  });

  it('System 3: assesses cargo theft risk and GPS tracking / armed security defense', () => {
    const mockState: any = { money: 20000, fleet: [{ id: 1, name: 'Armored Truck', hasGpsTracker: false }], armedEscortJobs: {} };
    const goldJob = { id: 701, cargoId: 'bullion_vault', baseValue: 95, pay: 80000 };

    // Install GPS Tracker
    CargoSecurityEngine.installGpsTracker(mockState, 1);
    assert.equal(mockState.fleet[0].hasGpsTracker, true);

    // Theft attempt with GPS tracker installed
    const result = CargoSecurityEngine.evaluateCargoTheftRisk(mockState, mockState.fleet[0], goldJob, 0.90);
    if (result.theftAttempted) {
      assert.equal(result.theftPrevented, true, 'GPS tracker must prevent high-value cargo loss');
    }
  });

  it('System 4: processes ELD driver logbook 11h driving / 14h duty limits and OOS hold', () => {
    const mockState: any = { money: 10000 };
    const driver: any = { id: 12, name: 'Marcus', fatigue: 20, morale: 80 };

    // 12 hours continuous driving (exceeds 11h limit)
    const log = EldLogbookEngine.processEldStep(mockState, driver, 12.0, true);
    assert.equal(log.isOutOfService, true, 'Driving 12h without rest triggers FMCSA Out-of-Service hold');
    assert.equal(log.oosRemainingHours, 10.0);

    EldLogbookEngine.performMandatoryRest(driver);
    assert.equal(driver.eldLog.isOutOfService, false, 'Sleeper berth rest resets ELD logbook');
  });

  it('System 5: calculates dynamic Corporate Credit Bureau scores, tiers, and APRs', () => {
    const mockState: any = {
      money: 450000,
      fleet: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }, { id: 7 }],
      depots: ['hub_rotterdam', 'hub_hamburg', 'hub_paris'],
      loans: [],
      violations: []
    };

    const profile = CreditBureauEngine.calculateCreditProfile(mockState);
    assert.ok(profile.score >= 780, 'High cash reserves & net worth command AAA credit score');
    assert.equal(profile.tier, 'AAA');
    assert.equal(profile.borrowingAprPct, 3.2);
    assert.equal(profile.zeroDownLeaseEligible, true);
  });
});
