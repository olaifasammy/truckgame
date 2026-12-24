import { refresh, set, hardResetAndReload } from '../core/store';
import { action, toast } from '../core/ui';
import { showConfirmModal } from '../core/confirm';
import { addCompanyXp } from '../domain/company/progression';
import { DispatchExecution } from '../domain/dispatch/execution';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { createTruck } from '../domain/trucks/trucks.physics';
import { REGIONAL_HUBS } from '../domain/logistics/network';
import { ensureHubFacilities } from '../domain/hubs/hub-facility';
import { ensureHubRoutes } from '../domain/hubs/routes';
import { replenish } from '../systems/jobs';
import { db } from '../db/db';

type DevTab = 'terminal' | 'cheats' | 'inspector' | 'save';

let activeDevTab: DevTab = 'terminal';
let stateSearchQuery = '';
let cliInputText = '';
let importBuffer = '';

interface LogEntry {
  ts: string;
  text: string;
  type: 'info' | 'success' | 'err' | 'cmd';
}

const logHistory: LogEntry[] = [
  { ts: new Date().toLocaleTimeString(), text: 'NexHaul Developer Console Initialized. Type "help" or click quick commands below.', type: 'info' }
];

function addLog(text: string, type: 'info' | 'success' | 'err' | 'cmd' = 'info') {
  logHistory.unshift({
    ts: new Date().toLocaleTimeString(),
    text,
    type
  });
  if (logHistory.length > 100) logHistory.pop();
}

