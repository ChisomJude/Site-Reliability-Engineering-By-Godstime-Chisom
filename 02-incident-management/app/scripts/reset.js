// Deletes the local database and log file so you can start a fresh drill.
const fs = require('node:fs');
const config = require('../src/config');

for (const file of [config.dbPath, `${config.dbPath}-wal`, `${config.dbPath}-shm`, config.logFile]) {
  if (fs.existsSync(file)) {
    fs.rmSync(file);
    console.log(`Removed ${file}`);
  }
}
console.log('Reset complete. Run npm start to create a fresh database.');
