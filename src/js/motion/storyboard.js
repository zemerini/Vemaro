/**
 * Vemaro 2027 — Scroll-Driven 6-Chapter Storyboard (`storyboard.js`)
 *
 * Connects GSAP 3.15 ScrollTrigger (bidirectional scrub, NO scroll hijacking)
 * with VemaroExperience when WebGL is available and reduced motion is off,
 * or drives graceful SVG fallback layers (`[data-fallback-chapter="1..6"]`).
 *
 * Synchronized DOM contracts:
 * - Desktop timeline: `#storyTimeline`, `#timelineFill`, `.story-timeline-item[data-timeline-target="2..5"]`
 * - Mobile timeline:  `#storyMobileTimeline`, `#mobileTimelineFill`, `.story-mobile-btn[data-chapter-jump="2..5"]`
 * - Company reveal:   `#fuer-unternehmen [data-company-reveal]`
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { detectCapabilities } from '../webgl/capabilities.js';
import { VemaroExperience } from '../webgl/Experience.js';

gsap.registerPlugin(ScrollTrigger);

const CHAPTER_BG_HEX = [
  '#FAFBFD', // 1: Hero
  '#F4F7FC', // 2: Kassenkräfte (01)
  '#FAFBFD', // 3: Warenverräumung (02)
  '#F2F5FA', // 4: Lagerhelfer (03)
  '#FFFFFF', // 5: Reinigungskräfte (04)
  '#EEF3FF', // 6: Übersicht
];

const CHAPTER_ID_BY_NUM = {
  2: 'kapitel-kasse',
  3: 'kapitel-waren',
  4: 'kapitel-lager',
  5: 'kapitel-reinigung',
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/**
 * Maps full 6-chapter storyboard progress [0..1] onto the 4 service chapters
 * (ch 2 = 0.20 → ch 5 = 0.80) for the Electric Blue timeline fill bars.
 */
function computeServiceProgress(storyProgress) {
  return clamp01((storyProgress - 0.2) / 0.6);
}

/**
 * Updates active chapter indicators, Electric Blue timeline fill bars,
 * fallback SVG layers, and stage background token.
 */
function updateChapterUI({
  shell,
  fallbackEl,
  desktopTimelineItems,
  mobileTimelineBtns,
  legacyRailButtons,
  timelineFill,
  mobileTimelineFill,
  legacyProgressBar,
  sections,
  activeChapter,
  progress,
  useFallback,
}) {
  const clampedChapter = Math.max(1, Math.min(6, activeChapter));
  const isServiceChapter = clampedChapter >= 2 && clampedChapter <= 5;
  const serviceRatio = computeServiceProgress(progress);

  if (shell) {
    shell.setAttribute('data-active-chapter', String(clampedChapter));
    if (useFallback) {
      shell.style.setProperty('--stage-bg', CHAPTER_BG_HEX[clampedChapter - 1] || '#FAFBFD');
    }
  }

  // Desktop timeline buttons (`01`..`04` for chapters 2..5; cleared on Hero & Overview)
  for (const item of desktopTimelineItems) {
    const num = Number(item.getAttribute('data-timeline-target'));
    const isActive = isServiceChapter && num === clampedChapter;
    item.classList.toggle('is-active', isActive);
    if (isActive) {
      item.setAttribute('aria-current', 'step');
    } else {
      item.removeAttribute('aria-current');
    }
  }

  // Mobile timeline buttons (`01`..`04` for chapters 2..5; cleared on Hero & Overview)
  for (const btn of mobileTimelineBtns) {
    const num = Number(btn.getAttribute('data-chapter-jump'));
    const isActive = isServiceChapter && num === clampedChapter;
    btn.classList.toggle('is-active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'step');
    } else {
      btn.removeAttribute('aria-current');
    }
  }

  // Optional legacy chapter rail buttons if present
  for (const btn of legacyRailButtons) {
    const num = Number(btn.getAttribute('data-chapter-jump'));
    const isActive = num === clampedChapter;
    btn.classList.toggle('is-active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'step');
    } else {
      btn.removeAttribute('aria-current');
    }
  }

  // Mark active chapter section for CSS transitions
  for (const sec of sections) {
    const num = Number(sec.getAttribute('data-chapter'));
    sec.classList.toggle('is-active', num === clampedChapter);
  }

  // Smooth bidirectional Electric Blue progress fill bars
  if (timelineFill) {
    timelineFill.style.transformOrigin = 'top center';
    timelineFill.style.transform = `scaleY(${serviceRatio})`;
  }
  if (mobileTimelineFill) {
    mobileTimelineFill.style.transformOrigin = 'left center';
    mobileTimelineFill.style.transform = `scaleX(${serviceRatio})`;
  }
  if (legacyProgressBar) {
    legacyProgressBar.style.transformOrigin = 'top center';
    legacyProgressBar.style.transform = `scaleY(${clamp01(Math.max(0.04, progress))})`;
  }

  // Synchronize SVG fallback layers when active
  if (fallbackEl) {
    const layers = fallbackEl.querySelectorAll('[data-fallback-chapter]');
    for (const layer of layers) {
      const num = Number(layer.getAttribute('data-fallback-chapter'));
      const active = num === clampedChapter;
      layer.classList.toggle('is-active', active);
      layer.setAttribute('aria-hidden', active ? 'false' : 'true');
    }
  }
}

