// js/dashboard.js

// 1. Esperar a que la base de datos esté lista
document.addEventListener('databaseReady', function() {
    console.log('Database está lista, cargando estadísticas del dashboard...');
    loadDashboardStats();
    
    // (Opcional: Cargar actividad reciente y eventos dinámicamente)
    // loadRecentActivity(); 
    // loadUpcomingEvents();
});

// 2. Función para cargar las estadísticas
function loadDashboardStats() {
    try {
        // Contar Estudiantes
        // Usamos la tabla 'matriculas' con estado 'Activa' para ser más precisos
        const studentCount = executeQuery("SELECT COUNT(DISTINCT id_estudiante) as count FROM matriculas WHERE estado = 'Activa'")[0].count;
        
        // Contar Docentes
        const teacherCount = executeQuery("SELECT COUNT(*) as count FROM docentes WHERE activo = 1")[0].count;
        
        // Contar Sedes
        const campusCount = executeQuery("SELECT COUNT(*) as count FROM sedes WHERE activo = 1")[0].count;
        
        // Contar Salones
        const classroomCount = executeQuery("SELECT COUNT(*) as count FROM salones WHERE activo = 1")[0].count;

        // 3. Actualizar el HTML
        document.getElementById('totalStudents').textContent = studentCount;
        document.getElementById('totalTeachers').textContent = teacherCount;
        document.getElementById('totalCampus').textContent = campusCount;
        document.getElementById('totalClassrooms').textContent = classroomCount;

    } catch (error) {
        console.error("Error al cargar las estadísticas del dashboard:", error);
        
        // Si falla, al menos mostramos 'N/A' en lugar de 0
        document.getElementById('totalStudents').textContent = 'N/A';
        document.getElementById('totalTeachers').textContent = 'N/A';
        document.getElementById('totalCampus').textContent = 'N/A';
        document.getElementById('totalClassrooms').textContent = 'N/A';
    }
}

// --- Opcional: Cargar Actividad y Eventos ---
// (Por ahora, tu HTML los tiene de forma estática, pero así es como los cargarías desde la BD)

/*
function loadRecentActivity() {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;

    // Ejemplo: Obtener últimas 3 matriculas
    const recentActivity = executeQuery(`
        SELECT e.primer_nombre, e.primer_apellido, m.fecha_matricula
        FROM matriculas m
        JOIN estudiantes e ON m.id_estudiante = e.id
        ORDER BY m.fecha_matricula DESC
        LIMIT 3
    `);

    // Limpiar la lista estática
    activityList.innerHTML = ''; 

    // Llenar con datos reales
    recentActivity.forEach(activity => {
        const item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = `
            <div class="activity-icon">
                <i class="fas fa-user-plus"></i>
            </div>
            <div class="activity-details">
                <p class="activity-text">Nuevo estudiante: ${activity.primer_nombre} ${activity.primer_apellido}</p>
                <p class="activity-time">${formatDate(activity.fecha_matricula)}</p> 
            </div>
        `;
        activityList.appendChild(item);
    });
}
*/