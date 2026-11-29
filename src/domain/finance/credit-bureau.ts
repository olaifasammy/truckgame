import { GameState } from '../../types/state';

export type CreditTier = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'CCC';

export interface CorporateCreditProfile {
  score: number; // 300 to 850
  tier: CreditTier;
  borrowingAprPct: number; // e.g. 3.2% (AAA) to 18.5% (CCC)
  maxCreditLineUsd: number;
  zeroDownLeaseEligible: boolean;
  scoreFactors: string[];
}

export const CreditBureauEngine = {
  calculateCreditProfile(S: GameState): CorporateCreditProfile {
    let score = 650; // Starting baseline credit score
    const factors: string[] = [];

    const cash = S.money || 0;
    const fleetCount = (S.fleet || []).length;
    const depotsCount = (S.depots || []).length;
    const loans = S.loans || [];
    const activeDebtUsd = loans.reduce((acc: number, l: any) => acc + (l.repayAmount || l.amount || 0), 0);

    // Cash Reserves Factor (+40 to -30 pts)
    if (cash > 250000) {
      score += 40;
      factors.push('Strong cash reserves (> $250k)');
    } else if (cash < 15000) {
      score -= 30;
      factors.push('Low liquid cash reserves');
    }

    // Asset Backing Factor (Fleet & Hubs) (+50 pts)
    const assetScore = Math.min(60, fleetCount * 5 + depotsCount * 12);
    score += assetScore;
    if (assetScore > 30) factors.push('Substantial fleet & hub collateral base');

    // Debt-to-Asset / Over-leveraging (-40 to +30 pts)
    if (activeDebtUsd > 0) {
      if (activeDebtUsd > cash * 3) {
        score -= 45;
        factors.push('High debt-to-cash leverage');
      } else {
        score += 20;
        factors.push('Active credit utilization');
      }
    } else {
      score += 30;
      factors.push('Zero outstanding debt');
    }

    // Violations / Citation History
    const citationsCount = (S.violations || []).length;
    if (citationsCount > 0) {
      score -= citationsCount * 15;
      factors.push(`Unsettled DOT citations (-${citationsCount * 15} pts)`);
    }

    score = Math.max(300, Math.min(850, Math.round(score)));

    let tier: CreditTier = 'BBB';
    let borrowingAprPct = 7.5;
    let maxCreditLineUsd = 250000;
    let zeroDownLeaseEligible = false;

    if (score >= 780) {
      tier = 'AAA';
      borrowingAprPct = 3.2;
      maxCreditLineUsd = 2500000;
      zeroDownLeaseEligible = true;
    } else if (score >= 720) {
      tier = 'AA';
      borrowingAprPct = 4.5;
      maxCreditLineUsd = 1200000;
      zeroDownLeaseEligible = true;
    } else if (score >= 660) {
      tier = 'A';
      borrowingAprPct = 5.8;
      maxCreditLineUsd = 600000;
      zeroDownLeaseEligible = true;
    } else if (score >= 600) {
      tier = 'BBB';
      borrowingAprPct = 7.5;
      maxCreditLineUsd = 300000;
      zeroDownLeaseEligible = false;
    } else if (score >= 540) {
      tier = 'BB';
      borrowingAprPct = 11.2;
      maxCreditLineUsd = 120000;
      zeroDownLeaseEligible = false;
    } else {
      tier = 'CCC';
      borrowingAprPct = 18.5;
      maxCreditLineUsd = 40000;
      zeroDownLeaseEligible = false;
    }

    return {
      score,
      tier,
      borrowingAprPct,
      maxCreditLineUsd,
      zeroDownLeaseEligible,
      scoreFactors: factors
    };
  }
};
