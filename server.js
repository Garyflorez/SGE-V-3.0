// Archivo: sge-api/server.js
// VERSIÓN CONSOLIDADA Y ORDENADA para resolver el error 404 masivo

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// Cargar variables de entorno
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'mi_secreto_super_secreto_sge';

// Middlewares
app.use(cors());
app.use(express.json());

// ===============================================
// 1. CONFIGURACIÓN DE ARCHIVOS ESTÁTICOS
// ===============================================

const frontendPath = path.join(__dirname, '..', 'SGE V2.0');
app.use(express.static(frontendPath));

app.get('/', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
});

// ===============================================
// 2. CONFIGURACIÓN: BASE DE DATOS SQLITE (CON PARCHE DE ESQUEMA)
// ===============================================

const dbPath = path.join(__dirname, 'escuela_sqlite.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error al conectar con SQLite:', err.message);
        process.exit(1);
    }
    console.log('Conectado a la base de datos SQLite:', dbPath);

    // --- PARCHE DE ESQUEMA (solución a SQLITE_ERROR: no such column) ---
    db.run("ALTER TABLE matriculas ADD COLUMN id_grado INTEGER;", (err) => {
        if (err && !err.message.includes("duplicate column")) {
            console.warn("Advertencia: No se pudo añadir la columna id_grado. Error:", err.message);
        }
    });
    db.run("ALTER TABLE matriculas ADD COLUMN estado TEXT DEFAULT 'Activa';", (err) => {
        if (err && !err.message.includes("duplicate column")) {
            console.warn("Advertencia: No se pudo añadir la columna estado. Error:", err.message);
        }
    });

    // Fix periodos column name (id_año_escolar -> id_ano_escolar)
    db.all("PRAGMA table_info(periodos)", [], (err, rows) => {
        if (!err) {
            const hasOldColumn = rows.some(r => r.name === 'id_año_escolar');
            const hasNewColumn = rows.some(r => r.name === 'id_ano_escolar');
            if (hasOldColumn && !hasNewColumn) {
                db.run("ALTER TABLE periodos RENAME COLUMN id_año_escolar TO id_ano_escolar", (err) => {
                    if (err) console.error("Error renaming column in periodos:", err.message);
                    else console.log("Columna id_año_escolar renombrada a id_ano_escolar en periodos");
                });
            }
        }
    });
});

// Helpers SQL
function sanitizeSql(sql) {
    if (sql.includes('$')) {
        return sql.replace(/\$\d+/g, '?');
    }
    return sql;
}
function queryDB(sql, params = []) {
    const sanitizedSql = sanitizeSql(sql);
    return new Promise((resolve, reject) => {
        const isNonQuery = /(INSERT|UPDATE|DELETE)\s/i.test(sanitizedSql.trim());
        if (isNonQuery) {
            db.run(sanitizedSql, params, function (err) {
                if (err) { reject(err); } else {
                    if (sanitizedSql.trim().toUpperCase().startsWith('INSERT')) { resolve([{ id: this.lastID }]); } else { resolve({ success: true, changes: this.changes }); }
                }
            });
        } else {
            db.all(sanitizedSql, params, (err, rows) => {
                if (err) { reject(err); } else { resolve(rows); }
            });
        }
    });
}

// =======================================================
// 3. RUTAS DEDICADAS (ESPECÍFICAS) - ORDENADAS PRIMERO
// =======================================================

// --- RUTAS DE MATRÍCULAS (Existentes) ---

app.get('/api/estudiantes-con-matricula', async (req, res) => {
    try {
        const sql = `
            SELECT 
                e.id, 
                e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
                e.numero_identificacion as numero_documento, e.activo, 
                m.estado,
                g.nombre as grado,
                s.nombre as salon,
                m.id_grado, m.id_salon
            FROM estudiantes e
            LEFT JOIN matriculas m ON e.id = m.id_estudiante AND m.estado = 'Activa'
            LEFT JOIN grados g ON m.id_grado = g.id
            LEFT JOIN salones s ON m.id_salon = s.id
            WHERE e.activo = 1
            ORDER BY e.primer_apellido, e.primer_nombre ASC
        `;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        console.error('Error SQL (API Estudiantes):', error.message);
        res.status(500).json({ error: 'Error al obtener estudiantes con matrícula: ' + error.message });
    }
});

