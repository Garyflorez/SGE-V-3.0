// js/database.js
// Módulo de manejo de base de datos SQL.js con persistencia y actualización de esquema

let db = null;
let isDbReady = false;
let databaseReadyResolve;
window.databaseReadyPromise = new Promise((resolve) => { databaseReadyResolve = resolve; });

// Función global para verificar si la base de datos está lista
window.checkDatabaseStatus = function () {
    return isDbReady;
};

// ===================================================
// 1. ESTRUCTURA Y SEED DE LA BASE DE DATOS
// ===================================================

/**
 * Crea todas las tablas necesarias con nombres ESTANDARIZADOS (sin ñ) y NUEVOS CAMPOS.
 */
function createTables() {
    console.log('Creando tablas...');

    // Tabla 1: Instituciones (ACTUALIZADA con campos de logo)
    db.run(`CREATE TABLE IF NOT EXISTS instituciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        nit TEXT,
        direccion TEXT,
        telefono TEXT,
        email TEXT,
        logo_colegio TEXT,         -- NUEVO
        logo_colombia TEXT,        -- NUEVO
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 2: Sedes
    db.run(`CREATE TABLE IF NOT EXISTS sedes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_institucion INTEGER NOT NULL,
        nombre TEXT NOT NULL,
        direccion TEXT,
        telefono TEXT,
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_institucion) REFERENCES instituciones(id)
    )`);

    // Tabla 3: Docentes (CON CAMPO TIPO VINCULACIÓN)
    db.run(`CREATE TABLE IF NOT EXISTS docentes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        primer_nombre TEXT NOT NULL,
        segundo_nombre TEXT,
        primer_apellido TEXT NOT NULL,
        segundo_apellido TEXT,
        tipo_documento TEXT,
        numero_documento TEXT UNIQUE NOT NULL,
        especialidad TEXT,
        telefono TEXT,
        email TEXT,
        tipo_vinculacion TEXT DEFAULT 'Contrato',
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 4: Grados
    db.run(`CREATE TABLE IF NOT EXISTS grados (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        nivel TEXT,
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 5: Materias
    db.run(`CREATE TABLE IF NOT EXISTS materias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        codigo TEXT,
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 6: Grados_Materias (N:M)
    db.run(`CREATE TABLE IF NOT EXISTS grados_materias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_grado INTEGER NOT NULL,
        id_materia INTEGER NOT NULL,
        intensidad_horaria INTEGER DEFAULT 1,
        FOREIGN KEY (id_grado) REFERENCES grados(id),
        FOREIGN KEY (id_materia) REFERENCES materias(id)
    )`);

    // Tabla 7: AÑOS ESCOLARES (SIN Ñ)
    db.run(`CREATE TABLE IF NOT EXISTS anos_escolares (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NOT NULL,
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 8: Períodos Académicos
    db.run(`CREATE TABLE IF NOT EXISTS periodos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_ano_escolar INTEGER NOT NULL,
        numero INTEGER NOT NULL,
        nombre TEXT,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NOT NULL,
        estado TEXT DEFAULT 'Pendiente',
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_ano_escolar) REFERENCES anos_escolares(id)
    )`);

    // Tabla 9: Salones (CON DIRECTOR DE GRUPO)
    db.run(`CREATE TABLE IF NOT EXISTS salones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_sede INTEGER,
        nombre TEXT NOT NULL,
        capacidad INTEGER,
        id_docente_director INTEGER, 
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_sede) REFERENCES sedes(id),
        FOREIGN KEY (id_docente_director) REFERENCES docentes(id)
    )`);

    // Tabla 10: Salones_Grados (N:M)
    db.run(`CREATE TABLE IF NOT EXISTS salones_grados (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_salon INTEGER NOT NULL,
        id_grado INTEGER NOT NULL,
        FOREIGN KEY (id_salon) REFERENCES salones(id),
        FOREIGN KEY (id_grado) REFERENCES grados(id)
    )`);

    // Tabla 11: Estudiantes
    db.run(`CREATE TABLE IF NOT EXISTS estudiantes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        primer_nombre TEXT NOT NULL,
        segundo_nombre TEXT,
        primer_apellido TEXT NOT NULL,
        segundo_apellido TEXT,
        tipo_documento TEXT NOT NULL,
        numero_documento TEXT UNIQUE NOT NULL,
        identificacion TEXT,
        fecha_nacimiento DATE NOT NULL,
        genero TEXT,
        direccion_residencia TEXT,
        telefono TEXT,
        talla_uniforme TEXT, 
        calzado TEXT,
        activo INTEGER DEFAULT 1
    )`);

    // Tabla 12: Acudientes
    db.run(`CREATE TABLE IF NOT EXISTS acudientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_estudiante INTEGER NOT NULL,
        nombre TEXT NOT NULL,
        parentesco TEXT NOT NULL,
        tipo_documento TEXT NOT NULL,
        numero_documento TEXT NOT NULL,
        direccion_residencia TEXT,
        telefono TEXT,
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id)
    )`);

    // Tabla 13: Matrículas
    db.run(`CREATE TABLE IF NOT EXISTS matriculas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_estudiante INTEGER NOT NULL,
        id_salon INTEGER NOT NULL,
        id_grado INTEGER,
        id_ano_escolar INTEGER,
        estado TEXT DEFAULT 'Activa',
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id),
        FOREIGN KEY (id_salon) REFERENCES salones(id),
        FOREIGN KEY (id_grado) REFERENCES grados(id),
        FOREIGN KEY (id_ano_escolar) REFERENCES anos_escolares(id)
    )`);

    // Tabla 14: Asignación Docente
    db.run(`CREATE TABLE IF NOT EXISTS asignacion_docente (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_docente INTEGER NOT NULL,
        id_salon INTEGER NOT NULL,
        id_materia INTEGER NOT NULL,
        id_grado INTEGER,
        año_escolar TEXT, 
        id_ano_escolar INTEGER,
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_docente) REFERENCES docentes(id),
        FOREIGN KEY (id_salon) REFERENCES salones(id),
        FOREIGN KEY (id_materia) REFERENCES materias(id),
        FOREIGN KEY (id_grado) REFERENCES grados(id),
        FOREIGN KEY (id_ano_escolar) REFERENCES anos_escolares(id)
    )`);

    // Tabla 15: Calificaciones
    db.run(`CREATE TABLE IF NOT EXISTS calificaciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_estudiante INTEGER NOT NULL,
        id_materia INTEGER NOT NULL,
        id_periodo INTEGER NOT NULL,
        valor REAL NOT NULL,
        observaciones TEXT,
        fecha_registro DATE DEFAULT CURRENT_DATE,
        activo INTEGER DEFAULT 1,
        FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id),
        FOREIGN KEY (id_materia) REFERENCES materias(id),
        FOREIGN KEY (id_periodo) REFERENCES periodos(id)
    )`);

    // 🎯 ESTRUCTURA FINAL DE LA TABLA USUARIOS (Incluyendo id_sede_administra)
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        rol TEXT NOT NULL,
        id_docente INTEGER,              -- FK a docentes.id
        id_estudiante INTEGER,           -- FK a estudiantes.id
        permiso_matricula INTEGER DEFAULT 0,  
        id_sede_administra INTEGER,          -- 🎯 NUEVA COLUMNA: ID de Sede que administra/pertenece
        fecha_creacion TEXT DEFAULT (datetime('now')),
        activo INTEGER DEFAULT 1,
        FOREIGN KEY(id_docente) REFERENCES docentes(id),
        FOREIGN KEY(id_estudiante) REFERENCES estudiantes(id),
        FOREIGN KEY(id_sede_administra) REFERENCES sedes(id)  -- 🎯 NUEVA CLAVE FORÁNEA
    )`);

    console.log('✅ Creación de tablas completa.');
}

