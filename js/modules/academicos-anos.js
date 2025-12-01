// Archivo: SGE V20/js/modules/academicos-anos.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveSchoolYearBtn') { e.preventDefault(); saveSchoolYear(); }
        if (target.id === 'schoolYearModalClose' || target.id === 'schoolYearModalCancel') { e.preventDefault(); closeSchoolYearModal(); }

        // 2. Botón "Nuevo Año Escolar" 
        if (target.id === 'newSchoolYearBtn' || target.closest('#newSchoolYearBtn')) { e.preventDefault(); openSchoolYearModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('schoolYearsTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openSchoolYearModal(btnEdit.dataset.id);
            if (btnDelete) deleteSchoolYear(btnDelete.dataset.id);
        }
    });

    // Carga inicial
    const init = async () => { if (document.getElementById('schoolYearsTableBody')) await loadSchoolYears(); };
    init(); // Llamada directa.
});

// ===========================================
// FUNCIONES DE CARGA Y RENDERIZADO
// ===========================================

async function openSchoolYearModal(id = null) {
    const modal = document.getElementById('schoolYearModal');
    const form = document.getElementById('schoolYearModalForm');
    const title = document.getElementById('schoolYearModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('schoolYearModalId').value = '';

    if (id) {
        title.textContent = 'Editar Año Escolar';
        try {
            // Usar ruta dedicada /api/anos-escolares/:id
            const year = await fetchData(`anos-escolares/${id}`);

            if (year) {
                document.getElementById('schoolYearModalId').value = year.id;
                document.getElementById('schoolYearName').value = year.nombre;
                document.getElementById('schoolYearStartDate').value = year.fecha_inicio;
                document.getElementById('schoolYearEndDate').value = year.fecha_fin;
                document.getElementById('schoolYearActive').checked = year.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar año escolar:", e);
            window.showMessage('Error al cargar año escolar: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nuevo Año Escolar';
        document.getElementById('schoolYearActive').checked = true; // Por defecto activa
    }

    modal.classList.add('active');
}

function closeSchoolYearModal() {
    document.getElementById('schoolYearModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveSchoolYear() {
    const id = document.getElementById('schoolYearModalId').value;
    const nombre = document.getElementById('schoolYearName').value.trim();
    const fecha_inicio = document.getElementById('schoolYearStartDate').value;
    const fecha_fin = document.getElementById('schoolYearEndDate').value;
    const activo = document.getElementById('schoolYearActive').checked ? 1 : 0;

    if (!nombre || !fecha_inicio || !fecha_fin) {
        return window.showMessage('Por favor complete todos los campos obligatorios', 'error');
    }

    try {
        const body = { id, nombre, fecha_inicio, fecha_fin, activo };

        // Usando el endpoint /api/anos-escolares (POST manejará UPDATE e INSERT)
        await executeApi('anos-escolares', 'POST', body);

        window.showMessage(`Año escolar ${id ? 'actualizado' : 'creado'} correctamente`, 'success');

        closeSchoolYearModal();
        await loadSchoolYears();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadSchoolYears() {
    const table = document.getElementById('schoolYearsTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/anos-escolares (obtiene lista)
        const rows = await fetchData('anos-escolares');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="4" class="text-center">No hay años escolares registrados.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.nombre}</strong></td>
                <td>${r.fecha_inicio}</td>
                <td>${r.fecha_fin}</td>
                <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activo' : 'Inactivo'}</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar años escolares: ' + e.message, 'error');
    }
}

async function deleteSchoolYear(id) {
    if (confirm('¿Está seguro de eliminar este año escolar? (Se marcará como inactivo)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`anos-escolares/${id}`, 'DELETE');

            window.showMessage('Año escolar eliminado lógicamente', 'success');
            await loadSchoolYears();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadSchoolYears = loadSchoolYears;