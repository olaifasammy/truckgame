import { Region, DriverTraitId, DriverTrait } from './drivers.types';

export const REGIONAL_NAMES: Record<Region, { first: string[]; last: string[] }> = {
  America: {
    first: ['James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles', 'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen'],
    last: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark']
  },
  Europe: {
    first: ['Hans', 'Lars', 'Matteo', 'Marco', 'Pierre', 'Jean', 'Heinrich', 'Klaus', 'Stefan', 'Dmitri', 'Elena', 'Katia', 'Astrid', 'Greta', 'Sven', 'Henrik', 'Mateusz', 'Pawel', 'Ivan', 'Olga'],
    last: ['Schmidt', 'Weber', 'Muller', 'Hansen', 'Rossi', 'Ferrari', 'Dubois', 'Martin', 'Novak', 'Kovač', 'Popov', 'Ivanov', 'Van Dijk', 'De Jong', 'Kowalski', 'Wozniak', 'Jansen', 'Berg', 'Holm', 'Larsen']
  },
  Africa: {
    first: ['Chidi', 'Amina', 'Tunde', 'Ngozi', 'Ibrahim', 'Funke', 'Emeka', 'Hauwa', 'Segun', 'Zainab', 'Kofi', 'Kwame', 'Abdi', 'Fatima', 'Yusuf', 'Aisha', 'Mandla', 'Zola', 'Thabo', 'Lerato'],
    last: ['Okafor', 'Bello', 'Adeyemi', 'Eze', 'Musa', 'Balogun', 'Nwosu', 'Yusuf', 'Ojo', 'Abubakar', 'Mensah', 'Osei', 'Diallo', 'Traore', 'Keita', 'Cisse', 'Molefe', 'Khumalo', 'Dlamini', 'Nkosi']
  },
  Asia: {
    first: ['Hiroshi', 'Kenji', 'Takuya', 'Satoshi', 'Wei', 'Jian', 'Ming', 'Li', 'Jun', 'Chen', 'Min-Ho', 'Ji-Hoon', 'Min-Soo', 'Rajesh', 'Amit', 'Vikram', 'Anil', 'Sanjay', 'Budi', 'Eko'],
    last: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhao', 'Wu', 'Patel']
  }
};

export const TRAIT_REGISTRY: Record<DriverTraitId, DriverTrait> = {
  eco_driver: {
    id: 'eco_driver',
    name: 'Eco-Driver',
    desc: 'Fuel-saving pacing: −18% fuel burn, −15% wear, −30% risk, −10% speed.',
    effect: { speedMod: -0.10, fuelMod: -0.18, wearMod: -0.15, riskMod: -0.30 }
  },
  speed_demon: {
    id: 'speed_demon',
    name: 'Speed Demon',
    desc: 'Aggressive pace: +12% speed, +25% fuel burn, +20% wear, +50% risk.',
    effect: { speedMod: 0.12, fuelMod: 0.25, wearMod: 0.20, riskMod: 0.50 }
  },
  careful: {
    id: 'careful',
    name: 'Careful Operator',
    desc: 'Gentle handling: −25% wear, −50% risk, −10% fuel burn, −15% speed.',
    effect: { speedMod: -0.15, fuelMod: -0.10, wearMod: -0.25, riskMod: -0.50 }
  },
  iron_man: {
    id: 'iron_man',
    name: 'Iron Man',
    desc: 'Remarkable stamina: −25% fatigue buildup.',
    effect: { fatigueMod: -0.25 }
  },
  heavy_hauler: {
    id: 'heavy_hauler',
    name: 'Heavy Hauler',
    desc: 'Heavy-load style: −5% speed, +5% fuel burn, +10% wear.',
    effect: { speedMod: -0.05, fuelMod: 0.05, wearMod: 0.10 }
  },
  night_owl: {
    id: 'night_owl',
    name: 'Night Owl',
    desc: 'Peak late-hour focus: −20% fatigue buildup, −10% risk.',
    effect: { fatigueMod: -0.20, riskMod: -0.10 }
  }
};

export const TRAIT_KEYS = Object.keys(TRAIT_REGISTRY) as DriverTraitId[];
