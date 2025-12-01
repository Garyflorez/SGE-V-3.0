// SGE V2.0/js/reportes-modules/reportes_logic.js
// Lógica principal de reportes: generación, estadísticas y llamada a PDF.

// Función para generar un reporte
function generateReport() {
    const reportForm = document.getElementById('reportForm');

    if (!reportForm) return;

    // Obtener el tipo de reporte
    const reportType = reportForm.getAttribute('data-report-type');

    if (!reportType) {
        showMessage('Tipo de reporte no especificado', 'error');
        return;
    }

    // Validar formulario (llama a la función en reportes_ui_data.js)
    if (!window.validateReportForm(reportType)) {
        return;
    }

    // Generar reporte según el tipo
    switch (reportType) {
        case 'classroom':
            generateClassroomReport();
            break;

        case 'student':
            generateStudentReport();
            break;

        case 'statistics':
            generateStatisticsReport();
            break;
    }
}
window.generateReport = generateReport; // Expuesto para reportes.js

// Función para mostrar vista previa del reporte (abre nueva pestaña con el PDF)
async function previewReport() {
    const reportForm = document.getElementById('reportForm');
    if (!reportForm) return showMessage('Formulario de reporte no encontrado', 'error');

    const reportType = reportForm.getAttribute('data-report-type');
    if (!reportType) return showMessage('Tipo de reporte no especificado', 'error');

    try {
        // Usa la función helper de reportes.js
        const images = await window.getReportImages();

        switch (reportType) {
            case 'classroom':
                await previewClassroomReport(images);
                break;
            case 'student':
                await previewStudentReport(images);
                break;
            case 'statistics':
                showMessage('Vista previa no disponible para reportes estadísticos.', 'info');
                break;
        }
    } catch (err) {
        console.error('Error en previewReport:', err);
        showMessage('Error generando vista previa.', 'error');
    }
}
window.previewReport = previewReport; // Expuesto para reportes.js

// Vistas previas específicas
async function previewClassroomReport(inputImages) {
    const reportClassroom = document.getElementById('reportClassroom').value;
    const reportPeriod = document.getElementById('reportPeriod').value;

    if (!reportClassroom || !reportPeriod) return showMessage('Selecciona salón y período para la vista previa', 'error');

    // Consulta con logos (MODIFICADA en la sesión anterior)
    const classrooms = executeQuery(`
        SELECT c.nombre as salon, g.nombre as grado, s.nombre as sede, i.nombre as institucion,
               i.logo_colegio, i.logo_colombia
        FROM salones c
        JOIN grados g ON c.id_grado = g.id
        JOIN sedes s ON c.id_sede = s.id
        JOIN instituciones i ON s.id_institucion = i.id
        WHERE c.id = ?
    `, [reportClassroom]);
    if (classrooms.length === 0) return showMessage('Salón no encontrado', 'error');
    const classroom = classrooms[0];

    const periods = executeQuery(`
        SELECT p.nombre, y.nombre as año_escolar
        FROM periodos_academicos p
        JOIN años_escolares y ON p.id_año_escolar = y.id
        WHERE p.id = ?
    `, [reportPeriod]);
    if (periods.length === 0) return showMessage('Período no encontrado', 'error');
    const period = periods[0];

    const students = executeQuery(`
        SELECT e.id, e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
               m.nombre as materia, c.nota, c.descripcion, c.fecha_registro
        FROM estudiantes e
        JOIN matriculas mat ON e.id = mat.id_estudiante
        JOIN calificaciones c ON e.id = c.id_estudiante
        JOIN materias m ON c.id_materia = m.id
        WHERE mat.id_salon = ? AND c.id_periodo = ? AND mat.estado = 'Activa'
        ORDER BY e.primer_apellido, e.primer_nombre, m.nombre
    `, [reportClassroom, reportPeriod]);

    if (students.length === 0) return showMessage('No se encontraron calificaciones para vista previa', 'warning');

    const studentsData = {};
    students.forEach(student => {
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();
        if (!studentsData[student.id]) {
            studentsData[student.id] = { fullName: fullName, grades: [] };
        }
        studentsData[student.id].grades.push({ subject: student.materia, grade: student.nota, description: student.descripcion, date: student.fecha_registro });
    });

    // Lógica de imágenes (MODIFICADA en la sesión anterior)
    const images = {
        logo: inputImages.logo || classroom.logo_colegio,
        emblem: inputImages.emblem || classroom.logo_colombia
    };

    // Llama a la función global de reportes_pdf.js
    const doc = window.generateClassroomPDF(classroom, period, studentsData, images);
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
}

