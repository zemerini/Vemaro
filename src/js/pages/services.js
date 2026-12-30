/**
 * Services page module (`leistungen.html`):
 * Keeps crisp SVG `.is-fallback` frames visible by default, and enhances ALL 4
 * `.service-3d-frame[data-service-scene]` showcases simultaneously using the
 * single-context scissor renderer (`ServicePreview.js`) when WebGL is supported
 * and `prefers-reduced-motion` is inactive.
 */
export function initServicesPage() {
  const root = document.getElementById('servicesShowcaseRoot');
  const canvas = document.getElementById('services-shared-canvas');
  const frames = Array.from(document.querySelectorAll('.service-3d-frame[data-service-scene]'));
  const sections = Array.from(document.querySelectorAll('[data-service-section]'));

  const markAllFallback = () => {
    frames.forEach((frame) => {
      frame.classList.add('is-fallback');
      frame.classList.remove('is-webgl-active');
    });
  };

  // Highlight active service section gently on scroll (works with or without WebGL)
  if (sections.length > 0) {
    sections[0].classList.add('is-active');
    if ('IntersectionObserver' in window) {
      const sectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible.length > 0) {
            const activeKey = visible[0].target.dataset.serviceSection;
            sections.forEach((sec) => {
              sec.classList.toggle('is-active', sec.dataset.serviceSection === activeKey);
            });
          }
        },
        {
          threshold: [0.25, 0.55],
          rootMargin: '-20% 0px -25% 0px',
        },
      );
      sections.forEach((sec) => sectionObserver.observe(sec));
    }
  }

  // Smooth anchor scroll for in-page jump links
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const hash = link.getAttribute('href');
      if (!hash || hash.length < 2) return;
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  if (!canvas || frames.length === 0) {
    markAllFallback();
    return;
  }

  window.requestAnimationFrame(async () => {
    try {
      const capMod = await import('../webgl/capabilities.js').catch(() => null);
      const caps =
        capMod && typeof capMod.detectCapabilities === 'function'
          ? capMod.detectCapabilities()
          : {
              tier: reducedMotion ? 'none' : 'medium',
              reducedMotion,
              webgl: { supported: true },
            };

      if (!caps || caps.tier === 'none' || caps.reducedMotion || !caps.webgl?.supported) {
        markAllFallback();
        return;
      }

      const previewMod = await import('../webgl/ServicePreview.js');
      if (typeof previewMod.initServicePreview === 'function') {
        const previewController = previewMod.initServicePreview({
          root,
          canvas,
          frames,
        });
        window.addEventListener('pagehide', () => previewController?.destroy?.(), { once: true });
      } else {
        markAllFallback();
      }
    } catch {
      markAllFallback();
    }
  });
}
