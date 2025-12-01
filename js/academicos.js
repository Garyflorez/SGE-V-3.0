// js/academicos.js
// Módulo Coordinador de Académicos ("Jefe de Tráfico")
// Gestiona la carga ordenada y la navegación entre sub-pestañas.

document.addEventListener('DOMContentLoaded', function () {

    // 1. Configurar la navegación de las pestañas internas (Grados, Sedes, etc.)
    setupSubTabs();

    // 2. LÓGICA DE CARGA SEGURA (El Semáforo)
    // Verificamos si la base de datos ya está lista para recibir consultas.
    if (window.checkDatabaseStatus && window.checkDatabaseStatus()) {
        console.log("✅ [Académicos] BD lista. Iniciando carga de módulos...");
        iniciarCargaDeModulos();
    } else {
        console.log("⏳ [Académicos] BD no lista. Esperando evento 'databaseReady'...");
        // Si no está lista, esperamos el evento que emite database.js
        document.addEventListener('databaseReady', function () {
            console.log("✅ [Académicos] Evento recibido. BD lista. Iniciando carga...");
            iniciarCargaDeModulos();
        });
    }

    // 3. Listener para cuando se vuelve a hacer clic en la pestaña principal "Académicos" en el sidebar
    const academicosTab = document.querySelector('[data-tab="academicos"]');
    if (academicosTab) {
        academicosTab.addEventListener('click', function () {
            // Un pequeño timeout asegura que el DOM esté visible antes de pintar
            setTimeout(() => {
                if (window.checkDatabaseStatus && window.checkDatabaseStatus()) {
                    iniciarCargaDeModulos();
                }
            }, 100);
        });
    }
});

/**
 * Configura los clics en los botones del menú superior (Grados | Sedes | Salones...)
 */
function setupSubTabs() {
    const tabBtns = document.querySelectorAll('#academicos-tab .tab-btn');
    const subtabContents = document.querySelectorAll('#academicos-tab .subtab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const subtab = this.getAttribute('data-subtab');

            // 1. Gestión Visual (Clases CSS)
            tabBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            subtabContents.forEach(c => c.classList.remove('active'));
            const targetContent = document.getElementById(subtab + '-subtab');
            if (targetContent) targetContent.classList.add('active');

            // 2. Carga Perezosa (Lazy Loading)
            // Solo cargamos los datos de la pestaña que el usuario acaba de abrir.
            // Esto evita cargar 5 tablas al mismo tiempo si no son necesarias.
            if (window.checkDatabaseStatus && window.checkDatabaseStatus()) {
                cargarModuloEspecifico(subtab);
            }
        });
    });
}

/**
 * Carga inicial: Intenta cargar todos los módulos visibles o necesarios al arranque.
 */
function iniciarCargaDeModulos() {
    // Detectar cuál es la sub-pestaña activa actualmente
    const activeSubTab = document.querySelector('#academicos-tab .tab-btn.active');
    if (activeSubTab) {
        const modulo = activeSubTab.getAttribute('data-subtab');
        cargarModuloEspecifico(modulo);
    } else {
        // Por defecto, si no hay ninguna activa, cargamos Grados (o la primera)
        cargarModuloEspecifico('grados');
    }
}

/**
 * Ejecuta la función de carga global correspondiente a cada módulo.
 * Verifica que la función exista antes de ejecutarla para evitar errores.
 * @param {string} modulo - El nombre del módulo (grados, sedes, etc.)
 */
function cargarModuloEspecifico(modulo) {
    console.log(`📂 Cargando datos del módulo: ${modulo}`);

    switch (modulo) {
        case 'grados':
            if (typeof window.loadAcademicGrades === 'function') window.loadAcademicGrades();
            break;

        case 'sedes':
            if (typeof window.loadSedes === 'function') window.loadSedes();
            break;

        case 'salones':
            if (typeof window.loadClassrooms === 'function') window.loadClassrooms();
            break;

        case 'materias':
            if (typeof window.loadSubjects === 'function') window.loadSubjects();
            break;

        case 'años': // Nota: en HTML data-subtab suele ser sin ñ o caracteres especiales, revisa tu HTML
        case 'anos':
            if (typeof window.loadSchoolYears === 'function') window.loadSchoolYears();
            break;

        case 'periodos':
            if (typeof window.loadPeriods === 'function') window.loadPeriods();
            break;

        case 'asignaciones':
            if (typeof window.loadAssignments === 'function') window.loadAssignments();
            break;

        default:
            console.warn(`Módulo desconocido: ${modulo}`);
    }
}

// Exportamos estas funciones por si otros scripts las necesitan
window.iniciarCargaDeModulos = iniciarCargaDeModulos;
window.cargarModuloEspecifico = cargarModuloEspecifico;