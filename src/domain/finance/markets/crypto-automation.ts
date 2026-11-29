import { getCryptoMarketData, resolveCryptoAsset } from './crypto';
import { getActiveEmergingCoins } from './crypto-watchlist';
import { recordTransaction } from '../../../core/ledger';
import { toast } from '../../../core/ui';
import { pushNote } from '../../../systems/notify';

export interface CryptoProtectionRule {
  stopLossUsd?: number;
  takeProfitUsd?: number;
}

export interface CryptoPriceAlert {
  id: number;
  assetId: string;
  targetPrice: number;
  direction: 'above' | 'below';
}

export const STAKABLE_CRYPTO_APYS: Record<string, number> = {
  usdc: 0.052,
  eth: 0.041,
  sol: 0.068,
  ada: 0.045,
  avax: 0.072,
  link: 0.050
};

export function setCryptoProtection(
  S: any,
  assetId: string,
  stopLossUsd?: number,
  takeProfitUsd?: number
): void {
  if (!S.cryptoProtections) S.cryptoProtections = {};
  if (!stopLossUsd && !takeProfitUsd) {
    delete S.cryptoProtections[assetId];
    return;
  }
  S.cryptoProtections[assetId] = {
    stopLossUsd: stopLossUsd && stopLossUsd > 0 ? stopLossUsd : undefined,
    takeProfitUsd: takeProfitUsd && takeProfitUsd > 0 ? takeProfitUsd : undefined
  };
}

export function evaluateCryptoProtections(S: any): number {
  if (!S || !S.cryptoProtections || !S.cryptoHoldings) return 0;
  let triggered = 0;

  for (const [assetId, rule] of Object.entries<CryptoProtectionRule>(S.cryptoProtections)) {
    const qty = S.cryptoHoldings[assetId] || 0;
    if (qty <= 0) {
      delete S.cryptoProtections[assetId];
      continue;
    }
    const mkt = getCryptoMarketData(assetId);
    if (!mkt) continue;

    const hitSL = rule.stopLossUsd && mkt.sellPrice <= rule.stopLossUsd;
    const hitTP = rule.takeProfitUsd && mkt.sellPrice >= rule.takeProfitUsd;

    if (hitSL || hitTP) {
      const proceeds = Math.round(qty * mkt.sellPrice);
      S.money += proceeds;
      S.cryptoHoldings[assetId] = 0;
      delete S.cryptoProtections[assetId];

      const label = hitTP ? '🎯 Take-Profit Triggered' : '🛡️ Stop-Loss Triggered';
      recordTransaction(S, 'crypto_trade', proceeds, `${label}: Sold ${qty.toFixed(4)} ${mkt.symbol} @ $${mkt.sellPrice.toFixed(2)}`);
      pushNote(S, `${label}: Liquidated ${mkt.symbol} for $${proceeds.toLocaleString()}`, { title: 'CRYPTO GUARD', type: 'finance' });
      toast(`${label}: Sold ${mkt.symbol} (+$${proceeds.toLocaleString()})`, hitTP ? 'ok' : 'info');
      triggered++;
    }
  }
  return triggered;
}

export function stakeCryptoAsset(S: any, assetId: string, qty: number): boolean {
  if (!STAKABLE_CRYPTO_APYS[assetId] || qty <= 0) return false;
  if (!S.cryptoHoldings) S.cryptoHoldings = {};
  if (!S.cryptoStaked) S.cryptoStaked = {};

  const avail = S.cryptoHoldings[assetId] || 0;
  if (avail < qty) {
    toast(`Insufficient ${assetId.toUpperCase()} balance to stake.`, 'err');
    return false;
  }
  S.cryptoHoldings[assetId] = Math.max(0, avail - qty);
  S.cryptoStaked[assetId] = (S.cryptoStaked[assetId] || 0) + qty;
  toast(`Staked ${qty.toFixed(4)} ${assetId.toUpperCase()} at ${(STAKABLE_CRYPTO_APYS[assetId] * 100).toFixed(1)}% APY!`, 'ok');
  return true;
}

export function unstakeCryptoAsset(S: any, assetId: string, qty: number): boolean {
  if (!S.cryptoStaked) S.cryptoStaked = {};
  if (!S.cryptoHoldings) S.cryptoHoldings = {};
  const staked = S.cryptoStaked[assetId] || 0;
  if (staked <= 0 || qty <= 0) return false;

  const move = Math.min(staked, qty);
  S.cryptoStaked[assetId] = Math.max(0, staked - move);
  S.cryptoHoldings[assetId] = (S.cryptoHoldings[assetId] || 0) + move;
  toast(`Unstaked ${move.toFixed(4)} ${assetId.toUpperCase()} back to spot wallet.`, 'info');
  return true;
}

export function tickCryptoStakingYield(S: any, nowMs: number = Date.now()): number {
  if (!S || !S.cryptoStaked) return 0;
  if (!S.lastCryptoYieldTickMs) {
    S.lastCryptoYieldTickMs = nowMs;
    return 0;
  }
  const elapsedMs = Math.max(0, Math.min(24 * 3600 * 1000, nowMs - S.lastCryptoYieldTickMs));
  if (elapsedMs < 15000) return 0;
  S.lastCryptoYieldTickMs = nowMs;

  const yearFrac = elapsedMs / (365 * 24 * 3600 * 1000);
  let totalUsdYield = 0;

  for (const [assetId, stakedQty] of Object.entries<number>(S.cryptoStaked)) {
    const apy = STAKABLE_CRYPTO_APYS[assetId];
    if (!apy || !stakedQty || stakedQty <= 0) continue;
    const rewardQty = stakedQty * apy * yearFrac;
    if (rewardQty > 0) {
      S.cryptoStaked[assetId] = stakedQty + rewardQty;
      const mkt = getCryptoMarketData(assetId);
      totalUsdYield += rewardQty * (mkt?.sellPrice || 1);
    }
  }
  if (totalUsdYield > 0) {
    S.cryptoStakingYieldEarnedUsd = (S.cryptoStakingYieldEarnedUsd || 0) + totalUsdYield;
  }
  return totalUsdYield;
}

