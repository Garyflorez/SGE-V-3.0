// SGE V2.0/js/reportes-modules/reportes_pdf.js
// Funciones de generación de PDF (depende de jsPDF).

// Función para generar un PDF de reporte de salón
function generateClassroomPDF(classroom, period, studentsData, images = {}) {
    // Crear un nuevo documento PDF (comprobación defensiva de la librería jsPDF)
    const jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null;
    if (!jsPDF) {
        showMessage('La librería jsPDF no está disponible. Comprueba la conexión o que el script esté incluido.', 'error');
        throw new Error('jsPDF not available');
    }
    const doc = new jsPDF();

    // Dibujar logos si fueron proporcionados y calcular offset para el header
    let headerOffset = 0;
    try {
        if (images.logo) {
            const logoType = images.logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
            doc.addImage(images.logo, logoType, 14, 8, 30, 30);
            headerOffset = 18;
        }
        if (images.emblem) {
            const emblemType = images.emblem.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
            doc.addImage(images.emblem, emblemType, 170, 8, 25, 25);
            headerOffset = Math.max(headerOffset, 18);
        }
    } catch (e) {
        console.warn('No se pudieron dibujar las imágenes en el PDF:', e);
    }

    // Título del reporte
    const titleY = 20 + headerOffset;
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('REPORTE DE CALIFICACIONES POR SALÓN', 105, titleY, { align: 'center' });

    // Información de la institución
    const infoStartY = 35 + headerOffset;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Institución: ${classroom.institucion}`, 20, infoStartY);
    doc.text(`Sede: ${classroom.sede}`, 20, infoStartY + 7);
    doc.text(`Grado: ${classroom.grado}`, 20, infoStartY + 14);
    doc.text(`Salón: ${classroom.salon}`, 20, infoStartY + 21);

    // Información del período
    doc.text(`Año Escolar: ${period.año_escolar}`, 120, infoStartY);
    doc.text(`Período: ${period.nombre}`, 120, infoStartY + 7);

    // Fecha de generación
    const today = new Date();
    const formattedDate = today.toLocaleDateString('es-ES');
    doc.text(`Fecha de generación: ${formattedDate}`, 120, infoStartY + 14);

    // Tabla de calificaciones
    let yPosition = 70 + headerOffset;

    // Encabezados de la tabla
    doc.setFont('helvetica', 'bold');
    doc.text('Estudiante', 20, yPosition);
    doc.text('Materia', 80, yPosition);
    doc.text('Nota', 140, yPosition);
    doc.text('Descripción', 160, yPosition);

    yPosition += 7;

    // Línea separadora
    doc.line(20, yPosition, 190, yPosition);
    yPosition += 5;

    // Datos de los estudiantes
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    Object.values(studentsData).forEach(student => {
        // Nombre del estudiante
        doc.text(student.fullName, 20, yPosition);
        yPosition += 5;

        // Calificaciones del estudiante
        student.grades.forEach(grade => {
            doc.text(grade.subject, 25, yPosition);
            doc.text(grade.grade.toString(), 140, yPosition);
            doc.text(grade.description || '', 160, yPosition);
            yPosition += 5;
        });

        yPosition += 3; // Espacio entre estudiantes

        // Verificar si necesitamos una nueva página
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
    });

    return doc;
}
window.generateClassroomPDF = generateClassroomPDF; // Expuesto para reportes_logic.js

// Función para generar un PDF de reporte de estudiante
function generateStudentPDF(student, fullName, gradesData, images = {}) {
    const jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null;
    if (!jsPDF) {
        showMessage('La librería jsPDF no está disponible. Comprueba la conexión o que el script esté incluido.', 'error');
        throw new Error('jsPDF not available');
    }
    const doc = new jsPDF();

    let headerOffset = 0;
    try {
        if (images.logo) {
            const logoType = images.logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
            doc.addImage(images.logo, logoType, 14, 8, 30, 30);
            headerOffset = 18;
        }
        if (images.emblem) {
            const emblemType = images.emblem.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
            doc.addImage(images.emblem, emblemType, 170, 8, 25, 25);
            headerOffset = Math.max(headerOffset, 18);
        }
    } catch (e) {
        console.warn('No se pudieron dibujar las imágenes en el PDF:', e);
    }

    // Título del reporte
    const titleY = 20 + headerOffset;
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('REPORTE DE CALIFICACIONES INDIVIDUAL', 105, titleY, { align: 'center' });

    // APLICACIÓN DEL headerOffset AL BLOQUE DE INFORMACIÓN
    const infoStartY = 35 + headerOffset; // <-- Nuevo cálculo de inicio

    // Información del estudiante
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Nombre: ${fullName}`, 20, infoStartY); // Y ajustada
    doc.text(`Identificación: ${student.tipo_identificacion} ${student.numero_identificacion}`, 20, infoStartY + 7); // Y ajustada
    // Asume que formatDate está disponible globalmente, posiblemente desde js/utils.js
    doc.text(`Fecha de Nacimiento: ${window.formatDate ? window.formatDate(student.fecha_nacimiento) : student.fecha_nacimiento}`, 20, infoStartY + 14); // Y ajustada

    // Información académica
    doc.text(`Institución: ${student.institucion}`, 120, infoStartY); // Y ajustada
    doc.text(`Sede: ${student.sede}`, 120, infoStartY + 7); // Y ajustada
    doc.text(`Grado: ${student.grado}`, 120, infoStartY + 14); // Y ajustada
    doc.text(`Salón: ${student.salon}`, 120, infoStartY + 21); // Y ajustada
    doc.text(`Año Escolar: ${student.año_escolar}`, 120, infoStartY + 28); // Y ajustada

    // Fecha de generación
    const today = new Date();
    const formattedDate = today.toLocaleDateString('es-ES');
    doc.text(`Fecha de generación: ${formattedDate}`, 20, infoStartY + 28); // Y ajustada

    // Calificaciones por período
    let yPosition = 75 + headerOffset; // Y ajustada para el inicio de la tabla

    Object.entries(gradesData).forEach(([periodName, grades]) => {
        // Nombre del período
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text(`Período: ${periodName}`, 20, yPosition);
        yPosition += 10;

        // Encabezados de la tabla
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text('Materia', 20, yPosition);
        doc.text('Nota', 120, yPosition);
        doc.text('Descripción', 140, yPosition);
        doc.text('Fecha', 170, yPosition);

        yPosition += 7;

        // Línea separadora
        doc.line(20, yPosition, 190, yPosition);
        yPosition += 5;

        // Calificaciones del período
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);

        grades.forEach(grade => {
            doc.text(grade.subject, 20, yPosition);
            doc.text(grade.grade.toString(), 120, yPosition);
            doc.text(grade.description || '', 140, yPosition);
            // Asume que formatDate está disponible globalmente, posiblemente desde js/utils.js
            doc.text(window.formatDate ? window.formatDate(grade.date) : grade.date, 170, yPosition);
            yPosition += 5;
        });

        yPosition += 5; // Espacio entre períodos

        // Verificar si necesitamos una nueva página
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
    });

    return doc;
}
window.generateStudentPDF = generateStudentPDF; // Expuesto para reportes_logic.js

