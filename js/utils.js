// js/utils.js
// Archivo de utilidades para funciones compartidas

// Crear un objeto de utilidades global para funciones específicas como el manejo de archivos.
window.utils = window.utils || {};

/**
 * Muestra un mensaje temporal en pantalla.
 * @param {string} message - El texto a mostrar.
 * @param {string} type - El tipo de mensaje ('success', 'error', 'warning', 'info').
 * @param {number} [duration=3000] - Duración del mensaje en milisegundos.
 */
window.showMessage = function (message, type = 'info', duration = 3000) {
    // Crear elemento de mensaje
    const messageElement = document.createElement('div');
    messageElement.className = `message message-${type}`;

    // Usar innerHTML si el mensaje parece contener HTML (ej. desde reportes)
    if (message.includes('<') && message.includes('>')) {
        messageElement.innerHTML = message;
    } else {
        messageElement.textContent = message;
    }

    // Añadir estilos (los mismos que tenías en auth.js)
    messageElement.style.position = 'fixed';
    messageElement.style.top = '20px';
    messageElement.style.right = '20px';
    messageElement.style.padding = '15px 20px';
    messageElement.style.borderRadius = '5px';
    messageElement.style.color = 'white';
    messageElement.style.zIndex = '9999';
    messageElement.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.2)';

    // Establecer color según el tipo
    switch (type) {
        case 'error':
            messageElement.style.backgroundColor = '#dc3545';
            break;
        case 'success':
            messageElement.style.backgroundColor = '#28a745';
            break;
        case 'warning':
            messageElement.style.backgroundColor = '#ffc107';
            messageElement.style.color = '#212529';
            break;
        default:
            messageElement.style.backgroundColor = '#17a2b8';
    }

    // Añadir al DOM
    document.body.appendChild(messageElement);

    // Eliminar después de la duración especificada
    setTimeout(() => {
        if (document.body.contains(messageElement)) {
            document.body.removeChild(messageElement);
        }
    }, duration);
}

/**
 * Formatea una cadena de fecha (YYYY-MM-DD) a un formato legible (ej. "7 de noviembre de 2025").
 * @param {string} dateString - La cadena de fecha de la base de datos.
 * @returns {string} - La fecha formateada.
 */
window.formatDate = function (dateString) {
    if (!dateString) return 'N/A';

    // --- MEJORA: Se corrige el bug de fechas ---
    const parts = dateString.split('-');
    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));

    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC'
    };

    return date.toLocaleDateString('es-ES', options);
}

// ===========================================
// FUNCIONES DE UTILIDAD ADICIONALES (LOGOS)
// ===========================================

/**
 * Función auxiliar para mostrar el logo en Base64 en un contenedor de previsualización.
 * @param {string | null} base64Data - Cadena Base64 de la imagen.
 * @param {string} previewId - El ID del div para la previsualización.
 */
window.utils.displayBase64Logo = function (base64Data, previewId) {
    const preview = document.getElementById(previewId);
    if (!preview) return;

    preview.innerHTML = ''; // Limpiar previsualización anterior
    if (base64Data) {
        const img = document.createElement('img');
        img.src = base64Data;
        img.alt = 'Escudo previsualización';
        img.style.maxWidth = '100%';
        img.style.maxHeight = '100px'; // Altura máxima para la previsualización
        img.style.objectFit = 'contain';
        preview.appendChild(img);
    } else {
        preview.innerHTML = '<small class="text-muted">Sin previsualización</small>';
    }
};

/**
 * Convierte un archivo de imagen seleccionado a Base64 y actualiza el campo oculto y la previsualización.
 * Esta función es llamada desde el onchange de los input file en institution-modal.html.
 * @param {HTMLInputElement} fileInput - El elemento input[type="file"].
 * @param {string} hiddenId - El ID del input oculto para Base64.
 * @param {string} previewId - El ID del div para la previsualización.
 */
window.utils.handleLogoUpload = function (fileInput, hiddenId, previewId) {
    const file = fileInput.files[0];
    const hiddenInput = document.getElementById(hiddenId);

    if (!file || !hiddenInput) return;

    // Verificar si es una imagen y si es demasiado grande (Max 1MB)
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) {
        window.showMessage('Error: Archivo inválido. Debe ser una imagen PNG/JPG y pesar menos de 1MB.', 'error', 5000);
        fileInput.value = '';
        hiddenInput.value = '';
        window.utils.displayBase64Logo(null, previewId);
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        hiddenInput.value = e.target.result;
        window.utils.displayBase64Logo(e.target.result, previewId);
    };
    reader.onerror = function (error) {
        console.error("Error reading file:", error);
        window.showMessage('Error al leer el archivo.', 'error');
        hiddenInput.value = '';
        window.utils.displayBase64Logo(null, previewId);
    };

    reader.readAsDataURL(file);
};