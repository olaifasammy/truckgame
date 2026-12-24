import { NotificationType } from '../../systems/notify';

/**
 * Vehicle Purchase & Delivery Templates
 */
export function vehiclePurchaseTemplate(unitId: number | string, modelName: string, price: number, destination: string, transitTimeMins: number = 15) {
  return {
    title: 'EQUIPMENT PURCHASE CONFIRMED',
    msg: `Acquired ${modelName} (Unit #${unitId}) for $${price.toLocaleString()}. In transit to ${destination} Dispatch Yard (Est. ${transitTimeMins} mins).`,
    body: [
      `INVOICE & DELIVERY SPECIFICATION`,
      `Asset Model: ${modelName}`,
      `Fleet Unit ID: #${unitId}`,
      `Acquisition Price: $${price.toLocaleString()}`,
      `Registration Class: Commercial Heavy Duty`,
      `Destination Yard: ${destination} Dispatch & Garage`,
      `Transit Status: Factory-to-Yard Transport En Route (~${transitTimeMins} mins)`,
      ``,
      `Track live arrival progress inside Dispatch & Garage -> ${destination}.`,
      `Authorized by NexHaul Fleet Procurement Directorate`,
    ].join('\n'),
    type: 'ops' as NotificationType,
    priority: 1 as 0 | 1 | 2
  };
}

export function vehicleDeliveryTemplate(unitId: number | string, modelName: string, location: string) {
  return {
    title: 'EQUIPMENT ARRIVED & READY',
    msg: `Unit #${unitId} (${modelName}) has arrived at ${location} Dispatch Yard and is ready for dispatch.`,
    body: [
      `YARD CHECK-IN TELEMETRY`,
      `Unit ID: #${unitId} (${modelName})`,
      `Stationed Terminal: ${location} Dispatch & Garage`,
      `Mechanical Condition: 100% (Factory Fresh)`,
      `Fuel / Energy Level: 100% (Full Tank / Charge)`,
      `Compliance Status: Pending or Active DMV Tag Check`,
      ``,
      `Assign a qualified driver and trailer in Dispatch & Garage to begin revenue hauls.`,
      `NexHaul Fleet Operations Division`,
    ].join('\n'),
    type: 'ops' as NotificationType,
    priority: 1 as 0 | 1 | 2
  };
}

export function tripCompletionTemplate(data: {
  truckName: string;
  from: string;
  to: string;
  cargoName: string;
  km: number;
  grossPay: number;
  fuelCost: number;
  driverWage: number;
  tollCost: number;
  netProfit: number;
  xpEarned?: number;
}) {
  return {
    title: `DELIVERY SETTLED: ${data.from} → ${data.to}`,
    msg: `${data.truckName} delivered ${data.cargoName} (${data.km.toLocaleString()} km). Gross +$${data.grossPay.toLocaleString()} | Net ${data.netProfit >= 0 ? '+' : ''}$${data.netProfit.toLocaleString()}.`,
    body: [
      `BILL OF LADING & TRIP SETTLEMENT`,
      `Unit: ${data.truckName}`,
      `Corridor: ${data.from} → ${data.to} (${data.km.toLocaleString()} km)`,
      `Cargo Manifest: ${data.cargoName}`,
      ``,
      `FINANCIAL BREAKDOWN`,
      `- Gross Freight Revenue: +$${data.grossPay.toLocaleString()}`,
      `- Fuel / Energy Spend: -$${data.fuelCost.toLocaleString()}`,
      `- Driver Settlement Wage: -$${data.driverWage.toLocaleString()}`,
      `- Highway Tolls & Tariffs: -$${data.tollCost.toLocaleString()}`,
      `- Net Trip Contribution: ${data.netProfit >= 0 ? '+' : ''}$${data.netProfit.toLocaleString()}`,
      data.xpEarned ? `- Corporate XP Earned: +${data.xpEarned.toLocaleString()} XP` : '',
      ``,
      `Automated Settlement · NexHaul Freight Clearinghouse`,
    ].filter(Boolean).join('\n'),
    type: 'ops' as NotificationType,
    priority: 0 as 0 | 1 | 2
  };
}

export function maintenanceAlertTemplate(data: {
  truckName: string;
  unitId: number | string;
  healthPct: number;
  location: string;
  reason: string;
}) {
  return {
    title: `MAINTENANCE REQUIRED: ${data.truckName}`,
    msg: `Unit #${data.unitId} (${data.truckName}) at ${data.healthPct}% condition (${data.reason}). Service required at ${data.location}.`,
    body: [
      `DIAGNOSTIC WORKSHOP ADVISORY`,
      `Unit: #${data.unitId} — ${data.truckName}`,
      `Current Terminal: ${data.location}`,
      `Overall Health: ${data.healthPct}%`,
      `Fault / Trigger: ${data.reason}`,
      ``,
      `Dispatching below minimum safety condition risks roadside breakdowns and DOT citations. Open Service & Repair to restore reliability.`,
      `NexHaul Preventive Maintenance Directorate`,
    ].join('\n'),
    type: 'alert' as NotificationType,
    priority: 2 as 0 | 1 | 2
  };
}

