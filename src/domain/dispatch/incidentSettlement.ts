import { InsuranceEngine } from '../finance/insurance';
import { recordViolation } from '../trucks/registration';
import { recordTransaction } from '../../core/ledger';
import { pushNote } from '../../systems/notify';

/**
 * Settles en-route road incidents, citations, roadside repairs, and non-preventable
 * insurance / third-party coverage shares once per completed delivery.
 */
export function settleTripIncidents(
  S: any,
  a: any,
  truck: any,
  unitCode: string,
  driverName?: string
): { netOutOfPocketUsd: number; insuranceCoveredUsd: number; thirdPartyCoveredUsd: number } {
  const incidents: any[] = Array.isArray(a?.incidents) ? a.incidents : [];
  if (incidents.length === 0) {
    return { netOutOfPocketUsd: 0, insuranceCoveredUsd: 0, thirdPartyCoveredUsd: 0 };
  }

  let netOutOfPocketUsd = 0;
  let insuranceCoveredUsd = 0;
  let thirdPartyCoveredUsd = 0;

  for (const inc of incidents) {
    // Regulatory fines & DOT citations
    if (inc.fine && inc.fine > 0) {
      const liabClaim = InsuranceEngine.processClaim(
        S,
        'liability',
        inc.fine,
        `${inc.title || inc.type} at ${inc.km} km (${a.from} → ${a.to})`,
        false
      );
      netOutOfPocketUsd += liabClaim.outOfPocketUsd;
      insuranceCoveredUsd += liabClaim.payoutUsd;
      if (liabClaim.payoutUsd > 0) {
        pushNote(
          S,
          `🛡️ Liability Insurance covered $${liabClaim.payoutUsd.toLocaleString()} of ${inc.title || 'DOT'} citation on ${unitCode} ($${liabClaim.deductiblePaidUsd.toLocaleString()} deductible).`,
          { title: 'LIABILITY CLAIM COVERED', type: 'finance' }
        );
      }
      const vType =
        inc.type === 'speeding_ticket'
          ? 'speeding'
          : inc.type === 'hos_audit'
          ? 'hos'
          : inc.type === 'weighbridge_inspection'
          ? 'inspection_expired'
          : 'speeding';
      recordViolation(S, {
        type: vType,
        truckId: truck.id,
        truckCode: unitCode,
        driverName,
        fine: inc.fine,
        reason: `${inc.title || inc.type} at ${inc.km} km (${a.from} → ${a.to})`,
        paid: true
      });
    }

    // Repair / recovery costs with policy & non-preventable partial coverage
    if (inc.cost && inc.cost > 0) {
      const isCollision = inc.category === 'accident' || inc.type === 'accident';
      const hasCollisionPolicy = Boolean(S.insurance?.collision);

      if (isCollision && hasCollisionPolicy) {
        const colClaim = InsuranceEngine.processClaim(
          S,
          'collision',
          inc.cost,
          `${inc.isPreventable === false ? 'Not-at-fault' : 'Accident'} recovery & damage on ${unitCode} (${a.from} → ${a.to})`,
          false
        );
        netOutOfPocketUsd += colClaim.outOfPocketUsd;
        insuranceCoveredUsd += colClaim.payoutUsd;
        if (colClaim.payoutUsd > 0) {
          pushNote(
            S,
            `🛡️ Collision Insurance covered $${colClaim.payoutUsd.toLocaleString()} on ${unitCode} (${inc.title || 'Collision'}; $${colClaim.deductiblePaidUsd.toLocaleString()} deductible paid).`,
            { title: inc.isPreventable === false ? 'NOT-AT-FAULT CLAIM COVERED' : 'COLLISION CLAIM COVERED', type: 'finance' }
          );
        }
      } else if (inc.isPreventable === false && typeof inc.thirdPartySharePct === 'number' && inc.thirdPartySharePct > 0) {
        const covered = Math.round(inc.cost * (inc.thirdPartySharePct / 100));
        const companyShare = Math.max(0, inc.cost - covered);
        thirdPartyCoveredUsd += covered;
        netOutOfPocketUsd += companyShare;
        pushNote(
          S,
          `⚖️ Third-party insurer covered $${covered.toLocaleString()} (${inc.thirdPartySharePct}%) of not-at-fault ${inc.title || 'collision'} on ${unitCode}; company share: $${companyShare.toLocaleString()}.`,
          { title: 'THIRD-PARTY SETTLEMENT', type: 'finance' }
        );
      } else if (inc.type === 'windshield_crack' && hasCollisionPolicy && inc.comprehensiveEligible) {
        // Comprehensive glass seal benefit (50% shared, avoids full collision deductible wiping out small glass repairs)
        const covered = Math.round(inc.cost * 0.5);
        const companyShare = Math.max(0, inc.cost - covered);
        insuranceCoveredUsd += covered;
        netOutOfPocketUsd += companyShare;
        pushNote(
          S,
          `🛡️ Comprehensive glass coverage reimbursed $${covered.toLocaleString()} of windshield repair on ${unitCode} ($${companyShare.toLocaleString()} out-of-pocket).`,
          { title: 'GLASS CLAIM COVERED', type: 'finance' }
        );
      } else {
        netOutOfPocketUsd += inc.cost;
      }
    }
  }

  if (netOutOfPocketUsd > 0) {
    recordTransaction(
      S,
      'expense_other',
      -netOutOfPocketUsd,
      `En-route citations, roadside repairs & recovery (${a.from} to ${a.to})`
    );
    if (!S.stats) S.stats = { earned: 0, spent: 0, km: 0, jobs: 0 };
    S.stats.spent = (S.stats.spent || 0) + netOutOfPocketUsd;
  }

  return { netOutOfPocketUsd, insuranceCoveredUsd, thirdPartyCoveredUsd };
}
