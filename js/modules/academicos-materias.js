// Archivo: SGE V2.0/js/modules/academicos-materias.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveSubjectBtn') { e.preventDefault(); saveSubject(); }
        if (target.id === 'subjectModalClose' || target.id === 'subjectModalCancel') { e.preventDefault(); closeSubjectModal(); }

        // 2. Botón "Nueva Materia" 
        if (target.id === 'newSubjectBtn' || target.closest('#newSubjectBtn')) { e.preventDefault(); openSubjectModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('subjectsTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openSubjectModal(btnEdit.dataset.id);
            if (btnDelete) deleteSubject(btnDelete.dataset.id);
        }
    });

    // Carga inicial 
    const init = async () => { if (document.getElementById('subjectsTableBody')) await loadSubjects(); };
    init(); // Llamada directa sin esperar eventos de BD local.
});


// ===========================================
// FUNCIONES DEL MODAL (MATERIAS) - MIGRADO A API
// ===========================================

async function openSubjectModal(id = null) {
    const modal = document.getElementById('subjectModal');
    const form = document.getElementById('subjectModalForm');
    const title = document.getElementById('subjectModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('subjectModalId').value = '';

    if (id) {
        title.textContent = 'Editar Materia';
        try {
            // Usar ruta dedicada /api/materias/:id (Asumiendo que existe)
            const subjectResult = await fetchData(`materias/${id}`);
            const subject = subjectResult[0];

            if (subject) {
                document.getElementById('subjectModalId').value = subject.id;
                document.getElementById('subjectName').value = subject.nombre;
                // La BD SQLite usa 1/0, el HTML usa checked/unchecked
                document.getElementById('subjectActive').checked = subject.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar materia:", e);
            window.showMessage('Error al cargar materia: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nueva Materia';
        document.getElementById('subjectActive').checked = true; // Por defecto activa
    }

    modal.classList.add('active');
}

function closeSubjectModal() {
    document.getElementById('subjectModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveSubject() {
    const id = document.getElementById('subjectModalId').value;
    const nombre = document.getElementById('subjectName').value.trim();
    // Convertir booleano a 1 o 0 para la BD
    const activo = document.getElementById('subjectActive').checked ? 1 : 0;

    if (!nombre) {
        return window.showMessage('El nombre de la materia es obligatorio', 'error');
    }

    try {
        const body = { id, nombre, activo };

        // Usando el endpoint /api/materias (POST manejará UPDATE e INSERT, ya implementado en server.js)
        await executeApi('materias', 'POST', body);

        window.showMessage(`Materia ${id ? 'actualizada' : 'creada'} correctamente`, 'success');

        closeSubjectModal();
        await loadSubjects();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadSubjects() {
    const table = document.getElementById('subjectsTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/materias (ya creada en server.js)
        const rows = await fetchData('materias');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="4" class="text-center">No hay materias registradas.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.nombre}</strong></td>
                <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activa' : 'Inactiva'}</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar materias: ' + e.message, 'error');
    }
}

async function deleteSubject(id) {
    if (confirm('¿Está seguro de eliminar esta materia? (Se marcará como inactiva)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`materias/${id}`, 'DELETE');

            window.showMessage('Materia eliminada lógicamente', 'success');
            await loadSubjects();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadSubjects = loadSubjects;