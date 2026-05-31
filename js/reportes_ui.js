// js/reportes_ui.js
document.addEventListener('DOMContentLoaded', function () {
    // Escuchar cuando la BD esté lista
    document.addEventListener('databaseReady', initReportsUI);
});

// Variables de estado global para reportes
let currentReportTab = 'boletines';
let selectedGradeId = null; // ID del Grado seleccionado para Boletines
let selectedClassroomId = null; // ID del Salón seleccionado para Asistencia (NUEVO)
let selectedStudentId = null;
let mockAttendanceData = {}; // Para simular la asistencia

// ==========================================
// INICIALIZACIÓN Y RENDERIZADO ESTRUCTURAL
// ==========================================

async function initReportsUI() {
    const container = document.getElementById('reportes-tab');
    if (!container) return;

    // 1. Renderizar la estructura base (Navegación y Paneles)
    renderReportsLayout(container);

    // 2. Cargar datos iniciales
    loadGradesFilter(); // Ahora esta función llama a loadClassroomsFilter
    updateDashboardStats(); // Cargar estadísticas generales
}

/**
 * Renderiza la estructura base de las pestañas de reportes.
 */
function renderReportsLayout(container) {
    container.innerHTML = `
        <div class="reports-container">
            <div id="tab-boletines" class="tab-pane active">
                <div class="boletin-layout">
                    <aside class="boletin-sidebar filter-section">
                        <h3 style="font-weight:bold; color:#1e3a8a; margin-bottom:15px;">
                            <i class="fas fa-search"></i> Filtros
                        </h3>
                        
                        <div class="form-group" style="margin-bottom:15px;">
                            <label class="info-label">Seleccionar Grado</label>
                            <select id="reportFilterGrade" class="modern-select" onchange="handleGradeChange(this.value)">
                                <option value="">Cargando grados...</option>
                            </select>
                        </div>

                        <div class="form-group" style="margin-bottom:15px;">
                            <label class="info-label">Seleccionar Estudiante</label>
                            <div id="studentListContainer" style="border:1px solid #e2e8f0; border-radius:6px; max-height:300px; overflow-y:auto;">
                                <div style="padding:10px; color:#64748b; font-size:13px; text-align:center;">
                                    Selecciona un grado primero
                                </div>
                            </div>
                        </div>

                        <button onclick="printReport()" class="btn-primary" style="width:100%; margin-top:auto; display:flex; justify-content:center; align-items:center; gap:8px;">
                            <i class="fas fa-print"></i> Imprimir Boletín
                        </button>

                        <button onclick="printAllStudentsBulletins()" class="btn-secondary" style="width:100%; margin-top:10px; display:flex; justify-content:center; align-items:center; gap:8px;">
                            <i class="fas fa-layer-group"></i> Imprimir Todo el Salón
                        </button>
                    </aside>

                    <div class="boletin-preview-area">
                        <div id="paperSheet" class="paper-sheet">
                            <div style="display:flex; justify-content:center; align-items:center; height:100%; color:#9ca3af;">
                                <p>Selecciona un estudiante para ver su boletín</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div id="tab-estadisticas" class="tab-pane">
                <div class="stats-dashboard">
                    <div class="stats-grid">
                        <div class="stat-card-modern">
                            <div class="stat-title">Promedio Institucional</div>
                            <div class="stat-value" id="statAvg">0.0</div>
                        </div>
                        <div class="stat-card-modern green">
                            <div class="stat-title">Estudiantes Activos</div>
                            <div class="stat-value" id="statStudents">0</div>
                        </div>
                        <div class="stat-card-modern red">
                            <div class="stat-title">Alertas (Promedio < 3.0)</div>
                            <div class="stat-value" id="statAlerts">0</div>
                        </div>
                    </div>

                    <div class="chart-container-simple">
                        <h3 style="margin-bottom:20px; font-weight:bold; color:#1f2937;">Rendimiento por Materia</h3>
                        <div id="subjectsChart">
                            Cargando datos...
                        </div>
                    </div>
                </div>
            </div>
            
            <div id="tab-asistencia" class="tab-pane">
                <div class="attendance-view">
                    <div class="attendance-controls">
                        <h3 style="font-weight:bold; color:#1e3a8a; font-size:18px;">
                            <i class="fas fa-users"></i> Listado de Asistencia por Salón
                        </h3>
                        <div style="display:flex; gap:15px; align-items:center;">
                            <div class="form-group">
                                <label class="info-label" for="attendanceFilterClassroom">Filtrar por Salón</label>
                                <select id="attendanceFilterClassroom" class="modern-select" onchange="handleAttendanceClassroomChange(this.value)">
                                    <option value="">Cargando salones...</option>
                                </select>
                            </div>
                            <button onclick="printAttendanceReport()" class="btn-primary" style="align-self: flex-end; display:flex; justify-content:center; align-items:center; gap:8px;">
                                <i class="fas fa-print"></i> Imprimir Lista
                            </button>
                        </div>
                    </div>

                    <div id="attendanceTableContainer" class="attendance-table-container">
                        <div style="padding:20px; text-align:center; color:#64748b;">
                            Selecciona un salón para cargar el listado de asistencia.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/**
 * Función global para cambiar pestañas, llamada desde reportes.html
 */
window.switchReportTab = function (tabName, btnElement) {
    // 1. Actualizar botones (Se asume que la función maneja los botones de reports-nav)
    document.querySelectorAll('.reports-nav button').forEach(b => b.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');

    // 2. Actualizar paneles
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    const pane = document.getElementById(`tab-${tabName}`);
    if (pane) pane.classList.add('active');

    currentReportTab = tabName;

    // 3. Lógica específica por pestaña
    if (tabName === 'estadisticas') {
        updateDashboardStats();
    } else if (tabName === 'asistencia') {
        // Al entrar a la pestaña Asistencia, si hay un salón previamente seleccionado, cargarlo.
        if (selectedClassroomId) {
            renderAttendanceList(selectedClassroomId);
        }
    }
};

// ==========================================
// LÓGICA DE ASISTENCIA (ACTUALIZADA A SALÓN)
// ==========================================

/**
 * Carga los salones disponibles en el select de Asistencia.
 */
function loadClassroomsFilter() {
    const select = document.getElementById('attendanceFilterClassroom');
    if (!select) return;

    try {
        // Cargar todos los salones activos
        const classrooms = window.executeQuery('SELECT s.id, s.nombre, g.nombre as grado FROM salones s JOIN salones_grados sg ON s.id = sg.id_salon JOIN grados g ON sg.id_grado = g.id WHERE s.activo = 1 ORDER BY s.nombre');

        let optionsHtml = '<option value="">Seleccione un salón...</option>';
        classrooms.forEach(c => {
            const gradeName = c.grado ? ` (${c.grado})` : '';
            optionsHtml += `<option value="${c.id}">${c.nombre}${gradeName}</option>`;
        });
        select.innerHTML = optionsHtml;

        // Sincronizar la selección si ya hay un ID de salón guardado
        if (selectedClassroomId) {
            select.value = selectedClassroomId;
        }

    } catch (e) {
        console.error("Error cargando salones:", e);
    }
}

/**
 * Maneja el cambio de salón en el filtro de Asistencia.
 */
window.handleAttendanceClassroomChange = function (classroomId) {
    selectedClassroomId = classroomId; // Ahora almacena el ID del salón

    // Si hay un salón seleccionado, renderizar la lista de asistencia
    if (classroomId) {
        renderAttendanceList(classroomId);
    } else {
        document.getElementById('attendanceTableContainer').innerHTML = '<div style="padding:20px; text-align:center; color:#64748b;">Selecciona un salón para cargar el listado de asistencia.</div>';
    }
}

/**
 * Genera datos de asistencia mock.
 */
function generateMockAttendance(studentId) {
    if (mockAttendanceData[studentId]) return mockAttendanceData[studentId];

    const attendance = {};
    for (let day = 1; day <= 30; day++) {
        // 95% asistencia (true) / 5% falta (false)
        attendance[day] = Math.random() < 0.95;
    }
    mockAttendanceData[studentId] = attendance;
    return attendance;
}

/**
 * Renderiza la tabla de asistencia para el salón seleccionado.
 */
function renderAttendanceList(classroomId) {
    const container = document.getElementById('attendanceTableContainer');

    try {
        // 1. Obtener la lista de estudiantes para el SALÓN (Filtra por m.id_salon)
        const query = `
            SELECT e.id, e.primer_nombre, e.primer_apellido 
            FROM estudiantes e
            JOIN matriculas m ON e.id = m.id_estudiante
            WHERE m.id_salon = ? AND m.estado = 'Activa' AND e.activo = 1
            ORDER BY e.primer_apellido, e.primer_nombre
        `;
        const students = window.executeQuery(query, [classroomId]);

        if (students.length === 0) {
            container.innerHTML = '<div style="padding:20px; text-align:center; color:#64748b;">No hay estudiantes matriculados en este salón.</div>';
            return;
        }

        // 2. Generar encabezado de días (1 al 30)
        let headerHtml = '<th class="fixed-col">Estudiante</th>';
        for (let i = 1; i <= 30; i++) {
            const isWeekend = (i % 7 === 6 || i % 7 === 0);
            const weekendClass = isWeekend ? 'weekend-col' : '';
            headerHtml += `<th class="${weekendClass}">${i}</th>`;
        }

        // 3. Generar filas de estudiantes
        let rowsHtml = '';
        students.forEach(st => {
            const name = `${st.primer_apellido} ${st.primer_nombre}`;
            const attendance = generateMockAttendance(st.id);
            let dayColsHtml = '';

            for (let i = 1; i <= 30; i++) {
                const isPresent = attendance[i];
                const dotClass = isPresent ? 'green' : 'red';
                const weekendClass = (i % 7 === 6 || i % 7 === 0) ? 'weekend-col' : '';

                dayColsHtml += `
                    <td class="${weekendClass}">
                        <div class="dot ${dotClass}" 
                              title="${isPresent ? 'Asistió' : 'Faltó'}"
                              onclick="toggleAttendance(${st.id}, ${i}, this)"></div>
                    </td>
                `;
            }

            rowsHtml += `
                <tr>
                    <td class="fixed-col">${name}</td>
                    ${dayColsHtml}
                </tr>
            `;
        });

        // 4. Ensamblar la tabla final
        container.innerHTML = `
            <div class="attendance-table-container-inner" style="overflow-x:auto;">
                <table class="att-table">
                    <thead>
                        <tr>${headerHtml}</tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        `;

    } catch (e) {
        console.error("Error cargando lista de asistencia:", e);
        container.innerHTML = '<div style="color:red; padding:20px;">Error al cargar la lista de asistencia.</div>';
    }
}

/**
 * Alterna el estado de asistencia de un estudiante para un día específico (Solo mock en memoria).
 */
window.toggleAttendance = function (studentId, day, element) {
    if (mockAttendanceData[studentId] && mockAttendanceData[studentId][day] !== undefined) {
        const isPresent = !mockAttendanceData[studentId][day];
        mockAttendanceData[studentId][day] = isPresent;

        // Toggling the visual state
        element.classList.toggle('green', isPresent);
        element.classList.toggle('red', !isPresent);
        element.title = isPresent ? 'Asistió' : 'Faltó';
    }
}

/**
 * Llama a la impresión del navegador para el reporte de asistencia.
 */
window.printAttendanceReport = function () {
    if (!selectedClassroomId) {
        window.showMessage('Selecciona un salón para imprimir la lista de asistencia', 'warning');
        return;
    }
    window.print();
}

// ==========================================
// LÓGICA DE BOLETINES (MANTENIDA EN FILTRO POR GRADO)
// ==========================================

/**
 * Carga los grados disponibles en los selects de filtro (llama a loadClassroomsFilter).
 */
function loadGradesFilter() {
    const select = document.getElementById('reportFilterGrade');
    if (!select) return;

    try {
        const grades = window.executeQuery('SELECT id, nombre FROM grados WHERE activo = 1 ORDER BY id');

        let optionsHtml = '<option value="">Seleccione un grado...</option>';
        grades.forEach(g => {
            optionsHtml += `<option value="${g.id}">${g.nombre}</option>`;
        });

        select.innerHTML = optionsHtml;

        // Cargar el filtro de salones
        loadClassroomsFilter();

    } catch (e) {
        console.error("Error cargando grados:", e);
    }
}

/**
 * Maneja el cambio de grado en el filtro de Boletines.
 */
window.handleGradeChange = function (gradeId) {
    selectedGradeId = gradeId;
    const container = document.getElementById('studentListContainer');

    // Si la pestaña de asistencia está activa, renderizar la lista de asistencia (que se filtra por salón)
    if (currentReportTab === 'asistencia' && selectedClassroomId) {
        renderAttendanceList(selectedClassroomId);
    }


    if (!gradeId) {
        container.innerHTML = '<div style="padding:10px; text-align:center;">Selecciona un grado</div>';
        return;
    }

    try {
        // Cargar lista de estudiantes (para Boletines)
        const query = `
            SELECT e.id, e.primer_nombre, e.primer_apellido 
            FROM estudiantes e
            JOIN matriculas m ON e.id = m.id_estudiante
            WHERE m.id_grado = ? AND m.estado = 'Activa' AND e.activo = 1
            ORDER BY e.primer_apellido, e.primer_nombre
        `;
        const students = window.executeQuery(query, [gradeId]);

        if (students.length === 0) {
            container.innerHTML = '<div style="padding:10px; text-align:center;">No hay estudiantes matriculados.</div>';
            return;
        }

        let html = '';
        students.forEach(st => {
            const name = `${st.primer_apellido} ${st.primer_nombre}`;
            const activeClass = (st.id === selectedStudentId) ? ' active' : '';
            html += `
                <div class="student-list-item${activeClass}" onclick="loadStudentBulletin(${st.id}, this)">
                    <i class="fas fa-user-graduate" style="margin-right:8px; color:#94a3b8;"></i>
                    ${name}
                </div>
            `;
        });
        container.innerHTML = html;

    } catch (e) {
        console.error("Error cargando estudiantes:", e);
    }
};

/**
 * Carga los datos del estudiante y renderiza el boletín.
 * (Las demás funciones se mantienen sin cambios de lógica de filtrado)
 */
window.loadStudentBulletin = function (studentId, element) {
    selectedStudentId = studentId;

    // Resaltar selección en la lista
    document.querySelectorAll('.student-list-item').forEach(el => el.classList.remove('active'));
    if (element) element.classList.add('active');

    const paper = document.getElementById('paperSheet');
    paper.innerHTML = '<div style="text-align:center; padding:50px;">Cargando datos...</div>';

    try {
        const data = getStudentBulletinData(studentId);

        if (!data) {
            paper.innerHTML = '<div style="color:red; text-align:center;">Error: No se encontró la información completa de la matrícula. Verifica que el salón tenga un Director de Grupo asignado.</div>';
            return;
        }

        renderPaperSheet(paper, data.info, data.pivotGrades);

    } catch (e) {
        console.error("Error generando boletín:", e);
        paper.innerHTML = '<div style="color:red; text-align:center;">Error al generar el boletín. Revisa la consola.</div>';
    }
};

/**
 * Obtiene y procesa todos los datos necesarios para el boletín de un estudiante.
 * Devuelve { info, pivotGrades } o null si no hay matrícula activa completa.
 */
function getStudentBulletinData(studentId) {
    // A. Obtener datos del estudiante e institución
    const studentInfo = window.executeQuery(`
        SELECT 
            e.*, 
            g.nombre as grado, 
            s.nombre as salon,
            d.primer_nombre as dir_nombre,    
            d.primer_apellido as dir_apellido,
            i.nombre as institucion, i.nit, i.email as email_inst,
            i.logo_colombia,                  
            i.logo_colegio                    
        FROM estudiantes e
        JOIN matriculas m ON e.id = m.id_estudiante
        JOIN salones s ON m.id_salon = s.id
        JOIN docentes d ON s.id_docente_director = d.id
        JOIN grados g ON m.id_grado = g.id
        JOIN sedes sd ON s.id_sede = sd.id
        JOIN instituciones i ON sd.id_institucion = i.id
        WHERE e.id = ? AND m.estado = 'Activa'
    `, [studentId])[0];

    if (!studentInfo) {
        return null;
    }

    // B. Obtener calificaciones y transformarlas (Pivote)
    const gradesData = window.executeQuery(`
        SELECT 
            m.nombre as materia,
            p.nombre as periodo,
            c.valor,
            c.observaciones
        FROM calificaciones c
        JOIN materias m ON c.id_materia = m.id
        JOIN periodos p ON c.id_periodo = p.id
        WHERE c.id_estudiante = ?
        ORDER BY m.nombre, p.numero
    `, [studentId]);

    const pivotGrades = {};

    const allSubjects = window.executeQuery(`
        SELECT m.nombre FROM materias m 
        JOIN grados_materias gm ON m.id = gm.id_materia 
        JOIN matriculas mat ON mat.id_grado = gm.id_grado
        WHERE mat.id_estudiante = ? AND m.activo = 1
    `, [studentId]);

    allSubjects.forEach(sub => {
        pivotGrades[sub.nombre] = { p1: '0.0', p2: '0.0', p3: '0.0', final: 0, count: 0 };
    });

    gradesData.forEach(row => {
        if (!pivotGrades[row.materia]) {
            pivotGrades[row.materia] = { p1: '0.0', p2: '0.0', p3: '0.0', final: 0, count: 0 };
        }

        const pName = row.periodo.toLowerCase();
        let pKey = '';
        if (pName.includes('prim') || pName.includes('1')) pKey = 'p1';
        else if (pName.includes('seg') || pName.includes('2')) pKey = 'p2';
        else if (pName.includes('ter') || pName.includes('3')) pKey = 'p3';

        if (pKey) {
            const valor = parseFloat(row.valor) || 0;
            pivotGrades[row.materia][pKey] = valor.toFixed(1);
            pivotGrades[row.materia].final += valor;
            pivotGrades[row.materia].count++;
        }
    });

    // Calcular definitivas
    Object.keys(pivotGrades).forEach(materia => {
        const data = pivotGrades[materia];
        if (data.count > 0) {
            data.final = (data.final / data.count).toFixed(1);
        } else {
            data.final = '0.0';
        }
    });

    return { info: studentInfo, pivotGrades };
}

function renderPaperSheet(container, info, grades) {
    container.innerHTML = getPaperSheetHTML(info, grades);
}

/**
 * Construye y devuelve el HTML de una hoja de boletín (sin insertarlo en el DOM).
 */
function getPaperSheetHTML(info, grades) {
    const today = new Date().toLocaleDateString();

    const renderLogo = (logoSource, altText) => {
        if (logoSource) {
            return `<img src="${logoSource}" alt="${altText}" class="report-logo" style="max-height: 80px; max-width: 80px; object-fit: contain;">`;
        }
        return `<div class="escudo-placeholder" style="width: 50px; height: 50px; background: #e2e8f0; border: 1px dashed #94a3b8; display:flex; align-items:center; justify-content:center; font-size: 10px;">${altText.includes('Colombia') ? 'COL' : 'I.E'}</div>`;
    };

    const logoColombiaHtml = renderLogo(info.logo_colombia, 'Escudo Colombia');
    const logoColegioHtml = renderLogo(info.logo_colegio, 'Escudo Colegio');

    let sum = 0, count = 0;
    Object.values(grades).forEach(g => {
        const finalVal = parseFloat(g.final);
        if (!isNaN(finalVal) && finalVal !== 0.0) {
            sum += finalVal;
            count++;
        }
    });
    const generalAvg = count ? (sum / count).toFixed(2) : '0.00';

    const directorName = info.dir_nombre ? `${info.dir_nombre} ${info.dir_apellido}` : 'No Asignado';


    let rowsHtml = '';
    Object.entries(grades).forEach(([materia, notas], index) => {
        const bgClass = index % 2 === 0 ? '' : 'style="background-color:#f9fafb;"';
        const finalColor = parseFloat(notas.final) < 3.0 ? 'color:#dc2626;' : 'color:#000;';

        rowsHtml += `
            <tr ${bgClass}>
                <td class="col-materia">${materia}</td>
                <td class="col-nota">${notas.p1}</td>
                <td class="col-nota">${notas.p2}</td>
                <td class="col-nota">${notas.p3}</td>
                <td class="col-def" style="${finalColor}">${notas.final}</td>
                <td class="col-desempeno">${getPerformanceLabel(notas.final)}</td>
            </tr>
        `;
    });

    return `
        <div class="report-header">
            <div class="escudo-box">
                ${logoColombiaHtml}
                <div style="font-size:9px; font-weight:bold; margin-top:5px;">República de Colombia</div>
            </div>
            <div class="school-info">
                <div class="school-name">${info.institucion || 'NOMBRE INSTITUCIÓN'}</div>
                <div class="school-details">
                    NIT: ${info.nit || 'N/A'}<br>
                    Email: ${info.email_inst || 'contacto@escuela.edu'}<br>
                    INFORME DE EVALUACIÓN ACADÉMICA
                </div>
            </div>
            <div class="escudo-box">
                ${logoColegioHtml}
            </div>
        </div>

        <div class="student-info-box">
            <div><span class="info-label">ESTUDIANTE:</span> ${info.primer_apellido} ${info.primer_nombre}</div>
            <div><span class="info-label">DIRECTOR DE GRUPO:</span> ${directorName}</div>
            <div><span class="info-label">CÓDIGO:</span> ${info.id}</div>
            <div><span class="info-label">GRADO:</span> ${info.grado} - ${info.salon}</div>
            <div><span class="info-label">FECHA:</span> ${today}</div>
        </div>

        <table class="grades-table">
            <thead>
                <tr>
                    <th>ASIGNATURA</th>
                    <th>P1</th>
                    <th>P2</th>
                    <th>P3</th>
                    <th style="background:#f3f4f6;">DEF</th>
                    <th>DESEMPEÑO</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
        </table>

        <div class="report-footer">
            <div class="obs-box">
                <div class="obs-title">OBSERVACIONES:</div>
                <div class="obs-text">El estudiante ha demostrado un comportamiento acorde al manual de convivencia.</div>
            </div>
            <div class="summary-box">
                <div class="summary-row">
                    <div class="summary-label">PROMEDIO GENERAL</div>
                    <div class="summary-val">${generalAvg}</div>
                </div>
                <div class="summary-row" style="border:none;">
                    <div class="summary-label">PUESTO EN GRUPO</div>
                    <div class="summary-val">-</div>
                </div>
            </div>
        </div>

        <div class="signatures">
            <div class="sig-line">
                RECTOR(A)
                <div class="sig-sub">Firma y Sello</div>
            </div>
            <div class="sig-line">
                DIRECTOR(A) DE GRUPO
                <div class="sig-sub">Firma</div>
            </div>
        </div>
    `;
}

function getPerformanceLabel(nota) {
    const n = parseFloat(nota);
    if (isNaN(n)) return '-';
    if (n >= 4.6) return 'SUPERIOR';
    if (n >= 4.0) return 'ALTO';
    if (n >= 3.0) return 'BÁSICO';
    return 'BAJO';
}

window.printReport = function () {
    if (!selectedStudentId) {
        window.showMessage('Selecciona un estudiante primero', 'warning');
        return;
    }
    window.print();
};

/**
 * Genera los boletines de TODOS los estudiantes del grado/salón seleccionado
 * en un único documento (un solo PDF), con un salto de página por estudiante.
 */
window.printAllStudentsBulletins = function () {
    if (!selectedGradeId) {
        window.showMessage('Selecciona un grado/salón primero para generar todos los boletines', 'warning');
        return;
    }

    try {
        const students = window.executeQuery(`
            SELECT e.id, e.primer_nombre, e.primer_apellido 
            FROM estudiantes e
            JOIN matriculas m ON e.id = m.id_estudiante
            WHERE m.id_grado = ? AND m.estado = 'Activa' AND e.activo = 1
            ORDER BY e.primer_apellido, e.primer_nombre
        `, [selectedGradeId]);

        if (!students || students.length === 0) {
            window.showMessage('No hay estudiantes matriculados en este grado/salón', 'warning');
            return;
        }

        let sheetsHtml = '';
        let generated = 0;
        const omitted = [];

        students.forEach(st => {
            const data = getStudentBulletinData(st.id);
            if (data) {
                sheetsHtml += `<div class="paper-sheet">${getPaperSheetHTML(data.info, data.pivotGrades)}</div>`;
                generated++;
            } else {
                omitted.push(`${st.primer_apellido} ${st.primer_nombre}`);
            }
        });

        if (generated === 0) {
            window.showMessage('No se pudo generar ningún boletín. Verifica que los salones tengan Director de Grupo asignado.', 'error');
            return;
        }

        openBulletinsPrintWindow(sheetsHtml);

        let msg = `Generando ${generated} boletín(es) en un solo documento...`;
        if (omitted.length > 0) {
            msg += ` Se omitieron ${omitted.length} sin matrícula completa.`;
        }
        window.showMessage(msg, 'success', 4000);

    } catch (e) {
        console.error("Error generando boletines grupales:", e);
        window.showMessage('Error al generar los boletines del salón. Revisa la consola.', 'error');
    }
};

/**
 * Abre una ventana nueva con todos los boletines y lanza la impresión.
 * Reutiliza los estilos del documento actual y fuerza un salto de página por hoja.
 */
function openBulletinsPrintWindow(sheetsHtml) {
    const win = window.open('', '_blank');
    if (!win) {
        window.showMessage('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.', 'warning', 5000);
        return;
    }

    // Clonar las hojas de estilo / estilos del documento para conservar el formato del boletín
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
        .map(node => node.outerHTML)
        .join('\n');

    // Estilos de impresión propios: anulan las reglas de @media print del documento
    // original (que posicionan una sola .paper-sheet en absoluto) para permitir varias hojas.
    const printOverrides = `
        <style>
            html, body { margin: 0; padding: 0; background: #fff; }
            .reports-container { display: block !important; height: auto !important; }
            .paper-sheet {
                position: static !important;
                box-shadow: none !important;
                margin: 0 auto !important;
                page-break-after: always;
            }
            .paper-sheet:last-child { page-break-after: auto; }
            @media print {
                body * { visibility: visible !important; }
                .paper-sheet {
                    position: static !important;
                    left: auto !important;
                    top: auto !important;
                    width: 100% !important;
                    page-break-after: always;
                }
                .paper-sheet:last-child { page-break-after: auto; }
            }
        </style>
    `;

    win.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="utf-8">
            <title>Boletines del Salón</title>
            ${styles}
            ${printOverrides}
        </head>
        <body>
            <div class="reports-container">
                ${sheetsHtml}
            </div>
        </body>
        </html>
    `);
    win.document.close();
    win.focus();

    // Esperar a que carguen logos/imágenes antes de imprimir
    setTimeout(() => {
        win.print();
    }, 600);
}

