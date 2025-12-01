// js/calificaciones.js
// Gestión de Calificaciones (Versión Final: Filtrado por Docente y Alertas de Cierre)

// Función auxiliar para obtener el modal dinámicamente
const getCalificacionModal = () => document.querySelector('.modal-overlay:has(#calificacionModalForm)');

document.addEventListener('DOMContentLoaded', function () {

    // --- 0. Contenedor Principal (Para evitar interferencias con otros módulos) ---
    const calificacionesContainer = document.querySelector('#calificaciones-tab');

    // --- 1. DELEGACIÓN DE EVENTOS EN EL CONTENEDOR (CLIC) ---
    if (calificacionesContainer) {
        calificacionesContainer.addEventListener('click', function (e) {
            const target = e.target;

            // A. Abrir Modal (Botón "Registrar Calificación" en el header de la pestaña)
            if (target.id === 'newGradeRegistrationBtn' || target.closest('#newGradeRegistrationBtn')) {
                e.preventDefault();
                openGradeModal();
            }

            // C. Acciones de la Tabla (Editar / Eliminar)
            const btnEdit = target.closest('.btn-edit-grade');
            const btnDelete = target.closest('.btn-delete-grade');

            if (btnEdit) {
                e.preventDefault();
                openGradeModal(btnEdit.dataset.id);
            }
            if (btnDelete) {
                e.preventDefault();
                deleteGrade(btnDelete.dataset.id);
            }
        });

        // Recargar al hacer clic en el menú lateral
        const menuItems = document.querySelectorAll('.menu-item[data-tab="calificaciones"]');
        menuItems.forEach(item => {
            item.addEventListener('click', () => setTimeout(loadCalificaciones, 100));
        });
    }


    // --- 2. LISTENERS GLOBALES (MODAL) ---
    // Se mantienen globales porque el modal flota fuera del tab-content.
    document.addEventListener('click', function (e) {
        const target = e.target;

        // NOTA: Se actualiza el ID del botón de Guardar y los botones de Cerrar
        // B. Botones dentro del Modal (Guardar y Cerrar)
        if (target.id === 'saveCalificacionBtn') { // <--- ID ACTUALIZADO
            e.preventDefault();
            saveGrade();
        }
        if (target.id === 'calificacionModalClose' || target.id === 'calificacionModalCancel') { // <--- IDs ACTUALIZADOS
            e.preventDefault();
            closeGradeModal();
        }
    });

    // --- 3. LISTENER DE CAMBIO (Lógica de Cascada en el Modal) ---
    document.addEventListener('change', function (e) {
        // NOTA: Se actualiza el ID del select de Salón
        if (e.target.id === 'calificacionIdSalon') { // <--- ID ACTUALIZADO
            const salonId = e.target.value;
            loadSubjectsForGrading(salonId);
            loadStudentsForGrading(salonId);
        }
    });

    // --- 4. CARGA INICIAL ---
    const init = async () => {
        if (calificacionesContainer) {
            await loadCalificaciones();

            // Lógica de Docente: Verificar alertas al iniciar
            const docenteId = window.currentUser?.docenteId;
            if (docenteId) {
                await checkPeriodFinalGrades(docenteId);
            }
        }
    };

    if (window.checkDatabaseStatus && window.checkDatabaseStatus()) init();
    else document.addEventListener('databaseReady', init);
});

// ===========================================
// FUNCIONES DEL MODAL (ABRIR / CARGAR)
// ===========================================

async function openGradeModal(id = null) {
    // NOTA: Se actualiza el selector para encontrar el modal dinámico
    const modal = getCalificacionModal();

    // NOTA: Se actualizan los ID del formulario
    const form = document.getElementById('calificacionModalForm');

    if (!modal || !form) return;

    // Validación de acceso por rol
    if (!window.currentUser || (window.currentUser.rol !== 'docente' && window.currentUser.rol !== 'directivo')) {
        window.showMessage('No tiene permisos para registrar calificaciones.', 'error');
        return;
    }

    form.reset();
    // NOTA: Se actualiza el ID oculto
    document.getElementById('calificacionId').value = '';

    await loadInitialOptions();

    // NOTA: Se actualiza el ID del título
    if (id) {
        document.getElementById('calificacionModalTitle').textContent = 'Editar Calificación';
        await loadGradeData(id);
    } else {
        document.getElementById('calificacionModalTitle').textContent = 'Registrar Calificación';

        // NOTA: Se actualizan los ID de los selects
        document.getElementById('calificacionIdMateria').innerHTML = '<option value="">Seleccione Salón primero</option>';
        document.getElementById('calificacionIdMateria').disabled = true;
        document.getElementById('calificacionIdEstudiante').innerHTML = '<option value="">Esperando selección...</option>';
        document.getElementById('calificacionIdEstudiante').disabled = true;
    }

    modal.classList.add('active');
}