async function previewStudentReport(inputImages) {
    const reportStudent = document.getElementById('reportStudent').value;
    if (!reportStudent) return showMessage('Selecciona un estudiante para la vista previa', 'error');

    // Consulta con logos (MODIFICADA en la sesión anterior)
    const students = executeQuery(`
        SELECT e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
               e.numero_identificacion, e.tipo_identificacion, e.fecha_nacimiento,
               g.nombre as grado, c.nombre as salon, s.nombre as sede, i.nombre as institucion,
               i.logo_colegio, i.logo_colombia,
               mat.año_escolar
        FROM estudiantes e
        JOIN matriculas mat ON e.id = mat.id_estudiante
        JOIN salones c ON mat.id_salon = c.id
        JOIN grados g ON c.id_grado = g.id
        JOIN sedes s ON c.id_sede = s.id
        JOIN instituciones i ON s.id_institucion = i.id
        WHERE e.id = ? AND mat.estado = 'Activa'
    `, [reportStudent]);

    if (students.length === 0) return showMessage('Estudiante no encontrado', 'error');
    const student = students[0];
    const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();

    const grades = executeQuery(`
        SELECT m.nombre as materia, p.nombre as periodo, c.nota, c.descripcion, c.fecha_registro
        FROM calificaciones c
        JOIN materias m ON c.id_materia = m.id
        JOIN periodos_academicos p ON c.id_periodo = p.id
        WHERE c.id_estudiante = ?
        ORDER BY p.fecha_inicio, m.nombre
    `, [reportStudent]);

    if (grades.length === 0) return showMessage('No se encontraron calificaciones para vista previa', 'warning');

    const gradesData = {};
    grades.forEach(grade => {
        if (!gradesData[grade.periodo]) gradesData[grade.periodo] = [];
        gradesData[grade.periodo].push({ subject: grade.materia, grade: grade.nota, description: grade.descripcion, date: grade.fecha_registro });
    });

    // Lógica de imágenes (MODIFICADA en la sesión anterior)
    const images = {
        logo: inputImages.logo || student.logo_colegio,
        emblem: inputImages.emblem || student.logo_colombia
    };

    // Llama a la función global de reportes_pdf.js
    const doc = window.generateStudentPDF(student, fullName, gradesData, images);
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
}

// Función para generar un reporte de calificaciones por salón
async function generateClassroomReport() {
    const reportClassroom = document.getElementById('reportClassroom').value;
    const reportPeriod = document.getElementById('reportPeriod').value;

    try {
        // Obtener información del salón
        const classrooms = executeQuery(`
            SELECT c.nombre as salon, g.nombre as grado, s.nombre as sede, i.nombre as institucion,
                   i.logo_colegio, i.logo_colombia
            FROM salones c
            JOIN grados g ON c.id_grado = g.id
            JOIN sedes s ON c.id_sede = s.id
            JOIN instituciones i ON s.id_institucion = i.id
            WHERE c.id = ?
        `, [reportClassroom]);

        if (classrooms.length === 0) {
            showMessage('Salón no encontrado', 'error');
            return;
        }

        const classroom = classrooms[0];

        // Obtener información del período
        const periods = executeQuery(`
            SELECT p.nombre, y.nombre as año_escolar
            FROM periodos_academicos p
            JOIN años_escolares y ON p.id_año_escolar = y.id
            WHERE p.id = ?
        `, [reportPeriod]);

        if (periods.length === 0) {
            showMessage('Período no encontrado', 'error');
            return;
        }

        const period = periods[0];

        // Obtener los estudiantes y sus calificaciones
        const students = executeQuery(`
            SELECT e.id, e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
                   m.nombre as materia, c.nota, c.descripcion, c.fecha_registro
            FROM estudiantes e
            JOIN matriculas mat ON e.id = mat.id_estudiante
            JOIN calificaciones c ON e.id = c.id_estudiante
            JOIN materias m ON c.id_materia = m.id
            WHERE mat.id_salon = ? AND c.id_periodo = ? AND mat.estado = 'Activa'
            ORDER BY e.primer_apellido, e.primer_nombre, m.nombre
        `, [reportClassroom, reportPeriod]);

        if (students.length === 0) {
            showMessage('No se encontraron calificaciones para este salón y período', 'warning');
            return;
        }

        // Agrupar calificaciones por estudiante
        const studentsData = {};
        students.forEach(student => {
            const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();

            if (!studentsData[student.id]) {
                studentsData[student.id] = {
                    fullName: fullName,
                    grades: []
                };
            }

            studentsData[student.id].grades.push({
                subject: student.materia,
                grade: student.nota,
                description: student.descripcion,
                date: student.fecha_registro
            });
        });

        // Obtener imágenes (llama a la función en reportes.js)
        const inputImages = await window.getReportImages();

        // Priorizar la imagen subida, o usar la de la DB
        const images = {
            logo: inputImages.logo || classroom.logo_colegio,
            emblem: inputImages.emblem || classroom.logo_colombia
        };

        // Llama a la función global de reportes_pdf.js
        const doc = window.generateClassroomPDF(classroom, period, studentsData, images);
        const fileName = `Reporte_Salon_${classroom.salon}_${period.nombre.replace(/\s+/g, '_')}.pdf`;
        doc.save(fileName);

        // Cerrar modal
        window.closeReportModal();

        // Mostrar mensaje de éxito
        showMessage('Reporte generado correctamente', 'success');
    } catch (error) {
        console.error('Error al generar reporte de salón:', error);
        showMessage('Error al generar reporte', 'error');
    }
}
window.generateClassroomReport = generateClassroomReport; // Expuesto globalmente

