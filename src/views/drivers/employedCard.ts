import { set } from '../../core/store';
import { action } from '../../core/ui';
import { ic } from '../../core/icons';
import { TRAIT_REGISTRY } from '../../domain/drivers/drivers.names';
import { DRIVER_CERTIFICATIONS } from '../../domain/drivers/certifications';
import { skillUpgradeCost, transferFee } from './helpers';
import { resolveTruckRegion } from '../../data/world';
import { getTrailerIcon, TRAILERS } from '../../domain/trucks/trucks.data';
import { focusGarageTruck } from '../garage';

action('goto-garage-truck', d => {
  const id = +(d as any).id;
  set(S => {
    const truck = (S.fleet || []).find((t: any) => t.id === id);
    const region = truck ? resolveTruckRegion(truck) : undefined;
    focusGarageTruck(id, region);
    S.tab = 'garage';
  });
});

export function renderEmployedCard(d: any, S: any, isExpanded: boolean): string {
  const trait = TRAIT_REGISTRY[d.trait as keyof typeof TRAIT_REGISTRY];
  const assignedTruck = S.fleet?.find((t: any) => t.driverId === d.id || t.id === d.assignedTruckId);
  const truckName = assignedTruck ? (assignedTruck.name || `Unit #${assignedTruck.id}`) : 'UNASSIGNED';
  
  const regionStr = (d.region || 'Africa').toUpperCase();
  const stats = {
    tripsCompleted: d.stats?.tripsCompleted || 0,
    kmDriven: d.stats?.kmDriven || 0,
    earned: d.stats?.earned || 0
  };
  const morale = d.morale !== undefined ? d.morale : 90;
  const fatigue = d.fatigue !== undefined ? d.fatigue : 10;
  const salary = d.salary || 200;
  const certs: string[] = d.certifications || [];
  const upgradeFee = skillUpgradeCost(d.skill);

  const truckStatus = assignedTruck?.status || 'unassigned';
  const statusMeta =
    truckStatus === 'enroute'
      ? { label: 'ENROUTE', icon: ic('route'), color: '#22c55e', bg: 'rgba(34,197,94,0.14)', border: 'rgba(34,197,94,0.35)' }
      : truckStatus === 'repositioning'
      ? { label: 'DEADHEAD', icon: ic('route'), color: 'var(--blu)', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.35)' }
      : truckStatus === 'resting'
      ? { label: 'RESTING', icon: ic('clock'), color: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.35)' }
      : truckStatus === 'repair'
      ? { label: 'REPAIR', icon: ic('wrench'), color: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.35)' }
      : assignedTruck
      ? { label: 'STANDBY', icon: ic('pin'), color: 'var(--mu)', bg: 'rgba(148,163,184,0.10)', border: 'rgba(148,163,184,0.25)' }
      : { label: 'OFF DUTY', icon: ic('clock'), color: 'var(--mu)', bg: 'rgba(148,163,184,0.08)', border: 'rgba(148,163,184,0.2)' };

  const trailerKey = assignedTruck?.trailer;
  const trailerName = trailerKey
    ? (TRAILERS[trailerKey as keyof typeof TRAILERS]?.name || trailerKey).replace(/\s*Trailer$/i, '')
    : '';
  const trailerIconHtml = trailerKey ? getTrailerIcon(trailerKey) : '';

  return `
    <div class="card ${isExpanded ? 'open' : ''}" style="background:var(--s1); border:1px solid var(--line);">
      <div style="display:flex; justify-content:space-between; align-items:center; cursor:pointer;" data-act="toggle-driver-expand" data-id="${d.id}">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="position:relative; width:36px; height:36px; background:var(--bg); border:1px solid ${truckStatus === 'enroute' ? '#22c55e' : 'var(--gold)'}; border-radius:8px; display:flex; align-items:center; justify-content:center; color:${truckStatus === 'enroute' ? '#22c55e' : 'var(--gold)'}; font-size:16px;">
            ${ic('user')}
            <span title="${statusMeta.label}" style="position:absolute; -bottom:4px; -right:4px; width:16px; height:16px; border-radius:50%; background:var(--s1); border:1px solid ${statusMeta.border}; display:flex; align-items:center; justify-content:center; color:${statusMeta.color}; font-size:9px;">
              ${statusMeta.icon}
            </span>
          </div>
          <div>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <div style="font-weight:800; font-size:13px; color:var(--tx);">${d.name}</div>
              <span style="display:inline-flex; align-items:center; gap:3px; padding:1px 6px; border-radius:4px; font-size:8px; font-weight:900; letter-spacing:0.4px; color:${statusMeta.color}; background:${statusMeta.bg}; border:1px solid ${statusMeta.border};">
                <span style="display:inline-flex; align-items:center; font-size:9px;">${statusMeta.icon}</span>
                ${statusMeta.label}
              </span>
            </div>
            <div style="display:flex; align-items:center; gap:6px; margin-top:2px;">
              <div style="font-size:10px; color:var(--gold); font-weight:700;">${regionStr}</div>
              <div style="width:3px; height:3px; background:var(--mu); border-radius:50%;"></div>
              <div style="font-size:10px; color:var(--mu); font-weight:700;">Wage: $${salary}</div>
            </div>
            <div style="margin-top:4px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              ${assignedTruck ? `
                <div style="display:inline-flex; align-items:center; gap:4px; padding:2px 6px; background:rgba(13, 148, 136,0.08); border:1px solid rgba(13, 148, 136,0.2); border-radius:4px; cursor:pointer;" data-act="goto-garage-truck" data-id="${assignedTruck.id}">
                  <span style="font-size:10px; color:var(--gold);">${ic('truck')}</span>
                  <span style="font-size:9px; font-weight:800; color:var(--tx); text-transform:uppercase;">${truckName}</span>
                </div>
                ${trailerKey ? `
                  <div title="Hitched Trailer: ${trailerName}" style="display:inline-flex; align-items:center; gap:4px; padding:2px 6px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25); border-radius:4px;">
                    <span style="font-size:10px; color:var(--blu); display:inline-flex; align-items:center;">${trailerIconHtml}</span>
                    <span style="font-size:9px; font-weight:800; color:#bae6fd; text-transform:uppercase;">${trailerName}</span>
                  </div>
                ` : `
                  <span style="font-size:8px; font-weight:800; color:var(--mu); padding:2px 5px; border:1px dashed var(--line); border-radius:4px; text-transform:uppercase;">BOBTAIL</span>
                `}
              ` : `
                <span style="font-size:9px; font-weight:800; color:var(--mu); text-transform:uppercase;">[ NO TRUCK ASSIGNED ]</span>
              `}
            </div>
            <!-- Skill & Certifications Badges -->
            <div style="display:flex; align-items:center; gap:4px; margin-top:4px; flex-wrap:wrap;">
              <span style="font-size:9px; background:rgba(13, 148, 136,0.15); border:1px solid var(--gold); border-radius:3px; padding:1px 5px; color:var(--gold); font-weight:800; font-family:var(--font-mono);">
                SKILL ${'★'.repeat(d.skill)}${'☆'.repeat(5 - d.skill)}
              </span>
              ${certs.length > 0 ? certs.map(c => `
                <span style="font-size:8px; background:rgba(34,197,94,0.15); border:1px solid var(--grn); border-radius:3px; padding:1px 5px; color:var(--grn); font-weight:700;">
                  ${c}
                </span>
              `).join('') : `
                <span style="font-size:8px; color:var(--mu); font-family:var(--font-mono);">Standard CDL Only</span>
              `}
            </div>
          </div>
        </div>
        <div style="text-align:right; display:flex; align-items:center; gap:10px;">
          <div>
            <div style="font-size:10px; color:var(--grn); font-weight:700;">Morale: ${Math.round(morale)}%</div>
            <div style="font-size:10px; color:${fatigue > 75 ? '#ef4444' : 'var(--mu)'}; font-weight:700;">Fatigue: ${Math.round(fatigue)}%</div>
          </div>
          <div style="font-size:14px; color:var(--mu);">${isExpanded ? '▲' : '▼'}</div>
        </div>
      </div>

      ${isExpanded ? `
        <div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--line);">
          <!-- Professional Qualifications: Skill & Endorsements (Compacted) -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--line); padding-bottom:8px; margin-bottom:8px;">
              <div>
                <div style="font-size:11px; font-weight:800; color:var(--tx);">Commercial Skill Advancement</div>
                <div style="font-size:9px; color:var(--mu); font-weight:700;">Level ${d.skill} Professional Operator</div>
              </div>
              <div>
                ${d.skill >= 5 ? `
                  <span style="font-size:9px; font-weight:900; color:var(--gold); font-family:var(--font-mono); background:rgba(13, 148, 136,0.1); border:1px solid var(--gold); padding:3px 8px; border-radius:4px;">
                    ★ MASTER CDL (5/5)
                  </span>
                ` : `
                  <button class="btn gold" style="padding:4px 10px; font-size:9px; font-weight:900; white-space:nowrap;" data-act="train-driver-skill" data-id="${d.id}" ${S.money >= upgradeFee ? '' : 'disabled'}>
                    UPGRADE TO LVL ${d.skill + 1}★ ($${(upgradeFee || 0).toLocaleString()})
                  </button>
                `}
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-size:9px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">ENDORSEMENTS & CERTIFICATIONS</span>
              <span style="font-size:9px; font-family:var(--font-mono); color:var(--mu);">${certs.length} / ${DRIVER_CERTIFICATIONS.length}</span>
            </div>

            <div style="display:flex; flex-direction:column; gap:3px;">
              ${DRIVER_CERTIFICATIONS.map(cert => {
                const hasCert = certs.includes(cert.id);
                const canAfford = S.money >= cert.cost;
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; background:var(--s2); border-radius:4px; padding:4px 8px; border:1px solid ${hasCert ? 'rgba(34,197,94,0.15)' : 'var(--line)'};">
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span style="font-size:13px;">${cert.icon}</span>
                      <span style="font-size:10px; font-weight:700; color:${hasCert ? 'var(--tx)' : 'var(--mu)'};">${cert.name}</span>
                    </div>
                    ${hasCert ? `
                      <span style="font-size:8px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">✓ ACTIVE</span>
                    ` : `
                      <button class="btn gold" style="padding:2px 8px; font-size:8px; font-weight:900; white-space:nowrap;" data-act="certify-driver" data-id="${d.id}" data-cert="${cert.id}" ${canAfford ? '' : 'disabled'}>
                        ENROLL $${(cert.cost || 0).toLocaleString()}
                      </button>
                    `}
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Hours of Service (HOS) & Wellness Management -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">HOURS OF SERVICE (HOS) & WELLNESS</span>
              <span style="font-size:9px; font-family:var(--font-mono); color:${(d.hosHours || 0) > 10 ? '#ef4444' : 'var(--grn)'}; font-weight:700;">LOGGED: ${(d.hosHours || 0).toFixed(1)}h / 11h</span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <button class="btn gold" style="padding:4px 10px; font-size:9px; font-weight:800; white-space:nowrap;" data-act="send-driver-rest" data-id="${d.id}" ${d.hosRestUntil && d.hosRestUntil > Date.now() ? 'disabled' : ''}>
                🛌 Mandatory 10h Rest
              </button>
              <button class="btn alt" style="padding:4px 10px; font-size:9px; font-weight:800; color:var(--gold); border-color:rgba(13, 148, 136,0.4);" data-act="award-driver-bonus" data-id="${d.id}" ${S.money >= 500 ? '' : 'disabled'}>
                ⭐ Performance Bonus ($500)
              </button>
            </div>
          </div>

          <!-- Mentorship Program -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
            <div style="font-size:10px; font-weight:800; color:var(--gold); margin-bottom:4px; text-transform:uppercase;">ACADEMY MENTORSHIP PROGRAM</div>
            ${d.skill <= 2 ? `
              ${d.mentorId ? `
                <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg); border:1px solid var(--grn); border-radius:6px; padding:6px 10px;">
                  <div style="font-size:10px; color:var(--grn); font-weight:800;">
                    ✓ Actively Mentored by Master Driver ${S.drivers.find((m: any) => m.id === d.mentorId)?.name || 'Instructor'}
                  </div>
                  <span style="font-size:8px; color:var(--mu); font-family:var(--font-mono);">+100% PROMOTION XP</span>
                </div>
              ` : `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-size:9px; color:var(--mu);">Rookie driver can be paired with an elite Level 5★ Master driver.</span>
                  ${(() => {
                    const master = S.drivers.find((m: any) => m.id !== d.id && m.skill >= 5);
                    if (master) {
                      return `
                        <button class="btn gold" style="padding:4px 10px; font-size:9px; font-weight:800;" data-act="pair-mentor" data-rookie-id="${d.id}" data-mentor-id="${master.id}">
                          PAIR WITH ${master.name.split(' ')[0].toUpperCase()} (5★)
                        </button>
                      `;
                    } else {
                      return `<span style="font-size:8px; color:var(--mu); font-family:var(--font-mono);">Train a driver to 5★ to unlock mentoring</span>`;
                    }
                  })()}
                </div>
              `}
            ` : `
              <div style="font-size:9px; color:var(--mu);">
                Mid-level commercial operator. Train to Level 5 Master CDL to become a designated academy instructor.
              </div>
            `}
          </div>

          <!-- Special Trait -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; margin-bottom:12px;">
            <div style="font-size:10px; font-weight:800; color:var(--gold); margin-bottom:4px;">SPECIAL TRAIT: ${trait?.name || 'Standard'}</div>
            <div style="font-size:11px; color:var(--tx);">${trait?.desc || 'Reliable operational characteristics.'}</div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:12px; text-align:center;">
            <div class="card" style="padding:8px; background:var(--bg);"><small style="font-size:9px; color:var(--mu);">TRIPS</small><div style="font-size:12px; font-weight:800; color:var(--tx);">${stats.tripsCompleted}</div></div>
            <div class="card" style="padding:8px; background:var(--bg);"><small style="font-size:9px; color:var(--mu);">KM DRIVEN</small><div style="font-size:12px; font-weight:800; color:var(--tx);">${stats.kmDriven.toLocaleString()} km</div></div>
            <div class="card" style="padding:8px; background:var(--bg);"><small style="font-size:9px; color:var(--mu);">EARNED</small><div style="font-size:12px; font-weight:800; color:var(--grn);">$${stats.earned.toLocaleString()}</div></div>
          </div>

          <div style="font-size:11px; color:var(--mu); margin-bottom:12px;">
            Assigned Truck: <b style="color:var(--tx);">${assignedTruck ? assignedTruck.name : 'None (Unassigned)'}</b>
          </div>

          <div style="display:flex; gap:8px;">
            <button class="btn gold" style="padding:8px 12px; font-size:10px; font-weight:800;" data-act="open-driver-record" data-id="${d.id}">
              📋 Record
            </button>
            <button class="btn alt" style="flex:1; padding:8px; font-size:10px; font-weight:800;" data-act="open-transfer-modal" data-id="${d.id}">
              🌍 Transfer Region ($${(transferFee || 0).toLocaleString()})
            </button>
            <button class="btn alt" style="padding:8px 16px; font-size:10px; font-weight:800; color:#ef4444; border-color:rgba(239,68,68,0.3);" data-act="fire-driver" data-id="${d.id}">
              Fire
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