function parseAndRunCommand(S: any, rawCmd: string) {
  const trimmed = rawCmd.trim();
  if (!trimmed) return;
  addLog(`> ${trimmed}`, 'cmd');

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg1 = parts[1];
  const arg2 = parts[2];
  const arg3 = parts[3];

  switch (cmd) {
    case 'help':
      addLog('Available Commands:', 'info');
      addLog('• cash <amount>  (e.g. cash 500000)', 'info');
      addLog('• bonds <amount> (e.g. bonds 100)', 'info');
      addLog('• xp <amount>    (e.g. xp 5000)', 'info');
      addLog('• rep <amount>   (e.g. rep 100)', 'info');
      addLog('• unlock hubs    (Unlocks all 25 regional hubs)', 'info');
      addLog('• unlock permits (Unlocks all company transport permits)', 'info');
      addLog('• spawn <modelId> [city] [trailer] (e.g. spawn tesla_semi NEW_YORK curtain)', 'info');
      addLog('• heal fleet     (Full refuel & 100% component repair)', 'info');
      addLog('• heal drivers   (Resets driver fatigue, HOS, stress)', 'info');
      addLog('• max drivers    (Upgrades all drivers to 5.0 skill + certs)', 'info');
      addLog('• complete jobs  (Instantly finishes active dispatches)', 'info');
      addLog('• replenish      (Refreshes freight contract market)', 'info');
      addLog('• scenario <empire|ev|crisis> (Load preset simulation)', 'info');
      addLog('• clear          (Clears output log)', 'info');
      break;

    case 'clear':
      logHistory.length = 0;
      addLog('Terminal output cleared.', 'info');
      break;

    case 'cash': {
      const amt = parseInt(arg1, 10);
      if (isNaN(amt)) {
        addLog('Usage: cash <amount> (e.g. cash 1000000)', 'err');
      } else {
        S.money = Math.max(0, Math.round((S.money || 0) + amt));
        addLog(`Cash updated by $${amt.toLocaleString()}. Total: $${Math.round(S.money).toLocaleString()}`, 'success');
      }
      break;
    }

    case 'bonds': {
      const amt = parseInt(arg1, 10);
      if (isNaN(amt)) {
        addLog('Usage: bonds <amount> (e.g. bonds 50)', 'err');
      } else {
        S.coins = Math.max(0, Math.round((S.coins || 0) + amt));
        addLog(`Fleet Bonds updated by ${amt}. Total: ${S.coins}`, 'success');
      }
      break;
    }

    case 'xp': {
      const amt = parseInt(arg1, 10);
      if (isNaN(amt) || amt <= 0) {
        addLog('Usage: xp <amount> (e.g. xp 5000)', 'err');
      } else {
        addCompanyXp(S, amt);
        addLog(`Added ${amt.toLocaleString()} XP. Current Level: ${S.level || 1} (${(S.xp || 0).toLocaleString()} total XP)`, 'success');
      }
      break;
    }

    case 'rep': {
      const amt = parseInt(arg1, 10);
      if (isNaN(amt)) {
        addLog('Usage: rep <0-100> (e.g. rep 100)', 'err');
      } else {
        S.reputation = Math.min(100, Math.max(0, amt));
        addLog(`Reputation set to ${S.reputation}%`, 'success');
      }
      break;
    }

    case 'unlock': {
      const target = (arg1 || '').toLowerCase();
      if (target === 'hubs') {
        const hubIds = REGIONAL_HUBS.map(h => h.id);
        S.depots = Array.from(new Set([...(S.depots || []), ...hubIds]));
        ensureHubFacilities(S);
        ensureHubRoutes(S);
        addLog(`Unlocked all ${REGIONAL_HUBS.length} regional hubs & initialized facilities.`, 'success');
      } else if (target === 'permits' || target === 'licenses') {
        const permits = ['heavy_haul', 'hazmat', 'high_value', 'intermodal', 'overweight', 'refrigerated'];
        S.licenses = Array.from(new Set([...(S.licenses || []), ...permits]));
        addLog(`Unlocked all company permits: ${permits.join(', ')}.`, 'success');
      } else {
        addLog('Usage: unlock hubs  OR  unlock permits', 'err');
      }
      break;
    }

    case 'spawn': {
      if (!arg1) {
        addLog('Usage: spawn <modelId> [city] [trailer] (e.g. spawn scania_s730 ROTTERDAM box)', 'err');
        return;
      }
      const model = TRUCK_MODELS[arg1];
      if (!model) {
        const avail = Object.keys(TRUCK_MODELS).slice(0, 8).join(', ');
        addLog(`Unknown truck model "${arg1}". Available models include: ${avail}...`, 'err');
        return;
      }
      const newId = S.nextId || (S.fleet ? S.fleet.length + 1 : 1);
      S.nextId = newId + 1;
      const city = (arg2 || S.hqCity || 'LAGOS').toUpperCase();
      const trailer = arg3 || null;
      const truck = createTruck(newId, model.id, `${model.brand} ${model.name} (Dev #${newId})`, city, trailer as any);
      if (!Array.isArray(S.fleet)) S.fleet = [];
      S.fleet.push(truck);
      addLog(`Spawned ${truck.name} in ${city} (ID #${newId}). Total Fleet: ${S.fleet.length}`, 'success');
      break;
    }

    case 'heal': {
      const target = (arg1 || '').toLowerCase();
      if (target === 'fleet' || target === 'trucks') {
        (S.fleet || []).forEach((t: any) => {
          const model = TRUCK_MODELS[t.modelId];
          const tankSize = model?.tankSize || 800;
          const oilCap = model?.oilCapacity || 40;
          if (!t.fluids) t.fluids = {};
          t.fluids.fuel = tankSize;
          t.fluids.oil = oilCap;
          t.fluids.coolant = 100;
          t.fluids.adBlue = 100;
          t.fluids.transmissionOil = 100;
          if (t.components) {
            Object.keys(t.components).forEach(k => {
              if (t.components[k]) t.components[k].health = 100;
            });
          }
          if (typeof t.condition === 'number') t.condition = 100;
          if (t.status === 'broken' || t.status === 'maintenance') t.status = 'idle';
        });
        addLog(`Healed and refueled entire fleet (${(S.fleet || []).length} trucks).`, 'success');
      } else if (target === 'drivers') {
        (S.drivers || []).forEach((drv: any) => {
          drv.fatigue = 0;
          drv.hosHours = 0;
          drv.stress = 0;
          drv.morale = 100;
        });
        addLog(`Reset fatigue, HOS hours, and stress for all ${(S.drivers || []).length} drivers.`, 'success');
      } else {
        addLog('Usage: heal fleet  OR  heal drivers', 'err');
      }
      break;
    }

    case 'max': {
      if ((arg1 || '').toLowerCase() === 'drivers') {
        (S.drivers || []).forEach((drv: any) => {
          drv.skill = 5.0;
          drv.certifications = ['HazMat', 'Heavy Haul', 'High-Value Fragile', 'Tanker', 'Double Road Train'];
          drv.morale = 100;
        });
        addLog(`Upgraded all ${(S.drivers || []).length} drivers to 5.0 Rating + All Certifications.`, 'success');
      } else {
        addLog('Usage: max drivers', 'err');
      }
      break;
    }

    case 'complete': {
      const now = Date.now();
      const count = (S.active || []).length;
      (S.active || []).forEach((a: any) => {
        a.stage = 'done';
        a.end = now - 1000;
      });
      DispatchExecution.completeJobs(S, now);
      addLog(`Completed all ${count} active dispatches. Earnings recorded.`, 'success');
      break;
    }

    case 'replenish': {
      replenish(S);
      addLog(`Freight contract market replenished. Available jobs: ${(S.jobs || []).length}`, 'success');
      break;
    }

    case 'scenario': {
      const sc = (arg1 || '').toLowerCase();
      if (sc === 'empire') {
        S.money = 10000000;
        S.coins = 500;
        addCompanyXp(S, 100000);
        S.reputation = 100;
        S.licenses = ['heavy_haul', 'hazmat', 'high_value', 'intermodal', 'overweight', 'refrigerated'];
        S.depots = REGIONAL_HUBS.map(h => h.id);
        ensureHubFacilities(S);
        ensureHubRoutes(S);
        addLog('Loaded "Global Logistics Empire" Scenario ($10M cash, 500 bonds, max XP, all hubs & permits).', 'success');
      } else if (sc === 'ev') {
        const evModels = ['tesla_semi', 'volvo_fm_electric', 'merc_eactros_600', 'man_etgx'];
        evModels.forEach((mId, i) => {
          const newId = (S.nextId || 1) + i;
          const trk = createTruck(newId, mId, `EV Unit #${newId}`, i % 2 === 0 ? 'ROTTERDAM' : 'NEW_YORK', 'box');
          if (!S.fleet) S.fleet = [];
          S.fleet.push(trk);
        });
        S.nextId = (S.nextId || 1) + evModels.length;
        addLog(`Spawned ${evModels.length} Electric Megawatt Tractors across Rotterdam & New York.`, 'success');
      } else if (sc === 'crisis') {
        (S.fleet || []).slice(0, 3).forEach((t: any) => {
          t.condition = 25;
          if (t.components?.engine) t.components.engine.health = 30;
          t.status = 'broken';
        });
        (S.drivers || []).slice(0, 3).forEach((d: any) => {
          d.fatigue = 95;
          d.morale = 20;
        });
        addLog('Loaded "Fleet Crisis" Scenario (Damaged trucks & extreme driver fatigue applied for testing).', 'err');
      } else {
        addLog('Usage: scenario empire  OR  scenario ev  OR  scenario crisis', 'err');
      }
      break;
    }

    default:
      addLog(`Unknown command "${cmd}". Type "help" for a list of dev commands.`, 'err');
      break;
  }
}

