// Archivo: SGE V2.0/js/matriculas.js
// Gestión de Matrículas (Versión Final: Delegación de Eventos + IDs Actualizados + BD Sin Ñ + Async/Await)

import { fetchData, executeApi } from './api.js'; // Asegúrate de que importas las funciones

document.addEventListener('DOMContentLoaded', function () {
    const matriculasTab = document.getElementById('matriculas-tab');

    // --- 1. DELEGACIÓN GLOBAL DE EVENTOS (CLIC) ---
    // ... (El código de delegación de eventos se mantiene igual)
    document.addEventListener('click', function (e) {
        const target = e.target;

        // A. BOTONES DEL MODAL DE MATRÍCULA
        if (target.id === 'saveStudentBtn') {
            e.preventDefault();
            saveStudent();
        }
        if (target.id === 'studentModalClose' || target.id === 'studentModalCancel') {
            e.preventDefault();
            closeStudentModal();
        }

        // B. BOTONES DEL MODAL DE VISTA (SOLO LECTURA)
        if (target.id === 'studentViewModalClose' || target.id === 'studentViewModalCancel') {
            e.preventDefault();
            closeStudentViewModal();
        }

        // C. CERRAR AL DAR CLIC EN EL FONDO OSCURO
        if (target.classList.contains('modal-overlay')) {
            target.classList.remove('active');
        }

        // D. BOTÓN "NUEVA MATRÍCULA"
        if (target.id === 'newStudentBtn' || target.closest('#newStudentBtn')) {
            e.preventDefault();
            openStudentModal();
        }

        // E. ACCIONES DE LA TABLA (VER, EDITAR, ELIMINAR)
        // Usamos .closest() para detectar si se hizo clic en el ícono o en el botón
        const btnView = target.closest('.btn-view');
        const btnEdit = target.closest('.btn-edit');
        const btnDelete = target.closest('.btn-delete');

        // Solo actuamos si el clic ocurrió dentro de la tabla de estudiantes
        if (document.getElementById('studentsTableBody')?.contains(target.closest('tr'))) {
            if (btnView) openStudentViewModal(btnView.dataset.id);
            if (btnEdit) openStudentModal(btnEdit.dataset.id);
            if (btnDelete) deleteStudent(btnDelete.dataset.id);
        }
    });

    // --- 2. DELEGACIÓN GLOBAL DE EVENTOS (CHANGE) ---
    // ... (El código de delegación de eventos se mantiene igual)
    document.addEventListener('change', function (e) {
        // Usa 'studentGrade' para detectar el cambio y cargar salones
        if (e.target.id === 'studentGrade') {
            loadClassroomsForEnrollment(e.target.value);
        }
        // Filtros de la tabla principal
        if (e.target.id === 'gradeFilter' || e.target.id === 'statusFilter') {
            filterStudents();
        }
    });

    // --- 3. BÚSQUEDA EN TIEMPO REAL ---
    const studentSearch = document.getElementById('studentSearch');
    if (studentSearch) {
        studentSearch.addEventListener('keyup', filterStudents);
    }

    // --- 4. CARGA INICIAL ---
    const init = async () => {
        if (document.getElementById('studentsTableBody')) {
            // Nota: Se elimina la dependencia de window.checkDatabaseStatus 
            // ya que la API es la que maneja la BD.
            await loadInitialDataForMatriculas();
        }
    };

    // Esto asume que el archivo principal maneja la inicialización si el frontend usaba SQLite local antes.
    // Para la versión con API, solo inicializamos.
    init();

    // Recargar al entrar a la pestaña
    const menuItems = document.querySelectorAll('.menu-item[data-tab="matriculas"]');
    menuItems.forEach(item => {
        item.addEventListener('click', () => setTimeout(async () => await loadInitialDataForMatriculas(), 100));
    });
});

// Función Maestra de Carga
async function loadInitialDataForMatriculas() {
    await loadStudents();
    await loadFilters();
    await loadGradesForEnrollment(); // Pre-cargar lista de grados para el modal
    await loadSchoolYearsForEnrollment(); // Pre-cargar años escolares
}

// ===========================================
// FUNCIONES DE LECTURA (TABLA PRINCIPAL)
// ===========================================

let allStudentsData = [];

async function loadStudents() {
    try {
        // CORRECCIÓN CLAVE: Usar fetchData en el nuevo endpoint dedicado
        // El endpoint /api/estudiantes-con-matricula contiene la consulta SQL compleja.
        allStudentsData = await fetchData('estudiantes-con-matricula');
        filterStudents();
    } catch (error) {
        // El error ahora será más descriptivo gracias a la corrección en api.js
        console.error("Error al cargar estudiantes:", error);
        window.showMessage(`No se pudo cargar la lista de estudiantes. Error: ${error.message}`, 'error');
    }
}

