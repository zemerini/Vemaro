/**
 * Static & legal page enhancer: highlights the active section inside sticky
 * table-of-contents sidebars on Datenschutz/Impressum.
 */
export function initStaticPage() {
  const tocLinks = Array.from(document.querySelectorAll('.legal-toc a[href^="#"]'));
  if (tocLinks.length === 0 || !('IntersectionObserver' in window)) {
    return;
  }

  const targetMap = new Map();
  tocLinks.forEach((link) => {
    const id = link.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (target) {
      targetMap.set(target, link);
    }
  });

  if (targetMap.size === 0) {
    return;
  }

  const setActive = (activeLink) => {
    tocLinks.forEach((link) => {
      const isCurrent = link === activeLink;
      link.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0) {
        const link = targetMap.get(visible[0].target);
        if (link) {
          setActive(link);
        }
      }
    },
    {
      threshold: [0, 0.25],
      rootMargin: '-12% 0px -70% 0px',
    }
  );

  targetMap.forEach((_, target) => observer.observe(target));
}
