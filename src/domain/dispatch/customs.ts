import { GameState } from '../../types/state';
import { LOCATIONS } from '../../data/world';
import { recordTransaction } from '../../core/ledger';

export interface OperatingAuthority {
  id: string;
  name: string;
  region: string;
  cost: number;
  desc: string;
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

export const CustomsEngine = {
  purchaseAuthority(S: GameState, authorityId: string): string | null {
    const auth = OPERATING_AUTHORITIES[authorityId];
    if (!auth) return 'Invalid operating authority ID.';
    if (!S.operatingAuthorities) S.operatingAuthorities = {};
    if (S.operatingAuthorities[authorityId]) return `Already hold ${auth.name}.`;
    if (S.money < auth.cost) return `Insufficient funds ($${auth.cost.toLocaleString()} required).`;

    S.money -= auth.cost;
    S.operatingAuthorities[authorityId] = true;
    recordTransaction(S, 'permits', -auth.cost, `Purchased ${auth.name}`);
    return null;
  },

  checkBorderCustoms(S: GameState, originCity: string, destCity: string): {
    cleared: boolean;
    borderDelayHours: number;
    customsFineUsd: number;
    message: string;
  } {
    const fromLoc = LOCATIONS[originCity?.toUpperCase() || ''];
    const toLoc = LOCATIONS[destCity?.toUpperCase() || ''];

    // Local / Intra-region transit requires no customs clearance
    if (!fromLoc || !toLoc || fromLoc.region === toLoc.region) {
      return { cleared: true, borderDelayHours: 0, customsFineUsd: 0, message: 'Intra-region transit: No border customs check.' };
    }

    const auths = S.operatingAuthorities || {};
    const hasGlobalTir = !!auths.tir_carnet_global;
    const reqAuthKey = fromLoc.region === 'Europe' ? 'eu_cabotage' : fromLoc.region === 'America' ? 'us_dot_interstate' : 'af_ecowas_transit';
    const hasRegionalAuth = !!auths[reqAuthKey];

    if (hasGlobalTir || hasRegionalAuth) {
      return {
        cleared: true,
        borderDelayHours: 0,
        customsFineUsd: 0,
        message: `Express Customs Clearance via ${hasGlobalTir ? 'UN TIR Carnet' : OPERATING_AUTHORITIES[reqAuthKey]?.name}.`
      };
    }

    // Unauthorized cross-border transit penalty
    const fine = 650;
    const delay = 4; // 4 sim hours dwell time at border
    if (S.money >= fine) {
      S.money -= fine;
      recordTransaction(S, 'fines', -fine, `Border Customs Inspection Fine: ${originCity} to ${destCity}`);
    }

    return {
      cleared: false,
      borderDelayHours: delay,
      customsFineUsd: fine,
      message: `Border Hold at ${originCity}/${destCity} frontier! Missing ${OPERATING_AUTHORITIES[reqAuthKey]?.name}. Delay: +${delay}h, Fine: -$${fine}.`
    };
  }
};