/**
 * Carga los Salones filtrados por el docente logueado (si aplica) y Períodos.
 */
async function loadInitialOptions() {
    const docenteId = window.currentUser?.docenteId;
    const isDocente = window.currentUser?.rol === 'docente';

    // 1. Cargar Salones (Filtrado por Asignación Docente)
    // NOTA: Se actualiza el ID del select
    const classroomSel = document.getElementById('calificacionIdSalon');
    if (classroomSel) {
        classroomSel.innerHTML = '<option value="">Seleccionar Salón</option>';
        try {
            let querySalones;
            let params = [];

            if (isDocente && docenteId) {
                // Filtro para Docentes: Solo salones asignados a él
                querySalones = `
                    SELECT DISTINCT s.id, s.nombre 
                    FROM salones s
                    JOIN asignacion_docente ad ON s.id = ad.id_salon
                    WHERE ad.id_docente = ? AND s.activo = 1
                    ORDER BY s.nombre
                `;
                params.push(docenteId);
            } else {
                // Directivo o Admin: Todos los salones
                querySalones = 'SELECT id, nombre FROM salones WHERE activo=1 ORDER BY nombre';
            }

            const salones = await window.executeQuery(querySalones, params);
            salones.forEach(s => classroomSel.innerHTML += `<option value="${s.id}">${s.nombre}</option>`);

        } catch (e) { console.error("Error cargando salones:", e); }
    }

    // 2. Cargar Períodos (No requiere filtro por docente)
    // NOTA: Se actualiza el ID del select
    const periodSel = document.getElementById('calificacionIdPeriodo');
    if (periodSel) {
        periodSel.innerHTML = '<option value="">Seleccionar Período</option>';
        try {
            const periodos = await window.executeQuery(`
                SELECT p.id, p.nombre, a.nombre as ano 
                FROM periodos p 
                JOIN anos_escolares a ON p.id_ano_escolar = a.id 
                WHERE p.activo=1 ORDER BY p.id DESC
            `);
            periodos.forEach(p => periodSel.innerHTML += `<option value="${p.id}">${p.ano} - ${p.nombre}</option>`);
        } catch (e) { }
    }
}

/**
 * Carga las Materias filtradas por salón Y por asignación al docente logueado (si aplica).
 */
async function loadSubjectsForGrading(salonId, selectedSubjectId = null) {
    // NOTA: Se actualiza el ID del select
    const subjectSel = document.getElementById('calificacionIdMateria');
    const docenteId = window.currentUser?.docenteId;
    const isDocente = window.currentUser?.rol === 'docente';

    if (!subjectSel) return;

    subjectSel.innerHTML = '<option value="">Seleccionar Materia</option>';
    subjectSel.disabled = true;

    if (!salonId) return;

    try {
        let query;
        let params = [salonId];

        if (isDocente && docenteId) {
            // Docentes: Materias asignadas al docente EN ESTE salón
            query = `
                SELECT DISTINCT m.id, m.nombre, d.primer_nombre, d.primer_apellido
                FROM asignacion_docente ad
                JOIN materias m ON ad.id_materia = m.id
                JOIN docentes d ON ad.id_docente = d.id
                WHERE ad.id_salon = ? AND ad.id_docente = ? AND ad.activo = 1
            `;
            params.push(docenteId);
        } else {
            // Directivo/Admin: Todas las asignaciones para el salón
            query = `
                SELECT DISTINCT m.id, m.nombre, d.primer_nombre, d.primer_apellido
                FROM asignacion_docente ad
                JOIN materias m ON ad.id_materia = m.id
                JOIN docentes d ON ad.id_docente = d.id
                WHERE ad.id_salon = ? AND ad.activo = 1
            `;
        }

        const materias = await window.executeQuery(query, params);

        if (materias.length === 0) {
            subjectSel.innerHTML = '<option value="">Sin asignación docente en este salón</option>';
        } else {
            subjectSel.disabled = false;
            materias.forEach(m => {
                subjectSel.innerHTML += `<option value="${m.id}">${m.nombre} (Doc: ${m.primer_nombre} ${m.primer_apellido})</option>`;
            });
            if (selectedSubjectId) subjectSel.value = selectedSubjectId;
        }
    } catch (e) { console.error("Error cargando materias:", e); }
}

