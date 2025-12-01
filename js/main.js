// js/main.js
document.addEventListener('DOMContentLoaded', function() {
    
    // --- LÓGICA DEL MENÚ (SIDEBAR) ---
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle'); // Botón en el menú
    const mobileSidebarToggle = document.getElementById('mobileSidebarToggle'); // Botón en el header
    const mainContent = document.querySelector('.main-content');

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('sidebar-collapsed');
            mainContent.classList.toggle('sidebar-collapsed');
        });
    }
    if (mobileSidebarToggle) {
        mobileSidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('sidebar-mobile-active');
        });
    }

    // --- LÓGICA DE NAVEGACIÓN POR PESTAÑAS ---
    const menuItems = document.querySelectorAll('.menu-item');
    const tabContents = document.querySelectorAll('.tab-content');
    const pageTitle = document.getElementById('pageTitle');

    menuItems.forEach(item => {
        item.addEventListener('click', function(event) {
            // Si el item contiene un enlace con href real (no '#'), permitir la navegación normal
            const link = this.querySelector('a.menu-link');
            const href = link ? (link.getAttribute('href') || '').trim() : '';
            if (href && href !== '#') {
                // Dejar que el navegador gestione el enlace (por ejemplo abrir en nueva pestaña si tiene target)
                return;
            }
            event.preventDefault(); 
            const tabName = this.getAttribute('data-tab');
            const targetTabContent = document.getElementById(tabName + '-tab');
            menuItems.forEach(i => i.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            if (targetTabContent) {
                targetTabContent.classList.add('active');
            }
            const menuText = this.querySelector('.menu-text').textContent;
            pageTitle.textContent = menuText;
            if (sidebar.classList.contains('sidebar-mobile-active')) {
                sidebar.classList.remove('sidebar-mobile-active');
            }
        });
    });

    // --- LÓGICA DE NOTIFICACIONES (MEJORADA) ---
    const notificationBell = document.getElementById('notificationBell');
    const notificationPanel = document.getElementById('notificationPanel');

    if (notificationBell && notificationPanel) {
        // No depender exclusivamente de una variable; derivamos siempre del DOM
        function openNotifications() {
            // show panel (use inline style for reliability) and add class for styling
            notificationPanel.style.display = 'flex';
            notificationPanel.classList.add('active');
            notificationBell.classList.add('open');
            console.log('Notifications opened');
        }

        function closeNotifications() {
            // hide panel reliably
            notificationPanel.style.display = 'none';
            notificationPanel.classList.remove('active');
            notificationBell.classList.remove('open');
            console.log('Notifications closed');
        }

        // Toggle al hacer clic en la campana (usar el estado actual del DOM)
        notificationBell.addEventListener('click', function(event) {
            event.stopPropagation();
            const isOpen = notificationPanel.classList.contains('active');
            if (isOpen) {
                closeNotifications();
            } else {
                openNotifications();
            }
        });

        // Evitar que clics dentro del panel cierren el mismo
        notificationPanel.addEventListener('click', function(event) {
            event.stopPropagation();
        });

        // Cerrar al hacer clic fuera del panel o al presionar ESC
        document.addEventListener('click', function(event) {
            const panelIsOpen = notificationPanel.classList.contains('active');
            if (!panelIsOpen) return;
            const clickedInsidePanel = event.target.closest && (event.target.closest('#notificationPanel') || event.target.closest('#notificationBell'));
            if (!clickedInsidePanel) closeNotifications();
        });

        document.addEventListener('keydown', function(event) {
            const panelIsOpen = notificationPanel.classList.contains('active');
            if (panelIsOpen && (event.key === 'Escape' || event.key === 'Esc')) {
                closeNotifications();
            }
        });
    }

});