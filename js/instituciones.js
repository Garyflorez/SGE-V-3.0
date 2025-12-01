// js/instituciones.js
// Gestión de Instituciones y Sedes (Corregido: Delegación de Eventos Global + Logos + Async/Await)

document.addEventListener('DOMContentLoaded', function () {

    // --- 1. DELEGACIÓN GLOBAL DE EVENTOS (CLICK) ---
    // Un solo "vigilante" para todos los clics de la página
    document.addEventListener('click', function (e) {
        const target = e.target;

        // =================================================
        // A. ACCIONES DE LA TABLA DE INSTITUCIONES
        // =================================================

        // 1. Botón "Gestionar Sedes" (Icono Escuela)
        // Usamos .closest() para detectar el clic en el ícono <i> o en el botón <button>
        const btnCampus = target.closest('.btn-campus');
        if (btnCampus && document.getElementById('institutionsTableBody')?.contains(btnCampus)) {
            e.preventDefault();
            manageCampuses(btnCampus.dataset.id);
            return;
        }

        // 2. Botón Editar Institución
        const btnEdit = target.closest('.btn-edit');
        if (btnEdit && document.getElementById('institutionsTableBody')?.contains(btnEdit)) {
            e.preventDefault();
            editInstitution(btnEdit.dataset.id);
            return;
        }

        // 3. Botón Eliminar Institución
        const btnDelete = target.closest('.btn-delete');
        if (btnDelete && document.getElementById('institutionsTableBody')?.contains(btnDelete)) {
            e.preventDefault();
            deleteInstitution(btnDelete.dataset.id);
            return;
        }

        // =================================================
        // B. BOTONES PRINCIPALES Y MODALES (INSTITUCIÓN)
        // =================================================

        // Abrir Modal "Nueva Institución"
        if (target.id === 'newInstitutionBtn' || target.closest('#newInstitutionBtn')) {
            e.preventDefault();
            openInstitutionModal();
        }

        // Guardar Institución
        if (target.id === 'saveInstitutionBtn') {
            e.preventDefault();
            saveInstitution();
        }

        // Cerrar Modal Institución
        if (target.id === 'institutionModalClose' || target.id === 'institutionModalCancel') {
            e.preventDefault();
            closeInstitutionModal();
        }

        // =================================================
        // C. GESTIÓN DE SEDES (MODALES Y TABLA INTERNA)
        // =================================================

        // Cerrar Modal de Lista de Sedes
        if (target.id === 'campusModalClose') {
            e.preventDefault();
            closeCampusModal();
        }

        // Botón "Añadir Sede" (Dentro del modal de lista)
        if (target.id === 'openCampusFormBtn') {
            e.preventDefault();
            openCampusFormModal();
        }

        // Guardar Sede (En el modal de formulario)
        if (target.id === 'saveCampusBtn') {
            e.preventDefault();
            saveCampus();
        }

        // Cerrar Modal de Formulario de Sede
        if (target.id === 'campusFormModalClose' || target.id === 'campusFormModalCancel') {
            e.preventDefault();
            closeCampusFormModal();
        }

        // Acciones en la Tabla de Sedes (Editar / Eliminar)
        const btnEditCampus = target.closest('.btn-edit-campus');
        const btnDeleteCampus = target.closest('.btn-delete-campus');

        if (btnEditCampus && document.getElementById('campusTableBody')?.contains(btnEditCampus)) {
            e.preventDefault();
            openCampusFormModal(btnEditCampus.dataset.id);
        }
        if (btnDeleteCampus && document.getElementById('campusTableBody')?.contains(btnDeleteCampus)) {
            e.preventDefault();
            deleteCampus(btnDeleteCampus.dataset.id);
        }

        // Cerrar modales al hacer clic fuera (Overlay)
        if (target.classList.contains('modal-overlay')) {
            target.classList.remove('active');
            // Limpieza específica si cerramos el modal de lista de sedes
            if (target.id === 'campusModal') {
                currentManagingInstitutionId = null;
            }
        }
    });

    // --- 2. CARGA INICIAL ---
    const init = () => {
        if (document.getElementById('institutionsTableBody')) {
            loadInstitutions();
        }
    };

    if (window.checkDatabaseStatus && window.checkDatabaseStatus()) init();
    else document.addEventListener('databaseReady', init);

    // Recargar al entrar a la pestaña
    const menuItems = document.querySelectorAll('.menu-item[data-tab="instituciones"]');
    menuItems.forEach(item => {
        item.addEventListener('click', () => setTimeout(loadInstitutions, 100));
    });
});


// ===========================================
// FUNCIONES LÓGICAS (INSTITUCIONES)
// ===========================================

