import { LocationInfo, loc } from '../types';

export const ASIA_LOCATIONS: Record<string, LocationInfo> = {
  // Japan (Island Mainland)
  OSAKA: loc('Osaka', 'Japan', 34.6937, 135.5023, 'Asia', { elevation: 12, typicalWeather: 'rain', avgTemp: 18, roadGrade: 1.4, description: 'Kansai Bay deep-water port and Hanshin expressway freight hub.' }),
  YOKOHAMA: loc('Yokohama', 'Japan', 35.4437, 139.638, 'Asia', { elevation: 15, typicalWeather: 'rain', avgTemp: 17, roadGrade: 1.6, description: 'Major Kanto container terminal handling Tokyo Bay import/export cargo.' }),
  FUKUOKA: loc('Fukuoka', 'Japan', 33.5902, 130.4017, 'Asia', { elevation: 8, avgTemp: 18, roadGrade: 1.8, description: 'Kyushu gateway connected via Kanmon Strait expressway.' }),
  SAPPORO: loc('Sapporo', 'Japan', 43.0618, 141.3545, 'Asia', { elevation: 26, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 8, roadGrade: 3.2, description: 'Hokkaido northern distribution hub with heavy winter snowfall.' }),
  SENDAI: loc('Sendai', 'Japan', 38.2682, 140.8694, 'Asia', { elevation: 38, typicalWeather: 'snow', avgTemp: 13, roadGrade: 2.5, description: 'Tohoku Pacific expressway logistics and cold-chain center.' }),

  // China (Additional Megahubs)
  CHONGQING: loc('Chongqing', 'China', 29.563, 106.5516, 'Asia', { elevation: 244, typicalWeather: 'fog', terrain: 'mountain_pass', avgTemp: 19, roadGrade: 4.8, description: 'Upper Yangtze River multi-level mountain metropolis and rail-road hub.' }),
  TIANJIN: loc('Tianjin', 'China', 39.3434, 117.3616, 'Asia', { elevation: 5, avgTemp: 14, roadGrade: 0.7, description: 'Bohai Sea port serving Beijing and Northern China heavy industry.' }),
  XI_AN: loc('Xi’an', 'China', 34.3416, 108.9398, 'Asia', { elevation: 405, avgTemp: 15, roadGrade: 2.4, description: 'Historic Silk Road eastern terminus and central China logistics nexus.' }),
  URUMQI: loc('Ürümqi', 'China', 43.8256, 87.6168, 'Asia', { elevation: 800, terrain: 'desert_corridor', avgTemp: 8, roadGrade: 3.9, description: 'Xinjiang Trans-Eurasian desert corridor linking China to Central Asia.' }),
  HARBIN: loc('Harbin', 'China', 45.8038, 126.535, 'Asia', { elevation: 120, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 4, roadGrade: 1.5, description: 'Northeast Manchurian winter freight hub with sub-zero highway runs.' }),

  // South Korea (Peninsula)
  SEOUL: loc('Seoul', 'South Korea', 37.5665, 126.978, 'Asia', { elevation: 38, typicalWeather: 'rain', avgTemp: 13, roadGrade: 2.0, description: 'Incheon-Seoul high-tech electronics and Gyeongbu Expressway hub.' }),
  BUSAN: loc('Busan', 'South Korea', 35.1796, 129.0756, 'Asia', { elevation: 14, typicalWeather: 'rain', avgTemp: 15, roadGrade: 2.2, description: 'One of the world’s largest transshipment container ports.' }),

  // Southeast Asia (Mainland Corridor)
  BANGKOK: loc('Bangkok', 'Thailand', 13.7563, 100.5018, 'Asia', { elevation: 2, typicalWeather: 'rain', avgTemp: 29, roadGrade: 0.5, description: 'Chao Phraya industrial delta and Laem Chabang port corridor.' }),
  HO_CHI_MINH: loc('Ho Chi Minh City', 'Vietnam', 10.8231, 106.6297, 'Asia', { elevation: 19, typicalWeather: 'rain', avgTemp: 28, roadGrade: 0.6, description: 'Southern Vietnam manufacturing powerhouse and Cat Lai port gateway.' }),
  HANOI: loc('Hanoi', 'Vietnam', 21.0278, 105.8342, 'Asia', { elevation: 16, typicalWeather: 'rain', avgTemp: 24, roadGrade: 1.2, description: 'Red River Delta electronics corridor connecting Haiphong port to China.' }),
  KUALA_LUMPUR: loc('Kuala Lumpur', 'Malaysia', 3.139, 101.6869, 'Asia', { elevation: 55, typicalWeather: 'rain', avgTemp: 28, roadGrade: 1.8, description: 'Malay Peninsula North-South Expressway linking Port Klang and Singapore.' }),
  SINGAPORE: loc('Singapore', 'Singapore', 1.3521, 103.8198, 'Asia', { elevation: 15, typicalWeather: 'rain', terrain: 'wet_pavement', avgTemp: 28, roadGrade: 0.5, description: 'Tuas Megaport and Causeway freight gateway at the tip of the Malay Peninsula.' }),

  // India (Subcontinent)
  MUMBAI: loc('Mumbai', 'India', 19.076, 72.8777, 'Asia', { elevation: 14, typicalWeather: 'rain', terrain: 'wet_pavement', avgTemp: 28, roadGrade: 2.4, description: 'Nhava Sheva container gateway and Western Ghats expressway climb.' }),
  DELHI: loc('Delhi', 'India', 28.7041, 77.1025, 'Asia', { elevation: 216, typicalWeather: 'fog', avgTemp: 25, roadGrade: 0.9, description: 'Northern India Golden Quadrilateral manufacturing and distribution hub.' }),
  BENGALURU: loc('Bengaluru', 'India', 12.9716, 77.5946, 'Asia', { elevation: 920, avgTemp: 24, roadGrade: 2.5, description: 'Deccan Plateau aerospace, electronics, and cold-chain logistics center.' }),
  CHENNAI: loc('Chennai', 'India', 13.0827, 80.2707, 'Asia', { elevation: 6, typicalWeather: 'heatwave', avgTemp: 30, roadGrade: 0.8, description: 'Bay of Bengal automotive manufacturing and deep-water port.' }),
  KOLKATA: loc('Kolkata', 'India', 22.5726, 88.3639, 'Asia', { elevation: 9, typicalWeather: 'rain', avgTemp: 27, roadGrade: 0.6, description: 'Eastern India Ganges delta industrial and mineral freight terminal.' }),

  // Middle East & Central Asia
  DUBAI: loc('Dubai', 'United Arab Emirates', 25.2048, 55.2708, 'Asia', { elevation: 5, typicalWeather: 'heatwave', terrain: 'desert_corridor', avgTemp: 34, roadGrade: 0.7, description: 'Jebel Ali megaport and GCC desert superhighway logistics hub.' }),
  RIYADH: loc('Riyadh', 'Saudi Arabia', 24.7136, 46.6753, 'Asia', { elevation: 612, typicalWeather: 'heatwave', terrain: 'desert_corridor', avgTemp: 33, roadGrade: 1.5, description: 'Arabian Peninsula inland distribution hub surrounded by desert corridors.' }),
  JEDDAH: loc('Jeddah', 'Saudi Arabia', 21.4858, 39.1925, 'Asia', { elevation: 12, typicalWeather: 'heatwave', avgTemp: 31, roadGrade: 1.2, description: 'Red Sea Islamic Port gateway handling trans-Arabian import freight.' }),
  ALMATY: loc('Almaty', 'Kazakhstan', 43.222, 76.8512, 'Asia', { elevation: 785, typicalWeather: 'snow', terrain: 'mountain_pass', avgTemp: 10, roadGrade: 5.2, description: 'Tian Shan Silk Road transit hub linking China, Central Asia, and Europe.' }),
  ASTANA: loc('Astana', 'Kazakhstan', 51.1694, 71.4491, 'Asia', { elevation: 347, typicalWeather: 'snow', terrain: 'icy_road', avgTemp: 4, roadGrade: 0.8, description: 'Eurasian steppe logistics hub with extreme continental winter cold.' }),
};
