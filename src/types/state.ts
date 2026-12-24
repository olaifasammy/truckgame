import { Truck } from '../domain/trucks/trucks.types';
import { Driver } from '../domain/drivers/drivers.types';
import { FreightJob, ActiveJob } from '../domain/jobs/jobs.types';

export interface GameState {
  money: number;
  xp: number;
  companyTier: number;
  garageLevel?: number;
  simulationDay?: number;
  simClockMs?: number;
  lastAccountingDayTimestamp?: number;
  hubJobsNextRefreshAt?: Record<string, number>;
  fleet: Truck[];
  drivers: Driver[];
  active: ActiveJob[];
  licenses: string[];
  unlockedRegions: string[];
  trailers?: string[];
  repairs?: any[];
  jobs?: any[];
  hubJobs?: Record<string, any[]>;
  depots?: string[];
  hubFacilities?: Record<string, any>;
  hubRoutes?: Record<string, any[]>;
  routeDailyUsage?: Record<string, { day: number; jobsUsed: number; tonnageUsed: number }>;
  repairTruckId?: number | null;
  workshopTab?: string;
  tab?: string;
  activeRegionFilter?: string;
  [key: string]: any;
}

