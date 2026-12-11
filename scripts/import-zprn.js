/**
 * CLI Utility: Import College ZPRN + Password Roster into Local SQLite DB
 * Usage: node scripts/import-zprn.js [path/to/roster.csv]
 * CSV columns: zprn,fullName,department,division,role,password
 */
const fs = require('fs');
const path = require('path');
const localDb = require('../server/services/local-db');

const csvFile = process.argv[2];
if (!csvFile) {
  console.log('Starter ZPRN accounts seeded inside data/zcoer-vlabs.db:');
  console.table(localDb.listZprnRoster().map((r) => ({ ZPRN: r.zprn, Name: r.fullName, Dept: r.department, Role: r.role })));
  console.log('\nTo import a full class CSV: node scripts/import-zprn.js path/to/students.csv');
  process.exit(0);
}

const raw = fs.readFileSync(path.resolve(csvFile), 'utf8').trim();
const lines = raw.split(/\r?\n/).filter(Boolean);
let count = 0;
for (let i = 0; i < lines.length; i++) {
  const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  if (i === 0 && cols[0].toLowerCase() === 'zprn') continue;
  const [zprn, fullName, department, division, role, password] = cols;
  if (!zprn || !password) continue;
  localDb.upsertZprnAccount({ zprn, fullName, department, division, role: role || 'student', password, mustChangePassword: true });
  count++;
}
console.log(`[OK] Imported/updated ${count} college ZPRN accounts.`);
