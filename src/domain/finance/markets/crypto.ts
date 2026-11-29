import { pushNote } from '../../../systems/notify';
import { toast } from '../../../core/ui';
import { recordTransaction } from '../../../core/ledger';
import {
  getActiveEmergingCoins,
  findEmergingCoinById
} from './crypto-watchlist';
import { getWhaleImpactMultiplier } from './crypto-automation';

let activeCryptoStoreRef: any = null;
export function setActiveCryptoStoreRef(S: any): void {
  activeCryptoStoreRef = S;
}

export interface CryptoAsset {
  id: string;
  symbol: string;
  name: string;
  icon: string;
  basePrice: number;
  volatility: number;
  color: string;
  isEmerging?: boolean;
  narrative?: string;
  hypeTier?: string;
}

export type Timeframe = '15m' | '1h' | '4h' | '1d';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CryptoLimitOrder {
  id: string;
  assetId: string;
  type: 'buy' | 'sell';
  targetPrice: number;
  usdAmount: number;
  tokenQty: number;
  createdAt: number;
}

export type MarketRegimeType = 'bull_rally' | 'bear_trend' | 'high_volatility_chop' | 'flash_crash' | 'halving_hype';

export interface MarketRegimeInfo {
  regime: MarketRegimeType;
  headline: string;
  biasMultiplier: number;
  volatilityScale: number;
}

export const ASSET_LIQUIDITY_POOLS: Record<string, number> = {
  btc: 50000000,
  eth: 45000000,
  usdc: 100000000,
  sol: 20000000,
  xrp: 18000000,
  flb: 8000000,
  doge: 12000000,
  ada: 15000000,
  avax: 14000000,
  link: 16000000
};

export function getCurrentMarketRegime(): MarketRegimeInfo {
  // 6-hour cycle for global crypto market regimes
  const regimeBlock = Math.floor(Date.now() / (1000 * 60 * 60 * 6)) % 5;
  switch (regimeBlock) {
    case 0:
      return {
        regime: 'bull_rally',
        headline: '🚀 Institutional Inflows & Liquidity Surge Driving Sector Rally',
        biasMultiplier: 1.15,
        volatilityScale: 1.2
      };
    case 1:
      return {
        regime: 'bear_trend',
        headline: '📉 Macro Regulatory Headwinds & Liquidation Pressure Testing Support',
        biasMultiplier: 0.88,
        volatilityScale: 1.1
      };
    case 2:
      return {
        regime: 'high_volatility_chop',
        headline: '⚡ High Volatility Derivatives Expiry Causing Whipsaw Sweeps',
        biasMultiplier: 1.05,
        volatilityScale: 2.2
      };
    case 3:
      return {
        regime: 'flash_crash',
        headline: '⚠️ Cascading Leveraged De-risking Triggering Short-Term Flash Dip',
        biasMultiplier: 0.75,
        volatilityScale: 3.5
      };
    case 4:
    default:
      return {
        regime: 'halving_hype',
        headline: '💎 Supply Halving & Treasury Accumulation Propelling Parabolic Surge',
        biasMultiplier: 1.25,
        volatilityScale: 1.8
      };
  }
}

export const CRYPTO_ASSETS: CryptoAsset[] = [
  { id: 'flb', symbol: 'FLB', name: 'Fleet Logistics Bond', icon: '🪙', basePrice: 25000, volatility: 0.48, color: '#f59e0b' },
  { id: 'btc', symbol: 'BTC', name: 'Bitcoin', icon: '₿', basePrice: 98500, volatility: 0.25, color: '#f59e0b' },
  { id: 'eth', symbol: 'ETH', name: 'Ethereum', icon: 'Ξ', basePrice: 2750, volatility: 0.25, color: '#6366f1' },
  { id: 'sol', symbol: 'SOL', name: 'Solana', icon: '◎', basePrice: 145, volatility: 0.45, color: '#14f195' },
  { id: 'xrp', symbol: 'XRP', name: 'Ripple', icon: '✕', basePrice: 2.45, volatility: 0.35, color: '#00aae4' },
  { id: 'doge', symbol: 'DOGE', name: 'Dogecoin', icon: 'Ð', basePrice: 0.38, volatility: 0.55, color: '#cb9800' },
  { id: 'ada', symbol: 'ADA', name: 'Cardano', icon: '₳', basePrice: 0.85, volatility: 0.30, color: '#0033ad' },
  { id: 'avax', symbol: 'AVAX', name: 'Avalanche', icon: '▲', basePrice: 38.50, volatility: 0.40, color: '#e84142' },
  { id: 'link', symbol: 'LINK', name: 'Chainlink', icon: '⬢', basePrice: 18.20, volatility: 0.32, color: '#375bd2' },
  { id: 'usdc', symbol: 'USDC', name: 'USD Coin', icon: '$', basePrice: 1.00, volatility: 0.001, color: '#2775ca' }
];

