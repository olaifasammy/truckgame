import { GameState } from '../../types/state';
import { LOCATIONS, LocationInfo } from '../../data/world';
import { recordTransaction } from '../../core/ledger';

export interface OperatingAuthority {
  id: string;
  name: string;
  region: string;
  cost: number;
  desc: string;
}

export interface BorderCustomsInspection {
  isCrossBorder: boolean;
  fromCountry: string | null;
  toCountry: string | null;
  fromRegion: string | null;
  toRegion: string | null;
  requiredAuthorityId: string | null;
  requiredAuthorityName: string | null;
  hasAuthority: boolean;
  hasCustomsBond: boolean;
  cleared: boolean;
  borderDelayHours: number;
  customsFineUsd: number;
  summary: string;
}

export const OPERATING_AUTHORITIES: Record<string, OperatingAuthority> = {
  eu_cabotage: {
    id: 'eu_cabotage',
    name: 'EU Interstate Cabotage License',
    region: 'Europe',
    cost: 12000,
    desc: 'Grants full cabotage haulage rights across all EU member state borders.'
  },
  us_dot_interstate: {
    id: 'us_dot_interstate',
    name: 'US Interstate Commerce Authority',
    region: 'America',
    cost: 14500,
    desc: 'Federal FMCSA authority for cross-state haulage across North America.'
  },
  af_ecowas_transit: {
    id: 'af_ecowas_transit',
    name: 'ECOWAS Cross-Border Transit Pass',
    region: 'Africa',
    cost: 9500,
    desc: 'Interstate customs transit pass across West and Central African trade corridors.'
  },
  tir_carnet_global: {
    id: 'tir_carnet_global',
    name: 'UN International TIR Customs Carnet',
    region: 'Global',
    cost: 22000,
    desc: 'Worldwide customs seal authorization for express international border clearance.'
  }
};

function resolveLocation(cityOrName?: string): LocationInfo | undefined {
  if (!cityOrName) return undefined;
  const upper = cityOrName.trim().toUpperCase();
  return (
    LOCATIONS[upper] ||
    LOCATIONS[cityOrName.trim()] ||
    Object.values(LOCATIONS).find(l => l.name.toUpperCase() === upper)
  );
}

