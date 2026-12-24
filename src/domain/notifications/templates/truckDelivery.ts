export interface TruckDeliveryTemplateData {
  truckName: string;
  unitId: number;
  city: string;
}

export function getTruckDeliveryMessage(data: TruckDeliveryTemplateData) {
  const title = `UNIT DELIVERED: #${data.unitId} (${data.truckName})`;
  const msg = `Unit #${data.unitId} (${data.truckName}) arrived at ${data.city} Dispatch Yard and is ready for assignment.`;
  const body = [
    `FACTORY-TO-YARD DELIVERY RECEIPT`,
    `Unit ID: #${data.unitId}`,
    `Model: ${data.truckName}`,
    `Assigned Yard: ${data.city} Dispatch & Garage`,
    `Status: 100% Condition · 100% Fuel · Ready for Commercial Dispatch`,
    ``,
    `NexHaul Fleet Operations Division`,
  ].join('\n');
  return { title, msg, body };
}
