// Archivo: SGE V2.0/js/modules/academicos-salones.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveClassroomBtn') { e.preventDefault(); saveClassroom(); }
        if (target.id === 'classroomModalClose' || target.id === 'classroomModalCancel') { e.preventDefault(); closeClassroomModal(); }

        // 2. Botón "Nuevo Salón" 
        if (target.id === 'newClassroomBtn' || target.closest('#newClassroomBtn')) { e.preventDefault(); openClassroomModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('classroomsTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openClassroomModal(btnEdit.dataset.id);
            if (btnDelete) deleteClassroom(btnDelete.dataset.id);
        }
    });

    // Carga inicial
    const init = async () => { if (document.getElementById('classroomsTableBody')) await loadClassrooms(); };
    init(); // Llamada directa sin esperar eventos de BD local.
});


// ===========================================
// FUNCIONES DE CARGA Y RENDERIZADO
// ===========================================

async function loadGradesForAssociation(salonId = null) {
    const selectElement = document.getElementById('classroomGrades');
    if (!selectElement) return;

    let allGrades = [];
    try {
        // Usar ruta existente /api/grados
        allGrades = await fetchData('grados', { activo: 1 });
    } catch (e) {
        console.error("Error al cargar grados disponibles:", e);
        selectElement.innerHTML = '<option disabled>Error al cargar grados</option>';
        return;
    }

    let assignedGradeIds = new Set();
    if (salonId) {
        try {
            // Usar ruta dedicada /api/salones/:id que ya devuelve gradosAsociados
            const detail = await fetchData(`salones/${salonId}`);
            assignedGradeIds = new Set(detail.gradosAsociados);
        } catch (e) {
            console.error("Error al cargar asignaciones de grados:", e);
        }
    }

    // Llenar el <select multiple> y marcar las asignadas
    const optionsHTML = allGrades.map(grade => {
        const isSelected = assignedGradeIds.has(grade.id);
        return `<option value="${grade.id}" ${isSelected ? 'selected' : ''}>${grade.nombre}</option>`;
    }).join('');

    selectElement.innerHTML = optionsHTML || '<option disabled>No hay grados activos</option>';
}

async function openClassroomModal(id = null) {
    const modal = document.getElementById('classroomModal');
    const form = document.getElementById('classroomModalForm');
    const title = document.getElementById('classroomModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('classroomModalId').value = '';

    // Cargar grados para el selector multiple
    await loadGradesForAssociation(id);

    if (id) {
        title.textContent = 'Editar Salón';
        try {
            // Usar ruta dedicada /api/salones/:id
            const detail = await fetchData(`salones/${id}`);
            const salon = detail.salon;

            if (salon) {
                document.getElementById('classroomModalId').value = salon.id;
                document.getElementById('classroomName').value = salon.nombre;
                document.getElementById('classroomActive').checked = salon.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar salón:", e);
            window.showMessage('Error al cargar salón: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nuevo Salón';
        document.getElementById('classroomActive').checked = true; // Por defecto activo
    }

    modal.classList.add('active');
}

function closeClassroomModal() {
    document.getElementById('classroomModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveClassroom() {
    const id = document.getElementById('classroomModalId').value;
    const nombre = document.getElementById('classroomName').value.trim();
    const activo = document.getElementById('classroomActive').checked ? 1 : 0;
    const gradeSelect = document.getElementById('classroomGrades');
    const grados = Array.from(gradeSelect.selectedOptions).map(option => parseInt(option.value));

    if (!nombre) {
        return window.showMessage('El nombre del salón es obligatorio', 'error');
    }
    if (grados.length === 0) {
        return window.showMessage('Debe asignar al menos un Grado al salón', 'error');
    }

    try {
        const body = { id, nombre, activo, grados };

        // Usando el endpoint /api/salones (POST manejará UPDATE e INSERT, ya implementado en server.js)
        await executeApi('salones', 'POST', body);

        window.showMessage(`Salón ${id ? 'actualizado' : 'creado'} correctamente`, 'success');

        closeClassroomModal();
        await loadClassrooms();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadClassrooms() {
    const table = document.getElementById('classroomsTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/salones (sin filtros, lista todos)
        // La ruta ya existe en server.js y está filtrada por activo=1.
        const rows = await fetchData('salones', { activo: 1 });

        // Carga de grados para poder mostrar el listado asociado
        const allGrades = await fetchData('grados');
        const gradeMap = new Map(allGrades.map(g => [g.id, g.nombre]));

        // Carga de asociaciones (necesitas un endpoint para obtener todas las asociaciones)
        // Asumo que el endpoint /api/salones devuelve todos los campos, incluyendo asociaciones.
        // Si no, necesitamos un endpoint dedicado como /api/salones-con-grados
        const associations = await fetchData('salones_grados');
        const salonGradeMap = new Map();
        associations.forEach(a => {
            if (!salonGradeMap.has(a.id_salon)) salonGradeMap.set(a.id_salon, []);
            salonGradeMap.get(a.id_salon).push(gradeMap.get(a.id_grado));
        });

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="4" class="text-center">No hay salones registrados.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => {
            const gradeList = (salonGradeMap.get(r.id) || []).join(', ');
            return `
                <tr>
                    <td>${r.id}</td>
                    <td><strong>${r.nombre}</strong></td>
                    <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td>${gradeList || 'Sin Grados Asignados'}</td>
                    <td>
                        <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                        <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar salones: ' + e.message, 'error');
    }
}

async function deleteClassroom(id) {
    if (confirm('¿Está seguro de eliminar este salón? (Se marcará como inactivo)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`salones/${id}`, 'DELETE');

            window.showMessage('Salón eliminado lógicamente', 'success');
            await loadClassrooms();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadClassrooms = loadClassrooms;