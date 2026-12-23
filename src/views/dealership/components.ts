import { ic } from '../../core/icons';
import { fmt } from '../../core/ui';
import { TruckModel } from '../../domain/trucks/trucks.types';
import { getEvBatteryCapacityKwh, isElectricTruckModel } from '../../domain/trucks/ev-charging';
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
            <span style="font-size:9px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${info.city}, ${info.country} · ${info.founded}
            </span>
            <span style="font-size:9px; font-weight:800; color:${brandColor}; background:${brandColor}14; border:1px solid ${brandColor}35; padding:1px 7px; border-radius:999px; font-family:var(--font-mono); flex-shrink:0;">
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
            <span style="display:block; font-size:8px; text-transform:uppercase;">POWER</span>
            <span style="font-weight:800; color:var(--tx);">${minHp}–${maxHp} HP</span>
          </div>
          <div>
            <span style="display:block; font-size:8px; text-transform:uppercase;">FROM</span>
            <span style="font-weight:800; color:var(--grn);">${fmt(minPrice)}</span>
          </div>
        </div>

        <button class="btn" style="background:${brandColor}; color:#ffffff; padding:6px 12px; font-size:9.5px; font-weight:800; border-radius:6px; letter-spacing:0.4px; text-transform:uppercase; display:inline-flex; align-items:center; gap:5px;">
          SHOWROOM ${ic('chev')}
        </button>
      </div>
    </div>
  `;
}

export function renderShowroomTruckCard(S: any, k: string, m: TruckModel) {
  const brandInfo = MANUFACTURERS[m.brand];
  const brandColor = brandInfo?.brandColor || '#0D9488';
  const engineDesc = m.engine.cylinders === 8 ? `${m.engine.displacement}L V8` : m.engine.cylinders === 0 ? m.engine.name : `${m.engine.displacement}L I6`;
  const ownedCount = (S.fleet || []).filter((t: any) => t.model === k || t.modelId === k).length;

  return `
    <div class="card" style="padding:12px; margin:0 0 10px; background:var(--s1); border:1px solid var(--line); border-radius:16px; cursor:pointer; transition:all 0.2s; box-shadow:var(--shadow-sm); display:flex; gap:12px; align-items:stretch;" data-act="inspect-truck" data-model="${k}">
      
      <!-- Left: Framed Teal/Brand Thumbnail Box with Tier Pill -->
      <div style="width:122px; min-height:92px; border-radius:12px; background:linear-gradient(135deg, ${brandColor} 0%, #0d9488 100%); position:relative; display:flex; align-items:center; justify-content:center; padding:8px; flex-shrink:0; overflow:hidden; box-shadow:inset 0 1px 0 rgba(255,255,255,0.2);">
        <span style="position:absolute; top:6px; left:6px; background:rgba(10,45,70,0.55); color:#ffffff; font-size:8.5px; font-weight:800; font-family:var(--font-mono); padding:2px 6px; border-radius:5px; letter-spacing:0.3px;">
          ${m.axle}
        </span>
        <div style="width:100%; transform:scale(0.92);">
          ${getTruckSilhouetteSvg(m, '#ffffff', m.axle)}
        </div>
      </div>

      <!-- Right: Model Info, Specs & Action -->
      <div style="flex:1; min-width:0; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
            <h3 style="margin:0; font-size:15px; font-weight:800; color:var(--tx); line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${m.name}
            </h3>
            <span style="font-size:9px; font-weight:700; color:var(--gold); background:rgba(13,148,136,0.1); border:1px solid rgba(13,148,136,0.22); padding:2px 7px; border-radius:999px; white-space:nowrap; flex-shrink:0;">
              ${ownedCount > 0 ? `Owned ${ownedCount}` : m.engine.fuelType}
            </span>
          </div>

          <div style="font-size:11px; color:var(--mu); margin-top:4px; font-family:var(--font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${m.engine.hp} HP · ${m.maxGVW}T · ${isElectricTruckModel(m) ? `${getEvBatteryCapacityKwh(m)} kWh` : `${m.tankSize}L`}
          </div>
          <div style="font-size:10px; color:var(--mu); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${engineDesc} · ${m.trans}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:2px;">
          <div style="font-size:14px; font-weight:800; color:var(--tx); font-family:var(--font-mono);">
            ${fmt(m.price)}
          </div>
          <button class="btn gold" style="padding:7px 14px; font-size:10.5px; font-weight:800; border-radius:10px; letter-spacing:0.2px; text-transform:none;">
            Configure
          </button>
        </div>
      </div>
    </div>
  `;
}
