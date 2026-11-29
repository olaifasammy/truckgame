import { LOCATIONS } from '../../data/world';

export type LandmassId =
  | 'africa_mainland'
  | 'madagascar'
  | 'cabo_verde'
  | 'comoros'
  | 'mauritius'
  | 'sao_tome'
  | 'seychelles'
  | 'europe_mainland'
  | 'great_britain'
  | 'ireland'
  | 'iceland'
  | 'cyprus'
  | 'malta'
  | 'americas_mainland'
  | 'hawaii'
  | 'asia_mainland'
  | 'japan'
  | 'korea_peninsula';

export interface ShortSeaCrossing {
  name: string;
  tollUsd: number;
  crossingHours: number;
}

const COUNTRY_LANDMASS_MAP: Record<string, LandmassId> = {
  'Madagascar': 'madagascar',
  'Cabo Verde': 'cabo_verde',
  'Comoros': 'comoros',
  'Mauritius': 'mauritius',
  'Sao Tome and Principe': 'sao_tome',
  'Seychelles': 'seychelles',
  'Iceland': 'iceland',
  'Cyprus': 'cyprus',
  'Malta': 'malta',
  'Ireland': 'ireland',
  'United Kingdom': 'great_britain',
  'Japan': 'japan',
  'South Korea': 'korea_peninsula'
};

const CITY_LANDMASS_OVERRIDES: Record<string, LandmassId> = {
  'BELFAST': 'ireland',
  'HONOLULU': 'hawaii'
};

/**
 * Explicit real-world Ro-Ro (Roll-on/Roll-off) freight ferry and undersea rail tunnel
 * corridors where heavy trucks legally cross narrow sea channels.
 * Deep-sea islands (Madagascar, Iceland, Cyprus, Japan, etc.) are intentionally excluded.
 */
const SHORT_SEA_CORRIDORS: Array<{
  a: LandmassId;
  b: LandmassId;
  crossing: ShortSeaCrossing;
}> = [
  {
    a: 'great_britain',
    b: 'europe_mainland',
    crossing: { name: 'Eurotunnel / Dover-Calais Ro-Ro', tollUsd: 380, crossingHours: 1.5 }
  },
  {
    a: 'great_britain',
    b: 'ireland',
    crossing: { name: 'Irish Sea Ro-Ro Ferry', tollUsd: 260, crossingHours: 2.0 }
  },
  {
    a: 'europe_mainland',
    b: 'malta',
    crossing: { name: 'Sicily-Malta Ro-Ro Ferry', tollUsd: 220, crossingHours: 1.5 }
  }
];

export function getCityLandmass(cityKey: string): LandmassId {
  const upper = (cityKey || '').toUpperCase();
  if (CITY_LANDMASS_OVERRIDES[upper]) {
    return CITY_LANDMASS_OVERRIDES[upper];
  }

  const loc = LOCATIONS[upper] || LOCATIONS[cityKey];
  if (!loc) return 'africa_mainland';

  if (COUNTRY_LANDMASS_MAP[loc.country]) {
    return COUNTRY_LANDMASS_MAP[loc.country];
  }

  if (loc.region === 'Europe') return 'europe_mainland';
  if (loc.region === 'America') return 'americas_mainland';
  if (loc.region === 'Asia') return 'asia_mainland';
  return 'africa_mainland';
}

export function getShortSeaCrossing(fromCity: string, toCity: string): ShortSeaCrossing | null {
  const lmA = getCityLandmass(fromCity);
  const lmB = getCityLandmass(toCity);
  if (lmA === lmB) return null;

  const link = SHORT_SEA_CORRIDORS.find(
    c => (c.a === lmA && c.b === lmB) || (c.a === lmB && c.b === lmA)
  );
  return link ? link.crossing : null;
}

export function isRoadReachable(fromCity: string, toCity: string): boolean {
  if (!fromCity || !toCity || fromCity === toCity) return false;
  const locA = LOCATIONS[fromCity];
  const locB = LOCATIONS[toCity];
  if (!locA || !locB) return false;
  if (locA.region !== locB.region) return false;

  const lmA = getCityLandmass(fromCity);
  const lmB = getCityLandmass(toCity);
  if (lmA === lmB) return true;

  return getShortSeaCrossing(fromCity, toCity) !== null;
}
