export type GovDept = 'dmv' | 'customs' | 'compliance' | 'licenses';
export type GovFilter = 'registered' | 'unregistered' | 'tax_expired' | 'inspection_expired';

export const GOV_PAGE_SIZE = 6;
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
export const DOT_PASS_HEALTH_THRESHOLD = 65;

export interface FleetComplianceSummary {
  totalFleet: number;
  registeredCount: number;
  unregisteredCount: number;
  taxExpiredCount: number;
  inspectionExpiredCount: number;
  compliantCount: number;
  taxRenewEligibleCount: number;
  complianceRate: number;
  rateTextClass: string;
}

export interface TruckComplianceDetail {
  isRegistered: boolean;
  taxExpired: boolean;
  taxExpiringSoon: boolean;
  inspectionExpired: boolean;
  inspectionExpiringSoon: boolean;
  avgHealth: number;
  healthTextClass: string;
  statusLabel: string;
  statusTextClass: string;
  statusDotClass: string;
}

export function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getTruckAvgHealth(truck: any): number {
  const comps = Object.values(truck?.components || {}) as Array<{ health?: number } | undefined>;
  if (comps.length === 0) return 100;
  const total = comps.reduce((acc, c) => acc + (typeof c?.health === 'number' ? c.health : 100), 0);
  return total / comps.length;
}

export function getTruckComplianceDetail(truck: any, now: number): TruckComplianceDetail {
  const isRegistered = Boolean(truck?.regNo && truck?.registeredCity);
  const taxExpired = Boolean(isRegistered && truck.taxExpiresAt && now > truck.taxExpiresAt);
  const taxExpiringSoon = Boolean(
    isRegistered && !taxExpired && (!truck.taxExpiresAt || truck.taxExpiresAt - now < THIRTY_DAYS_MS)
  );
  const inspectionExpired = Boolean(isRegistered && truck.inspectionExpiresAt && now > truck.inspectionExpiresAt);
  const inspectionExpiringSoon = Boolean(
    isRegistered && !inspectionExpired && (!truck.inspectionExpiresAt || truck.inspectionExpiresAt - now < THIRTY_DAYS_MS)
  );

  const avgHealth = getTruckAvgHealth(truck);
  const healthTextClass =
    avgHealth >= 75 ? 'text-emerald-400' : avgHealth >= DOT_PASS_HEALTH_THRESHOLD ? 'text-amber-300' : 'text-rose-400';

  if (!isRegistered) {
    return {
      isRegistered,
      taxExpired: false,
      taxExpiringSoon: false,
      inspectionExpired: false,
      inspectionExpiringSoon: false,
      avgHealth,
      healthTextClass,
      statusLabel: 'Unregistered',
      statusTextClass: 'text-rose-400',
      statusDotClass: 'bg-rose-400',
    };
  }
  if (taxExpired && inspectionExpired) {
    return {
      isRegistered,
      taxExpired,
      taxExpiringSoon,
      inspectionExpired,
      inspectionExpiringSoon,
      avgHealth,
      healthTextClass,
      statusLabel: 'Tax & DOT Expired',
      statusTextClass: 'text-rose-400',
      statusDotClass: 'bg-rose-400',
    };
  }
  if (taxExpired) {
    return {
      isRegistered,
      taxExpired,
      taxExpiringSoon,
      inspectionExpired,
      inspectionExpiringSoon,
      avgHealth,
      healthTextClass,
      statusLabel: 'Tax Expired',
      statusTextClass: 'text-amber-300',
      statusDotClass: 'bg-amber-400',
    };
  }
  if (inspectionExpired) {
    return {
      isRegistered,
      taxExpired,
      taxExpiringSoon,
      inspectionExpired,
      inspectionExpiringSoon,
      avgHealth,
      healthTextClass,
      statusLabel: 'DOT Expired',
      statusTextClass: 'text-orange-400',
      statusDotClass: 'bg-orange-400',
    };
  }

  return {
    isRegistered,
    taxExpired,
    taxExpiringSoon,
    inspectionExpired,
    inspectionExpiringSoon,
    avgHealth,
    healthTextClass,
    statusLabel: 'Compliant',
    statusTextClass: 'text-emerald-400',
    statusDotClass: 'bg-emerald-400',
  };
}