app.get('/api/estudiante/:id', async (req, res) => {
    const studentId = req.params.id;
    try {
        const student = await queryDB('SELECT * FROM estudiantes WHERE id = ?', [studentId]);
        const guardian = await queryDB('SELECT * FROM acudientes WHERE id_estudiante = ?', [studentId]);
        const enrollment = await queryDB(`
            SELECT m.*, a.nombre as ano_nombre, s.nombre as salon, g.nombre as grado
            FROM matriculas m
            LEFT JOIN salones s ON m.id_salon = s.id
            LEFT JOIN grados g ON m.id_grado = g.id
            LEFT JOIN anos_escolares a ON m.id_ano_escolar = a.id
            WHERE m.id_estudiante = ? AND m.estado = 'Activa'
        `, [studentId]);

        res.status(200).json({
            student: student[0] || null,
            guardian: guardian[0] || null,
            enrollment: enrollment[0] || null
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener detalles del estudiante: ' + error.message });
    }
});

app.post('/api/matriculas', async (req, res) => {
    const { studentId, studentData, guardianData, enrollmentData } = req.body;
    try {
        if (studentId) {
            // UPDATE
            await queryDB(`
                UPDATE estudiantes SET 
                    primer_nombre=?, segundo_nombre=?, primer_apellido=?, segundo_apellido=?,
                    tipo_documento=?, numero_identificacion=?, fecha_nacimiento=?, genero=?,
                    talla_uniforme=?, calzado=?, telefono=?, direccion_residencia=?
                WHERE id=?`,
                [studentData.firstName, studentData.secondName, studentData.firstLastName, studentData.secondLastName, studentData.docType, studentData.docNumber, studentData.birthDate, studentData.gender, studentData.uniformSize, studentData.shoeSize, studentData.sPhone, studentData.sAddress, studentId]
            );

            const existingGuardian = await queryDB('SELECT id FROM acudientes WHERE id_estudiante=?', [studentId]);
            if (existingGuardian.length > 0) {
                await queryDB(`
                    UPDATE acudientes SET 
                        nombre=?, parentesco=?, tipo_documento=?, numero_documento=?, telefono=?, direccion_residencia=?
                    WHERE id_estudiante=?`,
                    [guardianData.name, guardianData.rel, guardianData.docType, guardianData.docNum, guardianData.phone, guardianData.address, studentId]
                );
            } else {
                await queryDB(`
                    INSERT INTO acudientes (id_estudiante, nombre, parentesco, tipo_documento, numero_documento, telefono, direccion_residencia)
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [studentId, guardianData.name, guardianData.rel, guardianData.docType, guardianData.docNum, guardianData.phone, guardianData.address]
                );
            }

            const existing = await queryDB('SELECT id FROM matriculas WHERE id_estudiante=? AND estado="Activa"', [studentId]);
            if (existing.length > 0) {
                await queryDB(`
                    UPDATE matriculas SET id_grado=?, id_salon=?, id_ano_escolar=?, estado=?
                    WHERE id_estudiante=? AND estado='Activa'`,
                    [enrollmentData.gradeId, enrollmentData.classroomId, enrollmentData.yearId, enrollmentData.status, studentId]
                );
            } else {
                await queryDB(`
                    INSERT INTO matriculas (id_estudiante, id_grado, id_salon, id_ano_escolar, estado)
                    VALUES (?, ?, ?, ?, ?)`,
                    [studentId, enrollmentData.gradeId, enrollmentData.classroomId, enrollmentData.yearId, enrollmentData.status]
                );
            }
            res.status(200).json({ success: true, message: 'Estudiante actualizado', id: studentId });

        } else {
            // INSERT
            const studentResult = await queryDB(`
                INSERT INTO estudiantes (
                    primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
                    tipo_documento, numero_identificacion, fecha_nacimiento, genero,
                    talla_uniforme, calzado, telefono, direccion_residencia, activo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [studentData.firstName, studentData.secondName, studentData.firstLastName, studentData.secondLastName, studentData.docType, studentData.docNumber, studentData.birthDate, studentData.gender, studentData.uniformSize, studentData.shoeSize, studentData.sPhone, studentData.sAddress]
            );
            const newId = studentResult[0].id;

            await queryDB(`
                INSERT INTO acudientes (id_estudiante, nombre, parentesco, tipo_documento, numero_documento, telefono, direccion_residencia)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [newId, guardianData.name, guardianData.rel, guardianData.docType, guardianData.docNum, guardianData.phone, guardianData.address]
            );

            await queryDB(`
                INSERT INTO matriculas (id_estudiante, id_grado, id_salon, id_ano_escolar, estado)
                VALUES (?, ?, ?, ?, ?)`,
                [newId, enrollmentData.gradeId, enrollmentData.classroomId, enrollmentData.yearId, enrollmentData.status]
            );
            res.status(201).json({ success: true, message: 'Estudiante creado exitosamente', id: newId });
        }
    } catch (error) {
        console.error('Error CRUD Matrículas:', error.message);
        res.status(500).json({ error: 'Error al guardar la matrícula: ' + error.message });
    }
});
app.delete('/api/matriculas/:id', async (req, res) => {
    const studentId = req.params.id;
    try {
        await queryDB('UPDATE estudiantes SET activo=0 WHERE id=?', [studentId]);
        await queryDB('UPDATE matriculas SET estado="Retirado" WHERE id_estudiante=?', [studentId]);
        res.status(200).json({ success: true, message: 'Estudiante retirado' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar estudiante: ' + error.message });
    }
});


// --- DOCENTES (GET, CRUD) ---

app.get('/api/docentes', async (req, res) => {
    try {
        // Incluir todos los campos necesarios para la edición y la lista
        const sql = `SELECT id, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, tipo_identificacion, numero_identificacion, especialidad, telefono, email, activo FROM docentes ORDER BY primer_apellido, primer_nombre`;
        const docentes = await queryDB(sql);
        res.status(200).json(docentes);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener docentes: ' + error.message });
    }
});

app.get('/api/docentes/:id', async (req, res) => {
    const id = req.params.id;
    try {
        const docente = await queryDB('SELECT * FROM docentes WHERE id = ?', [id]);
        res.status(200).json(docente[0] || null);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener detalles del docente: ' + error.message });
    }
});

app.post('/api/docentes', async (req, res) => {
    const { id, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, tipo_identificacion, numero_identificacion, especialidad, telefono, email, activo } = req.body;
    try {
        if (id) {
            await queryDB(`
                UPDATE docentes SET primer_nombre=?, segundo_nombre=?, primer_apellido=?, segundo_apellido=?, 
                tipo_identificacion=?, numero_identificacion=?, especialidad=?, telefono=?, email=?, activo=? 
                WHERE id=?`,
                [primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, tipo_identificacion, numero_identificacion, especialidad, telefono, email, activo, id]
            );
            res.status(200).json({ success: true, message: 'Docente actualizado', id });
        } else {
            const result = await queryDB(`
                INSERT INTO docentes (primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, tipo_identificacion, numero_identificacion, especialidad, telefono, email, activo) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, tipo_identificacion, numero_identificacion, especialidad, telefono, email]
            );
            res.status(201).json({ success: true, message: 'Docente creado', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar docente: ' + error.message });
    }
});

app.delete('/api/docentes/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE docentes SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Docente eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar docente: ' + error.message });
    }
});


// --- USUARIOS (GET, CRUD) ---

app.get('/api/usuarios', async (req, res) => {
    const { activo } = req.query;
    let sql = 'SELECT id, username, rol, activo FROM usuarios';
    let params = [];
    if (activo !== undefined) { sql += ' WHERE activo = ?'; params.push(activo); }
    sql += ' ORDER BY username ASC';
    try {
        const data = await queryDB(sql, params);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener usuarios: ' + error.message });
    }
});

app.get('/api/usuarios/:id', async (req, res) => {
    const id = req.params.id;
    try {
        const usuario = await queryDB('SELECT id, username, rol, activo FROM usuarios WHERE id = ?', [id]);
        res.status(200).json(usuario[0] || null);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener detalles del usuario: ' + error.message });
    }
});

app.post('/api/usuarios', async (req, res) => {
    const { id, username, password, rol, activo } = req.body;
    try {
        if (id) {
            let sql = 'UPDATE usuarios SET username=?, rol=?, activo=? WHERE id=?';
            let params = [username, rol, activo, id];
            if (password && password.length > 0) {
                const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
                sql = 'UPDATE usuarios SET username=?, password=?, rol=?, activo=? WHERE id=?';
                params = [username, hashedPassword, rol, activo, id];
            }
            await queryDB(sql, params);
            res.status(200).json({ success: true, message: 'Usuario actualizado', id });
        } else {
            if (!password || password.length === 0) { return res.status(400).json({ error: 'La contraseña es obligatoria para un nuevo usuario.' }); }
            const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
            const result = await queryDB('INSERT INTO usuarios (username, password, rol, activo) VALUES (?, ?, ?, 1)', [username, hashedPassword, rol]);
            res.status(201).json({ success: true, message: 'Usuario creado', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar usuario: ' + error.message });
    }
});

app.delete('/api/usuarios/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE usuarios SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Usuario eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar usuario: ' + error.message });
    }
});


// --- GRADOS (GET, CRUD) ---

app.get('/api/grados', async (req, res) => {
    try {
        const sql = 'SELECT id, nombre FROM grados WHERE activo=1 ORDER BY id';
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener grados: ' + error.message });
    }
});

app.get('/api/grados-con-conteo', async (req, res) => {
    try {
        const sql = `
            SELECT 
                g.id, 
                g.nombre, 
                g.nivel,
                COUNT(gm.id_materia) as materias_count
            FROM grados g
            LEFT JOIN grados_materias gm ON g.id = gm.id_grado
            WHERE g.activo = 1
            GROUP BY g.id, g.nombre, g.nivel
            ORDER BY g.id
        `;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener grados con conteo: ' + error.message });
    }
});

app.post('/api/grados', async (req, res) => {
    const { id, nombre, nivel } = req.body;
    try {
        if (id) {
            await queryDB('UPDATE grados SET nombre=?, nivel=? WHERE id=?', [nombre, nivel, id]);
            res.status(200).json({ success: true, message: 'Grado actualizado', id });
        } else {
            const result = await queryDB('INSERT INTO grados (nombre, nivel, activo) VALUES (?, ?, 1)', [nombre, nivel]);
            res.status(201).json({ success: true, message: 'Grado creado', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar grado: ' + error.message });
    }
});

app.delete('/api/grados/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE grados SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Grado eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar grado: ' + error.message });
    }
});

