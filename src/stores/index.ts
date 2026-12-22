import { register } from './registry';
import dealership from './dealership';
import trailers from './trailers';
import parts from './parts';

[dealership, trailers, parts].forEach(register);
