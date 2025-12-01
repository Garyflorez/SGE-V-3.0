// SGE V2.0/js/cache-buster.js

/**
 * Actualiza la fuente (src) de todos los scripts y hojas de estilo locales 
 * con un timestamp único para evitar la caché del navegador.
 * * Esta función es la solución a la necesidad de presionar Ctrl+Shift+R.
 * * NOTA: La llamada a la función se añadió al final del archivo para su 
 * ejecución automática.
 */
function enforceCacheBusting() {
    // Generamos un valor único basado en la hora actual
    const timestamp = new Date().getTime(); //

    // 1. Scripts (Añadir timestamp a la URL)
    document.querySelectorAll('script[src]').forEach(script => { //
        const src = script.getAttribute('src'); //

        // Solo modificamos scripts locales o scripts que no son de un CDN (ej: Google, CDNJS)
        if (!src.includes('http') && !src.includes('https') || src.includes(window.location.origin)) { //
            // Quitamos la parte de la versión anterior (si existe) y añadimos la nueva
            const cleanedSrc = src.split('?')[0]; //
            const newSrc = cleanedSrc + '?t=' + timestamp; //
            script.setAttribute('src', newSrc); //
        }
    });

    // 2. Hojas de Estilo (CSS) - Importante también para ver los cambios de estilo
    document.querySelectorAll('link[rel="stylesheet"]').forEach(link => { //
        const href = link.getAttribute('href'); //
        if (!href.includes('http') && !href.includes('https') || href.includes(window.location.origin)) { //
            const cleanedHref = href.split('?')[0]; //
            const newHref = cleanedHref + '?t=' + timestamp; //
            link.setAttribute('href', newHref); //
        }
    });

    console.log(`✅ Cache-Busting: Archivos JS/CSS actualizados con timestamp ${timestamp}.`); //
}

// 🎯 Llama a la función inmediatamente para que se ejecute al cargar el script.
enforceCacheBusting();