app.post('/api/grados/asignar-materias', async (req, res) => {
    const { gradeId, subjects } = req.body;
    try {
        // 1. Eliminar asignaciones existentes
        await queryDB('DELETE FROM grados_materias WHERE id_grado = ?', [gradeId]);

        // 2. Insertar las nuevas asignaciones
        for (const materiaId of subjects) {
            await queryDB('INSERT INTO grados_materias (id_grado, id_materia) VALUES (?, ?)', [gradeId, materiaId]);
        }

        res.status(200).json({ success: true, message: 'Asignaciones de materias actualizadas' });
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar asignaciones: ' + error.message });
    }
});


// --- MATERIAS (GET, CRUD) ---

app.get('/api/materias', async (req, res) => {
    const { activo } = req.query;
    let sql = 'SELECT id, nombre, activo FROM materias';
    let params = [];
    if (activo !== undefined) { sql += ' WHERE activo = ?'; params.push(activo); }
    sql += ' ORDER BY nombre ASC';
    try {
        const data = await queryDB(sql, params);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener materias: ' + error.message });
    }
});

app.post('/api/materias', async (req, res) => {
    const { id, nombre, activo } = req.body;
    try {
        if (id) {
            await queryDB('UPDATE materias SET nombre=?, activo=? WHERE id=?', [nombre, activo, id]);
            res.status(200).json({ success: true, message: 'Materia actualizada', id });
        } else {
            const result = await queryDB('INSERT INTO materias (nombre, activo) VALUES (?, ?)', [nombre, activo]);
            res.status(201).json({ success: true, message: 'Materia creada', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar materia: ' + error.message });
    }
});

app.delete('/api/materias/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE materias SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Materia eliminada lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar materia: ' + error.message });
    }
});