async function loadInstitutions() {
    const tableBody = document.getElementById('institutionsTableBody');
    if (!tableBody) return;

    try {
        const institutions = await executeQuery(`
            SELECT i.id, i.nombre, i.nit, i.direccion, i.telefono, i.email,
                   COUNT(s.id) as sedes_count
            FROM instituciones i
            LEFT JOIN sedes s ON i.id = s.id_institucion AND s.activo = 1
            WHERE i.activo = 1
            GROUP BY i.id
            ORDER BY i.nombre
        `);

        if (!institutions || institutions.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No hay instituciones registradas.</td></tr>';
            return;
        }

        const htmlRows = institutions.map(inst => `
            <tr>
                <td>${inst.id}</td>
                <td><strong>${inst.nombre}</strong></td>
                <td>${inst.nit || '-'}</td>
                <td>${inst.direccion || '-'}</td>
                <td>${inst.telefono || '-'}</td>
                <td><span class="badge badge-info">${inst.sedes_count} Sedes</span></td>
                <td>
                    <button class="btn-action btn-edit" data-id="${inst.id}" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-action btn-delete" data-id="${inst.id}" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                    <button class="btn-action btn-campus" data-id="${inst.id}" title="Gestionar Sedes" style="color: #0b5cff;">
                        <i class="fas fa-school"></i>
                    </button>
                </td>
            </tr>
        `);
        tableBody.innerHTML = htmlRows.join('');
    } catch (error) {
        console.error("Error al cargar instituciones:", error);
    }
}

async function openInstitutionModal(institutionId = null) {
    const modal = document.getElementById('institutionModal');
    const form = document.getElementById('institutionForm');
    const title = document.getElementById('institutionModalTitle');
    const idInput = document.getElementById('institutionId');

    if (!modal || !form) return;

    form.reset();

    // Limpiar previsualizaciones de logos al abrir
    document.getElementById('logoColegioPreview').innerHTML = '';
    document.getElementById('logoColombiaPreview').innerHTML = '';

    // Si no hay ID de institución, el ID oculto es vacío
    if (idInput) idInput.value = '';


    if (institutionId) {
        title.textContent = 'Editar Institución';
        form.setAttribute('data-institution-id', institutionId);
        if (idInput) idInput.value = institutionId;

        try {
            const result = await executeQuery('SELECT * FROM instituciones WHERE id = ?', [institutionId]);
            const inst = result[0];
            if (inst) {
                document.getElementById('institutionName').value = inst.nombre;
                document.getElementById('institutionNit').value = inst.nit || '';
                document.getElementById('institutionAddress').value = inst.direccion || '';
                document.getElementById('institutionPhone').value = inst.telefono || '';
                document.getElementById('institutionEmail').value = inst.email || '';

                // Lógica para Logos (Escudos)
                const logoColegioBase64 = document.getElementById('logoColegioBase64');
                const logoColombiaBase64 = document.getElementById('logoColombiaBase64');

                if (logoColegioBase64) logoColegioBase64.value = inst.logo_colegio || '';
                if (logoColombiaBase64) logoColombiaBase64.value = inst.logo_colombia || '';

                // Asumimos que utils.displayBase64Logo existe en js/utils.js
                if (typeof utils !== 'undefined' && typeof utils.displayBase64Logo === 'function') {
                    utils.displayBase64Logo(inst.logo_colegio, 'logoColegioPreview');
                    utils.displayBase64Logo(inst.logo_colombia, 'logoColombiaPreview');
                } else {
                    console.warn("Advertencia: utils.displayBase64Logo no está disponible para mostrar previsualizaciones de logos.");
                }
            }
        } catch (e) {
            console.error("Error al cargar institución para editar:", e);
        }
    } else {
        title.textContent = 'Nueva Institución';
        form.removeAttribute('data-institution-id');
    }
    modal.classList.add('active');
}

function closeInstitutionModal() {
    document.getElementById('institutionModal')?.classList.remove('active');
}

