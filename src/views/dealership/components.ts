import { ic } from '../../core/icons';
import { fmt } from '../../core/ui';
import { TruckModel } from '../../domain/trucks/trucks.types';
import { getEvBatteryCapacityKwh, isElectricTruckModel } from '../../domain/trucks/ev-charging';
import { isHydrogenTruckModel } from '../../domain/trucks/hydrogen';
import { getTruckSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { getManufacturerLogoSvg } from '../../domain/trucks/trucks.logos';
import { ManufacturerInfo, MANUFACTURERS } from '../../data/dealership.data';

export function renderManufacturerCard(brandKey: string, info: ManufacturerInfo, models: [string, TruckModel][]) {
  const brandModels = models.filter(([_, m]) => m.brand === brandKey);
  const modelCount = brandModels.length;
  if (modelCount === 0) return '';

  const prices = brandModels.map(([_, m]) => m.price);
  const minPrice = Math.min(...prices);
  const hps = brandModels.map(([_, m]) => m.engine.hp);
  const minHp = Math.min(...hps);
  const maxHp = Math.max(...hps);

  const brandColor = info.brandColor || 'var(--gold)';

  return `
    <div class="card" style="margin:0 0 10px; background:linear-gradient(135deg, ${brandColor}0C 0%, var(--s1) 55%); border:1px solid ${brandColor}30; border-left:4px solid ${brandColor}; border-radius:12px; padding:12px 14px; cursor:pointer; position:relative; overflow:hidden; transition:border-color 0.2s; box-shadow:var(--shadow-sm);" data-act="open-showroom" data-brand="${brandKey}">
      
      <!-- Compact Header: Brand-Tinted Emblem Left + Brand Identity Right -->
      <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
        <div style="width:96px; height:60px; background:var(--s1); border:1px solid ${brandColor}35; border-radius:9px; display:grid; place-items:center; flex-shrink:0; padding:6px; box-shadow:0 2px 6px ${brandColor}14;">
          ${getManufacturerLogoSvg(brandKey, 82, 48)}
        </div>

        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${info.city}, ${info.country} · ${info.founded}
            </span>
            <span style="font-size:10.5px; font-weight:800; color:${brandColor}; background:${brandColor}14; border:1px solid ${brandColor}35; padding:1px 7px; border-radius:999px; font-family:var(--font-mono); flex-shrink:0;">
              ${modelCount} MODELS
            </span>
          </div>
          <div style="font-size:16px; font-weight:900; color:var(--tx); letter-spacing:0.2px; margin-top:2px; line-height:1.2;">
            ${info.name}
          </div>
          <div style="font-size:10.5px; font-weight:700; color:${brandColor}; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${info.tagline}
          </div>
        </div>
      </div>

      <!-- Concise Engineering Summary -->
      <div style="font-size:10.5px; color:var(--mu); line-height:1.4; margin-bottom:10px;">
        ${info.description}
      </div>

      <!-- Compact Footer: Key Specs & Brand-Colored CTA -->
      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid ${brandColor}20; padding-top:8px; gap:8px;">
        <div style="display:flex; gap:14px; font-size:10px; color:var(--mu); font-family:var(--font-mono);">
          <div>
            <span style="display:block; font-size:10.5px; text-transform:uppercase;">POWER</span>
            <span style="font-weight:800; color:var(--tx);">${minHp}–${maxHp} HP</span>
          </div>
          <div>
            <span style="display:block; font-size:10.5px; text-transform:uppercase;">FROM</span>
            <span style="font-weight:800; color:var(--grn);">${fmt(minPrice)}</span>
          </div>
        </div>

        <button class="btn" style="background:${brandColor}; color:#ffffff; padding:6px 12px; font-size:10.5px; font-weight:800; border-radius:6px; letter-spacing:0.4px; text-transform:uppercase; display:inline-flex; align-items:center; gap:5px;">
          SHOWROOM ${ic('chev')}
        </button>
      </div>
    </div>
  `;
}

export function renderShowroomTruckCard(S: any, k: string, m: TruckModel) {
  const brandInfo = MANUFACTURERS[m.brand];
  const brandColor = brandInfo?.brandColor || '#ffd700';
  const isEv = isElectricTruckModel(m);
  const isH2 = isHydrogenTruckModel(m);
  const engineDesc = m.engine.cylinders === 8 ? `${m.engine.displacement}L V8` : m.engine.cylinders === 0 ? m.engine.name : `${m.engine.displacement}L I6`;
  const ownedCount = (S.fleet || []).filter((t: any) => t.model === k || t.modelId === k).length;
  const capacityLabel = isEv ? `${getEvBatteryCapacityKwh(m)} kWh` : isH2 ? `${m.tankSize} kg H₂` : `${m.tankSize} L`;
  const fuelBadgeText = isEv ? '⚡ EV' : isH2 ? '💧 H₂' : '⛽ DIESEL';
  const fuelBadgeColor = isEv ? '#38bdf8' : isH2 ? '#22d3ee' : '#f59e0b';

  return `
    <div class="card" style="padding:12px; margin:0 0 10px; background:linear-gradient(160deg, rgba(19,26,42,0.98), rgba(11,17,32,0.98)); border:1px solid rgba(148,163,184,0.2); border-radius:16px; cursor:pointer; transition:all 0.2s; display:flex; gap:12px; align-items:stretch;" data-act="inspect-truck" data-model="${k}">
      
      <!-- Left: Dark-Navy Framed Showroom Stage with Brand Accent -->
      <div style="width:124px; min-height:94px; border-radius:12px; background:radial-gradient(circle at 50% 35%, ${brandColor}38 0%, #090f1d 85%); border:1px solid ${brandColor}44; position:relative; display:flex; align-items:center; justify-content:center; padding:8px; flex-shrink:0; overflow:hidden;">
        <span style="position:absolute; top:6px; left:6px; background:rgba(2,6,23,0.82); color:#f8fafc; font-size:10px; font-weight:800; font-family:var(--font-mono); padding:2px 6px; border-radius:5px; border:1px solid rgba(255,255,255,0.12);">
          ${m.axle}
        </span>
        <span style="position:absolute; bottom:6px; right:6px; background:rgba(2,6,23,0.82); color:${fuelBadgeColor}; font-size:10px; font-weight:900; font-family:var(--font-mono); padding:1px 6px; border-radius:999px; border:1px solid ${fuelBadgeColor}44;">
          ${fuelBadgeText}
        </span>
        <div style="width:100%; transform:scale(0.92);">
          ${getTruckSilhouetteSvg(m, '#f8fafc', m.axle)}
        </div>
      </div>

      <!-- Right: Model Info, Specs & Action -->
      <div style="flex:1; min-width:0; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
            <h3 style="margin:0; font-size:14.5px; font-weight:900; color:#f8fafc; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${m.name}
            </h3>
            ${ownedCount > 0 ? `
              <span style="font-size:10px; font-weight:800; color:#ffd700; background:rgba(255,215,0,0.12); border:1px solid rgba(255,215,0,0.3); padding:2px 7px; border-radius:999px; white-space:nowrap; flex-shrink:0;">
                Owned ${ownedCount}
              </span>
            ` : ''}
          </div>

          <div style="font-size:11px; color:#cbd5e1; margin-top:4px; font-family:var(--font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            <b>${m.engine.hp} HP</b> · ${m.maxGVW}T GVW · ${capacityLabel}
          </div>
          <div style="font-size:10.5px; color:#94a3b8; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${engineDesc} · ${m.trans}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:2px;">
          <div style="font-size:14.5px; font-weight:900; color:#10b981; font-family:var(--font-mono);">
            ${fmt(m.price)}
          </div>
          <button class="btn gold" style="padding:7px 14px; min-height:34px; font-size:11px; font-weight:900; border-radius:10px; letter-spacing:0.2px; text-transform:none;">
            Configure →
          </button>
        </div>
      </div>
    </div>
  `;
}
