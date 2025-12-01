// js/usuarios.js
// Gestión de Usuarios (Migrado a API REST Centralizada)

// 🚨 IMPORTAR el nuevo motor de base de datos
import { fetchData, executeApi } from './api.js';

// --- Declaración de variables globales al módulo ---
let roleSelect;
let idDocenteSelect;
let idSedeAdministraSelect; // NUEVA VARIABLE GLOBAL para el select de Sedes
let usersTableBody;

// 🚨 CRUCIAL: El módulo ahora usa ASYNC/AWAIT
document.addEventListener('DOMContentLoaded', function () {
    // 1. Ya no escuchamos 'databaseReady' del local. 
    window.addEventListener('modalsLoaded', setupUserListeners);

    // 2. Ejecutar la carga inicial si la BD ya estaba lista
    if (window.checkDatabaseStatus && window.checkDatabaseStatus()) init();
});

/**
 * Función que inicializa los listeners y variables UNA VEZ que el HTML del modal está en el DOM.
 */
function setupUserListeners() {
    // --- Elementos de UI ---
    usersTableBody = document.getElementById('usersTableBody');
    const newUserBtn = document.getElementById('newUserBtn');

    // Inicializar las variables globales del módulo con los elementos del DOM
    roleSelect = document.getElementById('role');
    idDocenteSelect = document.getElementById('idDocente');
    idSedeAdministraSelect = document.getElementById('idSedeAdministra'); // Seleccionador de Sede

    // --- Event Listeners ---
    if (newUserBtn) {
        newUserBtn.addEventListener('click', () => openUserModal());
    }

    // Delegación de eventos para la tabla
    if (usersTableBody) {
        usersTableBody.addEventListener('click', function (e) {
            const target = e.target;
            const btnEdit = target.closest('.btn-edit');
            const btnDelete = target.closest('.btn-delete');

            if (btnEdit) {
                openUserModal(btnEdit.dataset.id);
            } else if (btnDelete) {
                deleteUser(btnDelete.dataset.id);
            }
        });
    }

    // Listener para mostrar/ocultar los campos de Docente/Sede
    if (roleSelect) {
        roleSelect.addEventListener('change', toggleRelatedFields);
    }

    // LISTENERS DE BOTONES DEL MODAL
    const saveBtn = document.getElementById('saveUserBtn');
    const closeBtn = document.getElementById('userModalClose');
    const cancelBtn = document.getElementById('userModalCancel');

    if (saveBtn) {
        saveBtn.addEventListener('click', saveUser);
    }
    if (closeBtn) {
        closeBtn.addEventListener('click', closeUserModal);
    }
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeUserModal);
    }

    // 🎯 INICIAR CARGA DE DATOS CENTRALIZADOS después de que los listeners estén listos
    loadUsers();
}


// --- Lógica de Inicialización que espera la BD ---
const init = () => {
    // Esta función es llamada cuando la DB está PRONTA (databaseReady)
    // o al final de setupUserListeners.
    if (usersTableBody) {
        console.log('✅ BD lista. Cargando usuarios...');
        loadUsers();
    }
};


// ===========================================
// FUNCIONES DE CONTROL DE UI
// ===========================================

/**
 * Controla la visibilidad de los campos de selección de Docente y Sede.
 */
function toggleRelatedFields() {
    const rol = roleSelect?.value.trim();
    const docenteRow = document.getElementById('docenteAssignmentRow');
    const sedeRow = document.getElementById('sedeAssignmentRow');
    const specialPermissionsRow = document.getElementById('specialPermissionsRow');
    const isDocente = rol === 'docente';
    const isAdminRole = rol === 'directivo' || rol === 'administrador' || rol === 'secretaria';

    // Mostrar/Ocultar Docente
    if (docenteRow) {
        docenteRow.style.display = isDocente ? 'flex' : 'none';
        if (!isDocente) idDocenteSelect.value = '';
    }

    // Mostrar/Ocultar Sede (Para roles administrativos)
    if (sedeRow) {
        sedeRow.style.display = isAdminRole ? 'flex' : 'none';
        if (!isAdminRole) idSedeAdministraSelect.value = '';
    }

    // Mostrar/Ocultar Permiso de Matrícula (Para Docente o Secretária)
    if (specialPermissionsRow) {
        specialPermissionsRow.style.display = (isDocente || rol === 'secretaria') ? 'flex' : 'none';
    }
}


// ===========================================
// FUNCIONES DEL MODAL
// ===========================================

/**
 * Carga la lista de docentes activos (AHORA VIA API)
 */
