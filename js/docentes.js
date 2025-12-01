// Archivo: SGE V2.0/js/docentes.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from './api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveTeacherBtn') { e.preventDefault(); saveTeacher(); }
        if (target.id === 'teacherModalClose' || target.id === 'teacherModalCancel') { e.preventDefault(); closeTeacherModal(); }

        // 2. Botón "Nuevo Docente" 
        if (target.id === 'newTeacherBtn' || target.closest('#newTeacherBtn')) { e.preventDefault(); openTeacherModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('teachersTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openTeacherModal(btnEdit.dataset.id);
            if (btnDelete) deleteTeacher(btnDelete.dataset.id);
        }
    });

    // Carga inicial
    const init = async () => { if (document.getElementById('teachersTableBody')) await loadTeachers(); };
    init(); // Llamada directa.
});

// ===========================================
// FUNCIONES DE CARGA Y RENDERIZADO
// ===========================================

async function openTeacherModal(id = null) {
    const modal = document.getElementById('teacherModal');
    const form = document.getElementById('teacherModalForm');
    const title = document.getElementById('teacherModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('teacherModalId').value = '';

    if (id) {
        title.textContent = 'Editar Docente';
        try {
            // Usar ruta dedicada /api/docentes/:id
            const teacher = await fetchData(`docentes/${id}`);

            if (teacher) {
                document.getElementById('teacherModalId').value = teacher.id;
                document.getElementById('teacherFirstName').value = teacher.primer_nombre;
                document.getElementById('teacherSecondName').value = teacher.segundo_nombre || '';
                document.getElementById('teacherFirstLastName').value = teacher.primer_apellido;
                document.getElementById('teacherSecondLastName').value = teacher.segundo_apellido || '';
                document.getElementById('teacherDocType').value = teacher.tipo_identificacion;
                document.getElementById('teacherDocNumber').value = teacher.numero_identificacion;
                document.getElementById('teacherSpecialty').value = teacher.especialidad || '';
                document.getElementById('teacherPhone').value = teacher.telefono || '';
                document.getElementById('teacherEmail').value = teacher.email || '';
                document.getElementById('teacherActive').checked = teacher.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar docente:", e);
            window.showMessage('Error al cargar docente: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nuevo Docente';
        document.getElementById('teacherActive').checked = true; // Por defecto activo
    }

    modal.classList.add('active');
}

function closeTeacherModal() {
    document.getElementById('teacherModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveTeacher() {
    const id = document.getElementById('teacherModalId').value;
    const primer_nombre = document.getElementById('teacherFirstName').value.trim();
    const segundo_nombre = document.getElementById('teacherSecondName').value.trim();
    const primer_apellido = document.getElementById('teacherFirstLastName').value.trim();
    const segundo_apellido = document.getElementById('teacherSecondLastName').value.trim();
    const tipo_identificacion = document.getElementById('teacherDocType').value;
    const numero_identificacion = document.getElementById('teacherDocNumber').value.trim();
    const especialidad = document.getElementById('teacherSpecialty').value.trim();
    const telefono = document.getElementById('teacherPhone').value.trim();
    const email = document.getElementById('teacherEmail').value.trim();
    const activo = document.getElementById('teacherActive').checked ? 1 : 0;

    if (!primer_nombre || !primer_apellido || !numero_identificacion) {
        return window.showMessage('Los campos nombre, apellido y documento son obligatorios', 'error');
    }

    try {
        const body = {
            id, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
            tipo_identificacion, numero_identificacion, especialidad, telefono, email, activo
        };

        // Usando el endpoint /api/docentes (POST manejará UPDATE e INSERT)
        await executeApi('docentes', 'POST', body);

        window.showMessage(`Docente ${id ? 'actualizado' : 'creado'} correctamente`, 'success');

        closeTeacherModal();
        await loadTeachers();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadTeachers() {
    const table = document.getElementById('teachersTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/docentes
        const rows = await fetchData('docentes');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="6" class="text-center">No hay docentes registrados.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.primer_nombre} ${r.primer_apellido}</strong></td>
                <td>${r.numero_identificacion}</td>
                <td>${r.especialidad || '-'}</td>
                <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activo' : 'Inactivo'}</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar docentes: ' + e.message, 'error');
    }
}

async function deleteTeacher(id) {
    if (confirm('¿Está seguro de eliminar este docente? (Se marcará como inactivo)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`docentes/${id}`, 'DELETE');

            window.showMessage('Docente eliminado lógicamente', 'success');
            await loadTeachers();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadTeachers = loadTeachers;