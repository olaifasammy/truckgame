import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTradeSlippage, getCryptoMarketData, getCurrentMarketRegime } from './crypto';
import { processCryptoLoansTick } from './loans';

describe('Crypto Slippage & Market Regimes', () => {
  it('calculates order book slippage and price impact for large trades', () => {
    const smallBuy = calculateTradeSlippage('btc', 1000, 'buy');
    const largeBuy = calculateTradeSlippage('btc', 5000000, 'buy');

    assert.ok(largeBuy.slippagePct > smallBuy.slippagePct);
    assert.ok(largeBuy.effectivePrice > smallBuy.effectivePrice);
    assert.equal(smallBuy.exchangeFeeUsd, 1); // 0.12% of 1000 = ~1.2
  });

  it('retrieves active macro market regimes and headlines', () => {
    const regimeInfo = getCurrentMarketRegime();
    assert.ok(regimeInfo.headline.length > 0);
    assert.ok(regimeInfo.biasMultiplier > 0);
    assert.ok(regimeInfo.volatilityScale > 0);
  });

  it('triggers margin warning and auto-liquidation when LTV exceeds 95%', () => {
    const btcPrice = getCryptoMarketData('btc').price;
    const collateralQty = 0.05;
    const collateralValue = collateralQty * btcPrice;
    const repayAmount = Math.round(collateralValue * 1.15); // 115% LTV (> 95% liquidation threshold)
    const mockState: any = {
      money: 10000,
      notes: [],
      cryptoLoans: [
        {
          id: 'LN-TEST-1',
          assetId: 'btc',
          collateralQty,
          collateralValueAtIssue: collateralValue,
          borrowedCash: repayAmount,
          repayAmount,
          ltvPct: 115,
          dailyInterestRate: 1,
          createdAt: Date.now()
        }
      ]
    };

    processCryptoLoansTick(mockState);

    // Loan should be liquidated and removed from array
    assert.equal(mockState.cryptoLoans.length, 0);
    assert.ok(mockState.notes.some((n: any) => n.title === 'COLLATERAL LIQUIDATED'));
  });
});