/**
 * Initializes the full 6-chapter storytelling shell.
 *
 * @param {{
 *   shell: HTMLElement,
 *   stage?: HTMLElement | null,
 *   canvas?: HTMLCanvasElement | null,
 *   fallbackEl?: HTMLElement | null,
 *   onFallbackChange?: (isFallback: boolean) => void
 * }} config
 * @returns {{ destroy: () => void }}
 */
export function initStoryboard({ shell, stage = null, canvas = null, fallbackEl = null, onFallbackChange = null }) {
  if (!shell) {
    return { destroy() {} };
  }

  const caps = detectCapabilities();
  const sections = Array.from(shell.querySelectorAll('[data-chapter]'));

  // Exact timeline DOM contract
  const desktopTimeline = document.getElementById('storyTimeline');
  const mobileTimeline = document.getElementById('storyMobileTimeline');
  const timelineFill = document.getElementById('timelineFill');
  const mobileTimelineFill = document.getElementById('mobileTimelineFill');
  const desktopTimelineItems = Array.from(
    document.querySelectorAll('.story-timeline-item[data-timeline-target]'),
  );
  const mobileTimelineBtns = Array.from(
    document.querySelectorAll('.story-mobile-btn[data-chapter-jump]'),
  );

  // Backwards-compatible legacy hooks if markup still exposes them
  const legacyRailButtons = Array.from(
    document.querySelectorAll('[data-chapter-jump]:not(.story-mobile-btn)'),
  );
  const legacyProgressBar = document.getElementById('chapterProgress');

  let experience = null;
  let usingFallback = caps.tier === 'none' || !canvas;
  let activeChapter = 1;
  let currentProgress = 0;

  const setTimelinesVisible = (visible) => {
    const show = Boolean(visible);
    if (desktopTimeline) {
      desktopTimeline.classList.toggle('is-visible', show);
      desktopTimeline.setAttribute('aria-hidden', show ? 'false' : 'true');
    }
    if (mobileTimeline) {
      mobileTimeline.classList.toggle('is-visible', show);
      mobileTimeline.setAttribute('aria-hidden', show ? 'false' : 'true');
    }
  };

  const syncUI = () => {
    updateChapterUI({
      shell,
      fallbackEl,
      desktopTimelineItems,
      mobileTimelineBtns,
      legacyRailButtons,
      timelineFill,
      mobileTimelineFill,
      legacyProgressBar,
      sections,
      activeChapter,
      progress: currentProgress,
      useFallback: usingFallback,
    });
  };

  const setFallbackMode = (active) => {
    usingFallback = active;
    shell.classList.toggle('is-fallback', active);
    if (stage) stage.classList.toggle('is-fallback', active);
    if (fallbackEl) {
      fallbackEl.hidden = !active;
      fallbackEl.classList.toggle('is-active', active);
    }
    if (canvas) {
      canvas.style.opacity = active ? '0' : '1';
      canvas.setAttribute('aria-hidden', active ? 'true' : 'false');
    }
    if (onFallbackChange) onFallbackChange(active);
    syncUI();
  };

  // Mount WebGL experience if supported & reduced motion is off
  if (!usingFallback && canvas) {
    try {
      experience = new VemaroExperience({
        canvas,
        shell,
        fallbackEl,
        tier: caps.tier,
        onContextChange: (lost) => {
          setFallbackMode(lost);
        },
      });
      setFallbackMode(false);
    } catch {
      experience = null;
      setFallbackMode(true);
    }
  } else {
    setFallbackMode(true);
  }

  // Smooth click/keyboard jump handlers for all timeline buttons (zero scroll hijacking)
  const clickHandlers = [];
  const bindJumpButton = (el, targetAttr) => {
    const handler = (e) => {
      const targetNum = Number(el.getAttribute(targetAttr));
      const targetId = CHAPTER_ID_BY_NUM[targetNum];
      const targetSec =
        (targetId ? document.getElementById(targetId) : null) ||
        sections.find((s) => Number(s.getAttribute('data-chapter')) === targetNum);
      if (targetSec) {
        e.preventDefault();
        targetSec.scrollIntoView({
          behavior: caps.reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    };
    const keyHandler = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        handler(e);
      }
    };
    el.addEventListener('click', handler);
    if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
      el.addEventListener('keydown', keyHandler);
    }
    clickHandlers.push({ el, handler, keyHandler });
  };

  for (const item of desktopTimelineItems) bindJumpButton(item, 'data-timeline-target');
  for (const btn of mobileTimelineBtns) bindJumpButton(btn, 'data-chapter-jump');
  for (const btn of legacyRailButtons) bindJumpButton(btn, 'data-chapter-jump');

  const handleProgress = (progress) => {
    currentProgress = clamp01(progress);
    const idx = Math.min(5, Math.max(0, Math.round(currentProgress * 5)));
    activeChapter = idx + 1;

    if (experience && !usingFallback) {
      experience.setState(currentProgress, idx);
    }

    syncUI();
  };

  // Visibility gating strictly inside `#storyShell` (fades out cleanly before `#fuer-unternehmen`)
  let storyVisibilityIO = null;
  const setupVisibilityGate = () => {
    if ('IntersectionObserver' in window) {
      storyVisibilityIO = new IntersectionObserver(
        (obsEntries) => {
          const entry = obsEntries[0];
          if (!entry) return;
          const rect = entry.boundingClientRect;
          const vh = window.innerHeight || 900;
          // Show only while shell meaningfully occupies the viewport & before bottom clears past upper-mid
          const inStory = entry.isIntersecting && rect.top < vh * 0.45 && rect.bottom > vh * 0.68;
          setTimelinesVisible(inStory);
        },
        { threshold: [0, 0.05, 0.15, 0.5] },
      );
      storyVisibilityIO.observe(shell);
    }
  };

  const mm = gsap.matchMedia();

  // Reduced motion: discrete chapter tracking + visibility gating (no scrubbed motion or fade-ins)
  mm.add('(prefers-reduced-motion: reduce)', () => {
    ScrollTrigger.create({
      id: 'vemaro-timeline-visibility-reduced',
      trigger: shell,
      start: 'top 35%',
      end: 'bottom 68%',
      onEnter: () => setTimelinesVisible(true),
      onLeave: () => setTimelinesVisible(false),
      onEnterBack: () => setTimelinesVisible(true),
      onLeaveBack: () => setTimelinesVisible(false),
      onRefresh: (self) => setTimelinesVisible(self.isActive),
    });

    sections.forEach((sec) => {
      const num = Number(sec.getAttribute('data-chapter')) || 1;
      ScrollTrigger.create({
        trigger: sec,
        start: 'top 60%',
        end: 'bottom 40%',
        onEnter: () => {
          activeChapter = num;
          currentProgress = (num - 1) / Math.max(1, sections.length - 1);
          syncUI();
        },
        onEnterBack: () => {
          activeChapter = num;
          currentProgress = (num - 1) / Math.max(1, sections.length - 1);
          syncUI();
        },
      });
    });

    return () => {};
  });

  // Full motion: bidirectional ScrollTrigger scrub + visibility gating + company reveal
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Timeline visibility strictly gated to `#storyShell`
    ScrollTrigger.create({
      id: 'vemaro-timeline-visibility',
      trigger: shell,
      start: 'top 25%',
      end: 'bottom 68%',
      refreshPriority: 20,
      onEnter: () => setTimelinesVisible(true),
      onLeave: () => setTimelinesVisible(false),
      onEnterBack: () => setTimelinesVisible(true),
      onLeaveBack: () => setTimelinesVisible(false),
      onRefresh: (self) => setTimelinesVisible(self.isActive),
    });

    // Master bidirectional ScrollTrigger driving the 3D scene & Electric Blue timeline fill
    ScrollTrigger.create({
      id: 'vemaro-story-master',
      trigger: shell,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      refreshPriority: 15,
      onUpdate: (self) => {
        handleProgress(self.progress);
      },
      onRefresh: (self) => {
        handleProgress(self.progress);
      },
    });

    // Per-chapter precise active tracking so timeline buttons snap accurately
    sections.forEach((sec, index) => {
      const num = Number(sec.getAttribute('data-chapter')) || index + 1;
      ScrollTrigger.create({
        id: `vemaro-chapter-${num}`,
        trigger: sec,
        start: 'top 55%',
        end: 'bottom 45%',
        refreshPriority: 10 - index,
        onEnter: () => {
          activeChapter = num;
          syncUI();
        },
        onEnterBack: () => {
          activeChapter = num;
          syncUI();
        },
      });
    });

    // Gentle non-hijacking entrance animation for chapter text panels
    const chapterCards = shell.querySelectorAll('.chapter-panel, [data-chapter-reveal]');
    chapterCards.forEach((card) => {
      gsap.fromTo(
        card,
        { opacity: 0.72, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: card,
            start: 'top 86%',
            toggleActions: 'play none none reverse',
          },
        },
      );
    });

    // Subtle ScrollTrigger entrance animations on `#fuer-unternehmen [data-company-reveal]`
    // Strictly inside no-preference media query so reduced-motion & no-JS stay 100% readable!
    const companyReveals = document.querySelectorAll('#fuer-unternehmen [data-company-reveal]');
    companyReveals.forEach((el, idx) => {
      gsap.fromTo(
        el,
        { y: 20, opacity: 0.01 },
        {
          y: 0,
          opacity: 1,
          duration: 0.62,
          delay: Math.min(idx * 0.06, 0.24),
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        },
      );
    });

    return () => {};
  });

  // Only start IntersectionObserver fallback if GSAP ScrollTrigger isn't actively gating
  if (!desktopTimeline && !mobileTimeline) {
    setupVisibilityGate();
  }

  // Initial sync after layout settles
  setTimelinesVisible(false);
  syncUI();

  // Refresh ScrollTrigger once fonts finish loading so measurements are exact
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      ScrollTrigger.refresh();
    });
  }

  return {
    destroy() {
      mm.revert();
      if (storyVisibilityIO) {
        storyVisibilityIO.disconnect();
        storyVisibilityIO = null;
      }
      for (const { el, handler, keyHandler } of clickHandlers) {
        el.removeEventListener('click', handler);
        if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
          el.removeEventListener('keydown', keyHandler);
        }
      }
      if (experience) {
        experience.dispose();
        experience = null;
      }
    },
  };
}
