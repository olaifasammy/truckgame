import { fmt } from '../../core/ui';

export interface CentralOpsLogOptions {
  /** Render full-height console board filling its parent container (e.g. Dashboard view). */
  fillHeight?: boolean;
  /** Max scroll height for embedded mode (e.g. HQ view). */
  maxHeight?: string;
  /** Optional action name for a close button in the board header. */
  closeAction?: string;
}

/**
 * Shared HQ Central Operations & Dispatch Telemetry Log board (`S.logs`).
 * Reused identically on the HQ page and as a toggleable full board on the Dashboard.
 */
export function renderCentralOpsLog(S: any, opts: CentralOpsLogOptions = {}): string {
  const logs: any[] = Array.isArray(S?.logs) ? S.logs : [];
  const fill = Boolean(opts.fillHeight);
  const maxHeight = opts.maxHeight || '240px';

  const outerStyle = fill
    ? 'display:flex; flex-direction:column; height:100%; min-height:0;'
    : '';
  const consoleStyle = fill
    ? 'background:var(--s1); border:1px solid var(--line); border-radius:10px; overflow:hidden; box-shadow:var(--shadow-md); font-family:var(--font-mono); display:flex; flex-direction:column; flex:1; min-height:0;'
    : 'background:var(--s1); border:1px solid var(--line); border-radius:10px; overflow:hidden; box-shadow:var(--shadow-md); font-family:var(--font-mono);';
  const feedStyle = fill
    ? 'padding:10px 12px; flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:5px; font-size:10.5px; line-height:1.5;'
    : `padding:10px 12px; max-height:${maxHeight}; overflow-y:auto; display:flex; flex-direction:column; gap:5px; font-size:10px; line-height:1.5;`;

  return `
    <div style="${outerStyle}">
      <div class="sec" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-shrink:0;">
        <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">OPERATIONS &amp; DISPATCH LOG</span>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="mu-tx" style="font-size:9px; font-family:var(--font-mono);">${logs.length} ENTRIES REGISTERED</span>
          ${opts.closeAction ? `
            <button
              type="button"
              data-act="${opts.closeAction}"
              aria-label="Close Central Log"
              title="Back to Map"
              style="width:28px; height:28px; border-radius:8px; background:rgba(15,23,42,0.92); border:1px solid var(--line); color:var(--tx); font-size:13px; font-weight:800; cursor:pointer; display:grid; place-items:center; padding:0;"
            >&times;</button>
          ` : ''}
        </div>
      </div>

      <div style="${consoleStyle}">
        <!-- Console Title Bar -->
        <div style="background:var(--s2); border-bottom:1px solid var(--line); padding:8px 12px; display:flex; justify-content:space-between; align-items:center; flex-shrink:0;">
          <div style="display:flex; align-items:center; gap:6px; min-width:0;">
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#ef4444; opacity:0.85; flex-shrink:0;"></span>
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#f59e0b; opacity:0.85; flex-shrink:0;"></span>
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#10b981; opacity:0.85; flex-shrink:0;"></span>
            <span style="font-size:9px; font-weight:800; color:var(--tx); margin-left:6px; letter-spacing:0.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">CENTRAL OPS LOG · LIVE TELEMETRY</span>
          </div>
          <div style="display:flex; align-items:center; gap:5px; font-size:9px; flex-shrink:0;">
            <span style="display:inline-block; width:5px; height:5px; border-radius:50%; background:var(--grn); box-shadow:0 0 5px var(--grn);"></span>
            <span style="color:var(--grn); font-weight:800;">SYNCED</span>
          </div>
        </div>

        <!-- Console Feed Window (Using S.logs for full history) -->
        <div style="${feedStyle}">
          ${logs.length > 0 ? logs.map((n: any, idx: number) => {
            const text = n.msg || n.title || '';
            const type = n.type || 'ops';
            const logNum = String(logs.length - idx).padStart(3, '0');

            let color = 'var(--grn)';
            if (type === 'finance') color = 'var(--gold)';
            if (type === 'compliance' || type === 'alert') color = '#ef4444';
            if (type === 'tender') color = 'var(--blu)';

            return `
              <div style="display:flex; align-items:flex-start; gap:8px; padding:2px 4px;">
                <span style="color:var(--mu); font-size:8px; width:30px; flex-shrink:0;">[${logNum}]</span>
                <span style="color:${color}; opacity:0.8; flex-shrink:0;">&gt;</span>
                <span style="color:var(--tx); flex:1; word-break:break-word; opacity:0.9;">
                  <span style="color:var(--mu); font-size:8px;">${fmt.time(n.at)}</span> ${text}
                </span>
              </div>
            `;
          }).join('') : `
            <div style="color:var(--mu); padding:12px; text-align:center; font-size:10px;">
              &gt; NO LOG DATA RECORDED. LISTENING FOR CARRIER SIGNALS...
            </div>
          `}
          <div style="display:flex; align-items:center; gap:6px; padding:2px 6px; color:var(--mu); font-size:9px; margin-top:2px;">
            <span style="color:var(--grn);">&gt;</span>
            <span style="color:var(--mu);">carrier-dispatch-bus connected</span>
            <span style="display:inline-block; width:5px; height:10px; background:var(--grn); opacity:0.8;"></span>
          </div>
        </div>
      </div>
    </div>
  `;
}
