import { action, fmt, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { showCelebration } from '../core/feedback';

export interface DailyMissionDef {
  id: string;
  title: string;
  desc: string;
  target: number;
  rewardCash: number;
  rewardFlb: number;
  getProgress: (S: any) => number;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'm_deliver_2',
    title: 'Quick Turnaround',
    desc: 'Complete 2 deliveries',
    target: 2,
    rewardCash: 3500,
    rewardFlb: 0.25,
    getProgress: (S) => Math.max(0, Number(S?.loads) || 0)
  },
  {
    id: 'm_fleet_2',
    title: 'Growing Carrier',
    desc: 'Operate 2 trucks in fleet',
    target: 2,
    rewardCash: 5000,
    rewardFlb: 0.5,
    getProgress: (S) => (Array.isArray(S?.fleet) ? S.fleet.length : 0)
  },
  {
    id: 'm_deliver_5',
    title: 'Corridor Pro',
    desc: 'Complete 5 deliveries',
    target: 5,
    rewardCash: 9000,
    rewardFlb: 1.0,
    getProgress: (S) => Math.max(0, Number(S?.loads) || 0)
  }
];

function ensureClaimedMissions(S: any): string[] {
  if (!Array.isArray(S.claimedMissions)) S.claimedMissions = [];
  return S.claimedMissions;
}

action('claim-mission', (d) => {
  const id = (d as any).id;
  const mission = DAILY_MISSIONS.find((m) => m.id === id);
  if (!mission) return;

  set((S) => {
    const claimed = ensureClaimedMissions(S);
    if (claimed.includes(id)) return;
    if (mission.getProgress(S) < mission.target) {
      toast('Complete the goal before claiming!', 'info');
      return;
    }
    claimed.push(id);
    S.money = (S.money || 0) + mission.rewardCash;
    S.coins = Math.round(((S.coins || 0) + mission.rewardFlb) * 100) / 100;
    showCelebration({
      title: 'MISSION COMPLETE',
      subtitle: mission.title,
      amountLabel: `+$${mission.rewardCash.toLocaleString()}`,
      metaChips: [`+${mission.rewardFlb} FLB`],
      accent: 'gold'
    });
  });
  refresh();
});

action('toggle-missions-bar', () => {
  set((S) => {
    S.missionsCollapsed = !S.missionsCollapsed;
  });
  refresh();
});

export function renderDailyMissionsBanner(S: any): string {
  const claimed = Array.isArray(S?.claimedMissions) ? S.claimedMissions : [];
  const active = DAILY_MISSIONS.filter((m) => !claimed.includes(m.id));
  if (active.length === 0) return '';

  const claimableCount = active.filter((m) => m.getProgress(S) >= m.target).length;
  const next = active.sort((a, b) => {
    const aDone = a.getProgress(S) >= a.target ? 0 : 1;
    const bDone = b.getProgress(S) >= b.target ? 0 : 1;
    return aDone - bDone;
  })[0];
  const progress = Math.min(next.target, next.getProgress(S));
  const pct = Math.min(100, Math.round((progress / next.target) * 100));
  const ready = progress >= next.target;

  return `
    <div style="margin:6px 10px 4px;padding:9px 12px;border-radius:12px;background:rgba(15,23,42,0.92);border:1px solid ${ready ? 'rgba(255,215,0,0.65)' : 'rgba(56,189,248,0.28)'};display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 6px 18px rgba(0,0,0,0.35);">
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span style="font-size:10.5px;font-weight:900;letter-spacing:0.5px;text-transform:uppercase;color:${ready ? '#ffd700' : '#38bdf8'};">
            ${ready ? 'CLAIM REWARD' : 'ACTIVE GOAL'}
          </span>
          <span style="font-size:12px;font-weight:800;color:#f8fafc;">${next.title}</span>
          ${claimableCount > 1 ? `<span style="font-size:10px;font-weight:800;background:#ffd700;color:#0b1120;padding:1px 6px;border-radius:999px;">+${claimableCount - 1} more</span>` : ''}
        </div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">
          ${next.desc} · <b style="color:#10b981;">+${fmt(next.rewardCash)}</b> &amp; <b style="color:#ffd700;">+${next.rewardFlb} FLB</b> (${progress}/${next.target})
        </div>
        <div style="height:4px;background:#1e293b;border-radius:999px;overflow:hidden;margin-top:5px;">
          <div style="width:${pct}%;height:100%;background:${ready ? '#ffd700' : '#38bdf8'};transition:width 0.3s ease;"></div>
        </div>
      </div>
      ${ready ? `
        <button type="button" data-act="claim-mission" data-id="${next.id}" style="min-height:40px;padding:0 14px;border-radius:10px;border:none;background:#ffd700;color:#0b1120;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;">
          CLAIM
        </button>
      ` : `
        <div style="font-size:12px;font-weight:900;font-family:var(--font-mono);color:#94a3b8;white-space:nowrap;">${pct}%</div>
      `}
    </div>
  `;
}
