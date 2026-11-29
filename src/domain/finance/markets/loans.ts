import { pushNote } from '../../../systems/notify';
import { toast } from '../../../core/ui';
import { getCryptoMarketData, CRYPTO_ASSETS, resolveCryptoAsset } from './crypto';
import { recordTransaction } from '../../../core/ledger';

export interface CryptoCollateralLoan {
  id: string;
  assetId: string;
  collateralQty: number;
  collateralValueAtIssue: number;
  borrowedCash: number;
  repayAmount: number;
  ltvPct: number;
  dailyInterestRate: number;
  createdAt: number;
}

export const MAX_COLLATERAL_LTV = 65; // 65% Loan to Value
export const ANNUAL_INTEREST_RATE = 0.245; // 24.5% APR (Industrial Risk Premium)

export function borrowCryptoCollateral(S: any, assetId: string, collateralQty: number): boolean {
  if (collateralQty <= 0) {
    toast('Specify a valid collateral quantity', 'err');
    return false;
  }

  // Check user balance
  const availableQty = assetId === 'flb'
    ? (S.coins || 0)
    : (S.cryptoHoldings && S.cryptoHoldings[assetId]) || 0;

  if (availableQty < collateralQty) {
    toast(`Insufficient ${assetId.toUpperCase()} balance for collateral pledge`, 'err');
    return false;
  }

  const mkt = getCryptoMarketData(assetId);
  const collateralValueUsd = collateralQty * mkt.price;
  const borrowableUsd = Math.round(collateralValueUsd * (MAX_COLLATERAL_LTV / 100));

  if (borrowableUsd < 500) {
    toast('Minimum collateral loan borrowing amount is $500 USD', 'err');
    return false;
  }

  // Deduct collateral from user holdings
  if (assetId === 'flb') {
    S.coins -= collateralQty;
  } else {
    S.cryptoHoldings[assetId] -= collateralQty;
  }

  // Credit cash to user
  recordTransaction(S, 'revenue_bonus', borrowableUsd, `Crypto Collateralized Loan Drawdown: ${borrowableUsd.toLocaleString()} USD`);

  const loan: CryptoCollateralLoan = {
    id: 'LN-' + Math.floor(100000 + Math.random() * 900000),
    assetId,
    collateralQty,
    collateralValueAtIssue: collateralValueUsd,
    borrowedCash: borrowableUsd,
    repayAmount: borrowableUsd,
    ltvPct: MAX_COLLATERAL_LTV,
    dailyInterestRate: (borrowableUsd * ANNUAL_INTEREST_RATE) / 365,
    createdAt: Date.now()
  };

  if (!S.cryptoLoans) S.cryptoLoans = [];
  S.cryptoLoans.push(loan);

  pushNote(S, `Crypto Credit Line disbursed! Pledged ${collateralQty.toFixed(4)} ${mkt.symbol} for +$${borrowableUsd.toLocaleString()} liquid cash.`, {
    title: 'COLLATERAL CREDIT LINE DISBURSED',
    type: 'finance',
    priority: 2,
    body: `Loan Agreement: #${loan.id}\nPledged Collateral: ${collateralQty.toFixed(4)} ${mkt.symbol} ($${Math.round(collateralValueUsd).toLocaleString()})\nDisbursed Funds: $${borrowableUsd.toLocaleString()} USD\nLTV: 65% · APR: 4.5%`
  });

  toast(`Credit Line Approved: +$${borrowableUsd.toLocaleString()} liquid cash!`, 'success');
  return true;
}

