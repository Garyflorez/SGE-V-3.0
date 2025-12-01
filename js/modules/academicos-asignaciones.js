// js/modules/academicos-asignaciones.js
// Gestión de Asignación Docente (Versión Final y Corregida)

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal
        if (target.id === 'saveAssignmentBtn') { e.preventDefault(); saveAssignment(); }
        if (target.id === 'assignmentModalClose' || target.id === 'assignmentModalCancel') { e.preventDefault(); closeAssignmentModal(); }

        // 2. Botón "Nueva Asignación"
        if (target.id === 'newAssignmentBtn' || target.closest('#newAssignmentBtn')) { e.preventDefault(); openAssignmentModal(); }

        // 3. Acciones de Tabla
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('assignmentsTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openAssignmentModal(btnEdit.dataset.id);
            if (btnDelete) deleteAssignment(btnDelete.dataset.id);
        }
    });

    // --- LISTENERS DE CAMBIO (Filtros y Dependencias) ---
    document.addEventListener('change', function (e) {
        // Filtros de la tabla principal
        if (e.target.id === 'assignmentTeacherFilter' || e.target.id === 'assignmentClassroomFilter') {
            loadAssignments();
        }
        // Dependencia en el modal: Salón seleccionado -> Cargar Materias
        if (e.target.id === 'assignmentClassroomSelect') {
            loadSubjectsForAssignment(e.target.value);
        }
    });

    // --- CARGA INICIAL ---
    const init = async () => { if (document.getElementById('assignmentsTableBody')) await loadAssignments(); };
    if (window.checkDatabaseStatus && window.checkDatabaseStatus()) init();
    else document.addEventListener('databaseReady', init);

    // Si el módulo de docentes intentó abrir un filtro directo, cargar la asignación con ese filtro.
    if (window.currentAssignmentTeacherId) {
        // Abrir el modal con el ID del docente para pre-seleccionar
        openAssignmentModal(null, window.currentAssignmentTeacherId);
    }
});


// ===========================================
// FUNCIONES DE CARGA Y MODAL
// ===========================================

/**
 * Abre el modal de asignación.
 * @param {number|null} assignmentId ID de la asignación a editar.
 * @param {number|null} preselectTeacherId ID de docente a pre-seleccionar si viene de la tabla de docentes.
 */
async function openAssignmentModal(assignmentId = null, preselectTeacherId = null) {
    const modal = document.getElementById('assignmentModal');
    const form = document.getElementById('assignmentForm');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('assignmentId').value = '';

    // 1. Cargar listas base (Años, Docentes, Salones)
    await loadAssignmentSelects();

    // 2. Lógica de Edición o Pre-selección
    if (assignmentId) {
        document.getElementById('assignmentModalTitle').textContent = 'Editar Asignación';
        await loadAssignmentData(assignmentId);
    } else {
        document.getElementById('assignmentModalTitle').textContent = 'Nueva Asignación';
        // Pre-selección si viene de la tabla de docentes
        if (preselectTeacherId) {
            document.getElementById('assignmentTeacherSelect').value = preselectTeacherId;
            // Deshabilitamos el select para que el usuario no lo cambie
            document.getElementById('assignmentTeacherSelect').disabled = true;
        }
        // Resetear materias y selects dependientes
        document.getElementById('assignmentSubjectSelect').innerHTML = '<option value="">Seleccione Salón primero</option>';
        document.getElementById('assignmentClassroomSelect').disabled = false;
    }

    modal.classList.add('active');
}

/**
 * Carga los selects principales (Año Escolar, Docentes, Salones).
 * La clave para que esto funcione es que HAYA DATOS en las tablas: anos_escolares, docentes, salones.
 */
async function loadAssignmentSelects() {
    // 1. Cargar Años Escolares
    const yearSel = document.getElementById('assignmentSchoolYearSelect');
    yearSel.innerHTML = '<option value="">Seleccione Año Escolar</option>';
    try {
        const years = await window.executeQuery('SELECT id, nombre FROM anos_escolares WHERE activo = 1 ORDER BY fecha_inicio DESC');
        years.forEach(y => yearSel.innerHTML += `<option value="${y.id}">${y.nombre}</option>`);
    } catch (e) { console.error("Error cargando años escolares:", e); }

    // 2. Cargar Docentes
    const teacherSel = document.getElementById('assignmentTeacherSelect');
    teacherSel.innerHTML = '<option value="">Seleccione Docente</option>';
    try {
        const teachers = await window.executeQuery('SELECT id, primer_nombre, primer_apellido FROM docentes WHERE activo = 1 ORDER BY primer_apellido');
        teachers.forEach(t => teacherSel.innerHTML += `<option value="${t.id}">${t.primer_apellido} ${t.primer_nombre}</option>`);
    } catch (e) { console.error("Error cargando docentes:", e); }

    // 3. Cargar Salones
    const classroomSel = document.getElementById('assignmentClassroomSelect');
    classroomSel.innerHTML = '<option value="">Seleccione Salón</option>';
    try {
        const classrooms = await window.executeQuery('SELECT id, nombre FROM salones WHERE activo = 1 ORDER BY nombre');
        classrooms.forEach(c => classroomSel.innerHTML += `<option value="${c.id}">${c.nombre}</option>`);
    } catch (e) { console.error("Error cargando salones:", e); }
}