/**
 * Inserta datos de ejemplo.
 */
function seedDatabase() {
    console.log('Insertando datos iniciales...');

    // Usuarios
    // NOTA: Se crea la tabla con una estructura simple para el seed, se completa en updateSchema() para compatibilidad
    db.run("CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL, rol TEXT NOT NULL, activo INTEGER DEFAULT 1, fecha_creacion TEXT DEFAULT (datetime('now')))");
    db.run("INSERT INTO usuarios (username, password, rol) VALUES ('admin', 'admin', 'directivo')");

    // Institución
    db.run("INSERT INTO instituciones (nombre, nit, activo) VALUES ('Inst. Educativa Ejemplo', '900.123.456-7', 1)");
    db.run("INSERT INTO sedes (id_institucion, nombre, activo) VALUES (1, 'Sede Principal', 1)");

    // Docentes y Materias
    db.run("INSERT INTO docentes (primer_nombre, primer_apellido, tipo_documento, numero_documento, especialidad, tipo_vinculacion, activo) VALUES ('Maria', 'Silva', 'C.C', '1001', 'Matemáticas', 'Planta Oficial', 1)");
    db.run("INSERT INTO materias (nombre, codigo, activo) VALUES ('Matemáticas', 'MAT101', 1)");

    // AÑOS ESCOLARES
    db.run("INSERT INTO anos_escolares (nombre, fecha_inicio, fecha_fin, activo) VALUES ('2024', '2024-01-15', '2024-12-05', 1)");

    // Períodos
    db.run("INSERT INTO periodos (id_ano_escolar, numero, nombre, fecha_inicio, fecha_fin, estado, activo) VALUES (1, 1, 'Primer Período', '2024-01-15', '2024-03-30', 'Activo', 1)");

    // Grados y Salones
    db.run("INSERT INTO grados (nombre, nivel, activo) VALUES ('1º', 'Primaria', 1)");
    db.run("INSERT INTO salones (nombre, id_sede, capacidad, activo) VALUES ('Salon 1-A', 1, 30, 1)");

    console.log('✅ Inserción de datos de ejemplo completa.');
}