export const CustomsEngine = {
  purchaseAuthority(S: GameState, authorityId: string): string | null {
    const auth = OPERATING_AUTHORITIES[authorityId];
    if (!auth) return 'Invalid operating authority ID.';
    if (!S.operatingAuthorities) S.operatingAuthorities = {};
    if (S.operatingAuthorities[authorityId]) return `Already hold ${auth.name}.`;
    if (S.money < auth.cost) return `Insufficient funds ($${auth.cost.toLocaleString()} required).`;

    S.operatingAuthorities[authorityId] = true;
    recordTransaction(S, 'expense_permit', -auth.cost, `Purchased ${auth.name}`);
    return null;
  },

  /**
   * Pure read-only border compliance check comparing sovereign countries and continents.
   */
  inspectRoute(S: Partial<GameState> | any, originCity: string, destCity: string): BorderCustomsInspection {
    const fromLoc = resolveLocation(originCity);
    const toLoc = resolveLocation(destCity);
    const hasCustomsBond = Boolean(S?.customsBond);

    if (!fromLoc || !toLoc) {
      return {
        isCrossBorder: false,
        fromCountry: fromLoc?.country || null,
        toCountry: toLoc?.country || null,
        fromRegion: fromLoc?.region || null,
        toRegion: toLoc?.region || null,
        requiredAuthorityId: null,
        requiredAuthorityName: null,
        hasAuthority: true,
        hasCustomsBond,
        cleared: true,
        borderDelayHours: 0,
        customsFineUsd: 0,
        summary: 'Local transit: No international border crossing.'
      };
    }

    const isDifferentCountry = Boolean(fromLoc.country && toLoc.country && fromLoc.country !== toLoc.country);
    const isDifferentRegion = fromLoc.region !== toLoc.region;
    const isCrossBorder = isDifferentCountry || isDifferentRegion;

    if (!isCrossBorder) {
      return {
        isCrossBorder: false,
        fromCountry: fromLoc.country,
        toCountry: toLoc.country,
        fromRegion: fromLoc.region,
        toRegion: toLoc.region,
        requiredAuthorityId: null,
        requiredAuthorityName: null,
        hasAuthority: true,
        hasCustomsBond,
        cleared: true,
        borderDelayHours: 0,
        customsFineUsd: 0,
        summary: `Domestic transit (${fromLoc.country}): No border customs check.`
      };
    }

    let reqAuthKey = 'tir_carnet_global';
    if (!isDifferentRegion) {
      if (fromLoc.region === 'Europe') reqAuthKey = 'eu_cabotage';
      else if (fromLoc.region === 'America') reqAuthKey = 'us_dot_interstate';
      else if (fromLoc.region === 'Africa') reqAuthKey = 'af_ecowas_transit';
    }
    const reqAuth = OPERATING_AUTHORITIES[reqAuthKey] || OPERATING_AUTHORITIES.tir_carnet_global;
    const auths = S?.operatingAuthorities || {};
    const hasGlobalTir = Boolean(auths.tir_carnet_global);
    const hasRegionalAuth = Boolean(auths[reqAuth.id]);
    const cleared = hasGlobalTir || hasRegionalAuth;

    return {
      isCrossBorder: true,
      fromCountry: fromLoc.country,
      toCountry: toLoc.country,
      fromRegion: fromLoc.region,
      toRegion: toLoc.region,
      requiredAuthorityId: reqAuth.id,
      requiredAuthorityName: reqAuth.name,
      hasAuthority: cleared,
      hasCustomsBond,
      cleared,
      borderDelayHours: cleared ? 0 : 4,
      customsFineUsd: cleared ? 0 : 650,
      summary: cleared
        ? `Express Customs Clearance (${fromLoc.country} → ${toLoc.country}) via ${hasGlobalTir ? 'UN TIR Carnet' : reqAuth.name}.`
        : `Border Hold (${fromLoc.country} → ${toLoc.country}): Missing ${reqAuth.name}. +4h delay & -$650 fine.`
    };
  },

  checkBorderCustoms(S: GameState, originCity: string, destCity: string): {
    cleared: boolean;
    borderDelayHours: number;
    customsFineUsd: number;
    message: string;
    isCrossBorder?: boolean;
    fromCountry?: string | null;
    toCountry?: string | null;
    requiredAuthorityId?: string | null;
    requiredAuthorityName?: string | null;
  } {
    const info = this.inspectRoute(S, originCity, destCity);

    if (!info.isCrossBorder || info.cleared) {
      return {
        cleared: true,
        borderDelayHours: 0,
        customsFineUsd: 0,
        message: info.summary,
        isCrossBorder: info.isCrossBorder,
        fromCountry: info.fromCountry,
        toCountry: info.toCountry,
        requiredAuthorityId: info.requiredAuthorityId,
        requiredAuthorityName: info.requiredAuthorityName
      };
    }

    const fine = info.customsFineUsd;
    const delay = info.borderDelayHours;
    if ((S.money || 0) >= fine) {
      recordTransaction(S, 'expense_other', -fine, `Border Customs Inspection Fine: ${originCity} (${info.fromCountry}) to ${destCity} (${info.toCountry})`);
      if ((S as any).stats) {
        (S as any).stats.spent = ((S as any).stats.spent || 0) + fine;
      }
    }

    return {
      cleared: false,
      borderDelayHours: delay,
      customsFineUsd: fine,
      message: `Border Hold at ${info.fromCountry}/${info.toCountry} frontier! Missing ${info.requiredAuthorityName}. Delay: +${delay}h, Fine: -$${fine}.`,
      isCrossBorder: true,
      fromCountry: info.fromCountry,
      toCountry: info.toCountry,
      requiredAuthorityId: info.requiredAuthorityId,
      requiredAuthorityName: info.requiredAuthorityName
    };
  }
};
