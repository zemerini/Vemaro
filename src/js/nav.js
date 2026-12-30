/**
 * Shared site navigation, sticky header state, and native <dialog> mobile drawer.
 */
export function initNav() {
  const header = document.getElementById('siteHeader');
  const openBtn = document.getElementById('mobileMenuBtn');
  const closeBtn = document.getElementById('mobileCloseBtn');
  const drawer = document.getElementById('mobileDrawer');

  if (header) {
    const syncHeaderScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    };

    syncHeaderScroll();
    window.addEventListener('scroll', syncHeaderScroll, { passive: true });
  }

  if (!drawer || !openBtn) {
    return;
  }

  const restoreFocus = () => {
    openBtn.setAttribute('aria-expanded', 'false');
    if (typeof openBtn.focus === 'function') {
      openBtn.focus();
    }
  };

  const openDrawer = () => {
    if (typeof drawer.showModal === 'function') {
      if (!drawer.open) {
        drawer.showModal();
      }
    } else {
      drawer.setAttribute('open', '');
    }
    openBtn.setAttribute('aria-expanded', 'true');
  };

  const closeDrawer = () => {
    if (typeof drawer.close === 'function' && drawer.open) {
      drawer.close();
    } else {
      drawer.removeAttribute('open');
      restoreFocus();
    }
  };

  openBtn.addEventListener('click', openDrawer);

  if (closeBtn) {
    closeBtn.addEventListener('click', closeDrawer);
  }

  drawer.addEventListener('close', () => {
    restoreFocus();
  });

  // Close when clicking the backdrop outside the inner drawer panel.
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) {
      closeDrawer();
    }
  });

  // Close drawer when following a navigation or contact link inside it.
  drawer.querySelectorAll('a[href]').forEach((link) => {
    link.addEventListener('click', () => {
      if (drawer.open) {
        drawer.close();
      }
    });
  });

  // Automatically close drawer when crossing into desktop navigation layout.
  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const onDesktopChange = (event) => {
    if (event.matches && drawer.open) {
      drawer.close();
    }
  };

  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', onDesktopChange);
  }
}
