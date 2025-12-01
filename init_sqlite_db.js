
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'escuela_sqlite.db');
const sqlPath = path.join(__dirname, '..', 'SGE V2.0', 'data', 'escuela.db');

// Eliminar DB existente si existe para recrearla limpia
if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    console.log('Base de datos anterior eliminada.');
}

const db = new sqlite3.Database(dbPath);

const sqlContent = fs.readFileSync(sqlPath, 'utf8');

// SQLite no soporta ejecutar múltiples sentencias en una sola llamada a db.run/exec de forma robusta con node-sqlite3
// pero db.exec() sí lo hace para scripts.
console.log('Importando datos desde ' + sqlPath + '...');

db.exec(sqlContent, (err) => {
    if (err) {
        console.error('Error al importar SQL:', err.message);
    } else {
        console.log('Base de datos SQLite creada e inicializada correctamente en: ' + dbPath);
    }
    db.close();
});