function renderStudentsTable(students) {
    // ... (Esta función se mantiene igual)
    const tableBody = document.getElementById('studentsTableBody');
    if (!tableBody) return;

    if (!students || students.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No se encontraron estudiantes.</td></tr>';
        return;
    }

    tableBody.innerHTML = students.map(student => {
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();
        const status = student.estado || 'Sin Matrícula';
        const statusClass = student.estado === 'Activa' ? 'status-active' : 'status-inactive';

        return `
            <tr>
                <td>${student.id}</td>
                <td>${fullName}</td>
                <td>${student.numero_documento || '-'}</td>
                <td>${student.grado || '-'}</td>
                <td>${student.salon || '-'}</td>
                <td><span class="status-badge ${statusClass}">${status}</span></td>
                <td>
                    <button class="btn-action btn-view" data-id="${student.id}" title="Ver Detalles"><i class="fas fa-eye"></i></button>
                    <button class="btn-action btn-edit" data-id="${student.id}" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-delete" data-id="${student.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                </td>
            </tr>`;
    }).join('');
}

function filterStudents() {
    // ... (Esta función se mantiene igual)
    const searchInput = document.getElementById('studentSearch');
    const gradeFilter = document.getElementById('gradeFilter');
    const statusFilter = document.getElementById('statusFilter');

    if (!searchInput) return;

    const searchTerm = searchInput.value.toLowerCase();
    const gradeId = gradeFilter ? gradeFilter.value : '';
    const status = statusFilter ? statusFilter.value : '';

    const filteredData = allStudentsData.filter(student => {
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.toLowerCase();
        const doc = student.numero_documento ? student.numero_documento.toString() : '';

        const matchesSearch = fullName.includes(searchTerm) || doc.includes(searchTerm);
        const matchesGrade = !gradeId || student.id_grado == gradeId;
        const matchesStatus = !status || (status === 'SinMatricula' ? !student.estado : student.estado === status);

        return matchesSearch && matchesGrade && matchesStatus;
    });

    renderStudentsTable(filteredData);
}

// ===========================================
// FUNCIONES CRUD (CREAR / EDITAR)
// ===========================================

// --- ABRIR MODAL ---
async function openStudentModal(studentId = null) {
    const modal = document.getElementById('studentModal');
    const form = document.getElementById('studentForm');

    if (!modal || !form) return;

    // Resetear formulario
    form.reset();
    document.getElementById('studentId').value = '';

    // Reiniciar select de salones (Usando el ID correcto)
    const classroomSelect = document.getElementById('studentClassroom');
    if (classroomSelect) classroomSelect.innerHTML = '<option value="">Seleccionar Grado primero</option>';

    const title = document.getElementById('studentModalTitle');
    if (title) title.textContent = studentId ? 'Editar Matrícula' : 'Nueva Matrícula';

    if (studentId) {
        // MODO EDICIÓN: Cargar datos
        document.getElementById('studentId').value = studentId;
        form.setAttribute('data-student-id', studentId);

        try {
            // CORRECCIÓN: Usar el endpoint dedicado para obtener todos los detalles
            const data = await fetchData(`estudiante/${studentId}`);
            const student = data.student;
            const guardian = data.guardian;
            const enrollment = data.enrollment;

            // 1. Cargar Estudiante (USANDO IDS CORREGIDOS DE HTML)
            if (student) {
                setVal('studentFirstName', student.primer_nombre);
                setVal('studentSecondName', student.segundo_nombre);
                setVal('studentFirstLastName', student.primer_apellido);
                setVal('studentSecondLastName', student.segundo_apellido);
                setVal('studentDocType', student.tipo_documento);
                setVal('studentDocNumber', student.numero_documento);
                setVal('studentBirthDate', student.fecha_nacimiento);
                setVal('studentGender', student.genero);
                // CAMPOS DE UNIFORME
                setVal('studentUniformSize', student.talla_uniforme);
                setVal('studentShoeSize', student.calzado);
                setVal('studentPhone', student.telefono);
                setVal('studentAddress', student.direccion_residencia);
            }

            // 2. Cargar Acudiente (USANDO IDS CORREGIDOS DE HTML)
            if (guardian) {
                setVal('acudienteName', guardian.nombre);
                setVal('acudienteRelationship', guardian.parentesco);
                setVal('acudienteDocType', guardian.tipo_documento);
                setVal('acudienteDocNumber', guardian.numero_documento);
                setVal('acudientePhone', guardian.telefono);
                setVal('acudienteAddress', guardian.direccion_residencia);
            }

            // 3. Cargar Matrícula (USANDO IDS CORREGIDOS DE HTML)
            if (enrollment) {
                setVal('enrollmentYear', enrollment.id_ano_escolar);
                setVal('studentStatus', enrollment.estado);

                if (enrollment.id_grado) {
                    setVal('studentGrade', enrollment.id_grado);
                    // Cargar salones del grado y luego seleccionar el salón correcto
                    await loadClassroomsForEnrollment(enrollment.id_grado, () => {
                        setVal('studentClassroom', enrollment.id_salon);
                    });
                }
            }
        } catch (e) {
            console.error("Error cargando datos del estudiante:", e);
            window.showMessage('Error al cargar datos: ' + e.message, 'error');
        }
    } else {
        // MODO CREAR
        form.removeAttribute('data-student-id');
    }

    modal.classList.add('active');
}