/**
 * Garantiza que todas las columnas necesarias existan (Migraciones).
 */
function updateSchema() {
    console.log('Verificando y actualizando esquema (Estandarización y Nuevos Campos)...');

    // 1. Asegurar tabla anos_escolares (Sin Ñ)
    db.run(`CREATE TABLE IF NOT EXISTS anos_escolares (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NOT NULL,
        activo INTEGER DEFAULT 1
    )`);

    // 2. MIGRACIONES DE DOCENTES Y SALONES (NUEVO)
    try {
        db.run("ALTER TABLE docentes ADD COLUMN tipo_vinculacion TEXT DEFAULT 'Contrato'");
    } catch (e) { /* Ya existe, ignorar */ }
    try {
        db.run("ALTER TABLE salones ADD COLUMN id_docente_director INTEGER REFERENCES docentes(id)");
    } catch (e) { /* Ya existe, ignorar */ }


    // 3. MIGRACIONES DE "Ñ" (Corrección anterior)
    try {
        const checkOldTable = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='años_escolares'");
        if (checkOldTable.length > 0) {
            console.log("Detectada tabla antigua 'años_escolares'. Migrando datos...");
            db.run("INSERT INTO anos_escolares SELECT * FROM años_escolares WHERE id NOT IN (SELECT id FROM anos_escolares)");
        }
    } catch (e) { }

    // 4. AGREGAR COLUMNAS NUEVAS (id_ano_escolar) EN LAS OTRAS TABLAS
    const tablesToCheck = ['matriculas', 'periodos', 'asignacion_docente'];
    const newColName = 'id_ano_escolar';
    tablesToCheck.forEach(table => {
        try {
            db.run(`ALTER TABLE ${table} ADD COLUMN ${newColName} INTEGER`);
        } catch (e) { }
    });

    // 5. MIGRAR DATOS DE COLUMNAS (Fix NULLs)
    const migrationQueries = [
        "UPDATE periodos SET id_ano_escolar = id_año_escolar WHERE id_ano_escolar IS NULL AND id_año_escolar IS NOT NULL",
        "UPDATE matriculas SET id_ano_escolar = id_año_escolar WHERE id_ano_escolar IS NULL AND id_año_escolar IS NOT NULL",
        "UPDATE asignacion_docente SET id_ano_escolar = id_año_escolar WHERE id_ano_escolar IS NULL AND id_año_escolar IS NOT NULL"
    ];
    migrationQueries.forEach(query => {
        try { db.run(query); } catch (e) { }
    });


    // 6. Agregar columna fecha_creacion a usuarios si falta
    try {
        db.run("ALTER TABLE usuarios ADD COLUMN fecha_creacion TEXT");
        db.run("UPDATE usuarios SET fecha_creacion = datetime('now') WHERE fecha_creacion IS NULL");
    } catch (e) {
        try { db.run("UPDATE usuarios SET fecha_creacion = datetime('now') WHERE fecha_creacion IS NULL"); } catch (e2) { }
    }

    // 7. Migración: Agregar relación id_docente y id_estudiante a la tabla usuarios
    try {
        db.run("ALTER TABLE usuarios ADD COLUMN id_docente INTEGER");
    } catch (e) { /* Ya existe, ignorar */ }
    try {
        db.run("ALTER TABLE usuarios ADD COLUMN id_estudiante INTEGER");
    } catch (e) { /* Ya existe, ignorar */ }

    // 8. Migración: Agregar campos de LOGO a instituciones
    try {
        db.run("ALTER TABLE instituciones ADD COLUMN logo_colegio TEXT");
        db.run("ALTER TABLE instituciones ADD COLUMN logo_colombia TEXT");
    } catch (e) { /* Ya existe, ignorar */ }


    // 9. Migración: Agregar permiso_matricula a usuarios
    try {
        db.run("ALTER TABLE usuarios ADD COLUMN permiso_matricula INTEGER DEFAULT 0");
    } catch (e) { /* Ya existe, ignorar */ }

    // 10. 🎯 NUEVA MIGRACIÓN: Agregar id_sede_administra a usuarios
    try {
        db.run("ALTER TABLE usuarios ADD COLUMN id_sede_administra INTEGER");
        console.log("Columna id_sede_administra agregada a usuarios.");
    } catch (e) { /* Ya existe, ignorar */ }

    // 11. Otras actualizaciones de esquema
    const updates = {
        'estudiantes': [
            { col: 'identificacion', type: 'TEXT' },
            { col: 'telefono', type: 'TEXT' },
            { col: 'direccion_residencia', type: 'TEXT' },
            { col: 'tipo_documento', type: 'TEXT' },
            { col: 'numero_documento', type: 'TEXT' }
        ],
        'asignacion_docente': [
            { col: 'id_grado', type: 'INTEGER' }
        ],
        'acudientes': [
            { col: 'activo', type: 'INTEGER', default: 1 }
        ]
    };

    for (const [table, cols] of Object.entries(updates)) {
        cols.forEach(c => {
            try {
                const defaultValue = c.default !== undefined ? ` DEFAULT ${c.default}` : '';
                db.run(`ALTER TABLE ${table} ADD COLUMN ${c.col} ${c.type}${defaultValue}`);
            } catch (e) { }
        });
    }

    console.log('✅ Esquema actualizado completamente.');
}

