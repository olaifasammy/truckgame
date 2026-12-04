import { TrailerType } from '../domain/trucks/trucks.types';

export interface ManufacturerInfo {
  name: string;
  region: 'Europe' | 'America' | 'Asia';
  country: string;
  city: string;
  founded: number;
  brandColor: string;
  tagline: string;
  description: string;
}

export const MANUFACTURERS: Record<string, ManufacturerInfo> = {
  'Scania': {
    name: 'Scania',
    region: 'Europe',
    country: 'Sweden',
    city: 'Södertälje',
    founded: 1891,
    brandColor: '#041E42',
    tagline: 'King of the Road · Heavy Duty V8 Powertrains',
    description: 'Renowned for supreme driver ergonomics, modular chassis architecture, and the legendary DC16 16.4L V8 engine family producing up to 770 HP.'
  },
  'Volvo': {
    name: 'Volvo',
    region: 'Europe',
    country: 'Sweden',
    city: 'Gothenburg',
    founded: 1928,
    brandColor: '#003057',
    tagline: 'Driven by Quality, Safety & Heavy Commercial Power',
    description: 'Pioneers of the I-Shift Dual Clutch transmission, active safety suites, Globetrotter extended cabs, and high-displacement D16K heavy haulers.'
  },
  'Mercedes-Benz': {
    name: 'Mercedes-Benz',
    region: 'Europe',
    country: 'Germany',
    city: 'Stuttgart',
    founded: 1896,
    brandColor: '#1E293B',
    tagline: 'The Standard of Commercial Transport Excellence',
    description: 'Precision German transport engineering featuring Predictive Powertrain Control, ergonomic GigaSpace cabs, and fuel-optimized OM 471/473 turbodiesels.'
  },
  'MAN': {
    name: 'MAN',
    region: 'Europe',
    country: 'Germany',
    city: 'Munich',
    founded: 1758,
    brandColor: '#D40028',
    tagline: 'Simply My Truck · Built with the Strength of the Lion',
    description: 'Heavy commercial vehicles engineered for maximum uptime, high-cube long-distance transit, and extreme vocational construction tippers.'
  },
  'DAF': {
    name: 'DAF',
    region: 'Europe',
    country: 'Netherlands',
    city: 'Eindhoven',
    founded: 1928,
    brandColor: '#00529B',
    tagline: 'Driven by Quality · Executive Long-Haul Living Space',
    description: 'European market benchmark for executive cab volume in the XG+ flagship, powered by high-efficiency PACCAR MX-11 and MX-13 engines.'
  },
  'Kenworth': {
    name: 'Kenworth',
    region: 'America',
    country: 'United States',
    city: 'Kirkland, Washington',
    founded: 1923,
    brandColor: '#B91C1C',
    tagline: 'The World’s Best · American Long-Hood Heritage',
    description: 'Handcrafted conventional class 8 tractors, 86-inch studio sleeper compartments, dual vertical chrome exhaust stacks, and Cummins X15 power.'
  },
  'Peterbilt': {
    name: 'Peterbilt',
    region: 'America',
    country: 'United States',
    city: 'Denton, Texas',
    founded: 1939,
    brandColor: '#C8102E',
    tagline: 'Class Pays · The Quintessential American Highway Rig',
    description: 'The storied red oval emblem, extended aluminum hoods, custom chrome appointments, and unrivaled durability across interstate corridors.'
  },
  'Freightliner': {
    name: 'Freightliner',
    region: 'America',
    country: 'United States',
    city: 'Portland, Oregon',
    founded: 1942,
    brandColor: '#334155',
    tagline: 'Run Smart · North America’s Interstate Fleet Benchmark',
    description: 'The most ubiquitous heavy commercial tractor on highway lanes, pairing integrated Detroit DD15/DD16 powertrains with automated DT12 gearing.'
  },
  'Mack': {
    name: 'Mack',
    region: 'America',
    country: 'United States',
    city: 'Greensboro, North Carolina',
    founded: 1900,
    brandColor: '#B45309',
    tagline: 'Born Ready · Heavy-Duty American Bulldog Muscle',
    description: 'Purpose-built for severe duty and cross-country freight, equipped with high-torque Mack MP8 engines and mDRIVE heavy-duty automated systems.'
  },
  'Hino': {
    name: 'Hino',
    region: 'Asia',
    country: 'Japan',
    city: 'Hino, Tokyo',
    founded: 1942,
    brandColor: '#C41E3A',
    tagline: 'Quality, Durability, Reliability · Precision Commercial Diesels',
    description: 'Commercial vehicle division of Toyota Group, famed for extraordinary powertrain longevity, low operating costs, and Pro Shift transmissions.'
  },
  'Isuzu': {
    name: 'Isuzu',
    region: 'Asia',
    country: 'Japan',
    city: 'Yokohama',
    founded: 1916,
    brandColor: '#D91E2A',
    tagline: 'Trucks for Life · Global Commercial Diesel Authority',
    description: 'Global diesel specialist manufacturing robust heavy-duty Giga prime movers and high-payload forward-control cabover chassis.'
  },
  'Iveco': {
    name: 'Iveco',
    region: 'Europe',
    country: 'Italy',
    city: 'Turin',
    founded: 1975,
    brandColor: '#004B87',
    tagline: 'Drive the New Way · European Transport Efficiency',
    description: 'Aerodynamic S-WAY flagship highway tractors and severe-service T-WAY heavy tippers powered by responsive FPT Cursor diesel engines.'
  },
  'Tesla': {
    name: 'Tesla',
    region: 'America',
    country: 'United States',
    city: 'Austin, Texas',
    founded: 2003,
    brandColor: '#CC0000',
    tagline: 'Accelerating the World’s Transition to Sustainable Transport',
    description: 'Pioneering the heavy commercial EV sector with the Semi, featuring megawatt-class charging, tri-motor independent drive, and central seating.'
  },
  'Nikola': {
    name: 'Nikola',
    region: 'America',
    country: 'United States',
    city: 'Phoenix, Arizona',
    founded: 2014,
    brandColor: '#0284C7',
    tagline: 'Zero-Emission Commercial Transport Authority',
    description: 'Specializing in hydrogen fuel cell (FCEV) and battery electric (BEV) heavy-duty tractors for long-haul and regional logistics.'
  },
  'Hyundai': {
    name: 'Hyundai',
    region: 'Asia',
    country: 'South Korea',
    city: 'Seoul',
    founded: 1967,
    brandColor: '#002C5F',
    tagline: 'Progress for Humanity · Hydrogen Logistics Pioneers',
    description: 'Leading global hydrogen fuel cell commercial deployment with the XCIENT Fuel Cell, the world’s first mass-produced heavy-duty FCEV.'
  }
};

