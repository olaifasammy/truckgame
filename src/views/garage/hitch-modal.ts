import { set, refresh } from '../../core/store';
import { action, toast } from '../../core/ui';
import { GameState } from '../../types/state';
import { TRUCK_MODELS, TRAILERS, getTrailerIcon } from '../../domain/trucks/trucks.data';
import { expediteTrailerDelivery } from '../../systems/fleet';
import { getHubFacilityForCity, getHubFacility, canStoreTrailerInHub } from '../../domain/hubs/hub-facility';

let hitchModalTruckId: number | null = null;

export function openHitchModal(truckId: number) {
  hitchModalTruckId = truckId;
  refresh();
}

export function closeHitchModal() {
  hitchModalTruckId = null;
  refresh();
}

action('open-hitch-modal', d => {
  openHitchModal(+(d as any).id);
});

action('close-hitch-modal', () => {
  closeHitchModal();
});

action('hitch-trailer', d => {
  const truckId = +(d as any).id;
  const trailerType = (d as any).trailer;
  set(S => {
    const t = S.fleet.find((x: any) => x.id === truckId);
    if (!t) return;

    const hubFac = getHubFacilityForCity(S, t.loc) || getHubFacility(S, 'hub_lagos');
    const hubTrailers = hubFac ? hubFac.trailers : S.trailers;
    const yardIdx = (hubTrailers || []).indexOf(trailerType);

    if (yardIdx === -1) {
      const globalIdx = (S.trailers || []).indexOf(trailerType);
      if (globalIdx === -1) return toast(`No owned ${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType} available in yard.`, 'err');
      S.trailers.splice(globalIdx, 1);
    } else {
      hubTrailers.splice(yardIdx, 1);
      if (S.trailers && S.trailers !== hubTrailers) {
        const globalIdx = S.trailers.indexOf(trailerType);
        if (globalIdx !== -1) S.trailers.splice(globalIdx, 1);
      }
    }

    if (t.trailer) {
      if (hubFac) {
        if (!hubFac.trailers) hubFac.trailers = [];
        hubFac.trailers.push(t.trailer);
      }
      if (!S.trailers) S.trailers = [];
      if (!hubFac || S.trailers !== hubFac.trailers) {
        S.trailers.push(t.trailer);
      }
    }

    t.trailer = trailerType;
    toast(`Trailer coupled to Unit #${truckId}.`, 'success');
  });
  hitchModalTruckId = null;
  refresh();
});

action('unhitch-trailer', d => {
  const truckId = +(d as any).id;
  set(S => {
    const t = S.fleet.find((x: any) => x.id === truckId);
    if (!t || !t.trailer) return;
    const unhitched = t.trailer;

    const hubFac = getHubFacilityForCity(S, t.loc) || getHubFacility(S, S.depots?.[0] || 'hub_lagos');
    const targetHubId = hubFac?.id || S.depots?.[0] || 'hub_lagos';
    const capCheck = canStoreTrailerInHub(S, targetHubId, 1, false);
    if (!capCheck.ok) {
      return toast(`Hub Trailer Yard full (${capCheck.current}/${capCheck.capacity}). Upgrade Hub to expand yard!`, 'err');
    }

    t.trailer = null;
    if (hubFac) {
      if (!hubFac.trailers) hubFac.trailers = [];
      hubFac.trailers.push(unhitched);
    }
    if (!S.trailers) S.trailers = [];
    if (!hubFac || S.trailers !== hubFac.trailers) {
      S.trailers.push(unhitched);
    }

    toast(`Trailer unhitched and stored in Hub Storage Yard.`, 'info');
  });
  refresh();
});

action('expedite-trailer-delivery', d => {
  expediteTrailerDelivery(Number((d as any).idx));
  refresh();
});

