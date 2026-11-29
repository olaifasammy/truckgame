import test from 'node:test';
import assert from 'node:assert/strict';
import { InsuranceEngine } from './insurance';

test('InsuranceEngine processes Collision, Cargo, and Liability claims with deductible tiers and logs S.insuranceClaims', () => {
  const S: any = {
    money: 50000,
    insurance: { liability: true, collision: true, cargo: true },
    insuranceTier: 'low_deductible', // 50% deductible
    insuranceClaims: [],
    fleet: [],
    drivers: []
  };

  // Collision loss $4,000 -> Low deductible is $1,200 * 0.5 = $600 -> Payout $3,400
  const col = InsuranceEngine.processClaim(S, 'collision', 4000, 'Highway rollover recovery');
  assert.equal(col.policyActive, true);
  assert.equal(col.deductiblePaidUsd, 600);
  assert.equal(col.payoutUsd, 3400);
  assert.equal(S.money, 53400);
  assert.equal(S.insuranceClaims.length, 1);

  // Cargo loss $3,000 -> Low deductible is $800 * 0.5 = $400 -> Payout $2,600 (non-cash offset mode)
  const cargo = InsuranceEngine.processClaim(S, 'cargo', 3000, 'Reefer spoilage', false);
  assert.equal(cargo.deductiblePaidUsd, 400);
  assert.equal(cargo.payoutUsd, 2600);
  assert.equal(S.money, 53400); // not double-credited when creditToBalance=false
  assert.equal(S.insuranceClaims.length, 2);

  // Uninsured policy -> 0 payout
  S.insurance.liability = false;
  const unins = InsuranceEngine.processClaim(S, 'liability', 2000, 'DOT citation');
  assert.equal(unins.policyActive, false);
  assert.equal(unins.payoutUsd, 0);
  assert.equal(unins.outOfPocketUsd, 2000);
});
