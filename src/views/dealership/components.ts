import { ic } from '../../core/icons';
import { fmt } from '../../core/ui';
import { TruckModel } from '../../domain/trucks/trucks.types';
import { getTruckSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { getManufacturerLogoSvg } from '../../domain/trucks/trucks.logos';
import { ManufacturerInfo } from '../../data/dealership.data';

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
  const engineDesc = m.engine.cylinders === 8 ? `${m.engine.displacement}L V8 Twin-Turbo` : m.engine.cylinders === 0 ? m.engine.name : `${m.engine.displacement}L Inline-6 Turbo`;
  const axleLabel = m.axle === '6x4' ? '6x4 Heavy Tandem' : m.axle === '4x2' ? '4x2 Highway Tractor' : m.axle === '8x4' ? '8x4 Severe Construction' : m.axle;

  return `
    <div class="card" style="padding:16px; margin-bottom:14px; background:var(--s1); border:1px solid var(--line); border-radius:10px; cursor:pointer; transition:all 0.2s;" data-act="inspect-truck" data-model="${k}">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
        <div>
          <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); text-transform:uppercase;">${axleLabel}</div>
          <h3 style="margin:2px 0 0; font-size:18px; font-weight:900; color:var(--tx);">${m.name}</h3>
        </div>
        <div style="text-align:right;">
          <div style="font-size:9px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase;">MSRP FROM</div>
          <div style="font-size:18px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">${fmt(m.price)}</div>
        </div>
      </div>

      <!-- Technical Drawing Silhouette -->
      <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px; margin-bottom:12px; display:flex; justify-content:center; align-items:center;">
        ${getTruckSilhouetteSvg(m, 'var(--gold)', m.axle)}
      </div>

      <!-- Specs Grid -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
        <div style="background:var(--s2); border-radius:6px; padding:8px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase; margin-bottom:2px;">Engine Performance</div>
          <div style="font-size:11px; font-weight:700; color:var(--tx);">${m.engine.hp} HP · ${m.engine.torque} Nm</div>
          <div style="font-size:9px; color:var(--mu);">${engineDesc}</div>
        </div>
        <div style="background:var(--s2); border-radius:6px; padding:8px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase; margin-bottom:2px;">Chassis Capability</div>
          <div style="font-size:11px; font-weight:700; color:var(--tx);">GCWR ${m.maxGVW} Tons</div>
          <div style="font-size:9px; color:var(--mu);">${m.trans}</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--line); padding-top:10px;">
        <div style="font-size:9px; color:var(--mu); text-transform:uppercase; display:flex; gap:10px;">
          <span><b>FUEL:</b> ${m.engine.fuelType}</span>
          <span><b>TANK:</b> ${m.tankSize}L</span>
        </div>
        <button class="btn gold" style="padding:6px 14px; font-size:10px; font-weight:900; border-radius:4px; text-transform:uppercase; letter-spacing:0.5px;">
          SPECIFY & ORDER →
        </button>
      </div>
    </div>
  `;
}
