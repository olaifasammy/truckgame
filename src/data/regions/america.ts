import { LocationInfo, loc } from '../types';

export const AMERICA_LOCATIONS: Record<string, LocationInfo> = {
  // United States (East, South, Midwest, West)
  NEW_YORK: loc('New York', 'United States', 40.7128, -74.006, 'America', { elevation: 10, typicalWeather: 'rain', avgTemp: 13, roadGrade: 1.5, description: 'Port Newark & Hudson crossings, dense I-95 Northeast freight corridor.' }),
  BOSTON: loc('Boston', 'United States', 42.3601, -71.0589, 'America', { elevation: 14, typicalWeather: 'snow', avgTemp: 10, roadGrade: 1.8, description: 'New England maritime terminal and I-90 eastern terminus.' }),
  PHILADELPHIA: loc('Philadelphia', 'United States', 39.9526, -75.1652, 'America', { elevation: 12, avgTemp: 14, roadGrade: 1.2, description: 'Mid-Atlantic petrochemical, cold-chain, and rail-intermodal hub.' }),
  ATLANTA: loc('Atlanta', 'United States', 33.749, -84.388, 'America', { elevation: 320, avgTemp: 18, roadGrade: 2.0, description: 'Southeastern trucking nexus where I-75, I-85, and I-20 converge.' }),
  MIAMI: loc('Miami', 'United States', 25.7617, -80.1918, 'America', { elevation: 2, typicalWeather: 'rain', avgTemp: 26, roadGrade: 0.4, description: 'PortMiami perishable import gateway and Latin American air-sea hub.' }),
  HOUSTON: loc('Houston', 'United States', 29.7604, -95.3698, 'America', { elevation: 15, typicalWeather: 'heatwave', avgTemp: 24, roadGrade: 0.5, description: 'Gulf Coast petrochemical capital and Port of Houston container corridor.' }),
  NEW_ORLEANS: loc('New Orleans', 'United States', 29.9511, -90.0715, 'America', { elevation: 1, typicalWeather: 'rain', avgTemp: 22, roadGrade: 0.3, description: 'Lower Mississippi river-barge to highway bulk transfer terminal.' }),
  DETROIT: loc('Detroit', 'United States', 42.3314, -83.0458, 'America', { elevation: 183, typicalWeather: 'snow', avgTemp: 10, roadGrade: 1.0, description: 'US-Canada Ambassador Bridge automotive just-in-time corridor.' }),
  MINNEAPOLIS: loc('Minneapolis', 'United States', 44.9778, -93.265, 'America', { elevation: 260, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 7, roadGrade: 1.2, description: 'Upper Midwest grain, dairy, and sub-zero winter freight terminal.' }),
  KANSAS_CITY: loc('Kansas City', 'United States', 39.0997, -94.5786, 'America', { elevation: 277, avgTemp: 14, roadGrade: 1.4, description: 'Heartland transcontinental crossroads along I-70 and I-35.' }),
  PHOENIX: loc('Phoenix', 'United States', 33.4484, -112.074, 'America', { elevation: 331, typicalWeather: 'heatwave', terrain: 'desert_corridor', avgTemp: 33, roadGrade: 1.8, description: 'Sonoran Desert I-10 corridor, extreme summer heat and tire stress.' }),
  LAS_VEGAS: loc('Las Vegas', 'United States', 36.1699, -115.1398, 'America', { elevation: 610, terrain: 'desert_corridor', avgTemp: 25, roadGrade: 3.8, description: 'Mojave Desert I-15 grade climbs between Southern California and Utah.' }),
  SEATTLE: loc('Seattle', 'United States', 47.6062, -122.3321, 'America', { elevation: 56, typicalWeather: 'rain', terrain: 'wet_pavement', avgTemp: 11, roadGrade: 3.2, description: 'Puget Sound Pacific container port and Snoqualmie Pass gateway.' }),
  PORTLAND: loc('Portland', 'United States', 45.5152, -122.6784, 'America', { elevation: 15, typicalWeather: 'rain', avgTemp: 12, roadGrade: 2.6, description: 'Columbia River timber, agricultural, and I-5 Pacific Northwest hub.' }),
  SAN_FRANCISCO: loc('San Francisco', 'United States', 37.7749, -122.4194, 'America', { elevation: 16, typicalWeather: 'fog', avgTemp: 15, roadGrade: 3.5, description: 'Bay Area & Port of Oakland deep-water Pacific logistics hub.' }),

  // Canada (Trans-Canada Highway)
  TORONTO: loc('Toronto', 'Canada', 43.6532, -79.3832, 'America', { elevation: 76, typicalWeather: 'snow', avgTemp: 9, roadGrade: 1.1, description: 'Highway 401 corridor—North America’s busiest commercial truck artery.' }),
  MONTREAL: loc('Montreal', 'Canada', 45.5017, -73.5673, 'America', { elevation: 36, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 7, roadGrade: 1.6, description: 'St. Lawrence Seaway intermodal port and winter ice-road staging base.' }),
  VANCOUVER: loc('Vancouver', 'Canada', 49.2827, -123.1207, 'America', { elevation: 2, typicalWeather: 'rain', avgTemp: 11, roadGrade: 3.0, description: 'Canada’s largest Pacific gateway feeding the Trans-Canada Rockies.' }),
  CALGARY: loc('Calgary', 'Canada', 51.0447, -114.0719, 'America', { elevation: 1048, typicalWeather: 'snow', terrain: 'mountain_pass', avgTemp: 5, roadGrade: 5.8, description: 'Foothills energy and Kicking Horse Pass Rocky Mountain freight depot.' }),
  WINNIPEG: loc('Winnipeg', 'Canada', 49.8951, -97.1384, 'America', { elevation: 239, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 3, roadGrade: 0.6, description: 'Mid-continent prairie rail-truck hub with fierce sub-zero winters.' }),

  // Mexico (USMCA Manufacturing & Port Corridors)
  MONTERREY: loc('Monterrey', 'Mexico', 25.6866, -100.3161, 'America', { elevation: 540, typicalWeather: 'heatwave', avgTemp: 25, roadGrade: 3.6, description: 'Industrial powerhouse feeding the Laredo cross-border freight gateway.' }),
  MEXICO_CITY: loc('Mexico City', 'Mexico', 19.4326, -99.1332, 'America', { elevation: 2240, terrain: 'mountain_pass', avgTemp: 18, roadGrade: 6.2, description: 'High-altitude Valley of Mexico megacity surrounded by steep mountain passes.' }),
  GUADALAJARA: loc('Guadalajara', 'Mexico', 20.6597, -103.3496, 'America', { elevation: 1566, avgTemp: 21, roadGrade: 3.4, description: 'Western Mexico electronics manufacturing and agricultural hub.' }),
  TIJUANA: loc('Tijuana', 'Mexico', 32.5149, -117.0382, 'America', { elevation: 20, avgTemp: 19, roadGrade: 2.2, description: 'Otay Mesa Baja California cross-border maquiladora freight corridor.' }),
  VERACRUZ: loc('Veracruz', 'Mexico', 19.1738, -96.1342, 'America', { elevation: 10, typicalWeather: 'rain', avgTemp: 26, roadGrade: 4.5, description: 'Gulf of Mexico primary port climbing sharply toward Puebla.' }),
};
