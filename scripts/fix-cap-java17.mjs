import fs from 'node:fs';
import path from 'node:path';

const gradlePath = path.resolve('android/app/capacitor.build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.log('capacitor.build.gradle not found, skipping Java 17 patch.');
  process.exit(0);
}

const content = fs.readFileSync(gradlePath, 'utf8');
const updated = content.replaceAll('JavaVersion.VERSION_21', 'JavaVersion.VERSION_17');
if (updated !== content) {
  fs.writeFileSync(gradlePath, updated, 'utf8');
  console.log('Patched android/app/capacitor.build.gradle to JavaVersion.VERSION_17.');
} else {
  console.log('android/app/capacitor.build.gradle already uses JavaVersion.VERSION_17.');
}