async function loadDocentesOptions(currentDocenteId = null) {
    const select = idDocenteSelect;
    if (!select) return;

    select.innerHTML = '<option value="">(Ningún Docente Asociado)</option>';

    try {
        // 🚨 API CALL: Endpoint que trae docentes que no están mapeados a un usuario, o al actual
        const docentes = await fetchData('docentes/activos', { currentDocenteId });

        if (docentes.length > 0) {
            docentes.forEach(d => {
                select.innerHTML += `
                    <option value="${d.id}">${d.primer_apellido} ${d.primer_nombre}</option>
                `;
            });
            if (currentDocenteId) select.value = currentDocenteId;
        }
    } catch (e) {
        console.error("Error cargando docentes:", e);
        window.showMessage('Error cargando lista de docentes desde la API.', 'error');
    }
}

/**
 * Carga las opciones de Sede para el Select (AHORA VIA API)
 */
async function loadSedesOptions(currentSedeId = null) {
    const select = idSedeAdministraSelect;
    if (!select) return;

    select.innerHTML = '<option value="">(Ninguna Sede Asignada)</option>';

    try {
        // 🚨 API CALL: Traer todas las sedes activas
        const sedes = await fetchData('sedes', { activo: 1 });

        if (sedes.length > 0) {
            sedes.forEach(s => {
                select.innerHTML += `<option value="${s.id}">${s.nombre}</option>`;
            });
            if (currentSedeId) select.value = currentSedeId;
        }
    } catch (e) {
        console.error("Error cargando sedes:", e);
        window.showMessage('Error cargando lista de sedes desde la API.', 'error');
    }
}

/**
 * Abre el modal de creación/edición de usuario.
 */
async function openUserModal(id = null) {
    const modal = document.getElementById('userModal');
    const form = document.getElementById('userForm');

    if (!modal || !form || !idDocenteSelect || !idSedeAdministraSelect) {
        console.error("Error: Elementos del modal de usuario no se encontraron.");
        return;
    }

    form.reset();
    document.getElementById('userId').value = '';
    document.getElementById('userModalTitle').textContent = 'Nuevo Usuario';
    document.getElementById('password').required = true;

    const permisoMatriculaCheckbox = document.getElementById('permisoMatricula');
    if (permisoMatriculaCheckbox) permisoMatriculaCheckbox.checked = false;

    // Cargar opciones (await en las llamadas a la API)
    await loadDocentesOptions();
    await loadSedesOptions();

    if (id) {
        document.getElementById('userModalTitle').textContent = 'Editar Usuario';

        try {
            // 🚨 API CALL: Obtener un usuario por ID
            const user = await fetchData(`usuarios/${id}`);

            if (user) {
                document.getElementById('userId').value = user.id;
                document.getElementById('username').value = user.username;
                document.getElementById('password').value = '';
                document.getElementById('password').required = false;
                roleSelect.value = user.rol;
                document.getElementById('activo').value = user.activo;

                // Recargar y setear docente/sede
                await loadDocentesOptions(user.id_docente);
                if (user.id_docente) idDocenteSelect.value = user.id_docente;

                await loadSedesOptions(user.id_sede_administra);
                if (user.id_sede_administra) idSedeAdministraSelect.value = user.id_sede_administra;

                if (permisoMatriculaCheckbox) {
                    permisoMatriculaCheckbox.checked = user.permiso_matricula === 1;
                }
            }
        } catch (e) {
            console.error("Error cargando datos de usuario:", e);
            window.showMessage('Error cargando usuario: revise la consola y el servidor Express.', 'error');
        }
    } else {
        document.getElementById('userModalTitle').textContent = 'Nuevo Usuario';
        roleSelect.value = 'directivo';
    }

    toggleRelatedFields();
    modal.classList.add('active');
}


function closeUserModal() {
    document.getElementById('userModal')?.classList.remove('active');
}

// ===========================================
// FUNCIONES CRUD
// ===========================================

/**
 * Guarda o actualiza un usuario en la base de datos (AHORA VIA API).
 */