// Register UI Action Handlers
action('dev-set-tab', d => {
  const tab = (d as any).tab as DevTab;
  if (tab) activeDevTab = tab;
  refresh();
});

action('dev-cli-input', d => {
  cliInputText = (d as any).value || '';
});

action('dev-cli-run', () => {
  if (!cliInputText.trim()) return;
  const cmd = cliInputText;
  cliInputText = '';
  set(S => {
    parseAndRunCommand(S, cmd);
  });
});

action('dev-cli-chip', d => {
  const cmd = (d as any).cmd;
  if (!cmd) return;
  set(S => {
    parseAndRunCommand(S, cmd);
  });
});

action('dev-state-search', d => {
  stateSearchQuery = (d as any).value || '';
  refresh();
});

action('dev-add-cash', d => {
  const amount = Number((d as any).amount || 0);
  if (!Number.isFinite(amount) || amount === 0) return;
  set(S => {
    parseAndRunCommand(S, `cash ${amount}`);
  });
});

action('dev-add-coins', d => {
  const amount = Number((d as any).amount || 0);
  if (!Number.isFinite(amount) || amount === 0) return;
  set(S => {
    parseAndRunCommand(S, `bonds ${amount}`);
  });
});

action('dev-add-xp', d => {
  const amount = Number((d as any).amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) return;
  set(S => {
    parseAndRunCommand(S, `xp ${amount}`);
  });
});

