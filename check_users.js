
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'escuela_sqlite.db');
const db = new sqlite3.Database(dbPath);

db.all("SELECT username, password, rol FROM usuarios", [], (err, rows) => {
    if (err) {
        console.error(err);
        return;
    }
    console.log("Usuarios encontrados en la BD:");
    console.table(rows);
});

db.close();