/**
 * Carga estudiantes matriculados en ese salón.
 */
async function loadStudentsForGrading(salonId, selectedStudentId = null) {
    // NOTA: Se actualiza el ID del select
    const studentSel = document.getElementById('calificacionIdEstudiante');
    if (!studentSel) return;

    studentSel.innerHTML = '<option value="">Seleccionar Estudiante</option>';
    studentSel.disabled = true;

    if (!salonId) return;

    try {
        const students = await window.executeQuery(`
            SELECT e.id, e.primer_nombre, e.primer_apellido 
            FROM matriculas m
            JOIN estudiantes e ON m.id_estudiante = e.id
            WHERE m.id_salon = ? AND m.estado = 'Activa' AND e.activo = 1
            ORDER BY e.primer_apellido
        `, [salonId]);

        if (students.length > 0) {
            studentSel.disabled = false;
            students.forEach(s => {
                studentSel.innerHTML += `<option value="${s.id}">${s.primer_apellido} ${s.primer_nombre}</option>`;
            });
            if (selectedStudentId) studentSel.value = selectedStudentId;
        } else {
            studentSel.innerHTML = '<option value="">No hay estudiantes matriculados</option>';
        }
    } catch (e) { console.error("Error cargando estudiantes:", e); }
}

async function loadGradeData(id) {
    try {
        const dataResult = await window.executeQuery('SELECT * FROM calificaciones WHERE id = ?', [id]);
        const data = dataResult[0];
        if (data) {
            // NOTA: Actualización de IDs
            document.getElementById('calificacionId').value = data.id;
            document.getElementById('calificacionNota').value = data.valor;
            document.getElementById('calificacionDescripcion').value = data.observaciones || '';
            document.getElementById('calificacionIdPeriodo').value = data.id_periodo;

            const matriculaResult = await window.executeQuery('SELECT id_salon FROM matriculas WHERE id_estudiante = ?', [data.id_estudiante]);
            const matricula = matriculaResult[0];

            if (matricula) {
                // NOTA: Actualización de ID
                document.getElementById('calificacionIdSalon').value = matricula.id_salon;
                await loadSubjectsForGrading(matricula.id_salon, data.id_materia);
                await loadStudentsForGrading(matricula.id_salon, data.id_estudiante);
            }
        }
    } catch (e) { console.error("Error cargando datos de la calificación:", e); }
}