action('dev-copy-json', async () => {
  try {
    const S = (window as any).__getStore?.();
    if (!S) return toast('Store unavailable', 'err');
    await navigator.clipboard.writeText(JSON.stringify(S, null, 2));
    toast('State JSON copied to clipboard', 'success');
  } catch {
    toast('Clipboard copy failed', 'err');
  }
});

action('dev-export-save', () => {
  try {
    const S = (window as any).__getStore?.();
    if (!S) return toast('Store unavailable', 'err');
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexhaul-save-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Exported save JSON', 'success');
  } catch {
    toast('Failed to export save', 'err');
  }
});

action('dev-import-buffer', d => {
  importBuffer = (d as any).value ?? '';
});

action('dev-import-save', () => {
  if (!importBuffer.trim()) {
    return toast('Paste a valid save JSON first', 'err');
  }
  try {
    const parsed = JSON.parse(importBuffer);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return toast('Invalid save format: expected JSON object', 'err');
    }
    if (!Array.isArray(parsed.fleet) || typeof parsed.money !== 'number') {
      return toast('Invalid save: missing fleet or money fields', 'err');
    }
    set(S => {
      Object.keys(S).forEach(k => delete S[k]);
      Object.assign(S, parsed);
    });
    importBuffer = '';
    toast('Save state imported successfully', 'success');
  } catch (e: any) {
    toast(`JSON parse error: ${e?.message || 'invalid JSON'}`, 'err');
  }
});

action('dev-clear-sw-cache', async () => {
  try {
    let clearedCaches = 0;
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      clearedCaches = keys.length;
    }
    let unregistered = 0;
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
      unregistered = regs.length;
    }
    toast(`Cleared ${clearedCaches} cache(s) & ${unregistered} service worker(s)`, 'success');
  } catch {
    toast('Failed to clear service worker caches', 'err');
  }
});

action('dev-hard-reset', () => {
  showConfirmModal({
    title: 'Erase All Local Save Data?',
    message: 'This clears IndexedDB + localStorage and reloads the app.',
    confirmLabel: 'Erase & Reload',
    danger: true,
    onConfirm: () => {
      void hardResetAndReload();
    }
  });
});

