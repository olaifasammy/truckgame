import { ic } from '../../core/icons';
import { TRUCK_MODELS, TRAILER_PRICES } from '../../domain/trucks/trucks.data';
import { TrailerType, RegionName } from '../../domain/trucks/trucks.types';
import { slots } from '../../systems/offices';
import { getManufacturerLogoSvg } from '../../domain/trucks/trucks.logos';
import { MANUFACTURERS } from '../../data/dealership.data';
import { renderManufacturerCard, renderShowroomTruckCard } from './components';
import { renderConfiguratorModal } from './ConfiguratorModal';
import { renderTrailerDepot } from './TrailerDepotView';

export function renderDealership(S: any, state: any) {
  const { 
    dealershipSection, 
    activeShowroomBrand, 
    activeChassisFilter, 
    selectedModelKey,
    configQuantity,
    configTrailer,
    configColor,
    configRegion,
    configDestination,
    selectedTrailerHubId,
    buyConfirm,
    searchText
  } = state;

  const models = Object.entries(TRUCK_MODELS);
  const inspectedModel = selectedModelKey ? TRUCK_MODELS[selectedModelKey] : null;

  // Calculate totals for configurator modal
  const trailerPrice = configTrailer !== 'none' ? (TRAILER_PRICES[configTrailer as TrailerType] || 15000) : 0;
  const unitPrice = inspectedModel ? inspectedModel.price + trailerPrice : 0;
  const totalPrice = unitPrice * configQuantity;
  const canAfford = S.money >= totalPrice;
  const hasSpace = S.fleet.length + configQuantity <= slots(S);

  // ================= SHOWROOM VIEW (Single Manufacturer) =================
  if (activeShowroomBrand) {
    const info = MANUFACTURERS[activeShowroomBrand] || {
      name: activeShowroomBrand,
      region: 'Europe' as const,
      country: 'Global',
      city: 'HQ',
      founded: 1900,
      tagline: 'Precision Commercial Heavy Vehicles',
      description: 'Commercial class 8 transport and vocational chassis.'
    };

    let brandModels = models.filter(([_, m]) => m.brand === activeShowroomBrand);

    // Chassis filter
    if (activeChassisFilter === '4x2') {
      brandModels = brandModels.filter(([_, m]) => m.axle === '4x2');
    } else if (activeChassisFilter === '6x4') {
      brandModels = brandModels.filter(([_, m]) => m.axle === '6x4');
    } else if (activeChassisFilter === 'heavy') {
      brandModels = brandModels.filter(([_, m]) => m.axle === '8x4' || m.maxGVW >= 55);
    }

    return `
      <!-- Top Back Navigation -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <button class="btn alt" style="padding:6px 12px; font-size:11px; font-weight:800; display:flex; align-items:center; gap:6px;" data-act="close-showroom">
          ${ic('back')} ALL MANUFACTURERS
        </button>
        <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">
          FLEET BERTHS: <b style="color:var(--tx);">${S.fleet.length} / ${slots(S)}</b>
        </div>
      </div>

      <!-- Executive Showroom Hero Banner -->
      <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:20px; margin-bottom:16px; position:relative; overflow:hidden;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; border-bottom:1px solid var(--line); padding-bottom:14px;">
          <div style="display:flex; align-items:center; gap:16px;">
            <!-- Large Authentic Manufacturer Logo -->
            <div style="width:84px; height:56px; background:var(--bg); border:1px solid var(--line); border-radius:8px; display:grid; place-items:center; flex-shrink:0; padding:4px;">
              ${getManufacturerLogoSvg(activeShowroomBrand, 76, 48)}
            </div>
            <div>
              <div style="display:flex; align-items:center; gap:6px; font-size:10px; color:var(--gold); font-family:var(--font-mono); text-transform:uppercase; letter-spacing:1px; font-weight:800;">
                <span>OFFICIAL FACTORY SHOWROOM</span>
                <span>·</span>
                <span>${info.country.toUpperCase()}</span>
              </div>
              <h2 style="margin:2px 0 1px; font-size:24px; font-weight:900; color:var(--tx); letter-spacing:0.3px;">
                ${info.name}
              </h2>
              <div style="font-size:11px; color:var(--mu); font-weight:600;">
                ${info.city}, ${info.country} · Founded ${info.founded}
              </div>
            </div>
          </div>

          <!-- Showroom Lineup Count -->
          <div style="text-align:right;">
            <div style="font-size:9px; color:var(--mu); text-transform:uppercase; font-family:var(--font-mono);">LINEUP</div>
            <div style="font-size:18px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">
              ${brandModels.length}
            </div>
          </div>
        </div>

        <div style="font-size:12px; font-weight:700; color:var(--gold); margin-bottom:4px;">
          ${info.tagline}
        </div>
        <div style="font-size:11px; color:var(--mu); line-height:1.5; margin-bottom:14px;">
          ${info.description}
        </div>

        <!-- Showroom Statistics Bar -->
        <div style="display:flex; gap:20px; font-size:10px; font-family:var(--font-mono);">
          <div style="display:flex; flex-direction:column;">
            <span style="color:var(--mu); font-size:8px; text-transform:uppercase;">Regional Spec</span>
            <span style="color:var(--tx); font-weight:800;">${info.region.toUpperCase()} STANDARD</span>
          </div>
          <div style="display:flex; flex-direction:column;">
            <span style="color:var(--mu); font-size:8px; text-transform:uppercase;">Chassis Type</span>
            <span style="color:var(--tx); font-weight:800;">HEAVY COMMERCIAL</span>
          </div>
        </div>
      </div>

      <!-- Showroom Filters -->
      <div style="display:flex; gap:8px; margin-bottom:16px;">
        <button class="btn ${activeChassisFilter === 'all' ? 'gold' : 'alt'}" style="flex:1; padding:6px; font-size:9px; font-weight:800; border-radius:4px;" data-act="filter-chassis" data-chassis="all">ALL CHASSIS</button>
        <button class="btn ${activeChassisFilter === '4x2' ? 'gold' : 'alt'}" style="flex:1; padding:6px; font-size:9px; font-weight:800; border-radius:4px;" data-act="filter-chassis" data-chassis="4x2">4x2 HIGHWAY</button>
        <button class="btn ${activeChassisFilter === '6x4' ? 'gold' : 'alt'}" style="flex:1; padding:6px; font-size:9px; font-weight:800; border-radius:4px;" data-act="filter-chassis" data-chassis="6x4">6x4 HEAVY</button>
        <button class="btn ${activeChassisFilter === 'heavy' ? 'gold' : 'alt'}" style="flex:1; padding:6px; font-size:9px; font-weight:800; border-radius:4px;" data-act="filter-chassis" data-chassis="heavy">SPECIAL HAUL</button>
      </div>

      <!-- Model Grid -->
      <div style="display:flex; flex-direction:column;">
        ${brandModels.map(([k, m]) => renderShowroomTruckCard(S, k, m)).join('')}
      </div>

      ${renderConfiguratorModal(S, selectedModelKey, inspectedModel, {
        quantity: configQuantity,
        trailer: configTrailer,
        color: configColor ?? null,
        region: configRegion,
        destination: configDestination,
        buyConfirm: buyConfirm
      }, totalPrice, canAfford, hasSpace)}
      <div style="height:20px;"></div>
    `;
  }

  // ================= MAIN DIRECTORY VIEW =================
  const regions = [
    { label: 'European Heavy Commercials', region: 'Europe', brands: ['Scania', 'Volvo', 'Mercedes-Benz', 'MAN', 'DAF', 'Iveco'] },
    { label: 'American Long-Haul & Next-Gen', region: 'America', brands: ['Kenworth', 'Peterbilt', 'Freightliner', 'Mack', 'Tesla', 'Nikola'] },
    { label: 'Asian Precision & Hydrogen Logistics', region: 'Asia', brands: ['Hino', 'Isuzu', 'Hyundai'] }
  ].filter(r => r.brands.some(b => MANUFACTURERS[b]?.region === r.region));

  return `
    <!-- Dealership Top Banner & Section Navigation -->
    <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:12px 16px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">
      <div>
        <div style="font-size:9px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
          COMMERCIAL OEM VEHICLE & TRAILER DEALERSHIP
        </div>
        <div style="font-size:14px; font-weight:900; color:var(--tx); margin-top:1px;">
          ${dealershipSection === 'tractors' ? 'Heavy Commercial Tractor Showrooms' : 'Commercial Trailer Equipment Depot'}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:8px; color:var(--mu); text-transform:uppercase; font-family:var(--font-mono);">FLEET / TRAILERS</div>
        <div style="font-size:12px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">
          ${S.fleet.length}/${slots(S)} Tractors · <span style="color:var(--gold);">${(S.trailers || []).length} Trailers in Yard</span>
        </div>
      </div>
    </div>

    <!-- Department Toggle Bar -->
    <div style="display:flex; gap:8px; margin-bottom:14px;">
      <button class="btn ${dealershipSection === 'tractors' ? 'gold' : 'alt'}" style="flex:1; padding:8px 12px; font-size:11px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="dealership-section" data-section="tractors">
        ${ic('truck')} OEM TRACTOR SHOWROOMS
      </button>
      <button class="btn ${dealershipSection === 'trailers' ? 'gold' : 'alt'}" style="flex:1; padding:8px 12px; font-size:11px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; display:flex; align-items:center; justify-content:center; gap:6px;" data-act="dealership-section" data-section="trailers">
        🏗️ TRAILER EQUIPMENT DEPOT
      </button>
    </div>

    ${dealershipSection === 'tractors' ? `
      <!-- Global Search -->
      <div style="margin-bottom:14px; position:relative;">
        <input type="text" placeholder="Search manufacturers, regions or descriptions..." value="${searchText}" data-act="dealership-search" style="width:100%; background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:10px 14px 10px 36px; color:var(--tx); font-size:11px; font-weight:600; outline:none; transition:border-color 0.2s;" oninput="this.dispatchEvent(new CustomEvent('change', {bubbles:true, detail:{value:this.value}}))">
        <div style="position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--mu); font-size:14px;">${ic('search')}</div>
        ${searchText ? `<button style="position:absolute; right:10px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--mu); cursor:pointer;" onclick="this.previousElementSibling.previousElementSibling.value=''; this.previousElementSibling.previousElementSibling.dispatchEvent(new CustomEvent('change', {bubbles:true, detail:{value:''}}))">✕</button>` : ''}
      </div>
    ` : ''}

    ${dealershipSection === 'trailers' ? renderTrailerDepot(S, selectedTrailerHubId) : `
      <!-- Manufacturers categorized by Region -->
      ${(() => {
        const filteredRegions = regions.map(r => ({
          ...r,
          brands: r.brands.filter(b => {
            if (!searchText) return true;
            const info = MANUFACTURERS[b];
            const search = searchText.toLowerCase();
            return b.toLowerCase().includes(search) || 
                   info.description.toLowerCase().includes(search) || 
                   info.tagline.toLowerCase().includes(search) ||
                   info.region.toLowerCase().includes(search) ||
                   info.country.toLowerCase().includes(search);
          })
        })).filter(r => r.brands.length > 0);

        if (filteredRegions.length === 0) {
          return `
            <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:40px 20px; text-align:center; color:var(--mu); font-size:12px; font-family:var(--font-mono); margin-top:20px;">
              <div style="font-size:24px; margin-bottom:12px;">🔍</div>
              <div style="color:var(--gold); font-weight:800; margin-bottom:8px; text-transform:uppercase;">No Results Found</div>
              No manufacturers matching "<b>${searchText}</b>" were found in the current regional catalog.
            </div>
          `;
        }

        return filteredRegions.map(r => `
          <div style="margin:16px 0 8px; font-size:10px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase; display:flex; align-items:center; gap:8px;">
            <span>${r.label}</span>
            <span style="flex:1; height:1px; background:var(--s2);"></span>
          </div>
          ${r.brands.map(brandKey => {
            const info = MANUFACTURERS[brandKey];
            if (!info) return '';
            return renderManufacturerCard(brandKey, info, models);
          }).join('')}
        `).join('');
      })()}
    `}

    ${renderConfiguratorModal(S, selectedModelKey, inspectedModel, {
      quantity: configQuantity,
      trailer: configTrailer,
      region: configRegion,
      destination: configDestination,
      buyConfirm: buyConfirm
    }, totalPrice, canAfford, hasSpace)}
    <div style="height:20px;"></div>
  `;
}
