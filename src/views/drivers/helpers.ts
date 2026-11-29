import { DriverManagement, REGIONAL_TRANSFER_FEE } from '../../domain/drivers/management';

export const hireFee = (d: any) => (d && d.skill ? DriverManagement.calculateHireFee(d) : 1500);
export const transferFee = REGIONAL_TRANSFER_FEE;
export const skillUpgradeCost = (skill: number) => DriverManagement.calculateSkillUpgradeCost(skill || 1);

if (typeof window !== 'undefined') {
  (window as any).hireFee = hireFee;
  (window as any).transferFee = transferFee;
  (window as any).skillUpgradeCost = skillUpgradeCost;
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

/**
 * Scores how closely a driver matches a user's search query.
 * Returns 0 if no reasonable match; higher scores = closer / more likely match.
 */
export function scoreDriverMatch(
  driver: { name?: string; region?: string; trait?: string },
  rawQuery: string
): number {
  const q = (rawQuery || '').toLowerCase().trim();
  if (!q) return 1;

  const name = (driver.name || '').toLowerCase();
  const region = (driver.region || '').toLowerCase();
  const trait = (driver.trait || '').toLowerCase();

  if (name === q) return 120;
  if (name.startsWith(q)) return 105;

  const words = name.split(/\s+/).filter(Boolean);
  if (words.some(w => w.startsWith(q))) return 95;
  if (name.includes(q)) return 80;
  if (region.includes(q) || trait.includes(q)) return 65;

  const compactQ = q.replace(/\s+/g, '');
  const compactName = name.replace(/\s+/g, '');
  if (compactQ.length >= 2 && isSubsequence(compactQ, compactName)) return 55;

  // Typo tolerance against individual name words or full query
  if (compactQ.length >= 3) {
    const maxAllowed = compactQ.length >= 6 ? 2 : 1;
    let bestWordScore = 0;
    for (const w of words) {
      const dist = editDistance(compactQ, w);
      if (dist <= maxAllowed) {
        bestWordScore = Math.max(bestWordScore, 50 - dist * 12);
      }
      // Also check prefix slice for partial typos like "okaf" vs "okfor"
      if (w.length >= compactQ.length) {
        const prefixDist = editDistance(compactQ, w.slice(0, compactQ.length));
        if (prefixDist <= 1) {
          bestWordScore = Math.max(bestWordScore, 42);
        }
      }
    }
    if (bestWordScore > 0) return bestWordScore;
  }

  return 0;
}
