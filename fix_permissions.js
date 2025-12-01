
const { Pool } = require('pg');

async function grantPermissions() {
    console.log("Intentando otorgar permisos con usuario 'postgres' y contraseña 'postgres'...");
    let pool = new Pool({
        user: 'postgres',
        host: 'localhost',
        database: 'escuela_sge_central',
        password: 'postgres',
        port: 5432,
    });

    try {
        await pool.query("GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO sge_api_user;");
        await pool.query("GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO sge_api_user;");
        console.log("¡ÉXITO! Permisos otorgados exitosamente a 'sge_api_user'.");
    } catch (err) {
        console.error("Fallo con contraseña 'postgres':", err.message);
        await pool.end();

        console.log("Intentando con contraseña 'admin'...");
        pool = new Pool({
            user: 'postgres',
            host: 'localhost',
            database: 'escuela_sge_central',
            password: 'admin',
            port: 5432,
        });

        try {
            await pool.query("GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO sge_api_user;");
            await pool.query("GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO sge_api_user;");
            console.log("¡ÉXITO! Permisos otorgados exitosamente a 'sge_api_user'.");
        } catch (err2) {
            console.error("Fallo con contraseña 'admin':", err2.message);
            await pool.end();

            console.log("Intentando con contraseña vacía...");
            pool = new Pool({
                user: 'postgres',
                host: 'localhost',
                database: 'escuela_sge_central',
                password: '',
                port: 5432,
            });

            try {
                await pool.query("GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO sge_api_user;");
                await pool.query("GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO sge_api_user;");
                console.log("¡ÉXITO! Permisos otorgados exitosamente a 'sge_api_user'.");
            } catch (err3) {
                console.error("Fallo con contraseña vacía:", err3.message);
                console.error("No se pudieron otorgar permisos automáticamente. Por favor, hazlo manualmente.");
            }
        }
    } finally {
        await pool.end();
    }
}

grantPermissions();