export function computeFleetComplianceSummary(fleet: any[], now: number): FleetComplianceSummary {
  let registeredCount = 0;
  let unregisteredCount = 0;
  let taxExpiredCount = 0;
  let inspectionExpiredCount = 0;
  let compliantCount = 0;
  let taxRenewEligibleCount = 0;

  for (const truck of fleet) {
    const isRegistered = Boolean(truck?.regNo && truck?.registeredCity);
    if (!isRegistered) {
      unregisteredCount++;
      continue;
    }
    registeredCount++;
    const taxExpired = Boolean(truck.taxExpiresAt && now > truck.taxExpiresAt);
    const inspExpired = Boolean(truck.inspectionExpiresAt && now > truck.inspectionExpiresAt);
    if (taxExpired) taxExpiredCount++;
    if (inspExpired) inspectionExpiredCount++;
    if (!taxExpired && !inspExpired) compliantCount++;
    if (!truck.taxExpiresAt || truck.taxExpiresAt - now < THIRTY_DAYS_MS) taxRenewEligibleCount++;
  }

  const totalFleet = fleet.length;
  const complianceRate = totalFleet > 0 ? Math.round((compliantCount / totalFleet) * 100) : 100;
  const rateTextClass =
    complianceRate >= 80 ? 'text-emerald-400' : complianceRate >= 50 ? 'text-amber-300' : 'text-rose-400';

  return {
    totalFleet,
    registeredCount,
    unregisteredCount,
    taxExpiredCount,
    inspectionExpiredCount,
    compliantCount,
    taxRenewEligibleCount,
    complianceRate,
    rateTextClass,
  };
}

export function formatShortDate(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return 'Not Set';
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
}

export function govIconSvg(name: string, className = 'w-5 h-5'): string {
  const attrs = `class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  switch (name) {
    case 'landmark':
      return `<svg ${attrs}><path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8"/><path d="M3 18h18M2 21h20"/></svg>`;
    case 'scale':
      return `<svg ${attrs}><path d="M12 3v18"/><path d="M5 7h14"/><path d="M6 7l-3 7h6l-3-7z"/><path d="M18 7l-3 7h6l-3-7z"/><path d="M8 21h8"/></svg>`;
    case 'globe':
      return `<svg ${attrs}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>`;
    case 'ticket':
      return `<svg ${attrs}><path d="M3 9a2 2 0 012-2h14a2 2 0 012 2 2 2 0 000 6 2 2 0 01-2 2H5a2 2 0 01-2-2 2 2 0 000-6z"/><path d="M13 7v10"/></svg>`;
    case 'plate':
      return `<svg ${attrs}><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h12M6 10h2M16 14h2"/></svg>`;
    case 'clipboard':
      return `<svg ${attrs}><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="M9 11l2 2 4-4"/><path d="M9 16h6"/></svg>`;
    case 'fileCheck':
      return `<svg ${attrs}><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg>`;
    case 'x':
      return `<svg ${attrs}><path d="M18 6L6 18M6 6l12 12"/></svg>`;
    case 'check':
      return `<svg ${attrs}><polyline points="20 6 9 17 4 12"/></svg>`;
    default:
      return `<svg ${attrs}><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/></svg>`;
  }
}

export function getLicenseIconSvg(licenseId: string, className = 'w-5 h-5'): string {
  const attrs = `class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  switch (licenseId) {
    case 'standard':
      return `<svg ${attrs}><path d="M2 6h12v10H2z"/><path d="M14 10h4l4 3v3h-8"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>`;
    case 'adr_hazmat':
      return `<svg ${attrs}><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    case 'cold_chain':
      return `<svg ${attrs}><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`;
    case 'heavy_haul':
      return `<svg ${attrs}><path d="M3 20h18"/><path d="M5 20V8l7-4 7 4v12"/><path d="M9 20v-6h6v6"/></svg>`;
    case 'lcv_double':
      return `<svg ${attrs}><rect x="1" y="8" width="7" height="7" rx="1"/><rect x="10" y="8" width="7" height="7" rx="1"/><path d="M17 10h3l2 2v3h-5"/><circle cx="4.5" cy="17.5" r="1.5"/><circle cx="13.5" cy="17.5" r="1.5"/><circle cx="19.5" cy="17.5" r="1.5"/></svg>`;
    case 'bulk_tipper':
      return `<svg ${attrs}><path d="M3 18l4-8 5 4 4-6 5 10H3z"/></svg>`;
    case 'intermodal_container':
      return `<svg ${attrs}><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>`;
    case 'high_value':
      return `<svg ${attrs}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;
    default:
      return govIconSvg('fileCheck', className);
  }
}