async function saveInstitution() {
    const form = document.getElementById('institutionForm');
    const id = document.getElementById('institutionId').value || form.getAttribute('data-institution-id');

    const nombre = document.getElementById('institutionName').value.trim();
    const nit = document.getElementById('institutionNit').value.trim();
    const direccion = document.getElementById('institutionAddress').value.trim();
    const telefono = document.getElementById('institutionPhone').value.trim();
    const email = document.getElementById('institutionEmail').value.trim();

    // Capturar los valores Base64 de los campos ocultos
    const logoColegio = document.getElementById('logoColegioBase64').value || null;
    const logoColombia = document.getElementById('logoColombiaBase64').value || null;


    if (!nombre) {
        return showMessage('El nombre es obligatorio', 'error');
    }

    try {
        if (id) {
            // UPDATE
            await executeNonQuery(
                `UPDATE instituciones SET nombre=?, nit=?, direccion=?, telefono=?, email=?, logo_colegio=?, logo_colombia=? WHERE id=?`,
                [nombre, nit, direccion, telefono, email, logoColegio, logoColombia, id]
            );
            showMessage('Institución actualizada', 'success');
        } else {
            // INSERT
            await executeNonQuery(
                `INSERT INTO instituciones (nombre, nit, direccion, telefono, email, logo_colegio, logo_colombia, activo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
                [nombre, nit, direccion, telefono, email, logoColegio, logoColombia]
            );
            showMessage('Institución creada', 'success');
        }
        closeInstitutionModal();
        loadInstitutions();
    } catch (error) {
        console.error(error);
        showMessage('Error al guardar: ' + error.message, 'error');
    }
}

function editInstitution(id) {
    openInstitutionModal(id);
}

async function deleteInstitution(id) {
    if (confirm('¿Eliminar institución? Se ocultará de la lista.')) {
        try {
            await executeNonQuery('UPDATE instituciones SET activo = 0 WHERE id = ?', [id]);
            loadInstitutions();
        } catch (e) {
            console.error(e);
            showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// ===========================================
// LÓGICA DE SEDES (CAMPUS)
// ===========================================

let currentManagingInstitutionId = null;

async function manageCampuses(institutionId) {
    const modal = document.getElementById('campusModal');
    const title = document.getElementById('campusModalTitle');

    if (!modal) return;

    try {
        const result = await executeQuery('SELECT nombre FROM instituciones WHERE id = ?', [institutionId]);
        const inst = result[0];
        if (!inst) return showMessage('Error: Institución no encontrada', 'error');

        if (title) title.textContent = 'Sedes de: ' + inst.nombre;
        currentManagingInstitutionId = institutionId;

        loadCampuses(institutionId);
        modal.classList.add('active');
    } catch (e) {
        console.error(e);
    }
}

function closeCampusModal() {
    document.getElementById('campusModal')?.classList.remove('active');
    currentManagingInstitutionId = null;
}

async function loadCampuses(institutionId) {
    const tableBody = document.getElementById('campusTableBody');
    if (!tableBody) return;

    try {
        const campuses = await executeQuery(`
            SELECT id, nombre, direccion, telefono
            FROM sedes
            WHERE id_institucion = ? AND activo = 1
            ORDER BY nombre
        `, [institutionId]);

        if (!campuses || campuses.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4" class="text-center">No hay sedes registradas.</td></tr>';
        } else {
            tableBody.innerHTML = campuses.map(c => `
                <tr>
                    <td>${c.nombre}</td>
                    <td>${c.direccion || '-'}</td>
                    <td>${c.telefono || '-'}</td>
                    <td>
                        <button class="btn-action btn-edit-campus" data-id="${c.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-action btn-delete-campus" data-id="${c.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) { console.error(e); }
}

async function openCampusFormModal(campusId = null) {
    const modal = document.getElementById('campusFormModal');
    const form = document.getElementById('campusForm');
    const title = document.getElementById('campusFormModalTitle');

    if (!modal || !form) return;

    form.reset();
    document.getElementById('campusInstitutionId').value = currentManagingInstitutionId;

    if (campusId) {
        if (title) title.textContent = 'Editar Sede';
        try {
            const result = await executeQuery('SELECT * FROM sedes WHERE id = ?', [campusId]);
            const c = result[0];
            if (c) {
                document.getElementById('campusId').value = c.id;
                document.getElementById('campusName').value = c.nombre;
                document.getElementById('campusAddress').value = c.direccion || '';
                document.getElementById('campusPhone').value = c.telefono || '';
            }
        } catch (e) { console.error(e); }
    } else {
        if (title) title.textContent = 'Nueva Sede';
        document.getElementById('campusId').value = '';
    }

    modal.classList.add('active');
}

function closeCampusFormModal() {
    document.getElementById('campusFormModal')?.classList.remove('active');
}

async function saveCampus() {
    const id = document.getElementById('campusId').value;
    const institutionId = document.getElementById('campusInstitutionId').value;
    const nombre = document.getElementById('campusName').value.trim();
    const direccion = document.getElementById('campusAddress').value.trim();
    const telefono = document.getElementById('campusPhone').value.trim();

    if (!nombre) return showMessage('El nombre es obligatorio', 'error');

    try {
        if (id) {
            await executeNonQuery(
                'UPDATE sedes SET nombre=?, direccion=?, telefono=? WHERE id=?',
                [nombre, direccion, telefono, id]
            );
            showMessage('Sede actualizada', 'success');
        } else {
            await executeNonQuery(
                'INSERT INTO sedes (id_institucion, nombre, direccion, telefono, activo) VALUES (?, ?, ?, ?, 1)',
                [institutionId, nombre, direccion, telefono]
            );
            showMessage('Sede creada', 'success');
        }
        closeCampusFormModal();
        loadCampuses(institutionId);
        loadInstitutions(); // Actualizar contador en tabla principal
    } catch (e) { showMessage('Error: ' + e.message, 'error'); }
}

async function deleteCampus(id) {
    if (confirm('¿Eliminar sede?')) {
        const instId = currentManagingInstitutionId;
        try {
            await executeNonQuery('UPDATE sedes SET activo=0 WHERE id=?', [id]);
            loadCampuses(instId);
            loadInstitutions();
        } catch (e) {
            console.error(e);
        }
    }
}