// --- AÑOS ESCOLARES (GET, CRUD) ---

app.get('/api/anos-escolares', async (req, res) => {
    try {
        const sql = 'SELECT id, nombre, fecha_inicio, fecha_fin, activo FROM anos_escolares ORDER BY fecha_inicio DESC';
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener años escolares: ' + error.message });
    }
});

app.post('/api/anos-escolares', async (req, res) => {
    const { id, nombre, fecha_inicio, fecha_fin, activo } = req.body;
    try {
        if (id) {
            await queryDB('UPDATE anos_escolares SET nombre=?, fecha_inicio=?, fecha_fin=?, activo=? WHERE id=?', [nombre, fecha_inicio, fecha_fin, activo, id]);
            res.status(200).json({ success: true, message: 'Año escolar actualizado', id });
        } else {
            const result = await queryDB('INSERT INTO anos_escolares (nombre, fecha_inicio, fecha_fin, activo) VALUES (?, ?, ?, 1)', [nombre, fecha_inicio, fecha_fin]);
            res.status(201).json({ success: true, message: 'Año escolar creado', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar año escolar: ' + error.message });
    }
});

app.delete('/api/anos-escolares/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE anos_escolares SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Año escolar eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar año escolar: ' + error.message });
    }
});


// --- PERIODOS (GET, CRUD) ---