function updateDashboardStats() {
    try {
        // 1. Promedio General
        const resAvg = window.executeQuery('SELECT AVG(valor) as prom FROM calificaciones');
        const avg = resAvg[0].prom ? resAvg[0].prom.toFixed(2) : '0.0';
        document.getElementById('statAvg').textContent = avg;

        // 2. Estudiantes Activos
        const resCount = window.executeQuery('SELECT COUNT(*) as total FROM estudiantes WHERE activo = 1');
        document.getElementById('statStudents').textContent = resCount[0].total;

        // 3. Alertas (Estudiantes con promedio < 3.0)
        const resAlerts = window.executeQuery(`
            SELECT COUNT(*) as count FROM (
                SELECT id_estudiante, AVG(valor) as final 
                FROM calificaciones 
                GROUP BY id_estudiante 
                HAVING final < 3.0
            )
        `);
        document.getElementById('statAlerts').textContent = resAlerts[0].count;

        // 4. Gráfico de materias (Manual con HTML/CSS)
        const subjectsData = window.executeQuery(`
            SELECT m.nombre, AVG(c.valor) as promedio
            FROM materias m
            JOIN calificaciones c ON m.id = c.id_materia
            GROUP BY m.id
            ORDER BY promedio DESC
        `);

        renderSimpleChart(subjectsData);

    } catch (e) {
        console.error("Error cargando estadísticas:", e);
    }
}

function renderSimpleChart(data) {
    const container = document.getElementById('subjectsChart');
    if (data.length === 0) {
        container.innerHTML = 'No hay suficientes datos para generar gráficas.';
        return;
    }

    let html = '';
    data.forEach(item => {
        const width = (item.promedio / 5) * 100;
        const color = item.promedio >= 3.0 ? '#3b82f6' : '#ef4444'; // Azul o Rojo
        html += `
            <div class="simple-bar">
                <div style="width:150px; font-size:12px; font-weight:600; color:#374151;">${item.nombre}</div>
                <div class="bar-bg">
                    <div class="bar-fill" style="width:${width}%; background-color:${color};"></div>
                </div>
                <div style="width:40px; text-align:right; font-weight:bold; font-size:12px;">${item.promedio.toFixed(1)}</div>
            </div>
        `;
    });
    container.innerHTML = html;
}