// Función para generar un reporte de calificaciones individual
async function generateStudentReport() {
    const reportStudent = document.getElementById('reportStudent').value;

    try {
        // Obtener información del estudiante
        const students = executeQuery(`
            SELECT e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
                   e.numero_identificacion, e.tipo_identificacion, e.fecha_nacimiento,
                   g.nombre as grado, c.nombre as salon, s.nombre as sede, i.nombre as institucion,
                   i.logo_colegio, i.logo_colombia,
                   mat.año_escolar
            FROM estudiantes e
            JOIN matriculas mat ON e.id = mat.id_estudiante
            JOIN salones c ON mat.id_salon = c.id
            JOIN grados g ON c.id_grado = g.id
            JOIN sedes s ON c.id_sede = s.id
            JOIN instituciones i ON s.id_institucion = i.id
            WHERE e.id = ? AND mat.estado = 'Activa'
        `, [reportStudent]);

        if (students.length === 0) {
            showMessage('Estudiante no encontrado', 'error');
            return;
        }

        const student = students[0];
        const fullName = `${student.primer_nombre} ${student.segundo_nombre || ''} ${student.primer_apellido} ${student.segundo_apellido || ''}`.trim();

        // Obtener las calificaciones del estudiante
        const grades = executeQuery(`
            SELECT m.nombre as materia, p.nombre as periodo, c.nota, c.descripcion, c.fecha_registro
            FROM calificaciones c
            JOIN materias m ON c.id_materia = m.id
            JOIN periodos_academicos p ON c.id_periodo = p.id
            WHERE c.id_estudiante = ?
            ORDER BY p.fecha_inicio, m.nombre
        `, [reportStudent]);

        if (grades.length === 0) {
            showMessage('No se encontraron calificaciones para este estudiante', 'warning');
            return;
        }

        // Agrupar calificaciones por período
        const gradesData = {};
        grades.forEach(grade => {
            if (!gradesData[grade.periodo]) {
                gradesData[grade.periodo] = [];
            }

            gradesData[grade.periodo].push({
                subject: grade.materia,
                grade: grade.nota,
                description: grade.descripcion,
                date: grade.fecha_registro
            });
        });

        // Obtener imágenes (llama a la función en reportes.js)
        const inputImages = await window.getReportImages();

        // Priorizar la imagen subida, o usar la de la DB
        const images = {
            logo: inputImages.logo || student.logo_colegio,
            emblem: inputImages.emblem || student.logo_colombia
        };

        // Llama a la función global de reportes_pdf.js
        const doc = window.generateStudentPDF(student, fullName, gradesData, images);
        const fileName = `Reporte_Estudiante_${fullName.replace(/\s+/g, '_')}.pdf`;
        doc.save(fileName);

        // Cerrar modal
        window.closeReportModal();

        // Mostrar mensaje de éxito
        showMessage('Reporte generado correctamente', 'success');
    } catch (error) {
        console.error('Error al generar reporte de estudiante:', error);
        showMessage('Error al generar reporte', 'error');
    }
}
window.generateStudentReport = generateStudentReport; // Expuesto globalmente

