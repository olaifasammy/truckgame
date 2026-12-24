export interface WelcomeTemplateData {
  companyName: string;
  hqCity: string;
  startingCapital: number;
}

export function getWelcomeMessage(data: WelcomeTemplateData) {
  const title = "EMPIRE ESTABLISHED: WELCOME TO NEXHAUL";
  const body = [
    `EXECUTIVE CHARTER & OPERATING BRIEF`,
    `Carrier Name: ${data.companyName}`,
    `Headquarters Hub: ${data.hqCity}`,
    `Opening Treasury Capital: $${data.startingCapital.toLocaleString()}`,
    ``,
    `IMMEDIATE LAUNCH CHECKLIST`,
    `1. Open Dispatch & Garage to inspect your staged fleet and fuel reserves.`,
    `2. Visit Town Hall -> Driver Recruitment & Licenses to staff idle tractors.`,
    `3. Check Government -> DMV & Tenders to register units and bid on 30-day contracts.`,
    `4. Assign regional or inter-hub freight to build XP toward VIP Rank 1 (3,500 XP).`,
    ``,
    `Welcome aboard, Executive Director.`,
    `NexHaul Global Operations Directorate`,
  ].join('\n');
  const msg = `Enterprise Established: ${data.companyName} is now live at ${data.hqCity} with $${data.startingCapital.toLocaleString()} opening capital.`;
  return { title, msg, body };
}