export function repayCryptoCollateral(S: any, loanId: string): boolean {
  if (!S.cryptoLoans) return false;
  const idx = S.cryptoLoans.findIndex((l: any) => l.id === loanId);
  if (idx === -1) return false;

  const loan: CryptoCollateralLoan = S.cryptoLoans[idx];
  if (S.money < loan.repayAmount) {
    toast(`Insufficient funds to repay loan ($${Math.round(loan.repayAmount).toLocaleString()} required)`, 'err');
    return false;
  }

  // Deduct repayment money
  recordTransaction(S, 'expense_finance', -loan.repayAmount, `Crypto Loan Repayment & Collateral Release: ${loan.id}`);

  // Release locked collateral back to user wallet
  if (loan.assetId === 'flb') {
    S.coins = (S.coins || 0) + loan.collateralQty;
  } else {
    if (!S.cryptoHoldings) S.cryptoHoldings = {};
    S.cryptoHoldings[loan.assetId] = (S.cryptoHoldings[loan.assetId] || 0) + loan.collateralQty;
  }

  const asset = resolveCryptoAsset(loan.assetId) || { symbol: loan.assetId.toUpperCase() };

  S.cryptoLoans.splice(idx, 1);

  pushNote(S, `Loan #${loan.id} settled. Released ${loan.collateralQty.toFixed(4)} ${asset.symbol} collateral back to your corporate wallet.`, {
    title: 'COLLATERAL LOAN SETTLED',
    type: 'finance',
    priority: 2,
    body: `Loan ID: #${loan.id}\nRepaid Principal: $${Math.round(loan.repayAmount).toLocaleString()}\nCollateral Returned: ${loan.collateralQty.toFixed(4)} ${asset.symbol}`
  });

  toast(`Loan Repaid! Released ${loan.collateralQty.toFixed(4)} ${asset.symbol} to wallet.`, 'success');
  return true;
}

/**
 * Tick handler for Crypto Collateral Loans
 * Accrues interest and enforces dynamic Liquidation Desk (Margin calls at 85% LTV, Liquidation at 95% LTV)
 */
export function processCryptoLoansTick(S: any) {
  if (!S.cryptoLoans || S.cryptoLoans.length === 0) return;

  const remainingLoans: CryptoCollateralLoan[] = [];

  for (const loan of S.cryptoLoans) {
    const mkt = getCryptoMarketData(loan.assetId);
    const currentCollateralUsd = loan.collateralQty * mkt.price;
    const currentLtvPct = currentCollateralUsd > 0 ? (loan.repayAmount / currentCollateralUsd) * 100 : 999;
    loan.ltvPct = Math.round(currentLtvPct * 10) / 10;

    // Accrue small tick interest (4.5% APR)
    loan.repayAmount += (loan.dailyInterestRate / (24 * 60)); // 1-minute tick equivalent

    if (currentLtvPct >= 95) {
      // 🚨 AUTOMATED MARGIN LIQUIDATION TRIGGERED
      const liquidationFeeUsd = currentCollateralUsd * 0.05; // 5% liquidation penalty
      const netProceedsUsd = currentCollateralUsd - liquidationFeeUsd;
      const surplusUsd = Math.max(0, netProceedsUsd - loan.repayAmount);

      if (surplusUsd > 0) {
        recordTransaction(S, 'revenue_crypto', surplusUsd, `Margin Liquidation Surplus: Loan #${loan.id}`);
      }

      pushNote(S, `🚨 MARGIN LIQUIDATION: Collateral for Loan #${loan.id} liquidated at 95% LTV threshold!`, {
        title: 'COLLATERAL LIQUIDATED',
        type: 'finance',
        priority: 1,
        body: `Loan ID: #${loan.id}\nAsset: ${mkt.symbol}\nCollateral Liquidated: ${loan.collateralQty.toFixed(4)} ${mkt.symbol} ($${Math.round(currentCollateralUsd).toLocaleString()})\nRepaid Debt: $${Math.round(loan.repayAmount).toLocaleString()}\nPenalty Fee: $${Math.round(liquidationFeeUsd).toLocaleString()}\nSurplus Credited: $${Math.round(surplusUsd).toLocaleString()}`
      });
      toast(`🚨 Loan #${loan.id} Liquidated! Collateral seized due to 95% LTV breach.`, 'err');
    } else {
      if (currentLtvPct >= 85) {
        // Warning notification (margin call)
        pushNote(S, `⚠️ MARGIN CALL WARNING: Loan #${loan.id} LTV reached ${loan.ltvPct.toFixed(1)}%. Deposit additional collateral or repay to avoid liquidation at 95%.`, {
          title: 'MARGIN CALL WARNING',
          type: 'finance',
          priority: 2,
          body: `Loan ID: #${loan.id}\nCurrent LTV: ${loan.ltvPct.toFixed(1)}%\nLiquidation Threshold: 95.0%`
        });
      }
      remainingLoans.push(loan);
    }
  }

  S.cryptoLoans = remainingLoans;
}
