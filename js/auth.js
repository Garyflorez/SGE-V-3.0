// Archivo: SGE V2.0/js/auth.js
// Lógica de Autenticación migrada a API REST
import { executeApi, fetchData } from './api.js'; // Importar funciones de API

document.addEventListener('DOMContentLoaded', function () {
    // Elementos del DOM
    const loginForm = document.getElementById('loginForm');
    const logoutBtn = document.getElementById('logoutBtn');

    // Escuchamos el evento de carga de contenido, no de la BD local
    // Llamar a checkAuthentication inmediatamente
    checkAuthentication();

    // Event Listeners
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
        // Deshabilitar el loader de la base de datos local si existe
        if (document.getElementById('dbLoader')) {
            document.getElementById('dbLoader').style.display = 'none';
        }
        // Habilitar los campos de login, ya que el servidor API está listo
        handleSystemReadyUI();
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
});


/**
 * Función que activa la UI de login y deshabilita el loader (obsoleto).
 */
function handleSystemReadyUI() {
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const loginBtn = document.getElementById('loginBtn');
    const systemReadyMsg = document.getElementById('systemReadyMsg');
    const readySound = document.getElementById('systemReadySound');

    // Ocultar el loader (por si acaso estaba visible)
    if (document.getElementById('dbLoader')) {
        document.getElementById('dbLoader').style.display = 'none';
    }

    // Habilitar formulario
    if (usernameInput) usernameInput.disabled = false;
    if (passwordInput) passwordInput.disabled = false;
    if (loginBtn) loginBtn.disabled = false;

    // Mostrar mensaje de listo
    if (systemReadyMsg) systemReadyMsg.style.display = 'block';

    // Poner foco en el campo de usuario
    if (usernameInput) usernameInput.focus();

    // Reproducir sonido (si no falla)
    if (readySound) {
        readySound.play().catch(e => {
            // Ignorar error de autoplay (NotAllowedError)
            if (e.name !== 'NotAllowedError') {
                console.log("Error al reproducir sonido:", e);
            }
        });
    }
}


// Función para verificar si el usuario está autenticado
function checkAuthentication() {
    const currentUser = localStorage.getItem('currentUser');

    if (currentUser) {
        const user = JSON.parse(currentUser);

        // Establecer la variable global
        window.currentUser = user;

        // Si estamos en la página de login, redirigir al dashboard
        if (window.location.pathname.includes('login.html')) {
            window.location.href = 'index.html';
            return;
        }

        // Si estamos en el dashboard, configurar la interfaz
        updateUserInfo(user);
        setupUIForRole(user.rol);
    } else {
        // Si no está logueado y NO estamos en login.html, redirigir a login.html
        if (!window.location.pathname.includes('login.html')) {
            window.location.href = 'login.html';
        }
    }
}

// Función para manejar el inicio de sesión
async function handleLogin(e) {
    e.preventDefault();

    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');

    const username = usernameInput.value;
    const password = passwordInput.value;

    try {
        // 🚨 API CALL: Llamada a la ruta POST /api/login de tu servidor Express
        const userData = await executeApi('login', 'POST', { username, password });

        // 1. Guardar información del usuario en sesión
        localStorage.setItem('currentUser', JSON.stringify({
            username: userData.username,
            rol: userData.rol,
            id: userData.id,
            docenteId: userData.id_docente || null,
            permiso_matricula: userData.permiso_matricula || 0,
            id_sede_administra: userData.id_sede_administra || null
        }));

        // 2. Continuar con el inicio de sesión
        window.showMessage(`Bienvenido, ${userData.username}`, 'success');
        window.location.href = 'index.html';

    } catch (error) {
        // El error 401 (Unauthorized) de la API es capturado aquí
        console.error('Error de login:', error);
        window.showMessage('Usuario o contraseña incorrectos.', 'error');
    }
}

// Función para manejar el cierre de sesión
function handleLogout() {
    if (confirm("¿Estás seguro de que deseas cerrar sesión?")) {
        localStorage.removeItem('currentUser');
        window.location.href = 'login.html';
    }
}

// Función para actualizar la información del usuario en el dashboard
function updateUserInfo(user) {
    const userNameEl = document.getElementById('userName');
    const userRoleEl = document.getElementById('userRole');

    if (userNameEl) userNameEl.textContent = user.username;
    if (userRoleEl) userRoleEl.textContent = user.rol;
}

// Función para configurar la interfaz (sidebar) según el rol
function setupUIForRole(rol) {
    const allTabs = ['instituciones', 'docentes', 'matriculas', 'academicos', 'calificaciones', 'reportes', 'usuarios', 'backup'];
    allTabs.forEach(hideMenuItem);

    const user = window.currentUser;

    if (rol === 'directivo' || rol === 'administrador') {
        allTabs.forEach(showMenuItem);
    } else if (rol === 'docente') {
        showMenuItem('dashboard');

        if (user && user.permiso_matricula === 1) {
            showMenuItem('matriculas');
        }

        showMenuItem('calificaciones');
        showMenuItem('reportes');
    } else if (rol === 'secretaria') {
        showMenuItem('dashboard');
        showMenuItem('instituciones');
        showMenuItem('matriculas');
        showMenuItem('academicos');
        showMenuItem('usuarios');
    }

    // El módulo de backup, al depender de LocalStorage, ya no es funcional en un entorno centralizado.
    // Lo ocultamos a menos que se implemente una API de respaldo.
    hideMenuItem('backup');
}

// Oculta un elemento del menú
function hideMenuItem(tabName) {
    const menuItem = document.querySelector(`.menu-item[data-tab="${tabName}"]`);
    if (menuItem) {
        menuItem.style.display = 'none';
    }
}

// Muestra un elemento del menú
function showMenuItem(tabName) {
    const menuItem = document.querySelector(`.menu-item[data-tab="${tabName}"]`);
    if (menuItem) {
        menuItem.style.display = 'block';
    }
}

// Función para depurar usuarios (ya no es relevante en el front-end)
function debugUsers() {
    console.warn("La función debugUsers() ya no está disponible en el cliente. Use la API.");
    return [];
}