// Función para generar un PDF de reporte estadístico
function generateStatisticsPDF(reportType, statisticsData) {
    const jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null;
    if (!jsPDF) {
        showMessage('La librería jsPDF no está disponible. Comprueba la conexión o que el script esté incluido.', 'error');
        throw new Error('jsPDF not available');
    }
    const doc = new jsPDF();

    // Título del reporte
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');

    let title = '';
    switch (reportType) {
        case 'general':
            title = 'REPORTE ESTADÍSTICO GENERAL';
            break;
        case 'byGrade':
            title = 'REPORTE ESTADÍSTICO POR GRADO';
            break;
        case 'bySubject':
            title = 'REPORTE ESTADÍSTICO POR MATERIA';
            break;
    }

    doc.text(title, 105, 20, { align: 'center' });

    // Fecha de generación
    const today = new Date();
    const formattedDate = today.toLocaleDateString('es-ES');
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Fecha de generación: ${formattedDate}`, 20, 30);

    let yPosition = 45;

    switch (reportType) {
        case 'general':
            // Estadísticas generales
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.text('Estadísticas Generales', 20, yPosition);
            yPosition += 10;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(12);
            doc.text(`Total de Estudiantes: ${statisticsData.totalStudents}`, 20, yPosition);
            yPosition += 7;
            doc.text(`Total de Docentes: ${statisticsData.totalTeachers}`, 20, yPosition);
            yPosition += 7;
            doc.text(`Total de Salones: ${statisticsData.totalClassrooms}`, 20, yPosition);
            yPosition += 7;
            doc.text(`Promedio General de Calificaciones: ${statisticsData.averageGrade}`, 20, yPosition);
            yPosition += 15;

            // Distribución de calificaciones
            doc.setFont('helvetica', 'bold');
            doc.text('Distribución de Calificaciones', 20, yPosition);
            yPosition += 10;

            doc.setFont('helvetica', 'normal');
            statisticsData.gradeDistribution.forEach(dist => {
                doc.text(`${dist.range}: ${dist.count} estudiantes`, 20, yPosition);
                yPosition += 7;
            });
            break;

        case 'byGrade':
            // Estadísticas por grado
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.text('Estadísticas por Grado', 20, yPosition);
            yPosition += 10;

            // Encabezados de la tabla
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text('Grado', 20, yPosition);
            doc.text('Estudiantes', 70, yPosition);
            doc.text('Promedio', 110, yPosition);
            doc.text('Mínima', 140, yPosition);
            doc.text('Máxima', 170, yPosition);

            yPosition += 7;

            // Línea separadora
            doc.line(20, yPosition, 190, yPosition);
            yPosition += 5;

            // Datos de los grados
            doc.setFont('helvetica', 'normal');
            statisticsData.forEach(grade => {
                doc.text(grade.grado, 20, yPosition);
                doc.text(grade.estudiantes.toString(), 70, yPosition);
                doc.text(grade.promedio ? grade.promedio.toFixed(2) : 'N/A', 110, yPosition);
                doc.text(grade.minima ? grade.minima.toString() : 'N/A', 140, yPosition);
                doc.text(grade.maxima ? grade.maxima.toString() : 'N/A', 170, yPosition);
                yPosition += 7;
            });
            break;

        case 'bySubject':
            // Estadísticas por materia
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.text('Estadísticas por Materia', 20, yPosition);
            yPosition += 10;

            // Encabezados de la tabla
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text('Materia', 20, yPosition);
            doc.text('Estudiantes', 70, yPosition);
            doc.text('Promedio', 110, yPosition);
            doc.text('Mínima', 140, yPosition);
            doc.text('Máxima', 170, yPosition);

            yPosition += 7;

            // Línea separadora
            doc.line(20, yPosition, 190, yPosition);
            yPosition += 5;

            // Datos de las materias
            doc.setFont('helvetica', 'normal');
            statisticsData.forEach(subject => {
                doc.text(subject.materia, 20, yPosition);
                doc.text(subject.estudiantes.toString(), 70, yPosition);
                doc.text(subject.promedio ? subject.promedio.toFixed(2) : 'N/A', 110, yPosition);
                doc.text(subject.minima ? subject.minima.toString() : 'N/A', 140, yPosition);
                doc.text(subject.maxima ? subject.maxima.toString() : 'N/A', 170, yPosition);
                yPosition += 7;
            });
            break;
    }

    // Retorna el documento para que la lógica lo guarde o lo previsualice.
    return doc;
}
window.generateStatisticsPDF = generateStatisticsPDF; // Expuesto para reportes_logic.js