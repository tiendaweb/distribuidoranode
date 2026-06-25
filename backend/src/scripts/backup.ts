import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const backupDir = path.resolve(__dirname, '../../../backups');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/distribuidora';

if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const outPath = path.join(backupDir, `distribuidora_${timestamp}`);

try {
  execSync(`mongodump --uri="${uri}" --out="${outPath}"`, { stdio: 'inherit' });
  console.log(`Backup saved to ${outPath}`);
} catch (e) {
  console.error('Backup failed. Ensure mongodump is installed and MongoDB is running.');
  process.exit(1);
}
