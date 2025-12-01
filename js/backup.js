// js/backup.js
// Módulo para exportar/importar y programar copias de seguridad.

// Nota: Las funciones window.exportDatabaseUint8(), window.exportDatabaseBlob() y 
// window.importDatabaseFromArrayBuffer() deben estar definidas en database.js.

document.addEventListener('DOMContentLoaded', () => {
    const backupTab = document.getElementById('backup-tab');
    if (!backupTab) return;

    // Vincular botones
    document.getElementById('backupCreateNowBtn')?.addEventListener('click', createBackupNow);
    document.getElementById('backupExportBtn')?.addEventListener('click', exportDatabaseFile);
    const importInput = document.getElementById('backupImportInput');
    if (importInput) {
        // label wrapper shows file dialog; linken el input
        importInput.addEventListener('change', handleImportFile);
    }
    document.getElementById('backupListRefreshBtn')?.addEventListener('click', renderBackupList);
    document.getElementById('backupScheduleSelect')?.addEventListener('change', handleScheduleChange);

    // Inicializar UI
    initBackupModule();
});

let backupIntervalId = null;

function initBackupModule() {
    // Cargar preferencias y lista
    const schedule = localStorage.getItem('backup_schedule') || 'off';
    const select = document.getElementById('backupScheduleSelect');
    if (select) select.value = schedule;

    setupSchedule(schedule);
    renderBackupList();
}

/**
 * 🎯 Función para exportar la DB como un archivo descargable (.bin).
 * Depende de window.exportDatabaseBlob() en database.js.
 */
function exportDatabaseFile() {
    try {
        // Se asume que window.exportDatabaseBlob ya está definido en database.js
        if (!window.exportDatabaseBlob) return showMessage('Función de exportación no disponible (Verifique database.js).', 'error');

        const blob = window.exportDatabaseBlob();
        if (!blob) return showMessage('No hay base de datos para exportar.', 'error');

        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        const name = `school_db_${ts}.bin`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showMessage('Exportación iniciada (descarga).', 'success');
    } catch (err) {
        console.error('Error exportando DB:', err);
        showMessage('Error exportando la base de datos.', 'error');
    }
}

/**
 * 🎯 Maneja la importación de un archivo de base de datos.
 * Depende de window.importDatabaseFromArrayBuffer() en database.js.
 */
function handleImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!confirm(`Importar archivo ${file.name} reemplazará la base de datos actual. ¿Continuar?`)) return;

    const reader = new FileReader();
    reader.onload = function () {
        const buffer = reader.result;
        try {
            // Se asume que window.importDatabaseFromArrayBuffer ya está definido en database.js
            if (!window.importDatabaseFromArrayBuffer) return showMessage('Función de importación no disponible (Verifique database.js).', 'error');

            const ok = window.importDatabaseFromArrayBuffer(buffer);
            if (ok) {
                showMessage('Base de datos importada correctamente. Recargando interfaz...', 'success');
                // Al importar, se asume que la interfaz debe recargar datos.
                renderBackupList();
                // Opcional: Forzar una recarga completa de la página para aplicar los cambios en todos los módulos.
                setTimeout(() => window.location.reload(), 1000);
            } else {
                showMessage('Error al importar la base de datos.', 'error');
            }
        } catch (err) {
            console.error('Error leyendo archivo de importación:', err);
            showMessage('Error al importar archivo.', 'error');
        }
    };
    reader.onerror = function (err) {
        console.error('FileReader error:', err);
        showMessage('Error leyendo el archivo.', 'error');
    };
    reader.readAsArrayBuffer(file);
}

/**
 * 🎯 Crea una copia de seguridad local en LocalStorage.
 * Depende de window.exportDatabaseUint8() en database.js.
 */
function createBackupNow() {
    try {
        // Se asume que window.exportDatabaseUint8 ya está definido en database.js
        if (!window.exportDatabaseUint8) return showMessage('Exportación no disponible (Verifique database.js).', 'error');

        const arr = window.exportDatabaseUint8();
        if (!arr) return showMessage('No se pudo obtener la base de datos.', 'error');

        const ts = Date.now();
        const key = `school_db_backup_${ts}`;
        // Convertimos Uint8Array a Array para poder guardarlo en LocalStorage como JSON
        localStorage.setItem(key, JSON.stringify(Array.from(arr)));

        // Mantener índice de copias
        const idxRaw = localStorage.getItem('school_db_backups_index');
        const idx = idxRaw ? JSON.parse(idxRaw) : [];
        idx.push({ key, ts, name: `Backup ${new Date(ts).toLocaleString()}` });
        localStorage.setItem('school_db_backups_index', JSON.stringify(idx));

        showMessage('Copia de seguridad creada localmente.', 'success');
        renderBackupList();
    } catch (err) {
        console.error('Error creando backup:', err);
        showMessage('Error creando copia de seguridad.', 'error');
    }
}

/**
 * Renderiza la lista de copias de seguridad guardadas en LocalStorage.
 */
