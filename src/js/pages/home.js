/**
 * Home page module (`index.html`):
 * Keeps initial HTML/LCP completely unblocked, wires fallback timeline
 * navigation matching the exact `#storyTimeline` / `#storyMobileTimeline`
 * contract, and lazily boots `storyboard.js` + WebGL.
 */
function setupFallbackNavigation(storyShell, chapters, fallbackFigures) {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktopTimeline = document.getElementById('storyTimeline');
  const mobileTimeline = document.getElementById('storyMobileTimeline');
  const timelineFill = document.getElementById('timelineFill');
  const mobileTimelineFill = document.getElementById('mobileTimelineFill');
  const desktopItems = Array.from(document.querySelectorAll('.story-timeline-item[data-timeline-target]'));
  const mobileButtons = Array.from(document.querySelectorAll('.story-mobile-btn[data-chapter-jump]'));
  const legacyButtons = Array.from(document.querySelectorAll('[data-chapter-jump]:not(.story-mobile-btn)'));
  const legacyProgressBar = document.getElementById('chapterProgress');

  const cleanupListeners = [];

  const setActiveChapter = (chapterIndex) => {
    const isService = chapterIndex >= 2 && chapterIndex <= 5;
    const serviceRatio = Math.max(0, Math.min(1, (chapterIndex - 2) / 3));

    desktopItems.forEach((item) => {
      const isActive = isService && item.getAttribute('data-timeline-target') === String(chapterIndex);
      item.classList.toggle('is-active', isActive);
      if (isActive) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });

    mobileButtons.forEach((btn) => {
      const isActive = isService && btn.getAttribute('data-chapter-jump') === String(chapterIndex);
      btn.classList.toggle('is-active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });

    legacyButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-chapter-jump') === String(chapterIndex);
      btn.classList.toggle('is-active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });

    fallbackFigures.forEach((fig) => {
      fig.classList.toggle('is-active', fig.dataset.fallbackChapter === String(chapterIndex));
    });

    if (timelineFill) {
      timelineFill.style.transformOrigin = 'top center';
      timelineFill.style.transform = `scaleY(${serviceRatio})`;
    }
    if (mobileTimelineFill) {
      mobileTimelineFill.style.transformOrigin = 'left center';
      mobileTimelineFill.style.transform = `scaleX(${serviceRatio})`;
    }
    if (legacyProgressBar && chapters.length > 0) {
      const ratio = Math.min(1, Math.max(0, chapterIndex / chapters.length));
      legacyProgressBar.style.transformOrigin = 'top center';
      legacyProgressBar.style.transform = `scaleY(${ratio})`;
    }
  };

  const bindJump = (el, attr) => {
    const handler = (event) => {
      const targetNum = el.getAttribute(attr);
      const targetEl = chapters.find((c) => c.dataset.chapter === targetNum);
      if (targetEl) {
        event.preventDefault();
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    };
    el.addEventListener('click', handler);
    cleanupListeners.push(() => el.removeEventListener('click', handler));
  };

  desktopItems.forEach((el) => bindJump(el, 'data-timeline-target'));
  mobileButtons.forEach((el) => bindJump(el, 'data-chapter-jump'));
  legacyButtons.forEach((el) => bindJump(el, 'data-chapter-jump'));

  // Smooth jump for in-page chapter links (e.g. "Leistungen entdecken").
  document.querySelectorAll('a[href^="#kapitel-"]').forEach((link) => {
    const handler = (event) => {
      const hash = link.getAttribute('href');
      if (!hash || hash.length < 2) return;
      const targetEl = document.getElementById(hash.slice(1));
      if (targetEl) {
        event.preventDefault();
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    };
    link.addEventListener('click', handler);
    cleanupListeners.push(() => link.removeEventListener('click', handler));
  });

  setActiveChapter(1);

  if (!('IntersectionObserver' in window) || chapters.length === 0) {
    return () => cleanupListeners.forEach((fn) => fn());
  }

  const chapterObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

      if (visible.length > 0) {
        const chapterNum = Number(visible[0].target.dataset.chapter || 1);
        setActiveChapter(chapterNum);
      }
    },
    {
      threshold: [0.25, 0.5, 0.75],
      rootMargin: '-15% 0px -25% 0px',
    },
  );
  chapters.forEach((el) => chapterObserver.observe(el));

  const shellObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rect = entry.boundingClientRect;
      const vh = window.innerHeight || 900;
      const show = entry.isIntersecting && rect.top < vh * 0.45 && rect.bottom > vh * 0.68;
      if (desktopTimeline) desktopTimeline.classList.toggle('is-visible', show);
      if (mobileTimeline) mobileTimeline.classList.toggle('is-visible', show);
    },
    { threshold: [0, 0.05, 0.15, 0.5] },
  );
  shellObserver.observe(storyShell);

  return () => {
    chapterObserver.disconnect();
    shellObserver.disconnect();
    cleanupListeners.forEach((fn) => fn());
  };
}

export function initHomePage() {
  const storyShell = document.getElementById('storyShell');
  const storyStage = document.getElementById('storyStage');
  const canvas = document.getElementById('vemaro-canvas');
  const fallbackEl = document.getElementById('storyFallback');
  const chapters = Array.from(document.querySelectorAll('[data-chapter]'));
  const fallbackFigures = Array.from(document.querySelectorAll('[data-fallback-chapter]'));

  if (!storyShell || chapters.length === 0) {
    return;
  }

  const cleanupFallbackObserver = setupFallbackNavigation(
    storyShell,
    chapters,
    fallbackFigures,
  );

  // Defer storyboard / WebGL imports to keep hero HTML LCP unblocked.
  window.requestAnimationFrame(() => {
    import('../motion/storyboard.js')
      .then((mod) => {
        if (typeof mod.initStoryboard === 'function') {
          const handle = mod.initStoryboard({
            shell: storyShell,
            stage: storyStage,
            canvas,
            fallbackEl,
            onFallbackChange(isFallback) {
              if (storyStage) {
                storyStage.classList.toggle('is-fallback', Boolean(isFallback));
              }
            },
          });
          if (handle && typeof handle.destroy === 'function') {
            cleanupFallbackObserver();
            window.addEventListener('pagehide', () => handle.destroy(), { once: true });
          }
        }
      })
      .catch(() => {
        // Leave static SVG fallbacks and IntersectionObserver active cleanly.
      });
  });
}
