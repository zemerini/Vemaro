/**
 * Vemaro 2027 — Scroll-Driven 6-Chapter Storyboard (`storyboard.js`)
 *
 * Connects GSAP 3.15 ScrollTrigger (bidirectional scrub, NO scroll hijacking)
 * with VemaroExperience when WebGL is available and reduced motion is off,
 * or drives the graceful SVG fallback layers (`[data-fallback-chapter="1..6"]`)
 * otherwise. Always preserves native keyboard scrolling, chapter rail jumps,
 * and smooth `--stage-bg` atmosphere transitions.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { detectCapabilities } from '../webgl/capabilities.js';
import { VemaroExperience } from '../webgl/Experience.js';

gsap.registerPlugin(ScrollTrigger);

const CHAPTER_BG_HEX = [
  '#FAFBFD', // 1: Hero
  '#F4F7FC', // 2: Kassenkräfte
  '#FAFBFD', // 3: Warenverräumung
  '#F2F5FA', // 4: Lagerhelfer
  '#FFFFFF', // 5: Reinigungskräfte
  '#EEF3FF', // 6: Übersicht
];

/**
 * Updates active chapter rail indicators, progress indicator, fallback SVGs,
 * and stage background token.
 */
function updateChapterUI({
  shell,
  fallbackEl,
  chapterButtons,
  progressBar,
  sections,
  activeChapter,
  progress,
  useFallback,
}) {
  const clampedChapter = Math.max(1, Math.min(6, activeChapter));

  if (shell) {
    shell.setAttribute('data-active-chapter', String(clampedChapter));
    if (useFallback) {
      shell.style.setProperty('--stage-bg', CHAPTER_BG_HEX[clampedChapter - 1] || '#FAFBFD');
    }
  }

  // Highlight active chapter jump button in side rail
  for (const btn of chapterButtons) {
    const num = Number(btn.getAttribute('data-chapter-jump'));
    const isActive = num === clampedChapter;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-current', isActive ? 'step' : 'false');
  }

  // Mark active chapter section for crisp CSS transitions
  for (const sec of sections) {
    const num = Number(sec.getAttribute('data-chapter'));
    sec.classList.toggle('is-active', num === clampedChapter);
  }

  // Update chapter rail progress bar seamlessly (scaleY transform)
  if (progressBar) {
    progressBar.style.transformOrigin = 'top center';
    progressBar.style.transform = `scaleY(${Math.max(0.04, Math.min(1, progress))})`;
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
  const chapterButtons = Array.from(document.querySelectorAll('[data-chapter-jump]'));
  const progressBar = document.getElementById('chapterProgress');

  let experience = null;
  let usingFallback = caps.tier === 'none' || !canvas;
  let activeChapter = 1;
  let currentProgress = 0;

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
    updateChapterUI({
      shell,
      fallbackEl,
      chapterButtons,
      progressBar,
      sections,
      activeChapter,
      progress: currentProgress,
      useFallback: active,
    });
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

  // Click handlers on side rail jump buttons (native smooth scroll, zero hijacking)
  const clickHandlers = [];
  for (const btn of chapterButtons) {
    const handler = (e) => {
      const targetNum = Number(btn.getAttribute('data-chapter-jump'));
      const targetSec = sections.find((s) => Number(s.getAttribute('data-chapter')) === targetNum);
      if (targetSec) {
        e.preventDefault();
        targetSec.scrollIntoView({
          behavior: caps.reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    };
    btn.addEventListener('click', handler);
    clickHandlers.push({ btn, handler });
  }

  // GSAP matchMedia keeps responsive ScrollTrigger setups clean & auto-reverted
  const mm = gsap.matchMedia();

  const handleProgress = (progress) => {
    currentProgress = Math.max(0, Math.min(1, progress));
    const idx = Math.min(5, Math.max(0, Math.round(currentProgress * 5)));
    activeChapter = idx + 1;

    if (experience && !usingFallback) {
      experience.setState(currentProgress, idx);
    }

    updateChapterUI({
      shell,
      fallbackEl,
      chapterButtons,
      progressBar,
      sections,
      activeChapter,
      progress: currentProgress,
      useFallback: usingFallback,
    });
  };

  mm.add('(prefers-reduced-motion: reduce)', () => {
    // Discrete chapter tracking only (no scrubbed motion)
    sections.forEach((sec) => {
      const num = Number(sec.getAttribute('data-chapter')) || 1;
      ScrollTrigger.create({
        trigger: sec,
        start: 'top 60%',
        end: 'bottom 40%',
        onEnter: () => {
          activeChapter = num;
          currentProgress = (num - 1) / Math.max(1, sections.length - 1);
          updateChapterUI({
            shell,
            fallbackEl,
            chapterButtons,
            progressBar,
            sections,
            activeChapter,
            progress: currentProgress,
            useFallback: true,
          });
        },
        onEnterBack: () => {
          activeChapter = num;
          currentProgress = (num - 1) / Math.max(1, sections.length - 1);
          updateChapterUI({
            shell,
            fallbackEl,
            chapterButtons,
            progressBar,
            sections,
            activeChapter,
            progress: currentProgress,
            useFallback: true,
          });
        },
      });
    });

    return () => {};
  });

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Single master bidirectional ScrollTrigger covering the entire story shell
    ScrollTrigger.create({
      id: 'vemaro-story-master',
      trigger: shell,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        handleProgress(self.progress);
      },
      onRefresh: (self) => {
        handleProgress(self.progress);
      },
    });

    // Per-chapter precise active tracking so rail buttons snap accurately
    // to whichever chapter currently commands the viewport center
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
          updateChapterUI({
            shell,
            fallbackEl,
            chapterButtons,
            progressBar,
            sections,
            activeChapter,
            progress: currentProgress,
            useFallback: usingFallback,
          });
        },
        onEnterBack: () => {
          activeChapter = num;
          updateChapterUI({
            shell,
            fallbackEl,
            chapterButtons,
            progressBar,
            sections,
            activeChapter,
            progress: currentProgress,
            useFallback: usingFallback,
          });
        },
      });
    });

    // Gentle non-hijacking entrance animation for chapter text panels
    const desktopCards = shell.querySelectorAll('.chapter-panel, [data-chapter-reveal]');
    desktopCards.forEach((card) => {
      gsap.fromTo(
        card,
        { opacity: 0.72, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: card,
            start: 'top 86%',
            toggleActions: 'play none none reverse',
          },
        },
      );
    });

    return () => {};
  });

  // Initial sync after layout settles
  updateChapterUI({
    shell,
    fallbackEl,
    chapterButtons,
    progressBar,
    sections,
    activeChapter: 1,
    progress: 0,
    useFallback: usingFallback,
  });

  // Refresh ScrollTrigger once fonts finish loading so measurements are exact
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      ScrollTrigger.refresh();
    });
  }

  return {
    destroy() {
      mm.revert();
      for (const { btn, handler } of clickHandlers) {
        btn.removeEventListener('click', handler);
      }
      if (experience) {
        experience.dispose();
        experience = null;
      }
    },
  };
}