/**
 * Carga las materias activas y las marca en el select múltiple si ya estaban asignadas.
 */
async function loadSubjectsForAssignment(salonId, selectedSubjectIds = []) {
    const subjectSel = document.getElementById('assignmentSubjectSelect');
    subjectSel.innerHTML = ''; // Limpiar

    if (!salonId) {
        subjectSel.innerHTML = '<option value="">Seleccione Salón primero</option>';
        return;
    }

    try {
        // Obtenemos todas las materias activas
        const allSubjects = await window.executeQuery("SELECT id, nombre FROM materias WHERE activo = 1 ORDER BY nombre");

        if (allSubjects.length === 0) {
            subjectSel.innerHTML = '<option value="">No hay materias registradas.</option>';
            return;
        }

        allSubjects.forEach(m => {
            const option = document.createElement('option');
            option.value = m.id;
            option.textContent = m.nombre;

            // Si estamos editando y la materia estaba seleccionada, la marcamos
            if (selectedSubjectIds.includes(m.id)) {
                option.selected = true;
            }

            subjectSel.appendChild(option);
        });

    } catch (e) { console.error("Error al cargar materias:", e); }
}


async function loadAssignmentData(assignmentId) {
    try {
        // Consultamos UN registro de la combinación Docente/Salón/Año
        const assignmentResult = await window.executeQuery('SELECT * FROM asignacion_docente WHERE id = ?', [assignmentId]);
        const assignment = assignmentResult[0];
        if (!assignment) return;

        // Cargar datos básicos y deshabilitar los selects clave
        document.getElementById('assignmentId').value = assignment.id;
        document.getElementById('assignmentSchoolYearSelect').value = assignment.id_ano_escolar;
        document.getElementById('assignmentTeacherSelect').value = assignment.id_docente;
        document.getElementById('assignmentClassroomSelect').value = assignment.id_salon;

        // Deshabilitar selects para forzar que la edición sea sobre las materias o el año
        document.getElementById('assignmentTeacherSelect').disabled = true;
        document.getElementById('assignmentClassroomSelect').disabled = true;

        // Cargar múltiples materias asociadas a esta combinación (Docente + Salón + Año)
        const relatedSubjects = await window.executeQuery(`
            SELECT id_materia 
            FROM asignacion_docente 
            WHERE id_docente = ? AND id_salon = ? AND id_ano_escolar = ? AND activo = 1
        `, [assignment.id_docente, assignment.id_salon, assignment.id_ano_escolar]);

        const subjectIds = relatedSubjects.map(r => r.id_materia);

        // Volver a cargar el select de materias con la lista de IDs a marcar
        await loadSubjectsForAssignment(assignment.id_salon, subjectIds);

    } catch (e) { console.error("Error cargando datos de asignación:", e); }
}

function closeAssignmentModal() {
    document.getElementById('assignmentModal')?.classList.remove('active');

    // Restaurar selectores al estado no deshabilitado
    document.getElementById('assignmentTeacherSelect').disabled = false;
    document.getElementById('assignmentClassroomSelect').disabled = false;

    // Si cerramos el modal, limpiamos el filtro de la tabla principal.
    if (window.loadAssignmentsForTeacher) {
        window.loadAssignmentsForTeacher(null);
    } else {
        loadAssignments();
    }
}


// ===========================================
// FUNCIONES CRUD
// ===========================================