// ===================================================
// 2. LÓGICA DE INICIALIZACIÓN
// ===================================================

async function initDatabase() {
    try {
        console.log('Iniciando carga de SQL.js...');

        async function loadScript(url) {
            return new Promise((resolve, reject) => {
                const existing = Array.from(document.getElementsByTagName('script')).find(s => s.src && s.src.includes(url));
                if (existing) {
                    if (existing.readyState === 'complete' || existing.readyState === 'loaded') {
                        resolve(url);
                        return;
                    }
                    existing.addEventListener('load', () => resolve(url));
                    existing.addEventListener('error', () => reject(new Error('Error al cargar ' + url)));
                    return;
                }
                const s = document.createElement('script');
                s.src = url;
                s.onload = () => resolve(url);
                s.onerror = () => reject(new Error('Error al cargar ' + url));
                document.head.appendChild(s);
            });
        }

        if (typeof initSqlJs === 'undefined') {
            await loadScript('https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js');
        }

        const SQL = await initSqlJs({
            locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
        });

        console.log('SQL.js cargado. Recuperando datos...');

        let savedDB = localStorage.getItem('school_db_v1');
        if (!savedDB) savedDB = localStorage.getItem('sql-wasm-db');

        if (savedDB) {
            try {
                let buffer;
                if (savedDB.startsWith('[')) {
                    buffer = new Uint8Array(JSON.parse(savedDB));
                } else {
                    buffer = new Uint8Array(atob(savedDB).split('').map(c => c.charCodeAt(0)));
                }
                db = new SQL.Database(buffer);
                console.log('Base de datos recuperada.');

                // Aseguramos que todas las tablas existan antes de migrar columnas
                createTables();

                updateSchema();
            } catch (e) {
                console.error("Error recuperando DB, creando nueva.", e);
                db = new SQL.Database();
                createTables();
                seedDatabase();
            }
        } else {
            db = new SQL.Database();
            console.log('Nueva base de datos creada.');
            createTables();
            seedDatabase();
        }

        window.saveDatabase = function () {
            try {
                const data = db.export();
                const json = JSON.stringify(Array.from(data));
                localStorage.setItem('school_db_v1', json);
            } catch (error) {
                console.error('Error al guardar DB:', error);
            }
        };

        // ---------------------------------------------------
        // FUNCIONES DE EXPORTACIÓN/IMPORTACIÓN (Para backup.js) 🎯
        // ---------------------------------------------------

        /**
         * Exporta la base de datos como un Uint8Array (necesario para guardar en localStorage).
         * @returns {Uint8Array} Datos binarios de la base de datos.
         */
        window.exportDatabaseUint8 = function () {
            try {
                return db.export();
            } catch (error) {
                console.error('Error al exportar DB (Uint8):', error);
                return null;
            }
        };

        /**
         * Exporta la base de datos como un Blob (necesario para la descarga directa).
         * @returns {Blob} Blob de datos binarios de la base de datos.
         */
        window.exportDatabaseBlob = function () {
            try {
                const data = db.export();
                return new Blob([data], { type: 'application/octet-stream' });
            } catch (error) {
                console.error('Error al exportar DB (Blob):', error);
                return null;
            }
        };

        /**
         * Importa la base de datos desde un ArrayBuffer o Uint8Array.
         * @param {ArrayBuffer | Uint8Array} buffer - Buffer de los datos binarios.
         * @returns {boolean} True si la importación fue exitosa.
         */
        window.importDatabaseFromArrayBuffer = function (buffer) {
            try {
                // Cerrar la DB anterior para liberar recursos
                if (db) db.close();

                // El objeto SQL ya fue cargado por initSqlJs
                const SQL = window.SQL || (typeof initSqlJs !== 'undefined' ? initSqlJs : null);
                if (!SQL) {
                    console.error('SQL.js no está disponible.');
                    return false;
                }

                db = new SQL.Database(new Uint8Array(buffer));

                // Asegurar que el esquema sea correcto después de importar
                createTables();
                updateSchema();

                // Guardar inmediatamente la DB recién importada
                window.saveDatabase();

                // Notificar al sistema que la DB ha cambiado (para recargar la UI)
                document.dispatchEvent(new Event('databaseRestored'));
                document.dispatchEvent(new Event('databaseReady')); // Re-disparar para otros módulos

                return true;
            } catch (error) {
                console.error('Error al importar DB desde ArrayBuffer:', error);
                // Si falla la importación, el usuario tendrá que recargar la página para recuperar del LS
                return false;
            }
        };

        // ---------------------------------------------------
        // FIN FUNCIONES DE EXPORTACIÓN/IMPORTACIÓN 🎯
        // ---------------------------------------------------


        setInterval(window.saveDatabase, 5000);

        window.executeQuery = function (query, params = []) {
            try {
                const stmt = db.prepare(query);
                stmt.bind(params);
                const results = [];
                while (stmt.step()) {
                    results.push(stmt.getAsObject());
                }
                stmt.free();
                return results;
            } catch (error) {
                console.error('Error QUERY:', query, error);
                throw error;
            }
        };

        window.executeNonQuery = function (query, params = []) {
            try {
                const stmt = db.prepare(query);
                const result = stmt.run(params);
                stmt.free();
                window.saveDatabase();
                return result;
            } catch (error) {
                console.error('Error NON-QUERY:', query, error);
                throw error;
            }
        };

        window.getLastInsertId = function () {
            try {
                return db.exec("SELECT last_insert_rowid()")[0].values[0][0];
            } catch (e) {
                return null;
            }
        };

        isDbReady = true;
        console.log('Sistema de base de datos listo.');
        databaseReadyResolve(true);
        document.dispatchEvent(new Event('databaseReady'));
        window.saveDatabase();

    } catch (error) {
        console.error('Error CRÍTICO en la inicialización de la Base de Datos:', error);
    }
}

initDatabase();