export function addCryptoPriceAlert(
  S: any,
  assetId: string,
  targetPrice: number,
  direction: 'above' | 'below'
): boolean {
  if (!targetPrice || targetPrice <= 0) return false;
  if (!Array.isArray(S.cryptoAlerts)) S.cryptoAlerts = [];
  if (S.cryptoAlerts.length >= 12) {
    toast('Max 12 active price alerts. Remove one first.', 'err');
    return false;
  }
  S.cryptoAlerts.push({
    id: (S.nextId || Date.now()) + Math.floor(Math.random() * 1000),
    assetId,
    targetPrice,
    direction
  });
  const asset = resolveCryptoAsset(assetId);
  toast(`Alert set: ${asset?.symbol || assetId.toUpperCase()} ${direction} $${targetPrice}`, 'ok');
  return true;
}

export function removeCryptoPriceAlert(S: any, alertId: number): void {
  if (!Array.isArray(S.cryptoAlerts)) return;
  S.cryptoAlerts = S.cryptoAlerts.filter((a: CryptoPriceAlert) => a.id !== alertId);
}

export function evaluateCryptoAlertsAndLaunches(S: any, nowMs: number = Date.now()): void {
  if (!S) return;

  // 1. Price Alerts
  if (Array.isArray(S.cryptoAlerts) && S.cryptoAlerts.length > 0) {
    const remaining: CryptoPriceAlert[] = [];
    for (const alert of S.cryptoAlerts as CryptoPriceAlert[]) {
      const mkt = getCryptoMarketData(alert.assetId);
      if (!mkt) {
        remaining.push(alert);
        continue;
      }
      const hit =
        (alert.direction === 'above' && mkt.price >= alert.targetPrice) ||
        (alert.direction === 'below' && mkt.price <= alert.targetPrice);
      if (hit) {
        pushNote(
          S,
          `🔔 Price Alert: ${mkt.symbol} crossed ${alert.direction} $${alert.targetPrice} (Now $${mkt.price.toFixed(2)})`,
          { title: 'CRYPTO ALERT', type: 'finance' }
        );
        toast(`🔔 ${mkt.symbol} hit $${mkt.price.toFixed(2)}!`, 'ok');
      } else {
        remaining.push(alert);
      }
    }
    S.cryptoAlerts = remaining;
  }

  // 2. 8-Hour Emerging Coin Launch Notification
  const LAUNCH_WINDOW_MS = 8 * 60 * 60 * 1000;
  const currentSlot = Math.floor(nowMs / LAUNCH_WINDOW_MS);
  if (typeof S.lastNotifiedLaunchSlot !== 'number') {
    S.lastNotifiedLaunchSlot = currentSlot;
  } else if (currentSlot > S.lastNotifiedLaunchSlot) {
    S.lastNotifiedLaunchSlot = currentSlot;
    const active = getActiveEmergingCoins(nowMs);
    const newest = active[active.length - 1];
    if (newest) {
      pushNote(
        S,
        `🚀 New Token Live: ${newest.name} (${newest.symbol}) just launched on Spot Market at ~$${newest.launchPrice.toFixed(2)}!`,
        { title: 'NEW LISTING', type: 'finance' }
      );
      toast(`🚀 ${newest.symbol} just launched on Spot Market!`, 'ok');
    }
  }
}

export function applyWhaleMarketImpact(
  S: any,
  assetId: string,
  usdAmount: number,
  side: 'buy' | 'sell',
  nowMs: number = Date.now()
): void {
  if (!S || assetId === 'usdc' || usdAmount < 25000) return;
  if (!S.cryptoImpactBias) S.cryptoImpactBias = {};

  const existing = S.cryptoImpactBias[assetId] || { logOffset: 0, lastUpdatedMs: nowMs };
  const elapsedHours = Math.max(0, (nowMs - existing.lastUpdatedMs) / (3600 * 1000));
  const decayed = existing.logOffset * Math.exp(-elapsedHours / 4);

  // Up to ±12% persistent market impact per whale trade, capped at ±35%
  const magnitude = Math.min(0.12, (usdAmount / 250000) * 0.045);
  const nextOffset = Math.max(-0.35, Math.min(0.35, decayed + (side === 'buy' ? magnitude : -magnitude)));
  S.cryptoImpactBias[assetId] = { logOffset: nextOffset, lastUpdatedMs: nowMs };
}

export function getWhaleImpactMultiplier(S: any, assetId: string, nowMs: number = Date.now()): number {
  const entry = S?.cryptoImpactBias?.[assetId];
  if (!entry || !entry.logOffset) return 1;
  const elapsedHours = Math.max(0, (nowMs - entry.lastUpdatedMs) / (3600 * 1000));
  const decayed = entry.logOffset * Math.exp(-elapsedHours / 4);
  return Math.exp(decayed);
}

export function tickCryptoAutomation(S: any, nowMs: number = Date.now()): void {
  evaluateCryptoProtections(S);
  tickCryptoStakingYield(S, nowMs);
  evaluateCryptoAlertsAndLaunches(S, nowMs);
}