export default {
  id: 'devtools',
  icon: 'settings',
  label: 'DevTools',
  hidden: true,
  render: (S: any) => {
    const rawJson = JSON.stringify(S);
    const saveKb = (new Blob([rawJson]).size / 1024).toFixed(1);

    // Build filtered JSON for state inspector
    let displayObj: any = S;
    if (stateSearchQuery.trim()) {
      const q = stateSearchQuery.trim().toLowerCase();
      displayObj = {};
      Object.keys(S).forEach(k => {
        if (k.toLowerCase().includes(q) || JSON.stringify(S[k]).toLowerCase().includes(q)) {
          displayObj[k] = S[k];
        }
      });
    }

    const filteredJson = JSON.stringify(displayObj, null, 2)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    return `
      <div style="padding:14px 14px 88px; display:flex; flex-direction:column; gap:12px; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        
        <!-- Header Console Banner -->
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; background:var(--bg); border:1px solid var(--line); border-radius:12px; padding:12px 14px;">
          <div style="display:flex; align-items:center; gap:12px;">
            <button type="button" class="btn alt" style="padding:6px 12px; font-size:10px; font-weight:800;" data-act="tab" data-id="company">← HQ</button>
            <div>
              <div style="font-size:13px; font-weight:900; color:var(--gold); letter-spacing:0.8px; font-family:var(--font-mono); display:flex; align-items:center; gap:6px;">
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#22c55e; box-shadow:0 0 8px #22c55e;"></span>
                DEVELOPER CONSOLE &amp; DIAGNOSTICS
              </div>
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">REAL-TIME SIMULATION ENGINE CONTROLLER</div>
            </div>
          </div>
          <span style="font-size:10px; font-family:var(--font-mono); color:var(--blu); background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.3); padding:4px 8px; border-radius:6px; font-weight:700;">
            ${saveKb} KB
          </span>
        </div>

        <!-- Telemetry Snapshot Cards -->
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); font-weight:700;">CASH BALANCE</div>
            <div style="font-size:12px; font-weight:900; color:#22c55e; font-family:var(--font-mono); margin-top:2px;">$${Math.round(S.money || 0).toLocaleString()}</div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); font-weight:700;">BONDS / XP</div>
            <div style="font-size:12px; font-weight:900; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">${S.coins || 0} / ${(S.xp || 0).toLocaleString()}</div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); font-weight:700;">FLEET / DISPATCH</div>
            <div style="font-size:12px; font-weight:900; color:var(--blu); font-family:var(--font-mono); margin-top:2px;">${(S.fleet || []).length} / ${(S.active || []).length}</div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); font-weight:700;">HUBS / DRIVERS</div>
            <div style="font-size:12px; font-weight:900; color:var(--tx); font-family:var(--font-mono); margin-top:2px;">${(S.depots || []).length} / ${(S.drivers || []).length}</div>
          </div>
        </div>

        <!-- Developer Sub-Tabs -->
        <div style="display:flex; border-bottom:1px solid var(--line); gap:4px; margin-top:4px;">
          <button type="button" class="btn ${activeDevTab === 'terminal' ? '' : 'alt'}" style="font-size:10px; font-weight:800; padding:8px 14px; font-family:var(--font-mono);" data-act="dev-set-tab" data-tab="terminal">
            >_ CLI Terminal
          </button>
          <button type="button" class="btn ${activeDevTab === 'cheats' ? '' : 'alt'}" style="font-size:10px; font-weight:800; padding:8px 14px; font-family:var(--font-mono);" data-act="dev-set-tab" data-tab="cheats">
            ⚡ Quick Cheats
          </button>
          <button type="button" class="btn ${activeDevTab === 'inspector' ? '' : 'alt'}" style="font-size:10px; font-weight:800; padding:8px 14px; font-family:var(--font-mono);" data-act="dev-set-tab" data-tab="inspector">
            🔍 State Inspector
          </button>
          <button type="button" class="btn ${activeDevTab === 'save' ? '' : 'alt'}" style="font-size:10px; font-weight:800; padding:8px 14px; font-family:var(--font-mono);" data-act="dev-set-tab" data-tab="save">
            💾 Save &amp; PWA
          </button>
        </div>

        <!-- TAB 1: CLI TERMINAL -->
        ${activeDevTab === 'terminal' ? `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <!-- Command Input Field -->
            <form style="display:flex; gap:6px;" onsubmit="event.preventDefault();">
              <input
                type="text"
                placeholder="Enter command (e.g. 'cash 500000', 'unlock hubs', 'spawn tesla_semi ROTTERDAM curtain')..."
                value="${cliInputText.replace(/"/g, '&quot;')}"
                data-act="dev-cli-input"
                style="flex:1; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; font-size:11px; font-family:var(--font-mono); color:var(--blu); outline:none;"
              />
              <button type="button" class="btn" style="padding:0 16px; font-size:11px; font-family:var(--font-mono); font-weight:800;" data-act="dev-cli-run">EXECUTE</button>
            </form>

            <!-- Quick Command Shortcut Chips -->
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <span style="font-size:10.5px; font-family:var(--font-mono); color:var(--mu); align-self:center;">QUICK RUN:</span>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="cash 1000000">+$1M Cash</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="bonds 100">+100 Bonds</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="unlock hubs">Unlock All Hubs</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="unlock permits">Unlock All Permits</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="heal fleet">Heal Fleet</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="complete jobs">Finish All Dispatches</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="scenario empire">Scenario: Empire</button>
              <button type="button" class="btn alt" style="padding:3px 8px; font-size:10.5px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="clear">Clear Output</button>
            </div>

            <!-- Terminal Output Log -->
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px; height:280px; overflow-y:auto; display:flex; flex-direction:column-reverse; gap:6px; font-family:var(--font-mono); font-size:10px;">
              ${logHistory.map(entry => {
                const color =
                  entry.type === 'cmd' ? 'var(--blu)' :
                  entry.type === 'success' ? '#22c55e' :
                  entry.type === 'err' ? '#ef4444' : '#cbd5e1';
                return `
                  <div style="display:flex; gap:8px; line-height:1.4;">
                    <span style="color:var(--mu); font-size:10.5px; shrink:0;">[${entry.ts}]</span>
                    <span style="color:${color}; word-break:break-word;">${entry.text.replace(/</g, '&lt;')}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- TAB 2: QUICK CHEATS & PRESETS -->
        ${activeDevTab === 'cheats' ? `
          <div style="display:flex; flex-direction:column; gap:12px;">
            <!-- Economy & Progression -->
            <div class="card" style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
              <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); margin-bottom:10px; letter-spacing:0.5px;">ECONOMY &amp; REPUTATION</div>
              <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="cash 100000">+$100,000 Cash</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="cash 1000000">+$1,000,000 Cash</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="bonds 50">+50 Fleet Bonds</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="bonds 500">+500 Fleet Bonds</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="xp 2000">+2,000 XP</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="rep 100">Set Max Reputation (100)</button>
              </div>
            </div>

            <!-- Fleet, Drivers & World -->
            <div class="card" style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
              <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); margin-bottom:10px; letter-spacing:0.5px;">FLEET, DRIVERS &amp; HUBS</div>
              <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="heal fleet">Heal &amp; Refuel All Trucks</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="heal drivers">Reset Drivers Fatigue &amp; Stress</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="max drivers">Upgrade All Drivers to 5.0 Rating</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="unlock hubs">Unlock All 25 Regional Hubs</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="unlock permits">Unlock All Transport Permits</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="replenish">Replenish Freight Contracts</button>
                <button type="button" class="btn" style="grid-column:1 / -1; font-size:10px; padding:10px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="complete jobs">Complete All Active Dispatches (${(S.active || []).length})</button>
              </div>
            </div>

            <!-- Preset Scenarios -->
            <div class="card" style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
              <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); margin-bottom:10px; letter-spacing:0.5px;">PRESET SCENARIOS</div>
              <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="scenario empire">👑 Logistics Empire</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-cli-chip" data-cmd="scenario ev">⚡ EV Megawatt Fleet</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono); border-color:rgba(239,68,68,0.4); color:#ef4444;" data-act="dev-cli-chip" data-cmd="scenario crisis">⚠️ Fleet Crisis Test</button>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- TAB 3: SEARCHABLE STATE INSPECTOR -->
        ${activeDevTab === 'inspector' ? `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; gap:8px;">
              <input
                type="text"
                placeholder="Filter state keys or values (e.g. 'fleet', 'depots', 'crypto', 'insurance')..."
                value="${stateSearchQuery.replace(/"/g, '&quot;')}"
                data-act="dev-state-search"
                style="flex:1; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 12px; font-size:11px; font-family:var(--font-mono); color:var(--tx); outline:none;"
              />
              <button type="button" class="btn alt" style="font-size:10px; padding:0 12px; font-family:var(--font-mono);" data-act="dev-copy-json">Copy JSON</button>
            </div>
            <pre style="margin:0; max-height:420px; overflow:auto; background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px; font-size:10px; color:var(--mu); font-family:var(--font-mono); white-space:pre-wrap; word-break:break-word;">${filteredJson}</pre>
          </div>
        ` : ''}

        <!-- TAB 4: SAVE DATA & PWA -->
        ${activeDevTab === 'save' ? `
          <div class="card" style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:10px;">
            <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); letter-spacing:0.5px;">SAVE DATA &amp; PWA STORAGE</div>
            <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
              <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-export-save">Export Save (.json)</button>
              <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-clear-sw-cache">Clear SW &amp; PWA Cache</button>
            </div>

            <div style="margin-top:4px; display:flex; flex-direction:column; gap:6px;">
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">IMPORT SAVE STATE JSON</div>
              <textarea
                rows="4"
                placeholder="Paste exported save JSON here..."
                data-act="dev-import-buffer"
                style="width:100%; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:8px; padding:8px; font-size:10px; font-family:var(--font-mono); box-sizing:border-box; outline:none; resize:vertical;"
              >${importBuffer.replace(/</g, '&lt;')}</textarea>
              <div style="display:flex; gap:8px; margin-top:2px;">
                <button type="button" class="btn alt" style="flex:1; font-size:10px; padding:9px; font-family:var(--font-mono);" data-act="dev-import-save">Import Save JSON</button>
                <button type="button" class="btn alt" style="font-size:10px; padding:9px; font-family:var(--font-mono); border-color:rgba(239,68,68,0.5); color:#ef4444;" data-act="dev-hard-reset">Hard Reset Save</button>
              </div>
            </div>
          </div>
        ` : ''}

      </div>
    `;
  }
};
