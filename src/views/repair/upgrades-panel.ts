import { action, fmt } from '../../core/ui';
import { FleetService } from '../../application/services/fleet';
import {
  AXLE_CONFIG_SPECS,
  AXLE_RATIO_UPGRADES,
  ECO_TUNING_COST_PER_LEVEL,
  ENGINE_STAGE_SPECS,
  GEARBOX_UPGRADES,
  getEffectiveTruckSpecs,
  HEAVY_DUTY_SUSPENSION_COST,
  PERFORMANCE_CHIP_COST_PER_LEVEL,
  TIRE_UPGRADES
} from '../../domain/trucks/upgrades';
import { AxleConfig } from '../../domain/trucks/trucks.types';
import { isElectricTruckModel } from '../../domain/trucks/ev-charging';

action('repair-refill-oil', d => FleetService.refillFluid(+(d as any).id, 'oil'));
action('repair-refill-coolant', d => FleetService.refillFluid(+(d as any).id, 'coolant'));
action('repair-refill-adblue', d => FleetService.refillFluid(+(d as any).id, 'adBlue'));

action('repair-upgrade-engine', d => FleetService.upgradeEngineStage(+(d as any).id));
action('repair-set-axle-config', d => FleetService.upgradeAxleConfig(+(d as any).id, (d as any).axle as AxleConfig));
action('repair-upgrade-eco', d => FleetService.upgradeEcoTuning(+(d as any).id));
action('repair-upgrade-chip', d => FleetService.upgradePerformanceChip(+(d as any).id));
action('repair-upgrade-susp', d => FleetService.upgradeHeavyDutySuspension(+(d as any).id));
action('repair-set-gearbox', d => FleetService.setGearbox(+(d as any).id, (d as any).val));
action('repair-set-axle', d => FleetService.setAxleRatio(+(d as any).id, (d as any).val));
action('repair-set-tires', d => FleetService.setTires(+(d as any).id, (d as any).val));

