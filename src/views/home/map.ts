import { LOCATIONS, RegionName, LocationInfo } from '../../data/world';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
import { refresh } from '../../core/store';
import { openTelematicsModal } from '../telematics-modal';
import { homeState } from './state';
import { ic } from '../../core/icons';
import { getTruckCode } from '../../domain/trucks/registration';

if (typeof window !== 'undefined') {
  (window as any).__openTelem = openTelematicsModal;
}
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const ROAD_GEOMETRIES: Record<string, [number, number][]> = {
  // Africa Corridors
  'LAGOS-IBADAN': [[6.5244, 3.3792], [6.6500, 3.4200], [6.8500, 3.6500], [7.1500, 3.8500], [7.3775, 3.9470]],
  'LAGOS-ABUJA': [[6.5244, 3.3792], [6.9000, 3.8000], [7.5000, 4.8000], [8.1000, 5.9000], [8.6000, 6.8000], [9.0765, 7.3986]],
  'ABUJA-KANO': [[9.0765, 7.3986], [9.8000, 7.7000], [10.5000, 7.4500], [11.2000, 7.8000], [12.0022, 8.5919]],
  'KANO-MAIDUGURI': [[12.0022, 8.5919], [11.8000, 9.8000], [11.7500, 11.0000], [11.8500, 12.2000], [11.8333, 13.1500]],
  'LAGOS-ENUGU': [[6.5244, 3.3792], [6.6000, 4.5000], [6.3500, 5.6000], [6.2000, 6.7000], [6.4584, 7.5464]],
  'ENUGU-ABUJA': [[6.4584, 7.5464], [7.3000, 7.5000], [8.2000, 7.6000], [9.0765, 7.3986]],

  // Europe Corridors
  'ROTTERDAM-MUNICH': [[51.9244, 4.4777], [51.4300, 6.8800], [50.1100, 8.6800], [49.4500, 11.0700], [48.1351, 11.5820]],
  'MUNICH-INNSBRUCK': [[48.1351, 11.5820], [47.8500, 11.6000], [47.5000, 11.8000], [47.2692, 11.4041]],
  'ROTTERDAM-LYON': [[51.9244, 4.4777], [50.8500, 4.3500], [49.0000, 2.5000], [47.3000, 5.0000], [45.7640, 4.8357]],
  'MUNICH-GOTHENBURG': [[48.1351, 11.5820], [52.5200, 13.4000], [54.1500, 12.1000], [55.6000, 13.0000], [57.7088, 11.9746]],

  // America Corridors
  'CHICAGO-DENVER': [[41.8781, -87.6298], [41.6000, -93.6000], [41.2500, -95.9300], [40.8000, -99.8000], [41.1400, -104.8000], [39.7392, -104.9903]],
  'CHICAGO-DALLAS': [[41.8781, -87.6298], [38.6200, -90.1900], [34.7400, -92.2800], [33.4200, -94.0400], [32.7767, -96.7970]],
  'DALLAS-LOS_ANGELES': [[32.7767, -96.7970], [31.7600, -106.4800], [32.2200, -110.9700], [33.4400, -112.0700], [33.7200, -116.2000], [34.0522, -118.2437]],
  'DENVER-SALT_LAKE_CITY': [[39.7392, -104.9903], [39.6300, -106.0000], [39.0600, -108.5500], [40.7608, -111.8910]],
  'SALT_LAKE_CITY-LOS_ANGELES': [[40.7608, -111.8910], [37.1000, -113.5800], [36.1700, -115.1300], [34.8900, -117.0100], [34.0522, -118.2437]],

  // Asia Corridors
  'TOKYO-NAGOYA': [[35.6762, 139.6503], [35.4400, 139.6300], [35.1500, 138.6800], [34.7000, 137.7300], [35.1815, 136.9066]],
  'TOKYO-NAGANO': [[35.6762, 139.6503], [35.8600, 139.6400], [36.3200, 139.0000], [36.6485, 138.1942]],
  'SHANGHAI-ALMATY': [[31.2304, 121.4737], [34.2600, 108.9400], [36.0600, 103.8300], [43.8200, 87.6100], [43.2220, 76.8512]],
  'NAGOYA-SHANGHAI': [[35.1815, 136.9066], [33.5900, 130.4000], [31.2304, 121.4737]]
};