// Helper para asignar valor de forma segura
function setVal(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value || '';
}

function closeStudentModal() {
    document.getElementById('studentModal')?.classList.remove('active');
}

// --- GUARDAR DATOS ---
async function saveStudent() {
    // 1. Obtener valores USANDO IDS CORREGIDOS DE HTML
    const studentId = document.getElementById('studentId').value || document.getElementById('studentForm').getAttribute('data-student-id');

    // Datos del Estudiante
    const studentData = {
        firstName: document.getElementById('studentFirstName').value.trim(),
        secondName: document.getElementById('studentSecondName').value.trim(),
        firstLastName: document.getElementById('studentFirstLastName').value.trim(),
        secondLastName: document.getElementById('studentSecondLastName').value.trim(),
        docType: document.getElementById('studentDocType').value,
        docNumber: document.getElementById('studentDocNumber').value.trim(),
        birthDate: document.getElementById('studentBirthDate').value,
        gender: document.getElementById('studentGender').value,
        uniformSize: document.getElementById('studentUniformSize')?.value || '',
        shoeSize: document.getElementById('studentShoeSize')?.value || '',
        sPhone: document.getElementById('studentPhone').value,
        sAddress: document.getElementById('studentAddress').value
    };

    // Datos del Acudiente
    const guardianData = {
        name: document.getElementById('acudienteName').value,
        rel: document.getElementById('acudienteRelationship').value,
        docType: document.getElementById('acudienteDocType').value,
        docNum: document.getElementById('acudienteDocNumber').value,
        phone: document.getElementById('acudientePhone').value,
        address: document.getElementById('acudienteAddress')?.value || ''
    };

    // Datos de la Matrícula
    const enrollmentData = {
        yearId: document.getElementById('enrollmentYear').value,
        status: document.getElementById('studentStatus').value,
        gradeId: document.getElementById('studentGrade').value,
        classroomId: document.getElementById('studentClassroom').value
    };

    // 2. Validaciones básicas
    if (!studentData.firstName || !studentData.firstLastName || !studentData.docNumber || !studentData.birthDate || !guardianData.name || !enrollmentData.gradeId) {
        window.showMessage('Por favor complete los campos obligatorios (*)', 'error');
        return;
    }

    try {
        const body = {
            studentId,
            studentData,
            guardianData,
            enrollmentData
        };

        // CORRECCIÓN: Usar executeApi para la operación de guardado
        const method = studentId ? 'PUT' : 'POST';
        const result = await executeApi('matriculas', method, body);

        window.showMessage(result.message, 'success');

        closeStudentModal();
        await loadStudents(); // Recargar la tabla
    } catch (e) {
        console.error(e);
        // El error ya viene formateado desde executeApi (con el mensaje del servidor)
        window.showMessage('Error al guardar: ' + e.message, 'error');
    }
}

async function deleteStudent(id) {
    if (confirm('¿Eliminar estudiante? (Se marcará como inactivo)')) {
        try {
            // CORRECCIÓN: Usar executeApi para la operación de eliminación
            await executeApi(`matriculas/${id}`, 'DELETE');
            window.showMessage('Estudiante marcado como retirado', 'success');
            await loadStudents();
        } catch (e) {
            console.error(e);
            window.showMessage('Error al eliminar: ' + e.message, 'error');
        }
    }
}

// ===========================================
// FUNCIONES DE APOYO (SELECTS DINÁMICOS)
// ===========================================