export function renderUpgradesAndConsumablesPanel(S: any, truck: any, model: any): string {
  const specs = getEffectiveTruckSpecs(truck, model);
  const { limits } = specs;

  const ecoLvl = specs.ecoTuning;
  const chipLvl = specs.perfChip;
  const engineStage = specs.engineStage;
  const hasSusp = Boolean(truck.upgrades?.heavyDutySuspension);
  const curGearbox = truck.upgrades?.gearbox || '12spd_highway';
  const curAxleRatio = truck.upgrades?.axleRatio || 'highway_eco';
  const curAxleConfig: AxleConfig = specs.axle;
  const curTires = truck.upgrades?.tireCompound || 'highway_eco';

  const nextEcoCost = ECO_TUNING_COST_PER_LEVEL * (ecoLvl + 1);
  const nextChipCost = PERFORMANCE_CHIP_COST_PER_LEVEL * (chipLvl + 1);
  const nextStageSpec = engineStage < limits.maxEngineStage ? ENGINE_STAGE_SPECS[engineStage] : null;

  const isEv = isElectricTruckModel(model);
  const oilCap = isEv ? (model?.oilCapacity ?? 0) : (model?.oilCapacity || model?.engine?.oilCapacity || 35);
  const coolCap = model?.engine?.coolantCapacity || 45;
  const adBlueCap = model?.engine?.adBlueCapacity || 60;
  const oilPct = oilCap > 0 ? Math.round(((truck.fluids?.oil ?? oilCap) / oilCap) * 100) : 0;
  const coolPct = Math.round(((truck.fluids?.coolant ?? 100) / (coolCap > 100 ? coolCap : 100)) * 100);
  const adBluePct = isEv ? 0 : Math.round(((truck.fluids?.adBlue ?? 100) / (adBlueCap > 100 ? adBlueCap : 100)) * 100);

  const stockHp = model?.engine?.hp || model?.hp || 450;
  const stockTorque = model?.engine?.torqueNm || 2200;
  const stockGvw = model?.maxGVW || 40;
  const axleOrder: AxleConfig[] = ['4x2', '6x2', '6x4', '8x4'];
  const curAxleIdx = axleOrder.indexOf(curAxleConfig);

  return `
    <!-- LIVE DYNO & CHASSIS SPEC HEADER -->
    <div class="card" style="margin-bottom:14px; padding:12px 14px; background:var(--bg); border:1px solid var(--line);">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <span style="font-size:10px; font-weight:900; color:var(--blu); text-transform:uppercase; letter-spacing:0.6px;">📊 LIVE DYNO & CHASSIS TELEMETRY</span>
        <span style="font-size:10.5px; font-weight:800; font-family:var(--font-mono); color:var(--gold); padding:2px 8px; border:1px solid rgba(245,158,11,0.35); border-radius:4px;">
          ${limits.classLabel} · Max Stage ${limits.maxEngineStage} · Max ${limits.allowedAxleConfigs[limits.allowedAxleConfigs.length - 1]}
        </span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:8px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">ENGINE OUTPUT</div>
          <div style="font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
            ${specs.hp} HP ${specs.hp > stockHp ? `<span style="color:var(--grn); font-size:10px;">(+${specs.hp - stockHp})</span>` : ''}
          </div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">PEAK TORQUE</div>
          <div style="font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
            ${specs.torque.toLocaleString()} Nm ${specs.torque > stockTorque ? `<span style="color:var(--grn); font-size:10px;">(+${(specs.torque - stockTorque).toLocaleString()})</span>` : ''}
          </div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">AXLE CHASSIS</div>
          <div style="font-size:13px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">${curAxleConfig}</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">MAX COMBINATION GVW</div>
          <div style="font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
            ${specs.maxGVW}t ${specs.maxGVW > stockGvw ? `<span style="color:var(--grn); font-size:10px;">(+${specs.maxGVW - stockGvw}t)</span>` : ''}
          </div>
        </div>
      </div>
    </div>

    <!-- FLUIDS & CONSUMABLES -->
    <div class="card" style="margin-bottom:14px; padding:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px;">🛢️ FLUIDS & CONSUMABLES SERVICE</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px; text-align:center;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">ENGINE OIL</div>
          ${isEv
            ? `<div style="font-size:11px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">N/A (BEV)</div>
               <div style="font-size:10.5px; color:var(--mu); margin-top:6px;">Sealed e-Axle</div>`
            : `<div style="font-size:11px; font-weight:900; color:${oilPct < 30 ? 'var(--red)' : 'var(--tx)'}; font-family:var(--font-mono);">${oilPct}%</div>
               <button class="btn alt" style="width:100%; padding:3px; font-size:10.5px; margin-top:4px;" data-act="repair-refill-oil" data-id="${truck.id}">TOP UP ($180)</button>`}
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px; text-align:center;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">${isEv ? 'BMS COOLANT' : 'COOLANT'}</div>
          <div style="font-size:11px; font-weight:900; color:${coolPct < 30 ? 'var(--red)' : 'var(--tx)'}; font-family:var(--font-mono);">${coolPct}%</div>
          <button class="btn alt" style="width:100%; padding:3px; font-size:10.5px; margin-top:4px;" data-act="repair-refill-coolant" data-id="${truck.id}">TOP UP ($120)</button>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px; text-align:center;">
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">ADBLUE / DEF</div>
          ${isEv
            ? `<div style="font-size:11px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">N/A (BEV)</div>
               <div style="font-size:10.5px; color:var(--mu); margin-top:6px;">Zero Tailpipe</div>`
            : `<div style="font-size:11px; font-weight:900; color:${adBluePct < 25 ? '#eab308' : 'var(--tx)'}; font-family:var(--font-mono);">${adBluePct}%</div>
               <button class="btn alt" style="width:100%; padding:3px; font-size:10.5px; margin-top:4px;" data-act="repair-refill-adblue" data-id="${truck.id}">TOP UP ($95)</button>`}
        </div>
      </div>
    </div>

    <!-- CHASSIS & AXLE CONFIGURATION UPGRADE -->
    <div class="card" style="margin-bottom:14px; padding:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px;">🦾 CHASSIS & AXLE CONFIGURATION</span>
        <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">Current: ${curAxleConfig} (${specs.maxGVW}t GVW)</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px;">
        ${axleOrder.map((axle, idx) => {
          const spec = AXLE_CONFIG_SPECS[axle];
          const isCurrent = curAxleConfig === axle;
          const isAllowed = limits.allowedAxleConfigs.includes(axle);
          const isLower = idx < curAxleIdx;
          const canUpgrade = isAllowed && !isCurrent && !isLower;
          return `
            <div style="background:var(--bg); border:1px solid ${isCurrent ? 'rgba(34,197,94,0.45)' : 'var(--line)'}; border-radius:8px; padding:9px; display:flex; flex-direction:column; justify-content:space-between; gap:6px; opacity:${!isAllowed && !isCurrent ? '0.55' : '1'};">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-size:12px; font-weight:900; color:${isCurrent ? 'var(--grn)' : 'var(--tx)'};">${axle}</span>
                  <span style="font-size:10.5px; font-weight:800; color:var(--gold); font-family:var(--font-mono);">+${spec.gvwBonusTonnes}t GVW</span>
                </div>
                <div style="font-size:10.5px; font-weight:700; color:var(--tx); margin-top:2px;">${spec.name}</div>
                <div style="font-size:10.5px; color:var(--mu); line-height:1.35; margin-top:2px;">${spec.description}</div>
              </div>
              ${isCurrent ? `
                <div style="text-align:center; font-size:10.5px; font-weight:900; color:var(--grn); padding:4px; border:1px solid rgba(34,197,94,0.3); border-radius:4px;">INSTALLED</div>
              ` : isLower ? `
                <div style="text-align:center; font-size:10.5px; color:var(--mu); padding:4px; font-family:var(--font-mono);">SUPERSEDED</div>
              ` : !isAllowed ? `
                <div style="text-align:center; font-size:10.5px; color:#ef4444; padding:4px; border:1px dashed rgba(239,68,68,0.3); border-radius:4px; font-family:var(--font-mono);">CHASSIS LIMIT</div>
              ` : `
                <button class="btn gold" style="width:100%; padding:5px; font-size:10.5px; font-weight:900;" data-act="repair-set-axle-config" data-id="${truck.id}" data-axle="${axle}">
                  CONVERT (${fmt(spec.cost)})
                </button>
              `}
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- ENGINE HARDWARE & ECU TUNING -->
    <div class="card" style="margin-bottom:14px; padding:12px;">
      <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:10px;">⚡ ENGINE HARDWARE & ECU TUNING</div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:10px; font-weight:800;">Engine Hardware Stage</span>
              <span style="font-size:10px; font-weight:900; color:var(--gold);">Stage ${engineStage}/${limits.maxEngineStage}</span>
            </div>
            <div style="font-size:10.5px; color:var(--mu); margin-top:3px;">
              ${limits.maxEngineStage === 0 ? 'EV Powertrain — diesel engine stages N/A.' : nextStageSpec ? nextStageSpec.description : 'Maximum engine hardware stage installed.'}
            </div>
          </div>
          ${nextStageSpec ? `
            <button class="btn gold" style="width:100%; padding:5px; font-size:10.5px; font-weight:900;" data-act="repair-upgrade-engine" data-id="${truck.id}">
              INSTALL STAGE ${nextStageSpec.stage} (${fmt(nextStageSpec.cost)})
            </button>
          ` : `
            <div style="text-align:center; font-size:10.5px; font-weight:800; color:var(--grn); padding:4px; border:1px solid rgba(34,197,94,0.25); border-radius:4px;">${limits.maxEngineStage === 0 ? 'EV FIXED' : 'MAXED FOR MODEL'}</div>
          `}
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:10px; font-weight:800;">Eco-Tuning ECU</span>
              <span style="font-size:10px; font-weight:900; color:var(--grn);">Lv.${ecoLvl}/${limits.maxEcoTuning}</span>
            </div>
            <div style="font-size:10.5px; color:var(--mu); margin-top:3px;">-3.5% fuel BSFC per level (current: -${(ecoLvl * 3.5).toFixed(1)}%).</div>
          </div>
          ${ecoLvl < limits.maxEcoTuning ? `
            <button class="btn alt" style="width:100%; padding:5px; font-size:10.5px; font-weight:800;" data-act="repair-upgrade-eco" data-id="${truck.id}">UPGRADE LV.${ecoLvl + 1} (${fmt(nextEcoCost)})</button>
          ` : `
            <div style="text-align:center; font-size:10.5px; font-weight:800; color:var(--grn); padding:4px; border:1px solid rgba(34,197,94,0.25); border-radius:4px;">MAXED FOR MODEL</div>
          `}
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:10px; font-weight:800;">Performance Chip</span>
              <span style="font-size:10px; font-weight:900; color:var(--blu);">Lv.${chipLvl}/${limits.maxPerformanceChip}</span>
            </div>
            <div style="font-size:10.5px; color:var(--mu); margin-top:3px;">+5% HP, +6% Torque & +3 km/h cruise per level (+2.5% fuel).</div>
          </div>
          ${chipLvl < limits.maxPerformanceChip ? `
            <button class="btn alt" style="width:100%; padding:5px; font-size:10.5px; font-weight:800;" data-act="repair-upgrade-chip" data-id="${truck.id}">UPGRADE LV.${chipLvl + 1} (${fmt(nextChipCost)})</button>
          ` : `
            <div style="text-align:center; font-size:10.5px; font-weight:800; color:var(--grn); padding:4px; border:1px solid rgba(34,197,94,0.25); border-radius:4px;">MAXED FOR MODEL</div>
          `}
        </div>
      </div>
    </div>

    <!-- DRIVETRAIN, DIFFERENTIAL & SUSPENSION -->
    <div class="card" style="padding:12px;">
      <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:10px;">⚙️ DRIVETRAIN, DIFFERENTIAL & SUSPENSION</div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px;">
          <div style="font-size:10px; font-weight:800; margin-bottom:6px;">Transmission Gearbox</div>
          <div style="display:flex; gap:6px;">
            <button class="btn ${curGearbox === '12spd_highway' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px;" data-act="repair-set-gearbox" data-id="${truck.id}" data-val="12spd_highway">12-Spd Highway</button>
            <button class="btn ${curGearbox === '16spd_crawler' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px; ${!limits.allowCrawlerGearbox ? 'opacity:0.45;' : ''}" data-act="repair-set-gearbox" data-id="${truck.id}" data-val="16spd_crawler" ${!limits.allowCrawlerGearbox ? 'disabled' : ''}>
              ${limits.allowCrawlerGearbox ? `16-Spd Crawler (${fmt(GEARBOX_UPGRADES['16spd_crawler'].cost)})` : '16-Spd (Limit)'}
            </button>
          </div>
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px;">
          <div style="font-size:10px; font-weight:800; margin-bottom:6px;">Differential Ratio</div>
          <div style="display:flex; gap:6px;">
            <button class="btn ${curAxleRatio === 'highway_eco' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px;" data-act="repair-set-axle" data-id="${truck.id}" data-val="highway_eco">2.64 Eco Ratio</button>
            <button class="btn ${curAxleRatio === 'heavy_diff_lock' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px;" data-act="repair-set-axle" data-id="${truck.id}" data-val="heavy_diff_lock">3.42 Diff Lock (${fmt(AXLE_RATIO_UPGRADES['heavy_diff_lock'].cost)})</button>
          </div>
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px;">
          <div style="font-size:10px; font-weight:800; margin-bottom:6px;">Tire Compound</div>
          <div style="display:flex; gap:6px;">
            <button class="btn ${curTires === 'highway_eco' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px;" data-act="repair-set-tires" data-id="${truck.id}" data-val="highway_eco">Eco (${fmt(TIRE_UPGRADES['highway_eco'].cost)})</button>
            <button class="btn ${curTires === 'all_terrain_winter' ? 'gold' : 'alt'}" style="flex:1; padding:5px; font-size:10.5px;" data-act="repair-set-tires" data-id="${truck.id}" data-val="all_terrain_winter">Winter M+S (${fmt(TIRE_UPGRADES['all_terrain_winter'].cost)})</button>
          </div>
        </div>

        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:10px; font-weight:800;">Heavy-Duty Air-Ride Suspension</span>
              <span style="font-size:10.5px; font-weight:900; color:${hasSusp ? 'var(--grn)' : 'var(--mu)'};">${hasSusp ? 'INSTALLED' : 'STOCK'}</span>
            </div>
            <div style="font-size:10.5px; color:var(--mu); margin-top:2px;">-25% heavy load/road wear & -8% braking distance.</div>
          </div>
          ${!hasSusp ? `
            <button class="btn gold" style="width:100%; padding:5px; font-size:10.5px; font-weight:900;" data-act="repair-upgrade-susp" data-id="${truck.id}">INSTALL (${fmt(HEAVY_DUTY_SUSPENSION_COST)})</button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}