app.get('/api/periodos', async (req, res) => {
    try {
        const sql = `
            SELECT p.id, p.nombre, p.fecha_inicio, p.fecha_fin, p.activo, a.nombre AS ano_escolar 
            FROM periodos p
            JOIN anos_escolares a ON p.id_ano_escolar = a.id
            ORDER BY p.id_ano_escolar DESC, p.fecha_inicio ASC
        `;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener periodos: ' + error.message });
    }
});

app.post('/api/periodos', async (req, res) => {
    const { id, nombre, fecha_inicio, fecha_fin, id_ano_escolar, activo } = req.body;
    try {
        if (id) {
            await queryDB('UPDATE periodos SET nombre=?, fecha_inicio=?, fecha_fin=?, id_ano_escolar=?, activo=? WHERE id=?',
                [nombre, fecha_inicio, fecha_fin, id_ano_escolar, activo, id]);
            res.status(200).json({ success: true, message: 'Periodo actualizado', id });
        } else {
            const result = await queryDB('INSERT INTO periodos (nombre, fecha_inicio, fecha_fin, id_ano_escolar, activo) VALUES (?, ?, ?, ?, ?)',
                [nombre, fecha_inicio, fecha_fin, id_ano_escolar, activo]);
            res.status(201).json({ success: true, message: 'Periodo creado', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar periodo: ' + error.message });
    }
});

app.delete('/api/periodos/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE periodos SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Periodo eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar periodo: ' + error.message });
    }
});


// --- SALONES (GET, CRUD) ---

app.get('/api/salones', async (req, res) => {
    const gradeId = req.query.id_grado;
    let sql = `
        SELECT s.id, s.nombre, s.activo
        FROM salones s 
        LEFT JOIN salones_grados sg ON s.id = sg.id_salon 
        WHERE s.activo=1 AND (sg.id_grado=? OR ? IS NULL)
        ORDER BY s.nombre`;
    let params = [gradeId, gradeId];

    if (!gradeId) {
        sql = 'SELECT id, nombre, activo FROM salones WHERE activo=1 ORDER BY nombre';
        params = [];
    }

    try {
        const data = await queryDB(sql, params);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener salones: ' + error.message });
    }
});