export interface TrailerCatalogItem {
  type: TrailerType;
  name: string;
  icon: string;
  price: number;
  category: string;
  tare: string;
  payload: string;
  suitable: string;
}

export const TRAILER_CATALOG: TrailerCatalogItem[] = [
  { type: 'lowboy', name: 'Multi-Axle Heavy Lowboy', icon: '🏗️', price: 30000, category: 'HEAVY HAUL & INDIVISIBLES', tare: '11.2t', payload: 'Up to 55t', suitable: 'Excavators, Wind Turbine Blades, 45t Transformers, Aerospace Turbofans' },
  { type: 'flatbed', name: 'Heavy Industrial Steel Flatbed', icon: '📦', price: 12000, category: 'STRUCTURAL CARGO', tare: '6.4t', payload: 'Up to 36t', suitable: 'Structural Steel, Heavy Pipes, Machinery, Construction' },
  { type: 'reefer', name: 'Refrigerated Cold-Chain Reefer', icon: '❄️', price: 24000, category: 'TEMPERATURE CONTROLLED (-30°C to +25°C)', tare: '8.5t', payload: 'Up to 32t', suitable: 'Frozen Seafood, Clinical Vaccines, Perishable Produce, Pharma' },
  { type: 'double_trailer', name: 'Double Trailer B-Train LCV', icon: '🚛', price: 36000, category: 'LONG COMBINATION VEHICLE (120 m³)', tare: '14.0t', payload: 'Up to 48t', suitable: 'High-Cube Consumer Goods, FMCG Retail Turnpikes' },
  { type: 'tipper', name: 'Aggregate & Mineral Heavy Tipper', icon: '⛰️', price: 18000, category: 'BULK EARTHWORKS & MINING', tare: '7.8t', payload: 'Up to 40t', suitable: 'Granite Gravel, Bauxite, Raw Mineral Ores, Demolition' },
  { type: 'tanker', name: 'Insulated Foodgrade Liquid Tanker', icon: '💧', price: 20000, category: 'SANITARY LIQUID BULK (34,000L)', tare: '6.8t', payload: 'Up to 34t', suitable: 'Liquid Oxygen, Foodgrade Oils, Milk, Industrial Syrups' },
  { type: 'curtain', name: 'Curtainside Aerodynamic Trailer', icon: '🚚', price: 15000, category: 'GENERAL MERCHANDISE (34 Pallets)', tare: '6.5t', payload: 'Up to 28t', suitable: 'Electronics, Office Furniture, Textiles, Central Bank Bullion' },
  { type: 'container', name: 'Intermodal 40ft Skeletal Chassis', icon: '🚢', price: 16000, category: 'PORT & RAIL INTERMODAL', tare: '4.8t', payload: 'Up to 35t', suitable: 'Standard ISO 40ft Marine Shipping Containers' },
  { type: 'box', name: 'Standard Dry Freight Box Van', icon: '📦', price: 14000, category: 'DRY VAN SECURE CARGO', tare: '7.2t', payload: 'Up to 26t', suitable: 'Packaged Merchandise, Automotive Parts, Dry Goods' },
  { type: 'carrier', name: 'Multi-Deck Auto Car Transporter', icon: '🚗', price: 22000, category: 'AUTOMOTIVE LOGISTICS (8 Vehicles)', tare: '9.8t', payload: 'Up to 22t', suitable: 'Dealership Vehicle Transfers & New European SUVs' }
];
