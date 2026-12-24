export interface RankPromotionTemplateData {
  newTitle: string;
  promoBondsEarned: number;
}

export function getRankPromotionMessage(data: RankPromotionTemplateData) {
  const title = `EXECUTIVE RANK PROMOTION: ${data.newTitle.toUpperCase()}`;
  const msg = `Promoted to ${data.newTitle.toUpperCase()}! Awarded +${data.promoBondsEarned} NexBonds and expanded corporate authority.`;
  const body = [
    `CORPORATE PROGRESSION & CLEARANCE UPDATE`,
    `New Carrier Rank: ${data.newTitle.toUpperCase()}`,
    `Promotion Grant: +${data.promoBondsEarned} NexBonds`,
    ``,
    `UNLOCKED CAPABILITIES`,
    `- Higher-tier credit facilities and expanded hub operating limits`,
    `- Priority access to VIP global freight contracts and Town Hall reverse auctions`,
    `- Increased corporate prestige on the Global Leaderboard`,
    ``,
    `Executive Board of Directors · NexHaul Enterprise`,
  ].join('\n');
  return { title, msg, body };
}
