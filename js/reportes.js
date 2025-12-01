// SGE V2.0/js/reportes.js
// Lógica de inicialización, manejo de modales, y utilidades de archivos.

// Defensiva: si `showMessage` no está cargada (por orden de scripts o cache), proveer un shim mínimo
if (typeof window !== 'undefined' && typeof showMessage !== 'function') {
    window.showMessage = function (message, type) {
        try {
            if (type === 'error') console.error('[showMessage shim]', message);
            else if (type === 'warning') console.warn('[showMessage shim]', message);
            else console.log('[showMessage shim]', message);
            alert(message);
        } catch (e) {
            // silenciar si alert no está disponible
        }
    };
}

document.addEventListener('DOMContentLoaded', function () {
    // Verificar si estamos en la pestaña de reportes
    const reportesTab = document.getElementById('reportes-tab');
    if (!reportesTab) return;

    // Event Listeners para botones de generación de reportes
    setupReportButtons();

    // Event Listeners para modales
    setupReportModals();
});

// Función para configurar los botones de generación de reportes
function setupReportButtons() {
    // Botón para generar reporte de calificaciones por salón
    const classroomReportBtn = document.getElementById('classroomReportBtn');
    if (classroomReportBtn) {
        // Al hacer clic, se abre el modal, que a su vez llama a las funciones de carga de datos
        classroomReportBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openReportModal('classroom');
        });
    }

    // Botón para generar reporte individual de calificaciones
    const studentReportBtn = document.getElementById('studentReportBtn');
    if (studentReportBtn) {
        studentReportBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openReportModal('student');
        });
    }

    // Botón para generar reporte estadístico
    const statisticsReportBtn = document.getElementById('statisticsReportBtn');
    if (statisticsReportBtn) {
        statisticsReportBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openReportModal('statistics');
        });
    }
}

// Función para configurar los listeners de los modales de reporte (Guardar/Cerrar)
function setupReportModals() {
    // Botones del modal de reportes (asumo que se cargan dinámicamente o están en el DOM)
    document.addEventListener('click', function (e) {
        const target = e.target;
        if (target.id === 'reportModalClose' || target.id === 'reportModalCancel') {
            e.preventDefault();
            closeReportModal();
        }
        // El listener para generar el reporte debe estar en el módulo reportes_ui.js o reportes_logic.js
    });
}

// Función para abrir el modal de reporte basado en el tipo
function openReportModal(reportType) {
    const reportModal = document.getElementById('reportModal');
    const reportForm = document.getElementById('reportForm');
    const reportModalTitle = document.getElementById('reportModalTitle');

    if (!reportModal || !reportForm || !reportModalTitle) return;

    // Resetear visibilidad de opciones
    document.getElementById('classroomReportOptions').style.display = 'none';
    document.getElementById('studentReportOptions').style.display = 'none';
    document.getElementById('statisticsReportOptions').style.display = 'none';

    // 🚨 IMPLEMENTACIÓN CLAVE: Obtener el ID de Sede del usuario
    const idSede = window.currentUser?.id_sede_administra;
    const rol = window.currentUser?.rol;

    // Resetear campos antes de cargar opciones
    reportForm.reset();

    // Lógica de filtrado y carga de datos
    switch (reportType) {
        case 'classroom':
            reportModalTitle.textContent = 'Generar Boletines por Salón';
            document.getElementById('classroomReportOptions').style.display = 'block';

            // Las funciones de carga de datos ahora deben aceptar el ID de Sede para filtrar
            if (typeof window.loadClassroomsForReport === 'function') {
                window.loadClassroomsForReport(idSede); // 🎯 Pasar ID de Sede para filtrar salones
                window.loadPeriodsForReport();     // Los períodos suelen no depender de la sede
            }
            break;

        case 'student':
            reportModalTitle.textContent = 'Generar Reporte de Calificaciones Individual';
            document.getElementById('studentReportOptions').style.display = 'block';

            if (typeof window.loadStudentsForReport === 'function') {
                window.loadStudentsForReport(idSede); // 🎯 Pasar ID de Sede para filtrar estudiantes
            }
            break;

        case 'statistics':
            reportModalTitle.textContent = 'Generar Reporte Estadístico';
            document.getElementById('statisticsReportOptions').style.display = 'block';

            // Si el reporte estadístico necesita filtros, pásale el ID de Sede aquí también
            break;
    }

    // Guardar el tipo de reporte en un atributo del formulario
    reportForm.setAttribute('data-report-type', reportType);

    // Guardar la ID de sede en el formulario si existe (útil para la lógica de generación)
    reportForm.setAttribute('data-sede-id', idSede || '');

    // Mostrar modal
    reportModal.classList.add('active');
}

// Función para cerrar el modal de reporte
function closeReportModal() {
    const reportModal = document.getElementById('reportModal');
    if (!reportModal) return;
    reportModal.classList.remove('active');
}
window.closeReportModal = closeReportModal; // Se expone globalmente