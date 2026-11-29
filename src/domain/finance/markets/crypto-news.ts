import { getCryptoMarketData, getCurrentMarketRegime, getAllTradableCryptoAssets } from './crypto';
import { getCoinsToWatch } from './crypto-watchlist';

export interface CryptoNewsItem {
  tag: string;
  headline: string;
  tone: 'bull' | 'bear' | 'info' | 'warn';
}

export function getCryptoMarketNewsWire(S?: any, nowMs: number = Date.now()): CryptoNewsItem[] {
  const regime = getCurrentMarketRegime();
  const assets = getAllTradableCryptoAssets(S).filter(a => a.id !== 'usdc');
  const snapshots = assets
    .map(a => getCryptoMarketData(a.id, '15m'))
    .filter((m): m is NonNullable<typeof m> => !!m);

  const sortedByChange = [...snapshots].sort((a, b) => b.change24h - a.change24h);
  const topGainer = sortedByChange[0];
  const topLoser = sortedByChange[sortedByChange.length - 1];
  const highestVol = [...snapshots].sort((a, b) => (b.dynamicVolatilityPct || 0) - (a.dynamicVolatilityPct || 0))[0];
  const nextLaunch = getCoinsToWatch(nowMs)[0];

  const items: CryptoNewsItem[] = [
    {
      tag: 'MACRO',
      headline: `${regime.label}: Global crypto liquidity shifting with ${(regime.volatilityScale * 100).toFixed(0)}% regime volatility.`,
      tone: regime.biasMultiplier >= 1 ? 'bull' : 'bear'
    }
  ];

  if (topGainer) {
    items.push({
      tag: 'MOVER',
      headline: `${topGainer.symbol} leads market at ${topGainer.change24h >= 0 ? '+' : ''}${topGainer.change24h.toFixed(1)}% (${topGainer.catalyst}) — now $${topGainer.price.toFixed(topGainer.price < 10 ? 2 : 0)}.`,
      tone: topGainer.change24h >= 0 ? 'bull' : 'warn'
    });
  }

  if (highestVol && (highestVol.dynamicVolatilityPct || 0) >= 65) {
    items.push({
      tag: 'VOLATILITY',
      headline: `Whale & leverage squeeze pushes ${highestVol.symbol} implied volatility to ${highestVol.dynamicVolatilityPct}%.`,
      tone: 'warn'
    });
  }

  if (topLoser && topLoser.change24h < -3) {
    items.push({
      tag: 'PULLBACK',
      headline: `${topLoser.symbol} cools ${topLoser.change24h.toFixed(1)}% as short-term traders take profits.`,
      tone: 'bear'
    });
  }

  if (nextLaunch) {
    items.push({
      tag: 'LISTING',
      headline: `Upcoming Launch: ${nextLaunch.name} (${nextLaunch.symbol}) goes live in T-${nextLaunch.countdownText} (~$${nextLaunch.launchPrice.toFixed(2)}).`,
      tone: 'info'
    });
  }

  return items;
}