function renderBackupList() {
    const container = document.getElementById('backupListContainer');
    if (!container) return;
    const idxRaw = localStorage.getItem('school_db_backups_index');
    const idx = idxRaw ? JSON.parse(idxRaw) : [];

    // Ordenar por fecha descendente (más recientes primero)
    idx.sort((a, b) => b.ts - a.ts);

    if (idx.length === 0) {
        container.innerHTML = '<p>No hay copias guardadas.</p>';
        return;
    }

    container.innerHTML = idx.map(item => {
        const date = new Date(item.ts).toLocaleString();
        return `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid #f0f0f0;">
                <div>
                    <strong>${item.name}</strong><br><small style="color:#666">${date}</small>
                </div>
                <div style="display:flex; gap:6px;">
                    <button class="btn-secondary" data-key="${item.key}" onclick="downloadBackup('${item.key}')">Descargar</button>
                    <button class="btn-primary" data-key="${item.key}" onclick="restoreBackup('${item.key}')">Restaurar</button>
                    <button class="btn-danger" data-key="${item.key}" onclick="deleteBackup('${item.key}')">Eliminar</button>
                </div>
            </div>
        `;
    }).join('');
}

// Funciones expuestas para botones (usadas en HTML via onclick)

/**
 * Descarga un backup específico guardado en LocalStorage.
 */
window.downloadBackup = function (key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return showMessage('Backup no encontrado.', 'error');

        // Convertir la cadena JSON de vuelta a Uint8Array para el Blob
        const arr = JSON.parse(raw);
        const blob = new Blob([new Uint8Array(arr)], { type: 'application/octet-stream' });

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${key}.bin`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showMessage('Descarga de copia local iniciada.', 'info');
    } catch (err) {
        console.error('Error descargando backup:', err);
        showMessage('Error descargando backup.', 'error');
    }
};

/**
 * Restaura un backup específico.
 * Depende de window.importDatabaseFromArrayBuffer() en database.js.
 */
window.restoreBackup = function (key) {
    try {
        if (!window.importDatabaseFromArrayBuffer) return showMessage('Función de restauración no disponible (Verifique database.js).', 'error');

        const raw = localStorage.getItem(key);
        if (!raw) return showMessage('Backup no encontrado.', 'error');
        if (!confirm('Restaurar esta copia reemplazará la base de datos actual. ¿Continuar?')) return;

        // Convertir la cadena JSON de vuelta a Uint8Array
        const arr = JSON.parse(raw);
        const buffer = new Uint8Array(arr).buffer;

        const ok = window.importDatabaseFromArrayBuffer(buffer);
        if (ok) {
            showMessage('Backup restaurado correctamente. Recargando interfaz...', 'success');
            // Forzar una recarga para que toda la aplicación use la nueva base de datos.
            setTimeout(() => window.location.reload(), 1000);
        } else {
            showMessage('Error al restaurar backup.', 'error');
        }
    } catch (err) {
        console.error('Error restaurando backup:', err);
        showMessage('Error al restaurar copia.', 'error');
    }
};

/**
 * Elimina una copia de seguridad local.
 */
window.deleteBackup = function (key) {
    if (!confirm('¿Estás seguro de que deseas eliminar esta copia de seguridad?')) return;
    try {
        localStorage.removeItem(key);
        // actualizar índice
        const idxRaw = localStorage.getItem('school_db_backups_index');
        const idx = idxRaw ? JSON.parse(idxRaw) : [];
        const newIdx = idx.filter(i => i.key !== key);
        localStorage.setItem('school_db_backups_index', JSON.stringify(newIdx));
        renderBackupList();
        showMessage('Backup eliminado.', 'success');
    } catch (err) {
        console.error('Error eliminando backup:', err);
        showMessage('Error eliminando backup.', 'error');
    }
};

/**
 * Maneja el cambio en la programación de copias automáticas.
 */
function handleScheduleChange(e) {
    const value = e.target.value;
    localStorage.setItem('backup_schedule', value);
    setupSchedule(value);
    showMessage('Configuración de programación actualizada.', 'success');
}

/**
 * Configura el temporizador (setInterval) para las copias automáticas.
 */
function setupSchedule(mode) {
    // Limpiar anterior
    if (backupIntervalId) {
        clearInterval(backupIntervalId);
        backupIntervalId = null;
    }
    const nextRunEl = document.getElementById('backupNextRun');
    if (mode === 'off') {
        if (nextRunEl) nextRunEl.textContent = '(Programación desactivada)';
        return;
    }

    let intervalMs = 0;
    switch (mode) {
        case '5hours': intervalMs = 5 * 3600 * 1000; break;
        case 'daily': intervalMs = 24 * 3600 * 1000; break;
        case 'weekly': intervalMs = 7 * 24 * 3600 * 1000; break;
    }

    if (intervalMs > 0) {
        // Calcular la próxima ejecución y configurar el intervalo
        const nextTs = Date.now() + intervalMs;
        if (nextRunEl) nextRunEl.textContent = `Próximo respaldo: ${new Date(nextTs).toLocaleString()}`;

        // Ejecutar la primera copia en el intervalo, y luego repetir
        backupIntervalId = setInterval(() => {
            createBackupNow();
            // actualizar texto
            const n = Date.now() + intervalMs;
            if (nextRunEl) nextRunEl.textContent = `Próximo respaldo: ${new Date(n).toLocaleString()}`;
        }, intervalMs);
    }
}

// Exportar la DB a archivo (útil también desde index)
window.exportDatabaseFile = exportDatabaseFile;

// Inicializar módulo cuando la DB esté lista (opcional)
document.addEventListener('databaseReady', () => {
    // Si el módulo ya fue inicializado en DOMContentLoaded, actualizar lista
    renderBackupList();
});