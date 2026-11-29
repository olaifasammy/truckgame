import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  setCryptoProtection,
  evaluateCryptoProtections,
  stakeCryptoAsset,
  unstakeCryptoAsset,
  tickCryptoStakingYield,
  addCryptoPriceAlert,
  evaluateCryptoAlertsAndLaunches,
  applyWhaleMarketImpact,
  getWhaleImpactMultiplier
} from './crypto-automation';
import { getCryptoMarketData } from './crypto';
import { getCryptoMarketNewsWire } from './crypto-news';

describe('Crypto Automation & Market Features', () => {
  it('triggers Take-Profit and Stop-Loss protections automatically', () => {
    const mkt = getCryptoMarketData('sol')!;
    const S: any = {
      money: 1000,
      cryptoHoldings: { sol: 10 },
      cryptoProtections: {},
      ledger: []
    };

    // Set takeProfit below current sellPrice so it triggers immediately
    setCryptoProtection(S, 'sol', undefined, mkt.sellPrice * 0.5);
    const count = evaluateCryptoProtections(S);
    assert.equal(count, 1);
    assert.equal(S.cryptoHoldings.sol, 0);
    assert.ok(S.money > 1000);
    assert.equal(S.cryptoProtections.sol, undefined);
  });

  it('stakes, accrues APY yield, and unstakes assets cleanly', () => {
    const S: any = {
      cryptoHoldings: { usdc: 10000 },
      cryptoStaked: {},
      lastCryptoYieldTickMs: 1000
    };

    assert.equal(stakeCryptoAsset(S, 'usdc', 5000), true);
    assert.equal(S.cryptoHoldings.usdc, 5000);
    assert.equal(S.cryptoStaked.usdc, 5000);

    // Advance 24 hours -> should accrue ~5.2% / 365 of 5000 (~0.71 USDC)
    const earned = tickCryptoStakingYield(S, 1000 + 24 * 3600 * 1000);
    assert.ok(earned > 0.5);
    assert.ok(S.cryptoStaked.usdc > 5000);

    assert.equal(unstakeCryptoAsset(S, 'usdc', S.cryptoStaked.usdc), true);
    assert.equal(S.cryptoStaked.usdc, 0);
    assert.ok(S.cryptoHoldings.usdc > 10000);
  });

  it('evaluates price alerts and applies whale market impact', () => {
    const mkt = getCryptoMarketData('eth')!;
    const S: any = {
      nextId: 10,
      cryptoAlerts: [],
      notes: []
    };

    assert.equal(addCryptoPriceAlert(S, 'eth', mkt.price * 0.5, 'above'), true);
    assert.equal(S.cryptoAlerts.length, 1);
    evaluateCryptoAlertsAndLaunches(S);
    assert.equal(S.cryptoAlerts.length, 0); // Triggered and cleared

    const now = Date.now();
    applyWhaleMarketImpact(S, 'eth', 250000, 'buy', now);
    const mult = getWhaleImpactMultiplier(S, 'eth', now);
    assert.ok(mult > 1.01);

    const news = getCryptoMarketNewsWire(S, now);
    assert.ok(news.length >= 2);
  });
});