/**
 * Get natural curved road route waypoints between any two city keys synchronously
 */
function getRouteWaypoints(fromKey: string, toKey: string): [number, number][] {
  const pairKey = `${fromKey}-${toKey}`;
  const revKey = `${toKey}-${fromKey}`;
  if (ROAD_GEOMETRIES[pairKey]) return ROAD_GEOMETRIES[pairKey];
  if (ROAD_GEOMETRIES[revKey]) return [...ROAD_GEOMETRIES[revKey]].reverse();

  const f = LOCATIONS[fromKey], t = LOCATIONS[toKey];
  if (!f || !t) return [];

  const pts: [number, number][] = [];
  const steps = 12;
  const lat1 = f.latLng[0], lng1 = f.latLng[1];
  const lat2 = t.latLng[0], lng2 = t.latLng[1];

  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const dLat = lat2 - lat1, dLng = lng2 - lng1;

  const perpLat = -dLng * 0.12;
  const perpLng = dLat * 0.12;

  const ctrlLat = midLat + perpLat;
  const ctrlLng = midLng + perpLng;

  for (let i = 0; i <= steps; i++) {
    const tVal = i / steps;
    const lat = (1 - tVal) * (1 - tVal) * lat1 + 2 * (1 - tVal) * tVal * ctrlLat + tVal * tVal * lat2;
    const lng = (1 - tVal) * (1 - tVal) * lng1 + 2 * (1 - tVal) * tVal * ctrlLng + tVal * tVal * lng2;
    pts.push([+lat.toFixed(5), +lng.toFixed(5)]);
  }

  ROAD_GEOMETRIES[pairKey] = pts;
  return pts;
}

let leafletMapInstance: any = null;
let leafletMarkersGroup: any = null;
let leafletLinesGroup: any = null;
let lastContainer: HTMLElement | null = null;
let lastRegion = '';
let lastTileUrl = '';
let latestStoreRef: any = null;

const DARK_BASEMAP_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TOPO_BASEMAP_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

/**
 * Sync Leaflet Map state with Game Store synchronously and reliably
 */
