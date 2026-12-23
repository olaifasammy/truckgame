import { RegionName } from '../../data/world';

export const homeState = {
  openJobId: null as number | null,
  selectedRegion: 'All' as RegionName | 'All',
  inspectCity: null as string | null,
  mapLayer: 'all' as 'all' | 'active' | 'hubs' | 'weather',
  mapStyle: 'dark' as 'dark' | 'satellite',
  mapViewMode: '2d' as '2d' | 'city' | 'globe',
  mapExpanded: false as boolean,
  showCentralLog: false as boolean,
  zoomLevel: 1 as number,
  panX: 0 as number,
  panY: 0 as number
};