app.post('/api/salones', async (req, res) => {
    const { id, nombre, activo, grados } = req.body;
    try {
        let salonId = id;

        if (id) {
            // UPDATE
            await queryDB('UPDATE salones SET nombre=?, activo=? WHERE id=?', [nombre, activo, id]);
            res.status(200).json({ success: true, message: 'Salón actualizado', id });
        } else {
            // INSERT
            const result = await queryDB('INSERT INTO salones (nombre, activo) VALUES (?, ?)', [nombre, activo]);
            salonId = result[0].id;
            res.status(201).json({ success: true, message: 'Salón creado', id: salonId });
        }

        // Gestión de Grados Asociados
        if (salonId && grados) {
            await queryDB('DELETE FROM salones_grados WHERE id_salon = ?', [salonId]);
            for (const gradoId of grados) {
                await queryDB('INSERT INTO salones_grados (id_salon, id_grado) VALUES (?, ?)', [salonId, gradoId]);
            }
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar salón: ' + error.message });
    }
});

app.delete('/api/salones/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE salones SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Salón eliminado lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar salón: ' + error.message });
    }
});

// --- SALONES_GRADOS (Auxiliar para frontend) ---

app.get('/api/salones_grados', async (req, res) => {
    try {
        const sql = 'SELECT * FROM salones_grados';
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener salones_grados: ' + error.message });
    }
});


// --- SEDES (GET, CRUD) ---

app.get('/api/sedes', async (req, res) => {
    try {
        const sql = `SELECT id, nombre, direccion, telefono, activo FROM sedes ORDER BY nombre ASC`;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener sedes: ' + error.message });
    }
});