export function syncLeafletMap(S: any) {
  latestStoreRef = S;
  const container = document.getElementById('leaflet-map-container');
  if (!container || typeof L === 'undefined') return;

  if (lastContainer !== container) {
    if (leafletMapInstance) {
      try {
        leafletMapInstance.off();
        leafletMapInstance.remove();
      } catch (e) {
        console.warn('Map: Cleanup error', e);
      }
      leafletMapInstance = null;
      leafletMarkersGroup = null;
      leafletLinesGroup = null;
      lastTileUrl = '';
    }
    lastContainer = container;
    lastRegion = '';
  }

  const currentRegion = homeState.selectedRegion;
  const activeLayer = homeState.mapLayer || 'all';
  const mapStyle = homeState.mapStyle || 'dark';
  const openId = homeState.openJobId;
  const oj = (S.jobs || []).find((j: any) => j.id === openId);
  const ends = oj ? [oj.from, oj.to] : [];
  const ownedHubIds = S.depots || ['hub_lagos'];

  const targetTileUrl = mapStyle === 'satellite' ? TOPO_BASEMAP_URL : DARK_BASEMAP_URL;

  if (!leafletMapInstance) {
    leafletMapInstance = L.map(container, {
      center: [22.0, 12.0],
      zoom: 2,
      minZoom: 2,
      maxZoom: 15,
      zoomControl: false,
      attributionControl: false,
      fadeAnimation: true,
      markerZoomAnimation: false,
      trackResize: true,
      preferCanvas: true
    });

    L.control.zoom({ position: 'bottomright' }).addTo(leafletMapInstance);
    leafletLinesGroup = L.layerGroup().addTo(leafletMapInstance);
    leafletMarkersGroup = L.layerGroup().addTo(leafletMapInstance);

    leafletMapInstance.on('zoomend', () => {
      if (latestStoreRef) syncLeafletMap(latestStoreRef);
    });

    setTimeout(() => {
      if (leafletMapInstance) {
        try {
          leafletMapInstance.invalidateSize();
        } catch (e) {}
      }
    }, 100);
  }

  if (lastTileUrl !== targetTileUrl) {
    leafletMapInstance.eachLayer((layer: any) => {
      if (layer instanceof L.TileLayer) {
        leafletMapInstance.removeLayer(layer);
      }
    });

    L.tileLayer(targetTileUrl, {
      subdomains: 'abc',
      maxZoom: 15,
      className: mapStyle === 'satellite' ? 'sat-map-tiles' : 'tactical-dark-tiles'
    }).addTo(leafletMapInstance);
    lastTileUrl = targetTileUrl;
  }

  if (currentRegion !== lastRegion && currentRegion !== 'All') {
    if (currentRegion === 'Africa') leafletMapInstance.flyTo([9.0, 8.0], 5, { animate: true });
    else if (currentRegion === 'Europe') leafletMapInstance.flyTo([50.5, 10.0], 5, { animate: true });
    else if (currentRegion === 'America') leafletMapInstance.flyTo([38.0, -96.0], 4, { animate: true });
    else if (currentRegion === 'Asia') leafletMapInstance.flyTo([35.0, 105.0], 4, { animate: true });
    lastRegion = currentRegion;
  } else if (currentRegion !== lastRegion && currentRegion === 'All' && !homeState.inspectCity) {
    leafletMapInstance.flyTo([22.0, 12.0], 2, { animate: true });
    lastRegion = currentRegion;
  } else if (leafletMapInstance) {
    try {
      leafletMapInstance.invalidateSize();
    } catch (e) {}
  }

  const currentZoom = leafletMapInstance.getZoom ? leafletMapInstance.getZoom() : 2;

  const visibleEntries = Object.entries(LOCATIONS).filter(([_, loc]) => {
    if (currentRegion === 'All') return true;
    return loc.region === currentRegion;
  });
  const cityKeys = visibleEntries.map(([k]) => k);

  // Predefined Regional Highway Corridors
  const CORRIDORS: { from: string; to: string; region: RegionName }[] = [
    // --- AFRICA REGION ---
    { from: 'LAGOS', to: 'IBADAN', region: 'Africa' },
    { from: 'IBADAN', to: 'ILORIN', region: 'Africa' },
    { from: 'ILORIN', to: 'KADUNA', region: 'Africa' },
    { from: 'KADUNA', to: 'KANO', region: 'Africa' },
    { from: 'KADUNA', to: 'SOKOTO', region: 'Africa' },
    { from: 'KADUNA', to: 'JOS', region: 'Africa' },
    { from: 'JOS', to: 'BAUCHI', region: 'Africa' },
    { from: 'BAUCHI', to: 'MAIDUGURI', region: 'Africa' },
    { from: 'LAGOS', to: 'BENIN_CITY', region: 'Africa' },
    { from: 'BENIN_CITY', to: 'LOKOJA', region: 'Africa' },
    { from: 'LOKOJA', to: 'ABUJA', region: 'Africa' },
    { from: 'LOKOJA', to: 'MAKURDI', region: 'Africa' },
    { from: 'MAKURDI', to: 'ENUGU', region: 'Africa' },
    { from: 'ENUGU', to: 'PORT_HARCOURT', region: 'Africa' },
    { from: 'PORT_HARCOURT', to: 'UYO', region: 'Africa' },
    { from: 'UYO', to: 'CALABAR', region: 'Africa' },
    { from: 'CALABAR', to: 'ENUGU', region: 'Africa' },
    { from: 'PORT_HARCOURT', to: 'BENIN_CITY', region: 'Africa' },
    { from: 'KANO', to: 'KATSINA', region: 'Africa' },
    { from: 'BAUCHI', to: 'YOLA', region: 'Africa' },
    { from: 'ABUJA', to: 'MINNA', region: 'Africa' },
    { from: 'MINNA', to: 'KADUNA', region: 'Africa' },
    { from: 'MINNA', to: 'ILORIN', region: 'Africa' },
    { from: 'LAGOS', to: 'COTONOU', region: 'Africa' },
    { from: 'COTONOU', to: 'LOME', region: 'Africa' },
    { from: 'LOME', to: 'ACCRA', region: 'Africa' },
    { from: 'LAGOS', to: 'ABUJA', region: 'Africa' },
    { from: 'ENUGU', to: 'ABUJA', region: 'Africa' },

    // --- EUROPE REGION ---
    { from: 'ROTTERDAM', to: 'MUNICH', region: 'Europe' },
    { from: 'MUNICH', to: 'INNSBRUCK', region: 'Europe' },
    { from: 'ROTTERDAM', to: 'LYON', region: 'Europe' },
    { from: 'MUNICH', to: 'GOTHENBURG', region: 'Europe' },
    { from: 'LYON', to: 'MUNICH', region: 'Europe' },

    // --- AMERICA REGION ---
    { from: 'CHICAGO', to: 'DENVER', region: 'America' },
    { from: 'CHICAGO', to: 'DALLAS', region: 'America' },
    { from: 'DALLAS', to: 'LOS_ANGELES', region: 'America' },
    { from: 'DENVER', to: 'SALT_LAKE_CITY', region: 'America' },
    { from: 'SALT_LAKE_CITY', to: 'LOS_ANGELES', region: 'America' },
    { from: 'CHICAGO', to: 'SALT_LAKE_CITY', region: 'America' },

    // --- ASIA REGION ---
    { from: 'TOKYO', to: 'NAGOYA', region: 'Asia' },
    { from: 'TOKYO', to: 'NAGANO', region: 'Asia' },
    { from: 'SHANGHAI', to: 'ALMATY', region: 'Asia' },
    { from: 'NAGOYA', to: 'SHANGHAI', region: 'Asia' }
  ];

  const visibleCorridors = CORRIDORS.filter(c => currentRegion === 'All' || c.region === currentRegion);

  const drawJobs = (activeLayer === 'all' || activeLayer === 'hubs') 
    ? S.jobs.filter((j: any) => currentRegion === 'All' || cityKeys.includes(j.from) || cityKeys.includes(j.to))
    : [];
  
  const drawActive = (activeLayer === 'all' || activeLayer === 'active')
    ? (S.active || []).filter((j: any) => currentRegion === 'All' || cityKeys.includes(j.from) || cityKeys.includes(j.to))
    : [];

  // Clear map layers before rendering new state
  leafletLinesGroup.clearLayers();
  leafletMarkersGroup.clearLayers();

  // 1. Draw Network Freight Highway Corridors (Clean, realistic highway casing)
  visibleCorridors.forEach(c => {
    const pts = getRouteWaypoints(c.from, c.to);
    if (pts.length < 2) return;

    L.polyline(pts, {
      color: '#0f172a',
      weight: 3.5,
      opacity: 0.45
    }).addTo(leafletLinesGroup);

    L.polyline(pts, {
      color: 'var(--blu)',
      weight: 1.4,
      opacity: 0.32
    }).addTo(leafletLinesGroup);
  });

  // 2. Render Open/Selected Job Offer Route Highlight
  drawJobs.forEach((j: any) => {
    if (j.id !== openId) return;
    const pts = getRouteWaypoints(j.from, j.to);
    if (pts.length < 2) return;
    L.polyline(pts, {
      color: '#0f172a',
      weight: 7,
      opacity: 0.65
    }).addTo(leafletLinesGroup);
    L.polyline(pts, {
      color: '#f59e0b',
      weight: 3.5,
      opacity: 0.95,
      dashArray: '10, 6',
      className: 'map-dash-flow'
    }).addTo(leafletLinesGroup);
  });

  // 3. Render Active Transit Lines (Completed vs Remaining) & Moving Trucks
  const now = Date.now();
  const activeRouteCities = new Set<string>();
  drawActive.forEach((j: any) => {
    activeRouteCities.add(j.from);
    activeRouteCities.add(j.to);
    const pts = getRouteWaypoints(j.from, j.to);
    if (pts.length < 2) return;

    // Interpolate truck position along waypoints
    const startMs = j.start || j.startTime || (now - 60000);
    const endMs = j.end || (startMs + ((j.km || 200) / 60) * 3600 * 1000);
    const totalDuration = Math.max(1000, endMs - startMs);
    const elapsed = Math.max(0, now - startMs);
    const pct = Math.min(0.99, Math.max(0.01, elapsed / totalDuration));

    const pointCount = pts.length;
    const targetIndex = Math.floor(pct * (pointCount - 1));
    const nextIndex = Math.min(pointCount - 1, targetIndex + 1);
    const segmentPct = (pct * (pointCount - 1)) - targetIndex;
    
    const p1 = pts[targetIndex], p2 = pts[nextIndex];
    const curLat = p1[0] + (p2[0] - p1[0]) * segmentPct;
    const curLng = p1[1] + (p2[1] - p1[1]) * segmentPct;

    // Split route into completed (solid emerald) and remaining (subtle dashed)
    const completedPts: [number, number][] = [...pts.slice(0, targetIndex + 1), [curLat, curLng]];
    const remainingPts: [number, number][] = [[curLat, curLng], ...pts.slice(nextIndex)];

    if (completedPts.length >= 2) {
      L.polyline(completedPts, {
        color: '#10b981',
        weight: 3.5,
        opacity: 0.9
      }).addTo(leafletLinesGroup);
    }
    if (remainingPts.length >= 2) {
      L.polyline(remainingPts, {
        color: 'var(--grn)',
        weight: 2,
        opacity: 0.55,
        dashArray: '6, 6'
      }).addTo(leafletLinesGroup);
    }

    // Bearing angle for directional arrow
    const dLng = (p2[1] - p1[1]) * Math.PI / 180;
    const lat1 = p1[0] * Math.PI / 180, lat2 = p2[0] * Math.PI / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    const bearing = Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360);

    const truckId = j.truck || j.truckId || 1;
    const truckObj = (S.fleet || []).find((t: any) => t.id === truckId);
    const driverObj = (S.drivers || []).find((d: any) => d.id === (truckObj?.driverId));
    const driverName = driverObj ? driverObj.name : (truckObj ? truckObj.name : `Rig #${truckId}`);
    const pctDisplay = Math.round(pct * 100);

    const truckIcon = L.divIcon({
      html: `
        <div style="width:22px; height:22px; display:grid; place-items:center; cursor:pointer; transform:rotate(${bearing}deg); transition:transform 0.4s linear;" data-act="open-telematics" data-id="${truckId}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style="filter:drop-shadow(0 0 6px rgba(245,158,11,0.9));">
            <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="#f59e0b" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
          </svg>
        </div>`,
      className: 'custom-truck-marker',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    const popupHtml = `
      <div style="font-family:sans-serif; padding:4px; color:var(--tx); min-width:190px;">
        <div style="font-size:11px; font-weight:900; color:#10b981; text-transform:uppercase; display:flex; justify-content:space-between; align-items:center;">
          <span>🚚 ${driverName}</span>
          <span style="font-family:var(--font-mono); font-size:9px; color:#0d9488;">${pctDisplay}%</span>
        </div>
        <div style="font-size:10px; color:var(--mu); margin-top:2px; font-weight:700;">
          Unit ${truckObj ? getTruckCode(truckObj) : truckId} · ${truckObj ? truckObj.name : 'Heavy Duty Rig'} ${truckObj?.regNo ? `[${truckObj.regNo}]` : ''}
        </div>
        <div style="font-size:9px; color:var(--mu); margin-top:4px;">
          Assigned Driver: <b style="color:var(--tx);">${driverName}</b>
        </div>
        <div style="font-size:9px; color:var(--mu); margin-top:2px;">
          Consignment: <b style="color:#0d9488;">${j.cargo || 'Freight'}</b> (${j.from} → ${j.to})
        </div>
        <div style="margin-top:6px; height:4px; background:var(--s2); border-radius:2px; overflow:hidden;">
          <div style="width:${pctDisplay}%; height:100%; background:#10b981;"></div>
        </div>
        <button style="margin-top:8px; width:100%; padding:6px; background:#0d9488; color:#ffffff; border:none; border-radius:4px; font-size:9px; font-weight:800; cursor:pointer; font-family:var(--font-mono);" onclick="window.__openTelem?.(${truckId})">
          🛰️ OPEN TELEMATICS
        </button>
      </div>
    `;

    const marker = L.marker([curLat, curLng], { icon: truckIcon }).addTo(leafletMarkersGroup);
    marker.bindPopup(popupHtml, { className: 'dark-telematics-popup' });
    marker.on('click', () => {
      openTelematicsModal(truckId);
    });
  });

  // 4. Render City & Hub Markers (Zoom-aware smart labels to prevent screen clutter)
  visibleEntries.forEach(([c, loc]) => {
    const isSelectedEnd = ends.includes(c);
    const isInspected = homeState.inspectCity === c;
    const isActiveEnd = activeRouteCities.has(c);
    const matchingHub = REGIONAL_HUBS.find(h => h.city === c);
    const isOwnedHub = !!(matchingHub && ownedHubIds.includes(matchingHub.id));
    const weatherIcon = loc.typicalWeather === 'snow' ? '❄️' : loc.typicalWeather === 'rain' ? '🌧️' : loc.typicalWeather === 'heatwave' ? '🔥' : loc.typicalWeather === 'fog' ? '🌫️' : '☀️';

    // Show permanent pill label only for priority nodes when zoomed out, or all cities when zoomed in (>= 6)
    const showLabel = isOwnedHub || isSelectedEnd || isInspected || (isActiveEnd && currentZoom >= 4) || currentZoom >= 6 || activeLayer === 'weather';

    const dotHtml = isOwnedHub
      ? `<div style="width:16px; height:16px; margin:auto; border-radius:50%; background:#f59e0b; border:2px solid #fff; box-shadow:0 0 10px rgba(245,158,11,0.85); display:grid; place-items:center; font-size:9px;">${matchingHub.icon}</div>`
      : isSelectedEnd || isInspected
        ? `<div style="width:11px; height:11px; margin:auto; border-radius:50%; background:#f59e0b; border:2px solid #fff; box-shadow:0 0 8px rgba(245,158,11,0.75);"></div>`
        : `<div style="width:7px; height:7px; margin:auto; border-radius:50%; background:${isActiveEnd ? '#10b981' : '#60a5fa'}; border:1.5px solid rgba(255,255,255,0.85); box-shadow:0 1px 4px rgba(0,0,0,0.7);"></div>`;

    const labelHtml = showLabel
      ? `<div style="display:inline-block; font-size:8.5px; font-weight:800; letter-spacing:0.2px; color:${isOwnedHub ? 'var(--gold)' : isSelectedEnd ? 'var(--gold-dim)' : 'var(--tx)'}; background:var(--glass-bg); border:1px solid ${isOwnedHub ? 'var(--gold)' : 'var(--line)'}; padding:1px 5px; border-radius:4px; font-family:var(--font-mono); margin-top:2px; white-space:nowrap; pointer-events:none; box-shadow:var(--shadow-sm);">${loc.name}${activeLayer === 'weather' ? ` ${weatherIcon}` : ''}</div>`
      : '';

    const markerIcon = L.divIcon({
      html: `<div style="display:flex; flex-direction:column; align-items:center; cursor:pointer;">${dotHtml}${labelHtml}</div>`,
      className: 'custom-city-marker',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    const cityMarker = L.marker(loc.latLng, { icon: markerIcon }).addTo(leafletMarkersGroup);
    if (!showLabel) {
      cityMarker.bindTooltip(`${loc.name}${matchingHub ? ' (Hub)' : ''}`, {
        direction: 'top',
        offset: [0, -6],
        className: 'map-city-tooltip'
      });
    }
    cityMarker.on('click', (e: any) => {
      L.DomEvent.stopPropagation(e);
      homeState.inspectCity = homeState.inspectCity === c ? null : c;
      refresh();
    });
  });
}

export function renderMap(S: any) {
  const oj = S.jobs.find((j: any) => j.id === homeState.openJobId);
  const mapStyle = homeState.mapStyle || 'dark';
  const mapHeight = homeState.mapExpanded ? 'max(580px, calc(100vh - 165px))' : 'clamp(400px, 56vh, 560px)';
  const activeCount = (S.active || []).length;
  const auctionCount = (S.auctions || []).length;

  // Trigger map sync and invalidateSize after height transition
  setTimeout(() => {
    syncLeafletMap(S);
    if (leafletMapInstance) {
      setTimeout(() => leafletMapInstance?.invalidateSize(), 220);
    }
  }, 50);

  return `
    <div class="mapc" style="position:relative; background:var(--bg); border:1px solid var(--line); border-radius:18px; margin-bottom:16px; overflow:hidden; box-shadow:var(--shadow-md);">
      <div style="position:relative;">
        <div id="leaflet-map-container" style="width: 100%; height: ${mapHeight}; background:var(--bg); transition: height 0.2s ease;"></div>

        <!-- Top-Left Floating App Controls -->
        <div style="position:absolute; top:12px; left:12px; z-index:460; display:flex; align-items:center; gap:6px;">
          <button class="btn ${mapStyle === 'dark' ? 'gold' : 'alt'}" style="padding:7px 11px; font-size:11px; font-weight:800; border-radius:999px; box-shadow:var(--shadow-sm); backdrop-filter:blur(8px);" data-act="set-map-style" data-style="${mapStyle === 'dark' ? 'satellite' : 'dark'}">${mapStyle === 'dark' ? '🗺️ MAP' : '⛰️ TOPO'}</button>
          <button class="btn alt" style="padding:7px 11px; font-size:11px; font-weight:800; border-radius:999px; box-shadow:var(--shadow-sm); backdrop-filter:blur(8px);" data-act="toggle-map-expand" title="Expand / Collapse Map">${homeState.mapExpanded ? '⤡ COMPACT' : '⤢ EXPAND'}</button>
        </div>

        <!-- Top-Right Floating Live Fleet Status Pill -->
        <div style="position:absolute; top:12px; right:12px; z-index:460; display:flex; align-items:center; gap:7px; background:var(--glass-bg); backdrop-filter:blur(10px); border:1px solid var(--line); border-radius:999px; padding:7px 12px; box-shadow:var(--shadow-sm);">
          <span style="width:8px; height:8px; border-radius:50%; background:var(--grn); display:inline-block;" class="map-pulse"></span>
          <span style="font-size:11px; font-weight:800; color:var(--tx); letter-spacing:0.3px;">
            ${oj ? `${oj.from} → ${oj.to}` : `${activeCount} EN ROUTE`}
          </span>
        </div>

        <!-- Bottom-Left Floating Auctions Jump Pill -->
        <button onclick="document.getElementById('auctions-section')?.scrollIntoView({behavior:'smooth'})" style="position:absolute; bottom:12px; left:12px; z-index:460; display:flex; align-items:center; gap:6px; background:var(--glass-bg); backdrop-filter:blur(10px); border:1px solid var(--gold); border-radius:999px; padding:7px 13px; font-size:11px; font-weight:800; color:var(--gold); box-shadow:var(--shadow-sm); cursor:pointer;">
          📋 Auctions (${auctionCount}) ↓
        </button>
      </div>

      ${renderCityInspectPanel(S)}
    </div>
  `;
}

function renderCityInspectPanel(S: any): string {
  const cityKey = homeState.inspectCity;
  if (!cityKey) return '';
  const loc = LOCATIONS[cityKey];
  if (!loc) return '';

  const ownedHubIds: string[] = S.depots || ['hub_lagos'];
  const matchingHub = REGIONAL_HUBS.find(h => h.city === cityKey);
  const isOwnedHub = !!(matchingHub && ownedHubIds.includes(matchingHub.id));

  const weatherIcon = loc.typicalWeather === 'snow' ? '❄️' : loc.typicalWeather === 'rain' ? '🌧️' : loc.typicalWeather === 'heatwave' ? '🔥' : loc.typicalWeather === 'fog' ? '🌫️' : '☀️';
  const trucksHere = (S.fleet || []).filter((t: any) => t.loc === cityKey && t.status === 'idle').length;
  const activeToOrFrom = (S.active || []).filter((j: any) => j.from === cityKey || j.to === cityKey).length;
  const jobsHere = (S.jobs || []).filter((j: any) => j.from === cityKey || j.to === cityKey).length;

  return `
    <div style="padding:10px 12px; background:var(--s1); border-top:1px solid var(--line);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-size:13px; font-weight:800; color:var(--tx);">${loc.name}</span>
            <span style="font-size:10px; color:var(--mu);">${loc.country} · ${loc.region}</span>
            ${isOwnedHub
              ? `<span style="font-size:8.5px; font-weight:800; color:#ffffff; background:#0d9488; padding:1px 6px; border-radius:4px;">${matchingHub?.icon || '🏛️'} OWNED HUB</span>`
              : matchingHub
                ? `<span style="font-size:8.5px; font-weight:800; color:#0f766e; background:rgba(13,148,136,0.12); border:1px solid rgba(13,148,136,0.35); padding:1px 6px; border-radius:4px;">${matchingHub.icon} REGIONAL HUB</span>`
                : ''}
          </div>
          ${loc.description ? `<div style="font-size:10px; color:var(--mu); margin-top:4px; line-height:1.4;">${loc.description}</div>` : ''}
        </div>
        <button class="btn alt" style="padding:2px 7px; font-size:10px; border-radius:4px; flex-shrink:0;" data-act="close-city-inspect">✕</button>
      </div>

      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-top:8px;">
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:5px 7px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">Weather</div>
          <div style="font-size:10px; font-weight:800; color:var(--tx); margin-top:1px;">${weatherIcon} ${loc.avgTemp ?? 22}°C</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:5px 7px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">Terrain</div>
          <div style="font-size:10px; font-weight:800; color:var(--tx); margin-top:1px;">${loc.elevation ?? 0}m · ${loc.roadGrade ?? 1}%</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:5px 7px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">Idle Rigs</div>
          <div style="font-size:10px; font-weight:800; color:var(--blu); margin-top:1px;">${trucksHere} unit(s)</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:5px 7px;">
          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">Traffic</div>
          <div style="font-size:10px; font-weight:800; color:var(--grn); margin-top:1px;">${activeToOrFrom} active · ${jobsHere} jobs</div>
        </div>
      </div>
    </div>
  `;
}
