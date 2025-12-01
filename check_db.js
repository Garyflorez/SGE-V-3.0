
const { Pool } = require('pg');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT || 5432,
});

async function checkColumns() {
    try {
        const res = await pool.query(`SELECT * FROM usuarios LIMIT 1`);
        if (res.rows.length > 0) {
            console.log("Columnas encontradas en la tabla 'usuarios':");
            console.log(Object.keys(res.rows[0]));
        } else {
            console.log("La tabla 'usuarios' está vacía, no se pueden determinar columnas por fila.");
            // Fallback to information_schema with public schema
            const res2 = await pool.query(`
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name = 'usuarios' AND table_schema = 'public';
            `);
            console.log("Columnas (schema):");
            res2.rows.forEach(r => console.log(r.column_name));
        }
    } catch (err) {
        console.error("Error al consultar la base de datos:", err);
    } finally {
        pool.end();
    }
}

checkColumns();
