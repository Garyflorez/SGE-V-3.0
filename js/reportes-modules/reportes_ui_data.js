// SGE V2.0/js/reportes-modules/reportes_ui_data.js
// Funciones para cargar datos en selects (dropdowns) y validación de formulario.

// Función para validar el formulario de reporte
function validateReportForm(reportType) {
    switch (reportType) {
        case 'classroom':
            const reportClassroom = document.getElementById('reportClassroom').value;
            const reportPeriod = document.getElementById('reportPeriod').value;

            if (!reportClassroom || !reportPeriod) {
                showMessage('Por favor selecciona un salón y un período', 'error');
                return false;
            }
            break;

        case 'student':
            const reportStudent = document.getElementById('reportStudent').value;

            if (!reportStudent) {
                showMessage('Por favor selecciona un estudiante', 'error');
                return false;
            }
            break;

        case 'statistics':
            const reportStatisticsType = document.getElementById('reportStatisticsType').value;

            if (!reportStatisticsType) {
                showMessage('Por favor selecciona un tipo de estadística', 'error');
                return false;
            }
            break;
    }

    return true;
}
window.validateReportForm = validateReportForm; // Expuesto para reportes_logic.js

// Función para cargar los salones en el select de reportes
function loadClassroomsForReport() {
    const reportClassroom = document.getElementById('reportClassroom');

    if (!reportClassroom) return;

    // Obtener salones de la base de datos
    // *Asume que executeQuery está disponible globalmente desde database.js*
    const classrooms = executeQuery(`
        SELECT c.id, c.nombre, g.nombre as grado, s.nombre as sede
        FROM salones c
        JOIN grados g ON c.id_grado = g.id
        JOIN sedes s ON c.id_sede = s.id
        WHERE c.activo = 1
        ORDER BY s.nombre, g.nombre, c.nombre
    `);

    // Limpiar select
    reportClassroom.innerHTML = '<option value="">Seleccionar</option>';

    // Llenar select con los datos
    classrooms.forEach(classroom => {
        const option = document.createElement('option');
        option.value = classroom.id;
        option.textContent = `${classroom.nombre} - ${classroom.grado} - ${classroom.sede}`;
        reportClassroom.appendChild(option);
    });
}
window.loadClassroomsForReport = loadClassroomsForReport; // Expuesto para reportes.js

// Función para cargar los períodos en el select de reportes
function loadPeriodsForReport() {
    const reportPeriod = document.getElementById('reportPeriod');

    if (!reportPeriod) return;

    // Obtener períodos de la base de datos
    const periods = executeQuery(`
        SELECT p.id, p.nombre, y.nombre as año_escolar
        FROM periodos_academicos p
        JOIN años_escolares y ON p.id_año_escolar = y.id
        WHERE p.activo = 1
        ORDER BY y.nombre DESC, p.fecha_inicio
    `);

    // Limpiar select
    reportPeriod.innerHTML = '<option value="">Seleccionar</option>';

    // Llenar select con los datos
    periods.forEach(period => {
        const option = document.createElement('option');
        option.value = period.id;
        option.textContent = `${period.nombre} - ${period.año_escolar}`;
        reportPeriod.appendChild(option);
    });
}
window.loadPeriodsForReport = loadPeriodsForReport; // Expuesto para reportes.js

// Función para cargar los estudiantes en el select de reportes
function loadStudentsForReport() {
    const reportStudent = document.getElementById('reportStudent');

    if (!reportStudent) return;

    // Obtener estudiantes de la base de datos
    const students = executeQuery(`
        SELECT e.id, e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
               g.nombre as grado, c.nombre as salon
        FROM estudiantes e
        JOIN matriculas m ON e.id = m.id_estudiante
        JOIN salones c ON m.id_salon = c.id
        JOIN grados g ON c.id_grado = g.id
        WHERE e.activo = 1 AND m.estado = 'Activa'
        ORDER BY e.primer_apellido, e.primer_nombre
    `);

    // Limpiar select
    reportStudent.innerHTML = '<option value="">Seleccionar</option>';

    // Llenar select con los datos
    students.forEach(student => {
        const option = document.createElement('option');
        option.value = student.id;
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();
        option.textContent = `${fullName} - ${student.grado} ${student.salon}`;
        reportStudent.appendChild(option);
    });
}
window.loadStudentsForReport = loadStudentsForReport; // Expuesto para reportes.js