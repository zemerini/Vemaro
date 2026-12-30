/**
 * Vemaro 2027 — WebGL Capability & Quality Tier Detection
 * Safely probes WebGL support without leaking test contexts, respects
 * prefers-reduced-motion strictly, and classifies devices into tiers:
 *   'high' | 'medium' | 'low' | 'none'
 */

/**
 * Checks whether the user prefers reduced motion.
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Safely tests WebGL availability and immediately releases the probe context.
 * @returns {{ supported: boolean, webgl2: boolean, software: boolean, maxTextureSize: number }}
 */
export function probeWebGL() {
  if (typeof document === 'undefined') {
    return { supported: false, webgl2: false, software: false, maxTextureSize: 0 };
  }

  let canvas = null;
  let gl = null;

  try {
    canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;

    const attrs = {
      alpha: true,
      antialias: false,
      depth: true,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
    };

    gl = canvas.getContext('webgl2', attrs);
    const webgl2 = Boolean(gl);

    if (!gl) {
      gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
    }

    if (!gl) {
      return { supported: false, webgl2: false, software: false, maxTextureSize: 0 };
    }

    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
    let software = false;

    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        if (/swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(rendererStr)) {
          software = true;
        }
      }
    } catch {
      // Ignore restricted renderer info extension
    }

    return {
      supported: true,
      webgl2,
      software,
      maxTextureSize,
    };
  } catch {
    return { supported: false, webgl2: false, software: false, maxTextureSize: 0 };
  } finally {
    if (gl) {
      try {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      } catch {
        // Ignore cleanup error
      }
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
      canvas = null;
    }
  }
}

/**
 * Determines the recommended rendering tier for the current device & viewport.
 * @returns {{
 *   tier: 'high' | 'medium' | 'low' | 'none',
 *   reducedMotion: boolean,
 *   webgl: { supported: boolean, webgl2: boolean, software: boolean, maxTextureSize: number },
 *   isTouch: boolean,
 *   isDesktop: boolean,
 *   maxPixelRatio: number,
 *   enableShadows: boolean,
 *   shadowMapSize: number
 * }}
 */
export function detectCapabilities() {
  const reducedMotion = prefersReducedMotion();
  const webgl = probeWebGL();

  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const isTouch =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const isDesktop = width >= 1024;

  // Strictly respect prefers-reduced-motion: show crisp static SVG fallback
  if (!webgl.supported || reducedMotion) {
    return {
      tier: 'none',
      reducedMotion,
      webgl,
      isTouch,
      isDesktop,
      maxPixelRatio: 1,
      enableShadows: false,
      shadowMapSize: 0,
    };
  }

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const memory = typeof navigator !== 'undefined' ? navigator.deviceMemory || 8 : 8;

  let tier = 'high';

  if (webgl.software || webgl.maxTextureSize < 4096 || memory <= 2 || cores <= 2) {
    tier = 'low';
  } else if (isTouch || width < 900 || memory <= 4 || cores <= 4 || !webgl.webgl2) {
    tier = 'medium';
  }

  // On very narrow mobile screens, keep WebGL lightweight (low tier) without shadows
  if (width < 640 && tier === 'medium') {
    tier = 'low';
  }

  const maxPixelRatio = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1.25;
  const enableShadows = tier !== 'low';
  const shadowMapSize = tier === 'high' ? 2048 : tier === 'medium' ? 1024 : 0;

  return {
    tier,
    reducedMotion,
    webgl,
    isTouch,
    isDesktop,
    maxPixelRatio,
    enableShadows,
    shadowMapSize,
  };
}
