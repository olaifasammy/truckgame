import { GameState } from '../../types/state';
import { RegionalHub } from '../../domain/logistics/network';
import { getHubRegisteredDrivers, getHubDriverRosterSummary } from '../../domain/hubs/hub-drivers';
import { getTruckCode } from '../../domain/trucks/registration';
import { DRIVER_CERTIFICATIONS } from '../../domain/drivers/certifications';
import { skillUpgradeCost } from '../drivers/helpers';
import { expandedDriverId, recordModalDriverId, transferModalDriverId } from '../drivers/actions';
import { renderDriverRecordModal } from '../drivers/recordModal';
import { renderTransferModal } from '../drivers/transferModal';
import { getTrailerIcon, TRAILERS } from '../../domain/trucks/trucks.data';

function renderCompactHubDriverCard(d: any, truck: any, S: GameState, isExpanded: boolean): string {
  const code = getTruckCode(truck);
  const truckName = truck.name || `Unit #${truck.id}`;
  const status = truck.status || 'idle';
  const statusMeta =
    status === 'busy'
      ? { label: 'ON ROAD', color: 'var(--blu)', bg: 'rgba(56,189,248,0.12)' }
      : status === 'repair'
      ? { label: 'IN REPAIR', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' }
      : { label: 'STANDBY', color: 'var(--grn)', bg: 'rgba(16,185,129,0.12)' };

  const skill = Math.max(1, Math.min(5, Number(d.skill || 1)));
  const stars = '★'.repeat(skill) + '☆'.repeat(5 - skill);
  const morale = Math.round(d.morale ?? 90);
  const fatigue = Math.round(d.fatigue ?? 0);
  const salary = Number(d.salary ?? 200);
  const certs: string[] = d.certifications || [];
  const certLabels = certs
    .map(id => DRIVER_CERTIFICATIONS.find(c => c.id === id)?.name || id)
    .join(', ');
  const trailerInfo = truck.trailer ? TRAILERS[truck.trailer as keyof typeof TRAILERS] : null;
  const upgradeFee = skillUpgradeCost(skill);
  const isResting = Boolean(d.hosRestUntil && d.hosRestUntil > Date.now());

  return `
    <div style="background:var(--bg); border:1px solid ${isExpanded ? 'var(--gold)' : 'var(--line)'}; border-radius:8px; padding:10px 12px;">
      <!-- Row 1: Driver Name + Status + DMV Plate -->
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;" data-act="toggle-driver-expand" data-id="${d.id}">
        <div style="display:flex; align-items:center; gap:6px; min-width:0; flex-wrap:wrap;">
          <span style="font-size:13px; font-weight:900; color:var(--tx);">${d.name}</span>
          <span style="font-size:10.5px; font-weight:900; color:${statusMeta.color}; background:${statusMeta.bg}; border:1px solid ${statusMeta.color}40; padding:1px 6px; border-radius:4px; font-family:var(--font-mono);">
            ${statusMeta.label}
          </span>
          <span style="font-size:10.5px; color:var(--gold); font-family:var(--font-mono);">${stars}</span>
        </div>
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0; font-family:var(--font-mono);">
          <span style="font-size:10.5px; font-weight:800; color:var(--gold); background:rgba(13, 148, 136,0.1); border:1px solid rgba(13, 148, 136,0.3); padding:1px 6px; border-radius:4px;">
            ${code} · ${truck.regNo}
          </span>
          <span style="font-size:10.5px; color:var(--mu);">${isExpanded ? '▲' : '▼'}</span>
        </div>
      </div>

      <!-- Row 2: Compact Unit, Specs & Vitals Strip -->
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:6px; font-size:10.5px; font-family:var(--font-mono); color:var(--mu);">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--tx); font-weight:700;">🚚 ${truckName}</span>
          ${trailerInfo ? `<span>${getTrailerIcon(truck.trailer)} ${trailerInfo}</span>` : ''}
          <span>· 📍 ${truck.loc}</span>
          ${certLabels ? `<span style="color:var(--blu);">· ${certLabels}</span>` : ''}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span>Wage: <b style="color:var(--tx);">$${salary}</b></span>
          <span>Morale: <b style="color:${morale < 50 ? '#ef4444' : 'var(--grn)'};">${morale}%</b></span>
          <span>Fatigue: <b style="color:${fatigue >= 70 ? '#ef4444' : fatigue >= 45 ? 'var(--gold)' : 'var(--grn)'};">${fatigue}%</b></span>
        </div>
      </div>

      ${isExpanded ? `
        <div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--line); display:flex; gap:6px; flex-wrap:wrap; justify-content:space-between; align-items:center;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn gold" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="send-driver-rest" data-id="${d.id}" ${isResting ? 'disabled' : ''}>
              ${isResting ? '🛌 RESTING' : '🛌 REST'}
            </button>
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800; color:var(--gold); border-color:rgba(13, 148, 136,0.4);" data-act="train-driver-skill" data-id="${d.id}" ${skill >= 5 || S.money < upgradeFee ? 'disabled' : ''}>
              ${skill >= 5 ? '★ MAX SKILL' : `⬆ TRAIN ($${upgradeFee.toLocaleString()})`}
            </button>
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="award-driver-bonus" data-id="${d.id}" ${S.money < 500 ? 'disabled' : ''}>
              🎁 BONUS ($500)
            </button>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="open-driver-record" data-id="${d.id}">
              📋 RECORD
            </button>
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="open-transfer-modal" data-id="${d.id}">
              🔄 TRANSFER
            </button>
            <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800; color:#ef4444; border-color:rgba(239,68,68,0.3);" data-act="fire-driver" data-id="${d.id}">
              FIRE
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderHubDriversView(S: GameState, selectedHub: RegionalHub): string {
  const entries = getHubRegisteredDrivers(S, selectedHub.city);
  const summary = getHubDriverRosterSummary(S, selectedHub.city);

  const recordDriver = recordModalDriverId
    ? (S.drivers || []).find((d: any) => d.id === recordModalDriverId)
    : null;
  const transferDriver = transferModalDriverId
    ? (S.drivers || []).find((d: any) => d.id === transferModalDriverId)
    : null;

  return `
    <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:12px; margin-bottom:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px; border-bottom:1px solid var(--line); padding-bottom:8px;">
        <div>
          <div style="font-size:10.5px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase; font-family:var(--font-mono);">
            HUB DRIVER COMMAND · DMV-REGISTERED UNITS
          </div>
          <h3 style="margin:2px 0 0; font-size:14px; font-weight:900; color:var(--tx);">
            ${selectedHub.city} Hub Driver Roster (${summary.count})
          </h3>
        </div>
        <button class="btn alt" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="set-garage-hub-view" data-view="fleet">
          ← BACK TO HUB FLEET
        </button>
      </div>

      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-bottom:10px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; text-align:center;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">ROSTERED</div>
          <div style="font-size:12px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">${summary.count}</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; text-align:center;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">ON ROAD</div>
          <div style="font-size:12px; font-weight:900; color:var(--blu); font-family:var(--font-mono);">${summary.activeOnRoadCount}</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; text-align:center;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">AVG FATIGUE</div>
          <div style="font-size:12px; font-weight:900; color:${summary.avgFatigue >= 70 ? '#ef4444' : 'var(--grn)'}; font-family:var(--font-mono);">${summary.avgFatigue}%</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; text-align:center;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase;">PAYROLL/D</div>
          <div style="font-size:12px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">$${summary.dailyPayroll.toLocaleString()}</div>
        </div>
      </div>

      ${entries.length === 0 ? `
        <div style="padding:22px 16px; text-align:center; background:var(--bg); border:1px dashed var(--line); border-radius:8px; color:var(--mu); font-family:var(--font-mono); font-size:10px; line-height:1.5;">
          No drivers assigned to DMV-registered trucks at <b>${selectedHub.city}</b>.<br/>
          <span style="font-size:10.5px; color:var(--mu);">
            Register a tractor to ${selectedHub.city} in Government → DMV and assign a driver to manage them here.
          </span>
        </div>
      ` : `
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${entries.map(({ driver, truck }) => renderCompactHubDriverCard(driver, truck, S, expandedDriverId === driver.id)).join('')}
        </div>
      `}
    </div>

    ${recordDriver ? renderDriverRecordModal(recordDriver, S) : ''}
    ${transferDriver ? renderTransferModal(transferDriver) : ''}
  `;
}