/** Fast, deterministic PRNG hash for seeded stochastic financial simulation */
function seededPRNG(seed: number): number {
  let t = (seed ^ (seed >>> 15)) * 0x85ebca6b;
  t = (t ^ (t >>> 13)) * 0xc2b2ae35;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

export function resolveCryptoAsset(assetId: string): CryptoAsset | null {
  const core = CRYPTO_ASSETS.find(a => a.id === assetId);
  if (core) return core;
  const emerging = findEmergingCoinById(assetId);
  if (emerging) {
    return {
      id: emerging.id,
      symbol: emerging.symbol,
      name: emerging.name,
      icon: emerging.icon,
      basePrice: emerging.launchPrice,
      volatility: emerging.baseVolatility,
      color: emerging.color,
      isEmerging: true,
      narrative: emerging.narrative,
      hypeTier: emerging.hypeTier
    };
  }
  return null;
}

export function getAllTradableCryptoAssets(S?: any): CryptoAsset[] {
  const activeEmerging = getActiveEmergingCoins().map(e => ({
    id: e.id,
    symbol: e.symbol,
    name: e.name,
    icon: e.icon,
    basePrice: e.launchPrice,
    volatility: e.baseVolatility,
    color: e.color,
    isEmerging: true,
    narrative: e.narrative,
    hypeTier: e.hypeTier
  }));

  const heldIds = S?.cryptoHoldings ? Object.keys(S.cryptoHoldings).filter(k => (S.cryptoHoldings[k] || 0) > 0) : [];
  const extraHeld: CryptoAsset[] = [];
  for (const id of heldIds) {
    if (!CRYPTO_ASSETS.some(c => c.id === id) && !activeEmerging.some(e => e.id === id)) {
      const resolved = resolveCryptoAsset(id);
      if (resolved) extraHeld.push(resolved);
    }
  }

  return [...CRYPTO_ASSETS, ...activeEmerging, ...extraHeld];
}

export function getCryptoMarketData(assetId: string, timeframe: Timeframe = '15m') {
  const asset = resolveCryptoAsset(assetId) || CRYPTO_ASSETS[0];
  const regime = getCurrentMarketRegime();
  const nowMs = Date.now();

  const intervalMinutes = timeframe === '15m' ? 15 : timeframe === '1h' ? 60 : timeframe === '4h' ? 240 : 1440;
  const timeBlock = Math.floor(nowMs / (1000 * 60 * intervalMinutes));
  const assetSeed = asset.id.split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0);

  // For stablecoins (e.g. USDC), enforce tight $1.00 peg with micro-fluctuations
  if (asset.id === 'usdc') {
    const usdcNoise = (seededPRNG(assetSeed + timeBlock) - 0.5) * 0.001;
    const usdcPrice = Math.max(0.998, Math.min(1.002, 1.00 + usdcNoise));
    const candles: Candle[] = [];
    const history: number[] = [];
    for (let i = 24; i >= 0; i--) {
      const s = timeBlock - i;
      const cPrice = 1.00 + (seededPRNG(assetSeed + s) - 0.5) * 0.0012;
      history.push(cPrice);
      candles.push({
        time: nowMs - i * intervalMinutes * 60 * 1000,
        open: cPrice,
        high: cPrice + 0.0005,
        low: cPrice - 0.0005,
        close: cPrice,
        volume: 1500000
      });
    }
    return {
      ...asset,
      timeframe,
      price: usdcPrice,
      change24h: 0.01,
      high24h: 1.001,
      low24h: 0.999,
      ath: 1.002,
      atl: 0.998,
      dynamicVolatilityPct: 0.1,
      catalyst: '🛡️ Pegged Stablecoin',
      history,
      candles,
      spread: 0.0002,
      buyPrice: usdcPrice * 1.0001,
      sellPrice: usdcPrice * 0.9999
    };
  }

  // 1. CONTINUOUS MULTI-EPOCH COMPOUNDING MACRO WALK
  // Prices evolve across 96 rolling 30-minute macro epochs with momentum & dynamic GARCH volatility.
  // A $1 coin can genuinely compound to $15, $25, $30, or $100+ during adoption supercycles, or crash in bear cycles.
  const MACRO_EPOCH_MS = 30 * 60 * 1000;
  const currentMacroEpoch = Math.floor(nowMs / MACRO_EPOCH_MS);
  const MACRO_LOOKBACK = 96;

  let macroLogPrice = Math.log(asset.basePrice);
  let momentum = 0;
  let dynamicVol = asset.volatility;
  let ath = asset.basePrice;
  let atl = asset.basePrice;

  for (let e = currentMacroEpoch - MACRO_LOOKBACK; e <= currentMacroEpoch; e++) {
    const rA = seededPRNG(assetSeed + e * 19 + 3);
    const rB = seededPRNG(assetSeed + e * 41 + 17);
    const rC = seededPRNG(assetSeed + e * 67 + 89);

    const isBreakout = rB > 0.91;
    const isSelloff = rB < 0.07;
    const cycleBias = Math.sin(e * 0.09 + (assetSeed % 17)) * 0.018;

    let shock = (rA - 0.485) * 0.14 * dynamicVol;
    if (isBreakout) shock += (0.08 + rC * 0.22) * (asset.isEmerging ? 1.45 : 1.0);
    if (isSelloff) shock -= (0.06 + rC * 0.16);

    const logRatioFromBase = macroLogPrice - Math.log(asset.basePrice);
    const softGravity = Math.abs(logRatioFromBase) > 4.2 ? -Math.sign(logRatioFromBase) * 0.025 : 0;

    momentum = momentum * 0.55 + (shock + cycleBias) * 0.45;
    const macroReturn = momentum + softGravity;
    macroLogPrice = Math.max(Math.log(0.01), Math.min(Math.log(250000), macroLogPrice + macroReturn));

    // Dynamic GARCH-like volatility clustering (volatility reacts to recent big moves, never static)
    const realizedAbsMove = Math.abs(macroReturn);
    dynamicVol = Math.max(0.15, Math.min(1.65, dynamicVol * 0.84 + realizedAbsMove * 3.8 + asset.volatility * 0.12));

    const p = Math.exp(macroLogPrice);
    if (p > ath) ath = p;
    if (p < atl) atl = p;
  }

  // 2. MICRO 24-CANDLE INTRADAY WALK ANCHORED TO CURRENT MACRO COMPOUNDED PRICE
  const history: number[] = [];
  const candles: Candle[] = [];

  const driftRate = (regime.biasMultiplier - 1.0) * 0.01 + momentum * 0.25;
  const volScale = dynamicVol * regime.volatilityScale * 0.032;

  let walkState = macroLogPrice;
  const historyWindow = 24;

  for (let i = historyWindow; i >= 0; i--) {
    const s = timeBlock - i;

    const r1 = seededPRNG(assetSeed + s * 7);
    const r2 = seededPRNG(assetSeed + s * 13 + 101);
    const r3 = seededPRNG(assetSeed + s * 17 + 503);

    const shock = (r1 - 0.5) * 2.0 + Math.sin(s * 0.17 + assetSeed) * 0.35;
    const fatTailEvent = r2 > 0.94 ? (r3 - 0.46) * 2.8 : 0;

    const stepReturn = driftRate + volScale * (shock + fatTailEvent);
    walkState += stepReturn;

    const close = Math.max(0.0001, Math.exp(walkState));
    const prevClose = history.length > 0 ? history[history.length - 1] : close * (1 - (r1 - 0.5) * 0.01);
    const open = prevClose;

    const maxVal = Math.max(open, close);
    const minVal = Math.min(open, close);
    const wickHigh = maxVal * (1 + (r2 * 0.016) * regime.volatilityScale);
    const wickLow = minVal * (1 - (r3 * 0.016) * regime.volatilityScale);
    const volume = Math.round((85000 + r1 * 525000) * Math.max(0.7, dynamicVol) * regime.volatilityScale);

    if (wickHigh > ath) ath = wickHigh;
    if (wickLow < atl) atl = wickLow;

    history.push(close);
    candles.push({
      time: nowMs - i * intervalMinutes * 60 * 1000,
      open,
      high: wickHigh,
      low: wickLow,
      close,
      volume
    });
  }

  // Real-time 4-second micro-tick
  const secBlock = Math.floor(nowMs / 4000);
  const secPRNG = seededPRNG(assetSeed + secBlock * 37);
  const secNoise = (secPRNG - 0.5) * 0.009 * Math.max(0.6, dynamicVol) * regime.volatilityScale;

  const baseLatestPrice = history[history.length - 1];
  const whaleMult = activeCryptoStoreRef ? getWhaleImpactMultiplier(activeCryptoStoreRef, asset.id, nowMs) : 1;
  const livePrice = Math.max(0.0001, baseLatestPrice * (1 + secNoise) * whaleMult);
  history[history.length - 1] = livePrice;
  if (livePrice > ath) ath = livePrice;
  if (livePrice < atl) atl = livePrice;

  if (candles.length > 0) {
    const lastCandle = candles[candles.length - 1];
    lastCandle.close = livePrice;
    lastCandle.high = Math.max(lastCandle.high, livePrice);
    lastCandle.low = Math.min(lastCandle.low, livePrice);
  }

  const price = livePrice;
  const startPrice = history[0];
  const change24h = ((price - startPrice) / startPrice) * 100;
  const high24h = Math.max(...history);
  const low24h = Math.min(...history);

  const dynamicVolatilityPct = Math.round(dynamicVol * regime.volatilityScale * 100);
  const catalyst =
    change24h >= 8 ? '🔥 Breakout Surge' :
    momentum > 0.02 ? '💎 Whale Accumulation' :
    dynamicVolatilityPct >= 85 ? '⚡ High-Vol Squeeze' :
    change24h <= -8 ? '⚠️ Capitulation Dip' :
    '🌊 Consolidation';

  const spread = 0.005;
  const buyPrice = price * (1 + spread / 2);
  const sellPrice = price * (1 - spread / 2);

  return {
    ...asset,
    timeframe,
    price,
    change24h,
    high24h,
    low24h,
    ath,
    atl,
    dynamicVolatilityPct,
    catalyst,
    history,
    candles,
    spread,
    buyPrice,
    sellPrice
  };
}

