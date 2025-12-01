const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'escuela_sqlite.db');
const db = new sqlite3.Database(dbPath);

db.all("PRAGMA table_info(matriculas)", [], (err, rows) => {
    if (err) {
        console.error('Error:', err);
        process.exit(1);
    }
    console.log('Columnas en la tabla matriculas:');
    console.log(JSON.stringify(rows, null, 2));
    db.close();
});