function closeGradeModal() {
    // NOTA: Se actualiza el selector para cerrar el modal dinámico
    getCalificacionModal()?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD
// ===========================================

async function saveGrade() {
    // 1. Seguridad: Verificar que el usuario tenga un ID de docente válido.
    const docenteId = window.currentUser?.docenteId;
    if (window.currentUser.rol === 'docente' && !docenteId) {
        return window.showMessage('Error: Su usuario no está mapeado a un profesor, no puede registrar calificaciones.', 'error');
    }

    // NOTA: Actualización de IDs
    const id = document.getElementById('calificacionId').value;
    const estudiante = document.getElementById('calificacionIdEstudiante').value;
    const materia = document.getElementById('calificacionIdMateria').value;
    const periodo = document.getElementById('calificacionIdPeriodo').value;
    const valor = parseFloat(document.getElementById('calificacionNota').value);
    const obs = document.getElementById('calificacionDescripcion').value.trim();

    if (!estudiante || !materia || !periodo || isNaN(valor) || valor < 0 || valor > 5) {
        return window.showMessage('Verifique: estudiante, materia, período y nota (0.0-5.0) son obligatorios.', 'error');
    }

    try {
        if (id) {
            await window.executeNonQuery(`
                UPDATE calificaciones 
                SET id_estudiante=?, id_materia=?, id_periodo=?, valor=?, observaciones=?
                WHERE id=?`,
                [estudiante, materia, periodo, valor, obs, id]
            );
            window.showMessage('Calificación actualizada', 'success');
        } else {
            await window.executeNonQuery(`
                INSERT INTO calificaciones (id_estudiante, id_materia, id_periodo, valor, observaciones)
                VALUES (?, ?, ?, ?, ?)`,
                [estudiante, materia, periodo, valor, obs]
            );
            window.showMessage('Calificación registrada', 'success');
        }
        closeGradeModal();
        await loadCalificaciones();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

/**
 * Carga las calificaciones, filtrando por docente si el rol lo requiere.
 */
async function loadCalificaciones() {
    const tableBody = document.getElementById('calificacionesTableBody');
    if (!tableBody) return;

    const docenteId = window.currentUser?.docenteId;
    const isDocente = window.currentUser?.rol === 'docente';

    // Filtros de UI
    // const classroomFilter = document.getElementById('gradingClassroomFilter').value; // Implementación omitida por complejidad de JOIN
    const subjectFilter = document.getElementById('gradingSubjectFilter').value;
    const periodFilter = document.getElementById('gradingPeriodFilter').value;

    let whereClauses = ['c.activo = 1'];
    let params = [];

    // 1. FILTRAR POR DOCENTE (Obligatorio si el rol es 'docente')
    if (isDocente && docenteId) {
        // Obtenemos las asignaciones de este docente para filtrar las calificaciones que puede ver
        const assignments = await window.executeQuery('SELECT DISTINCT id_materia, id_salon FROM asignacion_docente WHERE id_docente = ?', [docenteId]);

        if (assignments.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No tiene materias asignadas para calificar.</td></tr>';
            return;
        }

        const allowedMateriaIds = assignments.map(a => a.id_materia);

        // Solo mostrar calificaciones que correspondan a una materia que el docente dicta
        // NOTA: Se evita el uso de JOIN directo con asignacion_docente por problemas de rendimiento en SQLite.
        // Se usa la lista precalculada de IDs de materia.
        whereClauses.push(`c.id_materia IN (${allowedMateriaIds.join(',')})`);
    } else if (isDocente && !docenteId) {
        // Esta sección es la que genera el error. Con el fix en auth.js, 
        // solo debería alcanzarse si el usuario no tiene su mapeo en la BD.
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">Usuario docente no mapeado a un profesor. Contacte al administrador.</td></tr>';
        return;
    }

    // 2. FILTROS DE LA INTERFAZ DE USUARIO
    if (subjectFilter) {
        whereClauses.push('m.id = ?');
        params.push(subjectFilter);
    }
    if (periodFilter) {
        whereClauses.push('p.id = ?');
        params.push(periodFilter);
    }

    try {
        const query = `
            SELECT c.id, c.valor, c.observaciones,
                    e.primer_nombre, e.primer_apellido,
                    m.nombre as materia,
                    p.nombre as periodo
            FROM calificaciones c
            LEFT JOIN estudiantes e ON c.id_estudiante = e.id
            LEFT JOIN materias m ON c.id_materia = m.id
            LEFT JOIN periodos p ON c.id_periodo = p.id
            WHERE ${whereClauses.join(' AND ')}
            ORDER BY c.id DESC LIMIT 50
        `;
        const rows = await window.executeQuery(query, params);

        if (rows.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No hay calificaciones registradas que coincidan con los filtros.</td></tr>';
            return;
        }

        tableBody.innerHTML = rows.map(r => {
            let color = 'text-dark';
            if (r.valor < 3.0) color = 'text-danger';
            else if (r.valor >= 4.0) color = 'text-success';

            return `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.primer_apellido} ${r.primer_nombre}</strong></td>
                <td>${r.materia || 'Sin Materia'}</td>
                <td>${r.periodo || '-'}</td>
                <td class="${color}" style="font-weight:bold; font-size: 1.1em;">${parseFloat(r.valor).toFixed(1)}</td>
                <td>${r.observaciones || ''}</td>
                <td>
                    <button class="btn-action btn-edit-grade" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete-grade" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>`;
        }).join('');

    } catch (e) { console.error("Error cargando tabla calificaciones:", e); }
}

async function deleteGrade(id) {
    if (confirm('¿Está seguro de eliminar esta calificación?')) {
        try {
            await window.executeNonQuery('UPDATE calificaciones SET activo=0 WHERE id=?', [id]);
            window.showMessage('Calificación eliminada', 'success');
            await loadCalificaciones();
        } catch (e) {
            window.showMessage('Error al eliminar', 'error');
        }
    }
}

// ===========================================
// LÓGICA DE CÁLCULO Y ALERTA DE PERÍODO
// ===========================================

/**
 * Calcula la nota promedio de un estudiante en una materia y período.
 */
async function calculateFinalGrade(idMateria, idPeriodo, idEstudiante) {
    try {
        const query = `
            SELECT valor
            FROM calificaciones
            WHERE id_materia = ? AND id_periodo = ? AND id_estudiante = ? AND activo = 1
        `;
        const grades = await window.executeQuery(query, [idMateria, idPeriodo, idEstudiante]);

        if (grades.length === 0) {
            return { promedio: 0, cantidad: 0 };
        }

        const sum = grades.reduce((acc, current) => acc + current.valor, 0);
        const promedio = sum / grades.length;

        return { promedio: promedio, cantidad: grades.length };

    } catch (e) {
        console.error("Error calculando nota final:", e);
        return { promedio: 0, cantidad: 0 };
    }
}

/**
 * Verifica si hay períodos por cerrar para el docente logueado y muestra una alerta con promedios.
 */
async function checkPeriodFinalGrades(docenteId) {
    // 1. Buscar períodos que están a menos de 7 días de finalizar y están activos
    const closingPeriods = await window.executeQuery(`
        SELECT id, nombre, fecha_fin, id_ano_escolar
        FROM periodos 
        WHERE activo = 1 
          AND estado = 'Activo' 
          AND strftime('%Y-%m-%d', fecha_fin) <= strftime('%Y-%m-%d', date('now', '+7 days'))
          AND strftime('%Y-%m-%d', fecha_fin) >= strftime('%Y-%m-%d', date('now'))
    `);

    if (closingPeriods.length === 0) return;

    let alertHtml = `
        <h3>🚨 Tareas Pendientes: Cierre de Períodos Académicos</h3>
        <p>Los siguientes períodos están por finalizar. Se recomienda revisar que cada estudiante tenga al menos <strong>6 notas</strong>.</p>
        <hr style="margin: 10px 0;">
        <div style="max-height: 250px; overflow-y: auto;">
        <table style="width:100%; border-collapse: collapse; font-size: 0.9em;">
            <thead>
                <tr style="background:#f2f2f2;">
                    <th style="padding: 5px; border: 1px solid #ddd;">Período</th>
                    <th style="padding: 5px; border: 1px solid #ddd;">Materia / Salón</th>
                    <th style="padding: 5px; border: 1px solid #ddd;">Estudiante</th>
                    <th style="padding: 5px; border: 1px solid #ddd;">Promedio</th>
                    <th style="padding: 5px; border: 1px solid #ddd;"># Notas</th>
                </tr>
            </thead>
            <tbody>
    `;

    let hasPendingGrades = false;

    // Usamos for...of para poder usar await dentro del bucle
    for (const periodo of closingPeriods) {
        // 2. Buscar todas las asignaciones de este docente para el año escolar del período
        const assignments = await window.executeQuery(`
            SELECT ad.id_salon, ad.id_materia, s.nombre AS salon, m.nombre AS materia
            FROM asignacion_docente ad
            JOIN salones s ON ad.id_salon = s.id
            JOIN materias m ON ad.id_materia = m.id
            WHERE ad.id_docente = ? AND ad.id_ano_escolar = ?
        `, [docenteId, periodo.id_ano_escolar]);

        for (const assign of assignments) {
            // 3. Obtener estudiantes matriculados en ese salón
            const students = await window.executeQuery(`
                SELECT e.id, e.primer_nombre, e.primer_apellido
                FROM matriculas m
                JOIN estudiantes e ON m.id_estudiante = e.id
                WHERE m.id_salon = ? AND m.estado = 'Activa'
            `, [assign.id_salon]);

            for (const student of students) {
                const finalGrade = await calculateFinalGrade(assign.id_materia, periodo.id, student.id);

                let color = finalGrade.cantidad === 0 ? 'color: orange;' :
                    finalGrade.promedio < 3.0 ? 'color: red;' : 'color: green;';

                if (finalGrade.cantidad < 6) { // Si tiene menos de 6 notas (el mínimo que definiste)
                    hasPendingGrades = true;
                    alertHtml += `
                        <tr>
                            <td style="padding: 5px; border: 1px solid #ddd;">${periodo.nombre}</td>
                            <td style="padding: 5px; border: 1px solid #ddd;">${assign.materia} (${assign.salon})</td>
                            <td style="padding: 5px; border: 1px solid #ddd;">${student.primer_apellido} ${student.primer_nombre}</td>
                            <td style="padding: 5px; border: 1px solid #ddd; ${color}">${finalGrade.promedio.toFixed(1)}</td>
                            <td style="padding: 5px; border: 1px solid #ddd; color: red;">${finalGrade.cantidad} (Faltan)</td>
                        </tr>`;
                }
            }
        }
    }

    alertHtml += `</tbody></table></div>`;

    if (hasPendingGrades) {
        window.showMessage(alertHtml, 'info', 30000); // Mostrar alerta por 30 segundos
    }
}

// Exponer globalmente para recargas desde otros módulos
window.loadCalificaciones = loadCalificaciones;