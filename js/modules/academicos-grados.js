// Archivo: SGE V2.0/js/modules/academicos-grados.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveGradeBtn') { e.preventDefault(); saveLevelGrade(); }
        if (target.id === 'gradeModalClose' || target.id === 'gradeModalCancel') { e.preventDefault(); closeLevelGradeModal(); }

        // 2. Botón "Nuevo Grado" 
        if (target.id === 'newGradeBtn' || target.closest('#newGradeBtn')) { e.preventDefault(); openLevelGradeModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('gradesTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openLevelGradeModal(btnEdit.dataset.id);
            if (btnDelete) deleteLevelGrade(btnDelete.dataset.id);
        }

        // 4. Acciones de Materias
        const btnSubject = target.closest('.btn-subjects');
        if (btnSubject && document.getElementById('gradesTableBody')?.contains(btnSubject)) {
            openGradeSubjectModal(btnSubject.dataset.id);
        }
    });

    // Carga inicial (Eliminamos la dependencia a window.checkDatabaseStatus)
    const init = async () => { if (document.getElementById('gradesTableBody')) await loadLevelGrades(); };
    init(); // Llamada directa sin esperar eventos de BD local.
});

// ===========================================
// FUNCIONES DEL MODAL (GRADOS) - MIGRADO A API
// ===========================================

/**
 * Carga todas las materias disponibles y marca las asignadas al grado (si aplica).
 * @param {number|null} gradeId El ID del grado a editar, o null si es nuevo.
 */
async function loadGradeSubjects(gradeId = null) {
    const selectElement = document.getElementById('idGradeSubjects');
    if (!selectElement) return;

    // 1. Cargar todas las materias activas usando fetchData (P3: /api/materias)
    let allSubjects = [];
    try {
        allSubjects = await fetchData('materias', { activo: 1 });
    } catch (e) {
        console.error("Error al cargar materias disponibles:", e);
        window.showMessage('Error al cargar materias disponibles.', 'error');
        selectElement.innerHTML = '<option disabled>Error al cargar materias</option>';
        return;
    }

    // 2. Determinar qué materias están asignadas al grado (solo si es edición)
    let assignedSubjectIds = new Set();
    if (gradeId) {
        try {
            // Asumiendo que esta es una ruta que debe devolver {id_materia: X}
            const assignments = await fetchData('grados_materias', { id_grado: gradeId });
            assignedSubjectIds = new Set(assignments.map(a => a.id_materia));
        } catch (e) {
            console.error("Error al cargar asignaciones de materias:", e);
        }
    }

    // 3. Llenar el <select> y marcar las asignadas
    const optionsHTML = allSubjects.map(subject => {
        const isSelected = assignedSubjectIds.has(subject.id);
        return `<option value="${subject.id}" ${isSelected ? 'selected' : ''}>${subject.nombre}</option>`;
    }).join('');

    selectElement.innerHTML = optionsHTML || '<option disabled>No hay materias activas</option>';
}


async function openLevelGradeModal(id = null) {
    const modal = document.getElementById('gradeModal');
    const form = document.getElementById('gradeModalForm');
    const title = document.getElementById('gradeModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('gradeModalId').value = '';

    await loadGradeSubjects(id);

    if (id) {
        title.textContent = 'Editar Grado';
        try {
            // Usar fetchData en ruta dedicada para obtener detalles del grado
            const gradeResult = await fetchData(`grados/${id}`);
            const grade = gradeResult[0];
            if (grade) {
                document.getElementById('gradeModalId').value = grade.id;
                document.getElementById('gradeName').value = grade.nombre;
                document.getElementById('gradeLevel').value = grade.nivel || '';
            }
        } catch (e) {
            console.error("Error al cargar grado:", e);
            window.showMessage('Error al cargar grado: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nuevo Grado';
    }

    modal.classList.add('active');
}

function closeLevelGradeModal() {
    document.getElementById('gradeModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveLevelGrade() {
    const id = document.getElementById('gradeModalId').value;
    const nombre = document.getElementById('gradeName').value.trim();
    const nivel = document.getElementById('gradeLevel').value;

    if (!nombre) {
        return window.showMessage('El nombre del grado es obligatorio', 'error');
    }

    try {
        let gradeId = id;
        const body = { id, nombre, nivel };
        let result;

        // 1. Guardar/Actualizar el Grado (Usando el endpoint /api/grados)
        if (id) {
            // UPDATE: Usar executeApi (POST)
            result = await executeApi('grados', 'POST', body);
            window.showMessage('Grado actualizado correctamente', 'success');
        } else {
            // INSERT: Usar executeApi (POST)
            result = await executeApi('grados', 'POST', body);
            gradeId = result.id;
            window.showMessage('Grado creado correctamente', 'success');
        }

        // 2. Gestionar la Asignación de Materias (Usando el endpoint /api/grados/asignar-materias)
        if (gradeId) {
            const subjectSelect = document.getElementById('idGradeSubjects');
            const selectedSubjects = Array.from(subjectSelect.selectedOptions).map(option => option.value);

            await executeApi(`grados/asignar-materias`, 'POST', {
                gradeId: gradeId,
                subjects: selectedSubjects
            });
        }

        closeLevelGradeModal();
        await loadLevelGrades();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadLevelGrades() {
    const table = document.getElementById('gradesTableBody');
    if (!table) return;

    try {
        // Usar fetchData para obtener la lista de grados con el contador de materias (P2: /api/grados-con-conteo)
        const rows = await fetchData('grados-con-conteo');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="5" class="text-center">No hay grados registrados.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.nombre}</strong></td>
                <td>${r.nivel || '-'}</td>
                <td>
                    <span class="badge badge-info">${r.materias_count} Materias</span>
                    <button class="btn-action btn-subjects" data-id="${r.id}" title="Gestionar Materias">
                        <i class="fas fa-list-ul"></i>
                    </button>
                </td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar grados: ' + e.message, 'error');
    }
}

async function deleteLevelGrade(id) {
    if (confirm('¿Está seguro de eliminar este grado?')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`grados/${id}`, 'DELETE');

            window.showMessage('Grado eliminado correctamente', 'success');
            await loadLevelGrades();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// ===========================================
// FUNCIONES DE APOYO
// ===========================================

function openGradeSubjectModal(gradeId) {
    window.loadLevelGrades = loadLevelGrades;
    console.log(`Abriendo modal de gestión de materias para el Grado ID: ${gradeId}`);
}

// Exponer funciones globalmente
window.loadAcademicGrades = loadLevelGrades;
window.loadLevelGrades = loadLevelGrades;