async function saveAssignment() {
    const id = document.getElementById('assignmentId').value;
    const yearId = document.getElementById('assignmentSchoolYearSelect').value;
    const teacherId = document.getElementById('assignmentTeacherSelect').value;
    const classroomId = document.getElementById('assignmentClassroomSelect').value;

    // Obtener MÚLTIPLES Materias seleccionadas
    const subjectSelect = document.getElementById('assignmentSubjectSelect');
    const selectedSubjects = Array.from(subjectSelect.selectedOptions).map(option => option.value);

    if (!yearId || !teacherId || !classroomId || selectedSubjects.length === 0) {
        return window.showMessage('Debe seleccionar Año, Docente, Salón y al menos una Materia.', 'error');
    }

    try {
        // Obtener el ID del grado asociado al salón (necesario para el campo id_grado)
        const gradeRelResult = await window.executeQuery('SELECT id_grado FROM salones_grados WHERE id_salon = ? LIMIT 1', [classroomId]);
        const gradeRel = gradeRelResult[0];
        const gradeId = gradeRel ? gradeRel.id_grado : null;

        // 1. Desactivar (o borrar) todas las asignaciones anteriores para esta combinación Docente/Salón/Año
        await window.executeNonQuery(`
            UPDATE asignacion_docente SET activo = 0 
            WHERE id_docente = ? AND id_salon = ? AND id_ano_escolar = ?
        `, [teacherId, classroomId, yearId]);

        // 2. Insertar los nuevos registros para cada materia seleccionada
        for (const subjectId of selectedSubjects) {
            await window.executeNonQuery(`
                INSERT INTO asignacion_docente 
                (id_docente, id_salon, id_materia, id_grado, id_ano_escolar, activo)
                VALUES (?, ?, ?, ?, ?, 1)
            `, [teacherId, classroomId, subjectId, gradeId, yearId]);
        }


        window.showMessage(`Asignación guardada. ${selectedSubjects.length} materia(s) asignadas.`, 'success');
        closeAssignmentModal();
        await loadAssignments();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}


// Función principal para cargar la tabla de asignaciones
async function loadAssignments(filterTeacherId = null) {
    const tableBody = document.getElementById('assignmentsTableBody');
    if (!tableBody) return;

    // Lógica para filtros de la tabla principal
    const teacherFilter = document.getElementById('assignmentTeacherFilter')?.value || '';
    const classroomFilter = document.getElementById('assignmentClassroomFilter')?.value || '';

    let teacherIdToFilter = filterTeacherId || teacherFilter;

    try {
        let query = `
            SELECT 
                ad.id, 
                ad.id_docente, 
                t.primer_nombre as t_nombre, t.primer_apellido as t_apellido,
                s.nombre as salon_nombre,
                a.nombre as ano_nombre,
                GROUP_CONCAT(m.nombre, ', ') as materias_lista,
                COUNT(m.id) as materias_count
            FROM asignacion_docente ad
            JOIN docentes t ON ad.id_docente = t.id
            JOIN salones s ON ad.id_salon = s.id
            JOIN anos_escolares a ON ad.id_ano_escolar = a.id
            JOIN materias m ON ad.id_materia = m.id
            WHERE ad.activo = 1
        `;
        const params = [];

        if (teacherIdToFilter) {
            query += ' AND ad.id_docente = ?';
            params.push(teacherIdToFilter);
        }
        if (classroomFilter) {
            query += ' AND ad.id_salon = ?';
            params.push(classroomFilter);
        }

        // Agrupar por la combinación Docente, Salón y Año para consolidar las materias en una lista
        query += `
            GROUP BY ad.id_docente, ad.id_salon, ad.id_ano_escolar
            ORDER BY a.nombre DESC, t_apellido, salon_nombre
        `;

        const rows = await window.executeQuery(query, params);

        if (rows.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No hay asignaciones registradas.</td></tr>';
            return;
        }

        tableBody.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td>${r.t_apellido} ${r.t_nombre}</td>
                <td>${r.salon_nombre}</td>
                <td>${r.materias_lista} <span class="badge badge-secondary">${r.materias_count}</span></td>
                <td>${r.ano_nombre}</td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

    } catch (e) { console.error("Error cargando asignaciones:", e); }
}

async function deleteAssignment(assignmentId) {
    if (confirm('¿Está seguro de eliminar esta asignación? Se eliminarán todas las materias asignadas a esta combinación Docente/Salón/Año.')) {
        try {
            // Buscamos la combinación Docente/Salón/Año a partir del ID individual
            const assignmentResult = await window.executeQuery('SELECT id_docente, id_salon, id_ano_escolar FROM asignacion_docente WHERE id = ?', [assignmentId]);
            const assignment = assignmentResult[0];

            if (assignment) {
                // Eliminación Lógica de TODAS las materias en esa combinación
                await window.executeNonQuery(`
                    UPDATE asignacion_docente SET activo = 0 
                    WHERE id_docente = ? AND id_salon = ? AND id_ano_escolar = ?
                `, [assignment.id_docente, assignment.id_salon, assignment.id_ano_escolar]);

                window.showMessage('Asignación eliminada (todas las materias).', 'success');
                await loadAssignments();
            } else {
                window.showMessage('Error: Asignación no encontrada.', 'error');
            }
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer la función de filtro para ser usada por docentes.js (mejora UX)
window.loadAssignmentsForTeacher = function (teacherId) {
    // Si recibe un ID, filtra; si recibe null/0, limpia el filtro.
    loadAssignments(teacherId);
};