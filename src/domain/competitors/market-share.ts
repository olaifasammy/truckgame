import { GameState } from '../../types/state';

export interface RegionalMarketShare {
  region: string;
  playerSharePct: number; // 0 to 100%
  topRivalName: string;
  topRivalSharePct: number;
  marketRivalryLevel: 'Low' | 'Moderate' | 'High' | 'Dominant Competitor Buyout Attempt';
}

const RIVALS_BY_REGION: Record<string, string[]> = {
  Europe: ['Vanguard Trans-European Spedition', 'Kuehne & Nordic Freight Line', 'Dachser Global Express'],
  America: ['Apex Continental Logistics', 'Swift Trans-American Lines', 'JB Hunt Overland Systems'],
  Africa: ['Pan-African Freight Lines', 'Sahara Transit Express', 'Nile Corridor Transport'],
  Asia: ['Silk Road Intermodal Freight', 'Dragon Express Logistics', 'Tokyo Trans-Asia Freight']
};

export const MarketShareEngine = {
  getRegionalMarketShare(S: GameState, region: string): RegionalMarketShare {
    const fleet = S.fleet || [];
    const depots = S.depots || [];

    // Count player assets in region
    const playerRegionalTrucks = fleet.filter((t: any) => (t.locRegion || 'Europe') === region).length;
    const totalCompanyHubs = depots.length;

    // Base market capacity per region = ~120 active units
    const rawShare = Math.min(85, Math.round((playerRegionalTrucks * 3.5 + totalCompanyHubs * 6.0)));
    const playerSharePct = Math.max(3, rawShare);

    const rivals = RIVALS_BY_REGION[region] || RIVALS_BY_REGION.Europe;
    const topRivalName = rivals[Math.floor((S.simTime || 0) / 86400000) % rivals.length];
    const topRivalSharePct = Math.max(12, Math.round(100 - playerSharePct - 18));

    let marketRivalryLevel: RegionalMarketShare['marketRivalryLevel'] = 'Low';
    if (playerSharePct > 50) marketRivalryLevel = 'Dominant Competitor Buyout Attempt';
    else if (playerSharePct > 30) marketRivalryLevel = 'High';
    else if (playerSharePct > 15) marketRivalryLevel = 'Moderate';

    return {
      region,
      playerSharePct,
      topRivalName,
      topRivalSharePct,
      marketRivalryLevel
    };
  },

  processCompetitorRivalryTick(S: GameState): { buyoutOfferMessage?: string } {
    const shareEU = this.getRegionalMarketShare(S, 'Europe');
    const shareNA = this.getRegionalMarketShare(S, 'America');

    // Trigger buyout offer if player commands > 50% market share in Europe/America
    if ((shareEU.playerSharePct > 50 || shareNA.playerSharePct > 50) && S.money > 150000 && (S.depots || []).length >= 3) {
      const topRival = shareEU.playerSharePct > 50 ? shareEU.topRivalName : shareNA.topRivalName;
      const offerPrice = Math.round((S.money * 0.25) + 180000);
      return {
        buyoutOfferMessage: `🏆 Strategic Monopoly Notice: ${topRival} has submitted a $${offerPrice.toLocaleString()} acquisition offer for your secondary regional hub due to your ${Math.max(shareEU.playerSharePct, shareNA.playerSharePct)}% market share dominance!`
      };
    }

    return {};
  }
};
