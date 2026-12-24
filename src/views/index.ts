import { register } from '../core/router';
import home from './home/index';
import garage from './garage';
import store from './store';
import company from './company';
import rankings from './rankings';
import finance from './finance';
import repair from './repair';
import drivers from './drivers';
import notifications from './notifications';
import network from './network';
import dispatch from './dispatch';
import copilot from './copilot';
import government from './government';
import townhall from './townhall';
import settings from './settings';
import devtools from './devtools';
import dealership from './dealership';
import trailers from './trailers';
import parts from './parts';

const isDevEnabled = Boolean(
  (import.meta as any).env?.DEV ||
  (typeof localStorage !== 'undefined' && localStorage.getItem('nexhaul_dev') === '1')
);

const VIEWS = [home, garage, dispatch, company, network, finance, government, townhall, settings, store, dealership, trailers, parts, rankings, repair, drivers, notifications, copilot];
if (isDevEnabled) VIEWS.push(devtools);
VIEWS.forEach(register);


