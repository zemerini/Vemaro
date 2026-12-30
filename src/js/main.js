import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '../css/index.css';

import { initNav } from './nav.js';

function initPageModule() {
  const page = document.body?.dataset?.page || '';

  switch (page) {
    case 'home':
      import('./pages/home.js')
        .then((mod) => mod.initHomePage?.())
        .catch(() => {
          // Storyboard/WebGL enhancements are progressive; HTML fallbacks remain usable.
        });
      break;
    case 'services':
      import('./pages/services.js')
        .then((mod) => mod.initServicesPage?.())
        .catch(() => {
          // SVG fallbacks remain active if 3D preview cannot initialize.
        });
      break;
    case 'career':
      import('./pages/career.js')
        .then((mod) => mod.initCareerPageModule?.())
        .catch(() => {});
      break;
    case 'contact':
      import('./pages/contact.js')
        .then((mod) => mod.initContactPage?.())
        .catch(() => {});
      break;
    case 'about':
    case 'thanks':
    case 'imprint':
    case 'privacy':
      import('./pages/static.js')
        .then((mod) => mod.initStaticPage?.())
        .catch(() => {});
      break;
    default:
      break;
  }
}

initNav();
initPageModule();