// Función para generar un reporte estadístico
function generateStatisticsReport() {
    const reportStatisticsType = document.getElementById('reportStatisticsType').value;

    try {
        let statisticsData = {};

        switch (reportStatisticsType) {
            case 'general':
                statisticsData = generateGeneralStatistics();
                break;

            case 'byGrade':
                statisticsData = generateGradeStatistics();
                break;

            case 'bySubject':
                statisticsData = generateSubjectStatistics();
                break;
        }

        // Llama a la función global de reportes_pdf.js. El guardado se hace aquí después de generar el doc.
        const doc = window.generateStatisticsPDF(reportStatisticsType, statisticsData);

        // Guardar el PDF (lo movimos aquí de vuelta para centralizar el guardado en la lógica de negocio)
        const title = reportStatisticsType === 'general' ? 'REPORTE_ESTADISTICO_GENERAL' :
            reportStatisticsType === 'byGrade' ? 'REPORTE_ESTADISTICO_POR_GRADO' :
                'REPORTE_ESTADISTICO_POR_MATERIA';
        const fileName = `${title.replace(/\s+/g, '_')}.pdf`;
        doc.save(fileName);

        // Cerrar modal
        window.closeReportModal();

        // Mostrar mensaje de éxito
        showMessage('Reporte generado correctamente', 'success');
    } catch (error) {
        console.error('Error al generar reporte estadístico:', error);
        showMessage('Error al generar reporte', 'error');
    }
}
window.generateStatisticsReport = generateStatisticsReport; // Expuesto globalmente

// Función para generar estadísticas generales
function generateGeneralStatistics() {
    const totalStudents = executeQuery('SELECT COUNT(*) as count FROM estudiantes WHERE activo = 1')[0].count;
    const totalTeachers = executeQuery('SELECT COUNT(*) as count FROM docentes WHERE activo = 1')[0].count;
    const totalClassrooms = executeQuery('SELECT COUNT(*) as count FROM salones WHERE activo = 1')[0].count;
    const averageGrade = executeQuery('SELECT AVG(nota) as avg FROM calificaciones')[0].avg;

    const gradeDistribution = executeQuery(`
        SELECT 
            CASE 
                WHEN nota >= 4.5 THEN 'Excelente (4.5 - 5.0)'
                WHEN nota >= 4.0 THEN 'Bueno (4.0 - 4.4)'
                WHEN nota >= 3.0 THEN 'Suficiente (3.0 - 3.9)'
                ELSE 'Insuficiente (< 3.0)'
            END as range,
            COUNT(*) as count
        FROM calificaciones
        GROUP BY range
        ORDER BY range
    `);

    return {
        totalStudents,
        totalTeachers,
        totalClassrooms,
        averageGrade: averageGrade ? averageGrade.toFixed(2) : 'N/A',
        gradeDistribution
    };
}

// Función para generar estadísticas por grado
function generateGradeStatistics() {
    const gradeStatistics = executeQuery(`
        SELECT 
            g.nombre as grado,
            COUNT(DISTINCT e.id) as estudiantes,
            AVG(c.nota) as promedio,
            MIN(c.nota) as minima,
            MAX(c.nota) as maxima
        FROM grados g
        JOIN salones s ON g.id = s.id_grado
        JOIN matriculas m ON s.id = m.id_salon
        JOIN estudiantes e ON m.id_estudiante = e.id
        JOIN calificaciones c ON e.id = c.id_estudiante
        WHERE g.activo = 1 AND s.activo = 1 AND m.estado = 'Activa'
        GROUP BY g.id, g.nombre
        ORDER BY g.nombre
    `);

    return gradeStatistics;
}

// Función para generar estadísticas por materia
function generateSubjectStatistics() {
    const subjectStatistics = executeQuery(`
        SELECT 
            m.nombre as materia,
            COUNT(DISTINCT c.id_estudiante) as estudiantes,
            AVG(c.nota) as promedio,
            MIN(c.nota) as minima,
            MAX(c.nota) as maxima
        FROM materias m
        JOIN calificaciones c ON m.id = c.id_materia
        WHERE m.activo = 1
        GROUP BY m.id, m.nombre
        ORDER BY m.nombre
    `);

    return subjectStatistics;
}