/**
 * Sales & Tender Notifications
 */
export function tenderWonTemplate(client: string, cargo: string, payout: number, loads: number) {
  return {
    title: 'CORPORATE TENDER SECURED',
    msg: `Contract won: ${client} - ${cargo} (${loads} loads).`,
    body: `Contract Award Notice:\n---\nClient: ${client}\nCommodity: ${cargo}\nVolume: ${loads} Consignments\nSLA Payout: $${payout.toLocaleString()} (upon completion)\n\nOur procurement team has secured this exclusive contract. Please assign compatible units to begin fulfillment.`,
    type: 'tender' as NotificationType,
    priority: 1 as 0 | 1 | 2
  };
}

export function salesLeadTemplate(client: string, origin: string, destination: string, estimatedPay: number) {
  return {
    title: 'NEW SALES OPPORTUNITY',
    msg: `High-value lead from ${client}: ${origin} → ${destination}.`,
    body: `Dispatch Memo:\n---\nProspective Client: ${client}\nRoute: ${origin} to ${destination}\nEstimated Revenue: ~$${estimatedPay.toLocaleString()}\n\nThis lead is currently available on the freight market. Competitors may secure it if not acted upon promptly.`,
    type: 'tender' as NotificationType,
    priority: 0 as 0 | 1 | 2
  };
}

/**
 * Accounting Templates
 */
export function dailyAccountingTemplate(data: {
  revenue: number;
  salaries: number;
  fuel: number;
  maintenance: number;
  insurance: number;
  loans: number;
  net: number;
}) {
  return {
    title: 'DAILY FINANCIAL STATEMENT',
    msg: `Daily Net: $${data.net.toLocaleString()} | Revenue: $${data.revenue.toLocaleString()}`,
    body: `Daily Operating Report:\n---\nREVENUE\n- Freight Operations: $${data.revenue.toLocaleString()}\n\nEXPENSES\n- Driver Payroll: -$${data.salaries.toLocaleString()}\n- Fuel Expenditures: -$${data.fuel.toLocaleString()}\n- Maintenance/Repairs: -$${data.maintenance.toLocaleString()}\n- Insurance Premiums: -$${data.insurance.toLocaleString()}\n- Debt Service: -$${data.loans.toLocaleString()}\n---\nNET OPERATING INCOME: $${data.net.toLocaleString()}`,
    type: 'finance' as NotificationType,
    priority: 1 as 0 | 1 | 2
  };
}

export function weeklyAccountingTemplate(data: {
  revenue: number;
  expenses: number;
  net: number;
  trips: number;
  km: number;
}) {
  const efficiencyPct = data.expenses > 0 ? ((data.revenue / data.expenses) * 100).toFixed(1) : '100.0';
  return {
    title: 'WEEKLY PERFORMANCE AUDIT',
    msg: `Weekly Summary: Net profit $${data.net.toLocaleString()} from ${data.trips} trips.`,
    body: `Executive Weekly Brief:\n---\nTotal Revenue: $${data.revenue.toLocaleString()}\nTotal Operating Costs: -$${data.expenses.toLocaleString()}\nNet Profit/Loss: $${data.net.toLocaleString()}\n\nOPERATIONAL STATS\n- Consignments Completed: ${data.trips}\n- Total Distance: ${data.km.toLocaleString()} km\n- Fleet Efficiency: ${efficiencyPct}%\n\nPerformance is within expected commercial parameters.`,
    type: 'finance' as NotificationType,
    priority: 1 as 0 | 1 | 2
  };
}

export function monthlyAccountingTemplate(data: {
  revenue: number;
  expenses: number;
  net: number;
  assetsValue: number;
  liabilities: number;
  equity: number;
}) {
  return {
    title: 'MONTHLY ENTERPRISE REPORT',
    msg: `Monthly P&L: Net $${data.net.toLocaleString()} | Equity: $${data.equity.toLocaleString()}`,
    body: `Corporate Profit & Loss Statement (Monthly):\n---\nGross Revenue: $${data.revenue.toLocaleString()}\nOperating Expenses: -$${data.expenses.toLocaleString()}\nNET EARNINGS: $${data.net.toLocaleString()}\n\nBALANCE SHEET\n- Total Assets (Fleet/Property): $${data.assetsValue.toLocaleString()}\n- Outstanding Liabilities: $${data.liabilities.toLocaleString()}\n- SHAREHOLDER EQUITY: $${data.equity.toLocaleString()}\n\nNote: This report represents the consolidated financial position of the enterprise.`,
    type: 'finance' as NotificationType,
    priority: 2 as 0 | 1 | 2
  };
}
