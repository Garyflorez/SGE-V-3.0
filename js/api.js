// Archivo: SGE V2.0/js/api.js

// 🚨 IMPORTANTE: Asegúrate de que esta URL coincida con la que definiste en tu servidor Express
// Ejemplo: Si Express corre en el puerto 3000
const API_BASE_URL = 'http://localhost:3001/api';

/**
 * Función para obtener datos (equivalente a executeQuery)
 * @param {string} endpoint - La ruta específica de la API (ej: 'usuarios' o 'calificaciones').
 * @param {Object} params - Parámetros de filtro que se enviarán en la URL (Query String).
 * @returns {Promise<Array<Object>>} Los resultados de la consulta.
 */
export async function fetchData(endpoint, params = {}) {
    try {
        const url = new URL(`${API_BASE_URL}/${endpoint}`);

        // Adjuntar parámetros a la URL (para filtros como activo=1)
        Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

        const response = await fetch(url);

        if (!response.ok) {
            // Manejar errores como 404, 500, etc.
            const errorBody = await response.text();
            throw new Error(`Error en la API (${response.status} ${response.statusText}): ${errorBody}`);
        }
        return await response.json();
    } catch (error) {
        console.error(`Error al obtener datos de ${endpoint}:`, error);
        throw error;
    }
}

/**
 * Función para operaciones de modificación (equivalente a executeNonQuery)
 * @param {string} endpoint - La ruta específica de la API (ej: 'usuarios' o 'usuarios/5').
 * @param {string} method - Método HTTP ('POST', 'PUT', 'DELETE').
 * @param {Object} data - Objeto de datos a enviar (para POST o PUT).
 * @returns {Promise<Object>} Resultado de la operación (ej: { success: true, id: 10 }).
 */
export async function executeApi(endpoint, method, data = null) {
    try {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
            body: data ? JSON.stringify(data) : null,
        };

        const response = await fetch(`${API_BASE_URL}/${endpoint}`, options);

        if (!response.ok) {
            // 💡 MODIFICACIÓN: Leer el cuerpo para extraer un mensaje de error detallado
            const errorBody = await response.text();

            let errorMessage = errorBody;
            try {
                // Intentar parsear el cuerpo como JSON. Si es exitoso, buscar el campo 'error'.
                const errorJson = JSON.parse(errorBody);
                // Si el servidor envía {"error": "Mensaje específico"}, se usa ese mensaje.
                errorMessage = errorJson.error || errorBody;
            } catch (e) {
                // Si el cuerpo no es JSON (ej. si es HTML o texto plano), se usa el texto completo.
            }

            // Construir el mensaje de error completo y relanzarlo para que el frontend lo maneje
            const fullErrorMessage = `Error en la API (${response.status} ${response.statusText}): ${errorMessage}`;
            console.error(`Error al ejecutar API (${method} ${endpoint}):`, new Error(fullErrorMessage));
            throw new Error(fullErrorMessage);
        }

        // Intentar parsear JSON si hay contenido, sino devolver éxito
        const text = await response.text();
        return text ? JSON.parse(text) : { success: true };

    } catch (error) {
        console.error(`Error al ejecutar API (${method} ${endpoint}):`, error);
        throw error;
    }
}

// ==============================================
// FUNCIONES DE COMPATIBILIDAD LEGACY
// Para código antiguo que usaba SQLite directamente
// ==============================================

/**
 * Compatibilidad: executeQuery (SELECT)
 * Permite que el código antiguo siga funcionando sin cambios
 */
export function executeQuery(sql, params = []) {
    return fetch(`${API_BASE_URL}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params })
    })
        .then(res => {
            if (!res.ok) throw new Error('Error en query');
            return res.json();
        })
        .catch(err => {
            console.error('executeQuery error:', err);
            throw err;
        });
}

/**
 * Compatibilidad: executeNonQuery (INSERT/UPDATE/DELETE)
 * Permite que el código antiguo siga funcionando sin cambios
 */
export function executeNonQuery(sql, params = []) {
    return fetch(`${API_BASE_URL}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params })
    })
        .then(res => {
            if (!res.ok) throw new Error('Error en execute');
            return res.json();
        })
        .catch(err => {
            console.error('executeNonQuery error:', err);
            throw err;
        });
}

// Exponer funciones globalmente para compatibilidad con código no-módulo
window.executeQuery = executeQuery;
window.executeNonQuery = executeNonQuery;