async function saveUser() {
    const id = document.getElementById('userId').value;
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const rol = document.getElementById('role').value.trim();
    const activo = document.getElementById('activo').value;

    let idDocente = idDocenteSelect?.value;
    idDocente = (rol === 'docente' && idDocente && idDocente !== "") ? parseInt(idDocente) : null;

    const idSedeAdministra = (rol === 'directivo' || rol === 'administrador' || rol === 'secretaria') && idSedeAdministraSelect?.value !== "" ? parseInt(idSedeAdministraSelect.value) : null;

    const permisoMatriculaCheckbox = document.getElementById('permisoMatricula');
    const permisoMatricula = (permisoMatriculaCheckbox && permisoMatriculaCheckbox.checked) ? 1 : 0;

    const idEstudiante = null; // Asumiendo este campo

    if (!username || !rol) {
        return window.showMessage('Username y Rol son obligatorios.', 'error');
    }
    if (rol === 'docente' && !idDocente) {
        return window.showMessage('El rol Docente requiere asociar un Profesor registrado.', 'error');
    }
    if (!id && !password) {
        return window.showMessage('La contraseña es obligatoria para nuevos usuarios.', 'error');
    }

    // Datos a enviar a la API
    const userData = {
        username,
        password: password || undefined,
        rol,
        activo: parseInt(activo),
        id_docente: idDocente,
        id_estudiante: idEstudiante,
        permiso_matricula: permisoMatricula,
        id_sede_administra: idSedeAdministra
    };

    try {
        if (id) {
            // 🚨 API CALL: PUT (Actualizar)
            await executeApi(`usuarios/${id}`, 'PUT', userData);
            window.showMessage('Usuario actualizado', 'success');
        } else {
            // 🚨 API CALL: POST (Crear)
            await executeApi('usuarios', 'POST', userData);
            window.showMessage('Usuario creado', 'success');
        }

        closeUserModal();
        loadUsers();

    } catch (e) {
        const message = e.message.includes('UNIQUE constraint failed') ?
            'Error al guardar: El nombre de usuario ya existe.' :
            `Error al guardar: ${e.message}`;

        window.showMessage(message, 'error');
    }
}

/**
 * Carga la lista de usuarios para la tabla (AHORA VIA API).
 */
async function loadUsers() {
    const tableBody = usersTableBody;
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="9" class="text-center text-primary">Cargando usuarios...</td></tr>';

    try {
        // 🚨 API CALL: Obtener todos los usuarios activos y sus JOINS
        const rows = await fetchData('usuarios', { activo: 1 });

        if (rows.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="9" class="text-center">No hay usuarios registrados.</td></tr>';
            return;
        }

        tableBody.innerHTML = rows.map(r => {
            const status = r.activo == 1 ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-danger">Inactivo</span>';
            // Nota: Los nombres de las columnas (d_nombre, sede_nombre) deben coincidir con la respuesta JSON de tu API
            const docenteName = r.d_nombre ? `${r.d_nombre} ${r.d_apellido}` : '-';
            const sedeName = r.sede_nombre ? r.sede_nombre : '-';
            const matriculaPermiso = r.permiso_matricula == 1 ? '<span class="badge badge-warning" title="Permiso de Matrícula Activo">MATRÍCULAS</span>' : '-';

            return `
                <tr>
                    <td>${r.id}</td>
                    <td><strong>${r.username}</strong></td>
                    <td>${r.rol}</td>
                    <td>${status}</td>
                    <td>${r.fecha_creacion ? r.fecha_creacion.split('T')[0] : '-'}</td>
                    <td>
                        <span class="badge badge-info" title="Docente Asociado">${docenteName}</span>
                    </td>
                    <td>
                        <span class="badge badge-secondary" title="Sede Administrada">${sedeName}</span>
                    </td>
                    <td>${matriculaPermiso}</td>
                    <td>
                        <button class="btn-action btn-edit" data-id="${r.id}" title="Editar"><i class="fas fa-edit"></i></button>
                        <button class="btn-action btn-delete" data-id="${r.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>`;
        }).join('');

    } catch (e) {
        console.error("ERROR CRÍTICO AL CARGAR USUARIOS:", e);
        tableBody.innerHTML = '<tr><td colspan="9" class="text-center text-danger">ERROR DE CONEXIÓN AL SERVIDOR API.</td></tr>';
    }
}

/**
 * Elimina (lógico) un usuario (AHORA VIA API).
 */
async function deleteUser(id) {
    if (confirm('¿Está seguro de desactivar (eliminar lógico) este usuario?')) {
        try {
            // 🚨 API CALL: DELETE (Borrado lógico)
            await executeApi(`usuarios/${id}`, 'DELETE');
            window.showMessage('Usuario desactivado correctamente', 'success');
            loadUsers();
        } catch (e) {
            window.showMessage(`Error al desactivar usuario: ${e.message}`, 'error');
        }
    }
}

// 🎯 EXPOSICIÓN GLOBAL (Si otros módulos la necesitan)
window.loadUsers = loadUsers;