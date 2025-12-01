// js/modal-loader.js
// Carga dinámica de modales desde archivos HTML separados

(function () {
    'use strict';

    // Lista de todos los archivos de modal que deben cargarse
    const modals = [
        'user-modal.html',
        'institution-modal.html',
        'sede-modal.html',
        'teacher-modal.html',
        'teacher-assignment-modal.html',

        // --- INICIO CORRECCIÓN MATRÍCULAS ---
        'student-modal.html',
        'student-view-modal.html',
        // --- FIN CORRECCIÓN MATRÍCULAS ---

        'grade-modal.html',
        'subject-modal.html',
        'grade-subject-modal.html',
        'classroom-modal.html',
        'school-year-modal.html',
        'period-modal.html',
        'assignment-modal.html',

        // --- NUEVO MODAL DE CALIFICACIONES ---
        'calificacion-registration-modal.html'
    ];

    const modalContainer = document.createElement('div');
    modalContainer.id = 'modal-container';

    let loadedCount = 0;
    const totalModals = modals.length;

    function loadModal(modalFile) {
        return fetch(`modals/${modalFile}`)
            .then(response => {
                if (!response.ok) {
                    console.error(`Modal ${modalFile} no encontrado. Asegura que el archivo exista en la carpeta 'modals/'.`);
                    return '';
                }
                return response.text();
            })
            .then(html => {
                if (html) {
                    modalContainer.innerHTML += html;
                }
                loadedCount++;

                // Cuando todos los modales estén cargados, añadirlos al DOM
                if (loadedCount === totalModals) {
                    document.body.appendChild(modalContainer);
                    console.log(`✓ Todos los modales cargados correctamente (${totalModals} modales)`);

                    // Disparar evento personalizado para que otros scripts sepan que los modales están listos
                    window.dispatchEvent(new Event('modalsLoaded'));
                }
            })
            .catch(error => {
                console.error(`Error cargando modal ${modalFile}:`, error);
                loadedCount++;
            });
    }

    // Cargar todos los modales cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            modals.forEach(loadModal);
        });
    } else {
        modals.forEach(loadModal);
    }
})();