/**
 * Calculates realistic order execution slippage & market impact
 */
export function calculateTradeSlippage(assetId: string, amountUsd: number, type: 'buy' | 'sell') {
  const mkt = getCryptoMarketData(assetId);
  const basePool = ASSET_LIQUIDITY_POOLS[assetId] || 15000000;
  
  // Non-linear order depth impact calculation
  const impactRatio = amountUsd / basePool;
  const slippagePct = Math.min(0.08, Math.max(0.0005, impactRatio * 0.18));

  const basePrice = type === 'buy' ? mkt.buyPrice : mkt.sellPrice;
  const effectivePrice = type === 'buy' 
    ? basePrice * (1 + slippagePct)
    : basePrice * (1 - slippagePct);

  const exchangeFeeUsd = Math.round(amountUsd * 0.0012); // 0.12% maker/taker exchange fee
  const tokenQty = type === 'buy' ? (amountUsd - exchangeFeeUsd) / effectivePrice : amountUsd / effectivePrice;

  return {
    spotPrice: mkt.price,
    effectivePrice,
    slippagePct: Math.round(slippagePct * 10000) / 100,
    exchangeFeeUsd,
    tokenQty
  };
}

export interface OrderBookEntry {
  price: number;
  size: number;
  total: number;
}

export function getOrderBookDepth(assetId: string): { bids: OrderBookEntry[]; asks: OrderBookEntry[] } {
  const mkt = getCryptoMarketData(assetId);
  const currentPrice = mkt.price;
  
  const bids: OrderBookEntry[] = [];
  const asks: OrderBookEntry[] = [];

  let cumBidTotal = 0;
  for (let i = 1; i <= 6; i++) {
    const p = currentPrice * (1 - (i * 0.0035));
    const size = Math.max(0.1, (25000 / p) * (1 + Math.sin(i * 1.5) * 0.5));
    cumBidTotal += size * p;
    bids.push({ price: p, size, total: cumBidTotal });
  }

  let cumAskTotal = 0;
  for (let i = 1; i <= 6; i++) {
    const p = currentPrice * (1 + (i * 0.0035));
    const size = Math.max(0.1, (25000 / p) * (1 + Math.cos(i * 1.5) * 0.5));
    cumAskTotal += size * p;
    asks.push({ price: p, size, total: cumAskTotal });
  }

  return { bids, asks };
}

