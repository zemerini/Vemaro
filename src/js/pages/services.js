/**
 * Services page module: keeps SVG fallbacks active by default and enhances
 * desktop viewports with the interactive ServicePreview canvas when available.
 */
export function initServicesPage() {
  const stage = document.getElementById('servicesStage');
  const canvas = document.getElementById('services-canvas');
  const sections = Array.from(document.querySelectorAll('[data-service-section]'));

  if (sections.length === 0) {
    return;
  }

  let previewController = null;

  const setActiveService = (serviceKey) => {
    sections.forEach((sec) => {
      sec.classList.toggle('is-active', sec.dataset.serviceSection === serviceKey);
    });
    if (!previewController) {
      return;
    }
    if (typeof previewController.setService === 'function') {
      previewController.setService(serviceKey);
    } else if (typeof previewController.setActiveService === 'function') {
      previewController.setActiveService(serviceKey);
    } else if (typeof previewController.update === 'function') {
      previewController.update(serviceKey);
    }
  };

  setActiveService(sections[0].dataset.serviceSection);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const key = visible[0].target.dataset.serviceSection;
          if (key) {
            setActiveService(key);
          }
        }
      },
      {
        threshold: [0.25, 0.55],
        rootMargin: '-20% 0px -25% 0px',
      }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  if (!desktopQuery.matches || !canvas || !stage) {
    if (stage) {
      stage.classList.add('is-fallback');
    }
    return;
  }

  window.requestAnimationFrame(async () => {
    try {
      const capMod = await import('../webgl/capabilities.js').catch(() => null);
      const caps =
        capMod && typeof capMod.detectCapabilities === 'function'
          ? capMod.detectCapabilities()
          : {
              tier: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'medium',
              reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
              webgl: { supported: true },
            };

      if (!caps || caps.tier === 'none' || caps.reducedMotion || !caps.webgl?.supported) {
        stage.classList.add('is-fallback');
        return;
      }

      const previewMod = await import('../webgl/ServicePreview.js');
      if (typeof previewMod.initServicePreview === 'function') {
        previewController = previewMod.initServicePreview({
          stage,
          canvas,
          sections,
        });
        window.addEventListener('pagehide', () => previewController?.destroy?.(), { once: true });
      } else {
        stage.classList.add('is-fallback');
      }
    } catch {
      stage.classList.add('is-fallback');
    }
  });
}
