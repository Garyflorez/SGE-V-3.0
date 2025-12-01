// Archivo: SGE V2.0/js/modules/academicos-sedes.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'saveSedeBtn') { e.preventDefault(); saveSede(); }
        if (target.id === 'sedeModalClose' || target.id === 'sedeModalCancel') { e.preventDefault(); closeSedeModal(); }

        // 2. Botón "Nueva Sede" 
        if (target.id === 'newSedeBtn' || target.closest('#newSedeBtn')) { e.preventDefault(); openSedeModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('sedesTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openSedeModal(btnEdit.dataset.id);
            if (btnDelete) deleteSede(btnDelete.dataset.id);
        }
    });

    // Carga inicial
    const init = async () => { if (document.getElementById('sedesTableBody')) await loadSedes(); };
    init(); // Llamada directa.
});

// ===========================================
// FUNCIONES DE CARGA Y RENDERIZADO
// ===========================================

async function openSedeModal(id = null) {
    const modal = document.getElementById('sedeModal');
    const form = document.getElementById('sedeModalForm');
    const title = document.getElementById('sedeModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('sedeModalId').value = '';

    if (id) {
        title.textContent = 'Editar Sede';
        try {
            // Usar ruta dedicada /api/sedes/:id
            const sede = await fetchData(`sedes/${id}`);

            if (sede) {
                document.getElementById('sedeModalId').value = sede.id;
                document.getElementById('sedeName').value = sede.nombre;
                document.getElementById('sedeAddress').value = sede.direccion;
                document.getElementById('sedePhone').value = sede.telefono;
                document.getElementById('sedeActive').checked = sede.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar sede:", e);
            window.showMessage('Error al cargar sede: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nueva Sede';
        document.getElementById('sedeActive').checked = true; // Por defecto activa
    }

    modal.classList.add('active');
}

function closeSedeModal() {
    document.getElementById('sedeModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function saveSede() {
    const id = document.getElementById('sedeModalId').value;
    const nombre = document.getElementById('sedeName').value.trim();
    const direccion = document.getElementById('sedeAddress').value.trim();
    const telefono = document.getElementById('sedePhone').value.trim();
    const activo = document.getElementById('sedeActive').checked ? 1 : 0;

    if (!nombre || !direccion) {
        return window.showMessage('El nombre y la dirección son obligatorios', 'error');
    }

    try {
        const body = { id, nombre, direccion, telefono, activo };

        // Usando el endpoint /api/sedes (POST manejará UPDATE e INSERT, ya implementado en server.js)
        await executeApi('sedes', 'POST', body);

        window.showMessage(`Sede ${id ? 'actualizada' : 'creada'} correctamente`, 'success');

        closeSedeModal();
        await loadSedes();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadSedes() {
    const table = document.getElementById('sedesTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/sedes
        const rows = await fetchData('sedes');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="5" class="text-center">No hay sedes registradas.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.nombre}</strong></td>
                <td>${r.direccion}</td>
                <td>${r.telefono || '-'}</td>
                <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activa' : 'Inactiva'}</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar sedes: ' + e.message, 'error');
    }
}

async function deleteSede(id) {
    if (confirm('¿Está seguro de eliminar esta sede? (Se marcará como inactiva)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`sedes/${id}`, 'DELETE');

            window.showMessage('Sede eliminada lógicamente', 'success');
            await loadSedes();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadSedes = loadSedes;