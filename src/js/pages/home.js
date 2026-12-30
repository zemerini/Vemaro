/**
 * Home page module: keeps initial HTML/LCP unblocked, wires chapter rail
 * navigation with fallback support, and lazily boots the storyboard/WebGL scene.
 */
function setupChapterNavigation(chapters, chapterButtons, fallbackFigures, progressBar) {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setActiveChapter = (chapterIndex) => {
    chapterButtons.forEach((btn) => {
      const isActive = btn.dataset.chapterJump === String(chapterIndex);
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    fallbackFigures.forEach((fig) => {
      const isActive = fig.dataset.fallbackChapter === String(chapterIndex);
      fig.classList.toggle('is-active', isActive);
    });

    if (progressBar && chapters.length > 0) {
      const ratio = Math.min(1, Math.max(0, chapterIndex / chapters.length));
      progressBar.style.transform = `scaleY(${ratio})`;
    }
  };

  chapterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetNum = btn.dataset.chapterJump;
      const targetEl = chapters.find((el) => el.dataset.chapter === targetNum);
      if (targetEl) {
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  });

  // Smooth jump for in-page chapter links (e.g. "Leistungen entdecken").
  document.querySelectorAll('a[href^="#kapitel-"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const hash = link.getAttribute('href');
      if (!hash || hash.length < 2) {
        return;
      }
      const targetEl = document.getElementById(hash.slice(1));
      if (targetEl) {
        event.preventDefault();
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  });

  setActiveChapter(1);

  if (!('IntersectionObserver' in window) || chapters.length === 0) {
    return () => {};
  }

  const observer = new IntersectionObserver(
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
    }
  );

  chapters.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}

export function initHomePage() {
  const storyShell = document.getElementById('storyShell');
  const storyStage = document.getElementById('storyStage');
  const canvas = document.getElementById('vemaro-canvas');
  const fallback = document.getElementById('storyFallback');
  const progressBar = document.getElementById('chapterProgress');
  const chapterButtons = Array.from(document.querySelectorAll('[data-chapter-jump]'));
  const chapters = Array.from(document.querySelectorAll('[data-chapter]'));
  const fallbackFigures = Array.from(document.querySelectorAll('[data-fallback-chapter]'));

  if (!storyShell || chapters.length === 0) {
    return;
  }

  const cleanupFallbackObserver = setupChapterNavigation(
    chapters,
    chapterButtons,
    fallbackFigures,
    progressBar
  );

  // Defer storyboard / WebGL imports to keep hero HTML rendering immediate.
  window.requestAnimationFrame(() => {
    import('../motion/storyboard.js')
      .then((mod) => {
        if (typeof mod.initStoryboard === 'function') {
          const handle = mod.initStoryboard({
            shell: storyShell,
            stage: storyStage,
            canvas,
            fallbackEl: fallback,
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