export function getTotalCryptoValue(S: any): number {
  let total = 0;
  for (const asset of getAllTradableCryptoAssets(S)) {
    const qty = asset.id === 'flb' 
      ? (S.coins || 0) + ((S.stakedBonds) || 0)
      : ((S.cryptoHoldings && S.cryptoHoldings[asset.id]) || 0) + ((S.cryptoStaked && S.cryptoStaked[asset.id]) || 0);
    if (qty > 0) {
      const data = getCryptoMarketData(asset.id);
      total += qty * (data?.sellPrice || asset.basePrice);
    }
  }
  return total;
}

/**
 * Limit Order Processing Engine
 * Evaluates pending orders against current market prices and executes triggered orders.
 */
export function processLimitOrders(S: any) {
  if (!S.cryptoLimitOrders || S.cryptoLimitOrders.length === 0) return;

  const remainingOrders: CryptoLimitOrder[] = [];

  for (const order of S.cryptoLimitOrders) {
    const mkt = getCryptoMarketData(order.assetId);
    let triggered = false;

    if (order.type === 'buy') {
      // Buy order triggers when market ask price is at or below target limit
      if (mkt.buyPrice <= order.targetPrice) {
        triggered = true;
        const actualTokens = order.tokenQty;
        if (order.assetId === 'flb') {
          S.coins = (S.coins || 0) + actualTokens;
        } else {
          if (!S.cryptoHoldings) S.cryptoHoldings = {};
          S.cryptoHoldings[order.assetId] = (S.cryptoHoldings[order.assetId] || 0) + actualTokens;
        }

        pushNote(S, `Limit BUY filled! Purchased ${actualTokens.toFixed(4)} ${mkt.symbol} @ $${mkt.buyPrice.toFixed(2)} ($${Math.round(order.usdAmount).toLocaleString()}).`, {
          title: 'LIMIT ORDER EXECUTED',
          type: 'finance',
          priority: 2,
          body: `Order ID: #${order.id}\nAction: LIMIT BUY\nAsset: ${mkt.symbol}\nLimit Target: $${order.targetPrice.toLocaleString()}\nExecution Price: $${mkt.buyPrice.toLocaleString()}\nFilled: ${actualTokens.toFixed(4)} ${mkt.symbol}`
        });
        toast(`Limit BUY Filled: +${actualTokens.toFixed(4)} ${mkt.symbol}!`, 'success');
      }
    } else if (order.type === 'sell') {
      // Sell order triggers when market bid price is at or above target limit
      if (mkt.sellPrice >= order.targetPrice) {
        triggered = true;
        const proceeds = order.usdAmount;
        recordTransaction(S, 'revenue_crypto', proceeds, `Limit SELL Order Executed: ${mkt.symbol}`);

        pushNote(S, `Limit SELL filled! Sold ${order.tokenQty.toFixed(4)} ${mkt.symbol} @ $${mkt.sellPrice.toFixed(2)} (+$${Math.round(proceeds).toLocaleString()}).`, {
          title: 'LIMIT ORDER EXECUTED',
          type: 'finance',
          priority: 2,
          body: `Order ID: #${order.id}\nAction: LIMIT SELL\nAsset: ${mkt.symbol}\nLimit Target: $${order.targetPrice.toLocaleString()}\nExecution Price: $${mkt.sellPrice.toLocaleString()}\nProceeds: $${Math.round(proceeds).toLocaleString()}`
        });
        toast(`Limit SELL Filled: +$${Math.round(proceeds).toLocaleString()} USD!`, 'success');
      }
    }

    if (!triggered) {
      remainingOrders.push(order);
    }
  }

  S.cryptoLimitOrders = remainingOrders;
}