app.post('/api/sedes', async (req, res) => {
    const { id, nombre, direccion, telefono, activo } = req.body;
    try {
        if (id) {
            await queryDB('UPDATE sedes SET nombre=?, direccion=?, telefono=?, activo=? WHERE id=?',
                [nombre, direccion, telefono, activo, id]);
            res.status(200).json({ success: true, message: 'Sede actualizada', id });
        } else {
            const result = await queryDB('INSERT INTO sedes (nombre, direccion, telefono, activo) VALUES (?, ?, ?, ?)',
                [nombre, direccion, telefono, activo]);
            res.status(201).json({ success: true, message: 'Sede creada', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar sede: ' + error.message });
    }
});

app.delete('/api/sedes/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await queryDB('UPDATE sedes SET activo = 0 WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Sede eliminada lógicamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar sede: ' + error.message });
    }
});


// --- ASIGNACIONES ACADÉMICAS (GET, CRUD) ---

app.get('/api/asignaciones', async (req, res) => {
    try {
        const sql = `
            SELECT 
                a.id, 
                g.nombre AS grado,
                s.nombre AS salon,
                m.nombre AS materia,
                d.primer_nombre || ' ' || d.primer_apellido AS docente,
                a.activo
            FROM asignacion_docente a
            JOIN docentes d ON a.id_docente = d.id
            JOIN salones s ON a.id_salon = s.id
            JOIN materias m ON a.id_materia = m.id
            JOIN salones_grados sg ON a.id_salon = sg.id_salon
            JOIN grados g ON sg.id_grado = g.id
            WHERE a.activo = 1
            ORDER BY g.nombre, s.nombre, d.primer_apellido
        `;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        console.error('Error al obtener asignaciones:', error.message);
        res.status(500).json({ error: 'Error al obtener asignaciones: ' + error.message });
    }
});

app.post('/api/asignaciones', async (req, res) => {
    const { id, id_docente, id_salon, id_materia, id_ano_escolar, activo } = req.body;
    try {
        if (id) {
            await queryDB(`
                UPDATE asignacion_docente SET id_docente=?, id_salon=?, id_materia=?, id_ano_escolar=?, activo=? 
                WHERE id=?`,
                [id_docente, id_salon, id_materia, id_ano_escolar, activo, id]
            );
            res.status(200).json({ success: true, message: 'Asignación actualizada', id });
        } else {
            const result = await queryDB(`
                INSERT INTO asignacion_docente (id_docente, id_salon, id_materia, id_ano_escolar, activo) 
                VALUES (?, ?, ?, ?, 1)`,
                [id_docente, id_salon, id_materia, id_ano_escolar]
            );
            res.status(201).json({ success: true, message: 'Asignación creada', id: result[0].id });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar asignación: ' + error.message });
    }
});

// --- CALIFICACIONES (CRUD) ---

app.post('/api/calificaciones', async (req, res) => {
    const { id, id_estudiante, id_materia, id_periodo, nota, id_docente, fecha_registro } = req.body;
    try {
        if (id) {
            await queryDB(`
                UPDATE calificaciones SET id_estudiante=?, id_materia=?, id_periodo=?, nota=?, id_docente=?, fecha_registro=?
                WHERE id=?`,
                [id_estudiante, id_materia, id_periodo, nota, id_docente, fecha_registro, id]
            );
            res.status(200).json({ success: true, message: 'Calificación actualizada', id });
        } else {
            const result = await queryDB(`
                INSERT INTO calificaciones (id_estudiante, id_materia, id_periodo, nota, id_docente, fecha_registro) 
                VALUES (?, ?, ?, ?, ?, ?)`,
                [id_estudiante, id_materia, id_periodo, nota, id_docente, fecha_registro]
            );
            res.status(201).json({ success: true, message: 'Calificación registrada', id: result[0].id });
        }
    } catch (error) {
        console.error('Error al guardar calificación:', error.message);
        res.status(500).json({ error: 'Error al guardar calificación: ' + error.message });
    }
});

app.delete('/api/calificaciones/:id', async (req, res) => {
    const id = req.params.id;
    try {
        // En lugar de eliminación lógica, se asume eliminación física si no hay un campo 'activo'
        await queryDB('DELETE FROM calificaciones WHERE id = ?', [id]);
        res.status(200).json({ success: true, message: 'Calificación eliminada' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar calificación: ' + error.message });
    }
});

app.get('/api/calificaciones-detalles', async (req, res) => {
    try {
        const sql = `
            SELECT 
                c.id, c.nota, c.fecha_registro AS fecha,
                e.primer_nombre || ' ' || e.primer_apellido AS nombre_estudiante,
                g.nombre AS grado,
                s.nombre AS salon,
                m.nombre AS materia,
                p.nombre AS periodo
            FROM calificaciones c
            JOIN estudiantes e ON c.id_estudiante = e.id
            JOIN materias m ON c.id_materia = m.id
            JOIN periodos p ON c.id_periodo = p.id
            -- Asumo que la matricula más reciente define el grado/salon
            LEFT JOIN matriculas mat ON e.id = mat.id_estudiante AND mat.estado = 'Activa'
            LEFT JOIN grados g ON mat.id_grado = g.id
            LEFT JOIN salones s ON mat.id_salon = s.id
            ORDER BY nombre_estudiante, p.fecha_inicio DESC
        `;
        const data = await queryDB(sql);
        res.status(200).json(data);
    } catch (error) {
        console.error('Error al obtener detalles de calificaciones:', error.message);
        res.status(500).json({ error: 'Error al obtener detalles de calificaciones: ' + error.message });
    }
});


// ===============================================
// 4. RUTAS DE AUTENTICACIÓN
// ===============================================

app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const users = await queryDB('SELECT id, password, rol FROM usuarios WHERE username = ?', [username]);

        if (users.length === 0) {
            return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
        }

        const user = users[0];
        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
        }

        const token = jwt.sign({ id: user.id, rol: user.rol }, JWT_SECRET, { expiresIn: '1h' });
        res.status(200).json({ token, rol: user.rol, id: user.id });

    } catch (error) {
        console.error('Error en el login:', error.message);
        res.status(500).json({ error: 'Error interno del servidor durante la autenticación' });
    }
});


// =======================================================
// 6. RUTAS GENÉRICAS (COMPATIBILIDAD LEGACY) - AL FINAL
// =======================================================

app.post('/api/query', async (req, res) => {
    const { sql, params } = req.body;
    try {
        const rows = await queryDB(sql, params || []);
        res.status(200).json(rows);
    } catch (error) {
        console.error('Error SQL (Query):', error.message);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/execute', async (req, res) => {
    const { sql, params } = req.body;
    try {
        const result = await queryDB(sql, params || []);
        const data = Array.isArray(result) && result.length > 0 ? result[0] : { success: true };
        res.status(200).json(data);
    } catch (error) {
        console.error('Error SQL (Execute):', error.message);
        res.status(500).json({ error: error.message });
    }
});


// ===============================================
// INICIO DEL SERVIDOR
// ===============================================

app.listen(PORT, () => {
    console.log(`API SGE corriendo en http://localhost:${PORT}`);
});