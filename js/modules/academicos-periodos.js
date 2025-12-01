// Archivo: SGE V2.0/js/modules/academicos-periodos.js
// Migrado para usar la API de Node.js (fetchData/executeApi)

import { fetchData, executeApi } from '../api.js';

document.addEventListener('DOMContentLoaded', function () {

    // --- DELEGACIÓN DE EVENTOS GLOBAL ---
    document.addEventListener('click', function (e) {
        const target = e.target;

        // 1. Botones del Modal 
        if (target.id === 'savePeriodBtn') { e.preventDefault(); savePeriod(); }
        if (target.id === 'periodModalClose' || target.id === 'periodModalCancel') { e.preventDefault(); closePeriodModal(); }

        // 2. Botón "Nuevo Período" 
        if (target.id === 'newPeriodBtn' || target.closest('#newPeriodBtn')) { e.preventDefault(); openPeriodModal(); }

        // 3. Acciones de Tabla 
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        if (document.getElementById('periodsTableBody')?.contains(target.closest('tr'))) {
            if (btnEdit) openPeriodModal(btnEdit.dataset.id);
            if (btnDelete) deletePeriod(btnDelete.dataset.id);
        }
    });

    // Carga inicial
    const init = async () => { if (document.getElementById('periodsTableBody')) await loadPeriods(); };
    init(); // Llamada directa.
});

// ===========================================
// FUNCIONES DE CARGA Y RENDERIZADO
// ===========================================

async function loadSchoolYearsForPeriod() {
    const sel = document.getElementById('periodSchoolYear');
    if (!sel) return;

    sel.innerHTML = '<option value="">Seleccionar Año Escolar</option>';

    try {
        // Usar ruta existente /api/anos-escolares
        const data = await fetchData('anos-escolares', { activo: 1 });
        data.forEach(d => sel.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
    } catch (e) {
        console.error("Error al cargar años escolares:", e);
    }
}


async function openPeriodModal(id = null) {
    const modal = document.getElementById('periodModal');
    const form = document.getElementById('periodModalForm');
    const title = document.getElementById('periodModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('periodModalId').value = '';

    // Cargar la lista de años escolares
    await loadSchoolYearsForPeriod();

    if (id) {
        title.textContent = 'Editar Período';
        try {
            // Usar ruta dedicada /api/periodos/:id
            const period = await fetchData(`periodos/${id}`);

            if (period) {
                document.getElementById('periodModalId').value = period.id;
                document.getElementById('periodName').value = period.nombre;
                document.getElementById('periodStartDate').value = period.fecha_inicio;
                document.getElementById('periodEndDate').value = period.fecha_fin;
                document.getElementById('periodSchoolYear').value = period.id_ano_escolar;
                document.getElementById('periodActive').checked = period.activo === 1;
            }
        } catch (e) {
            console.error("Error al cargar período:", e);
            window.showMessage('Error al cargar período: ' + e.message, 'error');
        }
    } else {
        title.textContent = 'Nuevo Período';
        document.getElementById('periodActive').checked = true; // Por defecto activo
    }

    modal.classList.add('active');
}

function closePeriodModal() {
    document.getElementById('periodModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD - MIGRADO A API
// ===========================================

async function savePeriod() {
    const id = document.getElementById('periodModalId').value;
    const nombre = document.getElementById('periodName').value.trim();
    const fecha_inicio = document.getElementById('periodStartDate').value;
    const fecha_fin = document.getElementById('periodEndDate').value;
    const id_ano_escolar = document.getElementById('periodSchoolYear').value;
    const activo = document.getElementById('periodActive').checked ? 1 : 0;

    if (!nombre || !fecha_inicio || !fecha_fin || !id_ano_escolar) {
        return window.showMessage('Por favor complete todos los campos obligatorios', 'error');
    }

    try {
        const body = { id, nombre, fecha_inicio, fecha_fin, id_ano_escolar, activo };

        // Usando el endpoint /api/periodos (POST manejará UPDATE e INSERT, ya implementado en server.js)
        await executeApi('periodos', 'POST', body);

        window.showMessage(`Período ${id ? 'actualizado' : 'creado'} correctamente`, 'success');

        closePeriodModal();
        await loadPeriods();
    } catch (e) {
        console.error(e);
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function loadPeriods() {
    const table = document.getElementById('periodsTableBody');
    if (!table) return;

    try {
        // Usar fetchData en la ruta /api/periodos (3.13)
        const rows = await fetchData('periodos');

        if (rows.length === 0) {
            table.innerHTML = '<tr><td colspan="5" class="text-center">No hay períodos registrados.</td></tr>';
            return;
        }

        table.innerHTML = rows.map(r => `
            <tr>
                <td>${r.id}</td>
                <td><strong>${r.nombre}</strong></td>
                <td>${r.ano_escolar}</td>
                <td>${r.fecha_inicio} - ${r.fecha_fin}</td>
                <td><span class="status-badge ${r.activo ? 'status-active' : 'status-inactive'}">${r.activo ? 'Activo' : 'Inactivo'}</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        window.showMessage('Error al cargar períodos: ' + e.message, 'error');
    }
}

async function deletePeriod(id) {
    if (confirm('¿Está seguro de eliminar este período? (Se marcará como inactivo)')) {
        try {
            // Usar executeApi con método DELETE
            await executeApi(`periodos/${id}`, 'DELETE');

            window.showMessage('Período eliminado lógicamente', 'success');
            await loadPeriods();
        } catch (e) {
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// Exponer funciones globalmente
window.loadPeriods = loadPeriods;