async function loadGradesForEnrollment() {
    const sel = document.getElementById('studentGrade');
    if (!sel) return;

    sel.innerHTML = '<option value="">Seleccionar Grado</option>';

    try {
        // CORRECCIÓN: Usar fetchData
        const data = await fetchData('grados');
        data.forEach(d => sel.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
    } catch (e) {
        console.error("Error cargando grados:", e);
    }
}

async function loadClassroomsForEnrollment(gradeId, callback = null) {
    const sel = document.getElementById('studentClassroom');
    if (!sel) return;

    sel.innerHTML = '<option value="">Seleccionar Salón</option>';

    if (!gradeId) {
        sel.disabled = true;
        sel.innerHTML = '<option value="">Seleccionar Grado primero</option>';
        return;
    }

    sel.disabled = false;

    try {
        // CORRECCIÓN: Usar fetchData y pasar el id_grado como parámetro de consulta
        const data = await fetchData('salones', { id_grado: gradeId });

        if (data.length === 0) {
            sel.innerHTML = '<option value="">(Sin Salones Vinculados)</option>';
            // Fallback: Si no hay salones vinculados a grados, la API debería haber devuelto todos.
            // Si la respuesta sigue siendo 0, no se agregan opciones.
            // La API en server.js ya implementa el fallback para simplificar el frontend.
        } else {
            data.forEach(d => sel.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
        }

        if (callback) callback();
    } catch (e) { console.error("Error cargando salones:", e); }
}

async function loadSchoolYearsForEnrollment() {
    const sel = document.getElementById('enrollmentYear');
    if (!sel || sel.options.length > 1) return;
    try {
        // CORRECCIÓN: Usar fetchData
        const data = await fetchData('anos-escolares');
        data.forEach(d => sel.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
    } catch (e) {
        console.error("Error cargando años escolares:", e);
    }
}

async function loadFilters() {
    const sel = document.getElementById('gradeFilter');
    if (!sel || sel.options.length > 1) return;
    try {
        // CORRECCIÓN: Usar fetchData
        const data = await fetchData('grados');
        data.forEach(d => sel.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
    } catch (e) {
        console.error("Error cargando filtros de grados:", e);
    }
}

// ===========================================
// FUNCIONES DE VISTA DETALLADA
// ===========================================

async function openStudentViewModal(studentId) {
    const modal = document.getElementById('studentViewModal');
    const modalBody = document.getElementById('studentViewModalBody');
    const modalTitle = document.getElementById('studentViewModalTitle');

    if (!modal || !modalBody || !modalTitle) return;

    try {
        // 1. Obtener Datos (Usando el endpoint dedicado)
        const data = await fetchData(`estudiante/${studentId}`);
        const student = data.student;
        const enrollment = data.enrollment;
        const guardian = data.guardian;

        if (!student) return;

        // 2. Construir HTML
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();
        modalTitle.textContent = `Detalles: ${fullName}`;

        let html = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div>
                    <h4>Datos Personales</h4>
                    <p><strong>Doc:</strong> ${student.tipo_documento} ${student.numero_documento}</p>
                    <p><strong>Nacimiento:</strong> ${student.fecha_nacimiento || 'N/A'} (${student.genero || '-'})</p>
                    <p><strong>Contacto:</strong> ${student.telefono || 'N/A'}</p>
                    <p><strong>Dirección:</strong> ${student.direccion_residencia || 'N/A'}</p>
                </div>
                <div>
                    <h4>Información Uniforme</h4>
                    <p><strong>Talla Uniforme:</strong> ${student.talla_uniforme || '-'}</p>
                    <p><strong>Talla Calzado:</strong> ${student.calzado || '-'}</p>
                </div>
            </div>
            <hr>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div>
                    <h4>Datos Escolares</h4>
                    <p><strong>Estado:</strong> ${enrollment ? enrollment.estado : 'Sin Matrícula'}</p>
                    <p><strong>Año:</strong> ${enrollment?.ano_nombre || '-'}</p>
                    <p><strong>Grado:</strong> ${enrollment?.grado || '-'}</p>
                    <p><strong>Salón:</strong> ${enrollment?.salon || '-'}</p>
                </div>
                <div>
                    <h4>Acudiente</h4>
                    ${guardian ?
                `<p><strong>Nombre:</strong> ${guardian.nombre}</p>
                         <p><strong>Parentesco:</strong> ${guardian.parentesco}</p>
                         <p><strong>Teléfono:</strong> ${guardian.telefono || 'N/A'}</p>
                         <p><strong>Dirección:</strong> ${guardian.direccion_residencia || 'N/A'}</p>` :
                '<p>No registrado</p>'
            }
                </div>
            </div>
        `;

        modalBody.innerHTML = html;
        modal.classList.add('active');
    } catch (e) {
        console.error("Error cargando detalles del estudiante:", e);
        window.showMessage('Error al cargar detalles: ' + e.message, 'error');
    }
}

function closeStudentViewModal() {
    document.getElementById('studentViewModal')?.classList.remove('active');
}