export function renderHitchModal(S: GameState): string {
  if (hitchModalTruckId === null) return '';
  const t = S.fleet.find((x: any) => x.id === hitchModalTruckId);
  if (!t) return '';
  const m = TRUCK_MODELS[t.modelId] || TRUCK_MODELS['scania_s730'];

  const hubFac = getHubFacilityForCity(S, t.loc) || getHubFacility(S, 'hub_lagos');
  const ownedYardTrailers: string[] = hubFac && Array.isArray(hubFac.trailers) && hubFac.trailers.length > 0
    ? hubFac.trailers
    : (S.trailers || []);

  const ownedCounts: Record<string, number> = {};
  ownedYardTrailers.forEach((type: string) => {
    ownedCounts[type] = (ownedCounts[type] || 0) + 1;
  });

  const availableOwnedTypes = Object.keys(ownedCounts).filter((trailerType: string) => {
    if (!m.haul || !Array.isArray(m.haul) || m.haul.length === 0) return true;
    return m.haul.includes(trailerType as any);
  });
  const pendingTrailers = S.pendingTrailers || [];

  return `
    <div style="position:fixed; inset:0; background:rgba(10,45,70,0.45); z-index:1200; display:flex; align-items:center; justify-content:center; padding:16px;">
      <div style="background:var(--s1); border:1px solid var(--gold); border-radius:12px; width:100%; max-width:440px; padding:18px; position:relative; box-shadow:0 12px 36px rgba(0,0,0,0.6);">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
          <div>
            <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">FIFTH WHEEL COUPLING</div>
            <div style="font-size:15px; font-weight:900; color:var(--tx); margin-top:2px;">Hitch Trailer to Unit #${t.id}</div>
            <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">Approved Endorsements: ${(m.haul || []).join(', ') || 'All Commercial Standards'}</div>
          </div>
          <button style="background:none; border:none; color:var(--mu); font-size:18px; cursor:pointer;" data-act="close-hitch-modal">✕</button>
        </div>

        ${t.trailer ? `
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 12px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:11px; color:var(--tx);">
              Currently Coupled: <b style="color:var(--gold);">${getTrailerIcon(t.trailer as any)} ${TRAILERS[t.trailer as keyof typeof TRAILERS] || t.trailer}</b>
            </div>
            <button class="btn alt" style="padding:4px 8px; font-size:9px; font-weight:800; color:var(--red); border-color:rgba(239,68,68,0.3);" data-act="unhitch-trailer" data-id="${t.id}">
              UNHITCH
            </button>
          </div>
        ` : ''}

        ${pendingTrailers.length > 0 ? `
          <div style="background:var(--s1); border:1px solid #3b82f6; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
            <div style="font-size:10px; font-weight:800; color:#60a5fa; text-transform:uppercase; margin-bottom:6px;">🚢 IN-TRANSIT TRAILER DELIVERIES:</div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${pendingTrailers.map((pt: any, idx: number) => {
                const remainingMin = Math.ceil(Math.max(0, pt.availableAt - Date.now()) / 60000);
                const name = TRAILERS[pt.type as keyof typeof TRAILERS] || pt.type;
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg); padding:6px 8px; border-radius:6px; border:1px solid var(--line);">
                    <div style="font-size:10px; color:var(--tx);">
                      <b>${name}</b> <span style="color:var(--mu); font-family:var(--font-mono);">(ETA: ${remainingMin}m)</span>
                    </div>
                    <button class="btn gold" style="padding:3px 8px; font-size:8.5px; font-weight:900;" data-act="expedite-trailer-delivery" data-idx="${idx}">
                      ⚡ EXPEDITE ($2.5k)
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <div style="font-size:10px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:8px;">OWNED TRAILERS IN HUB YARD (${ownedYardTrailers.length}):</div>

        ${availableOwnedTypes.length === 0 ? `
          <div style="background:var(--bg); border:1px dashed var(--line); border-radius:8px; padding:16px; text-align:center; margin-bottom:12px;">
            <div style="font-size:20px; margin-bottom:4px;">🚛</div>
            <div style="font-size:11px; font-weight:800; color:var(--tx);">No Owned Trailers Available in Yard</div>
            <div style="font-size:9px; color:var(--mu); margin-top:3px; line-height:1.4;">
              ${ownedYardTrailers.length === 0
                ? 'You do not currently own any unhitched trailers in this hub yard.'
                : `Your chassis (${m.axle}) is not compatible with your currently owned yard trailers.`
              }
            </div>
            <button class="btn gold" style="margin-top:10px; padding:6px 12px; font-size:9px; font-weight:900;" data-act="store-open" data-id="dealership">
              + PROCURE TRAILER (EQUIPMENT DEPOT)
            </button>
          </div>
        ` : `
          <div style="display:flex; flex-direction:column; gap:6px; max-height:180px; overflow-y:auto; margin-bottom:12px;">
            ${availableOwnedTypes.map((trailerType: string) => {
              const qty = ownedCounts[trailerType] || 1;
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 12px;">
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:20px;">${getTrailerIcon(trailerType as any)}</span>
                    <div>
                      <div style="font-size:12px; font-weight:800; color:var(--tx);">${TRAILERS[trailerType as keyof typeof TRAILERS] || trailerType}</div>
                      <div style="font-size:9px; color:var(--gold); font-family:var(--font-mono);">${qty}x Owned Unit${qty > 1 ? 's' : ''} Staged</div>
                    </div>
                  </div>
                  <button class="btn gold" style="padding:5px 12px; font-size:9px; font-weight:900;" data-act="hitch-trailer" data-id="${t.id}" data-trailer="${trailerType}">
                    COUPLE
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}
