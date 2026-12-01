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
  const representativeModel = brandModels[0][1];

  return `
    <div class="card" style="margin-bottom:14px; background:#0e1320; border:1px solid #1e2638; border-radius:10px; padding:16px; cursor:pointer; position:relative; overflow:hidden; transition:border-color 0.2s;" data-act="open-showroom" data-brand="${brandKey}">
      
      <!-- Top Section: Authentic Manufacturer Logo & Headquarters Metadata -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:10px;">
        <div style="display:flex; align-items:center; gap:14px;">
          <div style="width:72px; height:46px; background:#080c16; border:1px solid #1a2336; border-radius:8px; display:grid; place-items:center; flex-shrink:0; padding:3px;">
            ${getManufacturerLogoSvg(brandKey, 64, 40)}
          </div>
          <div>
            <div style="font-size:9px; color:var(--mu); font-family:monospace; text-transform:uppercase; letter-spacing:0.5px;">
              ${info.city}, ${info.country} · EST. ${info.founded}
            </div>
            <div style="font-size:18px; font-weight:900; color:var(--tx); letter-spacing:0.3px; margin-top:1px;">
              ${info.name}
            </div>
          </div>
        </div>

        <!-- Inventory Count -->
        <div style="text-align:right;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase; font-family:monospace;">SHOWROOM ASSETS</div>
          <div style="font-size:14px; font-weight:900; color:var(--tx); font-family:monospace;">
            ${modelCount} <span style="font-size:10px; color:var(--mu); font-weight:600;">MODELS</span>
          </div>
        </div>
      </div>

      <!-- Tagline & Engineering Philosophy -->
      <div style="font-size:11px; font-weight:700; color:var(--gold); margin-bottom:4px;">
        ${info.tagline}
      </div>
      <div style="font-size:11px; color:var(--mu); line-height:1.5; margin-bottom:12px;">
        ${info.description}
      </div>

      <!-- Technical Silhouette Graphic Preview -->
      <div style="background:#070a12; border:1px solid #161e2e; border-radius:6px; padding:6px 12px; margin-bottom:12px; display:flex; justify-content:center; align-items:center;">
        ${getTruckSilhouetteSvg(representativeModel, 'var(--gold)', representativeModel.axle)}
      </div>

      <!-- Bottom Specs & Enter Button -->
      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.06); padding-top:10px;">
        <div style="display:flex; gap:16px; font-size:10px; color:var(--mu); font-family:monospace;">
          <div>
            <span style="display:block; font-size:8px; text-transform:uppercase;">POWER RANGE</span>
            <span style="font-weight:800; color:var(--tx);">${minHp} – ${maxHp} HP</span>
          </div>
          <div>
            <span style="display:block; font-size:8px; text-transform:uppercase;">ENTRY PRICING</span>
            <span style="font-weight:800; color:var(--grn);">${fmt(minPrice)}</span>
          </div>
        </div>

        <button class="btn alt" style="padding:6px 14px; font-size:10px; font-weight:800; border-radius:4px; letter-spacing:0.5px; text-transform:uppercase; display:inline-flex; align-items:center; gap:6px;">
          ENTER SHOWROOM ${ic('chev')}
        </button>
      </div>
    </div>
  `;
}

export function renderShowroomTruckCard(S: any, k: string, m: TruckModel) {
  const engineDesc = m.engine.cylinders === 8 ? `${m.engine.displacement}L V8 Twin-Turbo` : m.engine.cylinders === 0 ? m.engine.name : `${m.engine.displacement}L Inline-6 Turbo`;
  const axleLabel = m.axle === '6x4' ? '6x4 Heavy Tandem' : m.axle === '4x2' ? '4x2 Highway Tractor' : m.axle === '8x4' ? '8x4 Severe Construction' : m.axle;

  return `
    <div class="card" style="padding:16px; margin-bottom:14px; background:#0e1320; border:1px solid #1e2638; border-radius:10px; cursor:pointer; transition:all 0.2s;" data-act="inspect-truck" data-model="${k}">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
        <div>
          <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:monospace; text-transform:uppercase;">${axleLabel}</div>
          <h3 style="margin:2px 0 0; font-size:18px; font-weight:900; color:var(--tx);">${m.name}</h3>
        </div>
        <div style="text-align:right;">
          <div style="font-size:9px; color:var(--mu); font-family:monospace; text-transform:uppercase;">MSRP FROM</div>
          <div style="font-size:18px; font-weight:900; color:var(--grn); font-family:monospace;">${fmt(m.price)}</div>
        </div>
      </div>

      <!-- Technical Drawing Silhouette -->
      <div style="background:#070a12; border:1px solid #161e2e; border-radius:8px; padding:12px; margin-bottom:12px; display:flex; justify-content:center; align-items:center;">
        ${getTruckSilhouetteSvg(m, 'var(--gold)', m.axle)}
      </div>

      <!-- Specs Grid -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
        <div style="background:rgba(255,255,255,0.03); border-radius:6px; padding:8px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase; margin-bottom:2px;">Engine Performance</div>
          <div style="font-size:11px; font-weight:700; color:var(--tx);">${m.engine.hp} HP · ${m.engine.torque} Nm</div>
          <div style="font-size:9px; color:var(--mu);">${engineDesc}</div>
        </div>
        <div style="background:rgba(255,255,255,0.03); border-radius:6px; padding:8px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase; margin-bottom:2px;">Chassis Capability</div>
          <div style="font-size:11px; font-weight:700; color:var(--tx);">GCWR ${m.maxGVW} Tons</div>
          <div style="font-size:9px; color:var(--mu);">${m.trans}</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.06); padding-top:10px;">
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
