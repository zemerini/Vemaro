/**
 * Vemaro 2027 — Single-Context Multi-Viewport Scissor Showcase (`ServicePreview.js`)
 *
 * Powers ALL 4 procedural 3D service showcases on `leistungen.html` inside ONE
 * shared WebGLRenderer mounted on `#services-shared-canvas`:
 *   'kassenkraefte' | 'warenverraeumung' | 'lagerhelfer' | 'reinigungskraefte'
 *
 * Key engineering guarantees:
 * - Single WebGL context, single PMREM RoomEnvironment, single material palette.
 * - Full-rect `setViewport` + header-clamped `setScissor` so models never paint
 *   over `.site-header` and never distort when partially scrolled beneath it.
 * - Exact camera-basis bounding-box projection fit so every model remains 100%
 *   visible with studio margin at any aspect ratio (320px → 2560px).
 * - Visibility pausing via `visibilitychange` + `IntersectionObserver`.
 * - Graceful `.is-fallback` restoration on reduced motion or WebGL context loss.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectCapabilities } from './capabilities.js';
import { createMaterialPalette } from './materials.js';
import { createCheckoutStation } from './models/checkoutStation.js';
import { createShelvingUnit } from './models/shelvingUnit.js';
import { createWarehouseZone } from './models/warehouseZone.js';
import { createCleaningMachine } from './models/cleaningMachine.js';

const SERVICE_CONFIG = {
  kassenkraefte: {
    azimuth: 0.56,
    elevation: 0.42,
    fov: 32,
    margin: 1.24,
    shadowY: -0.008,
    shadowScale: [5.4, 2.8],
    fallbackBounds: [[-2.1, 0, -0.65], [2.1, 1.9, 0.65]],
  },
  warenverraeumung: {
    azimuth: 0.44,
    elevation: 0.28,
    fov: 32,
    margin: 1.22,
    shadowY: -0.008,
    shadowScale: [5.6, 2.6],
    fallbackBounds: [[-2.3, 0, -0.6], [2.3, 2.7, 0.6]],
  },
  lagerhelfer: {
    azimuth: 0.54,
    elevation: 0.44,
    fov: 34,
    margin: 1.22,
    shadowY: -0.008,
    shadowScale: [6.4, 5.4],
    fallbackBounds: [[-2.7, 0, -2.0], [2.7, 3.6, 2.0]],
  },
  reinigungskraefte: {
    azimuth: 0.58,
    elevation: 0.40,
    fov: 32,
    margin: 1.22,
    shadowY: -0.148,
    shadowScale: [5.4, 3.3],
    fallbackBounds: [[-2.2, -0.15, -1.2], [2.2, 1.6, 1.2]],
  },
};

function normalizeServiceKey(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s.includes('kasse')) return 'kassenkraefte';
  if (s.includes('ware') || s.includes('regal')) return 'warenverraeumung';
  if (s.includes('lager') || s.includes('hub')) return 'lagerhelfer';
  if (s.includes('reinig') || s.includes('clean')) return 'reinigungskraefte';
  return Object.prototype.hasOwnProperty.call(SERVICE_CONFIG, s) ? s : null;
}

/**
 * Computes the 8 corners of a Box3 in world space once.
 */
function getBoxCorners(box) {
  const min = box.min;
  const max = box.max;
  return [
    new THREE.Vector3(min.x, min.y, min.z),
    new THREE.Vector3(min.x, min.y, max.z),
    new THREE.Vector3(min.x, max.y, min.z),
    new THREE.Vector3(min.x, max.y, max.z),
    new THREE.Vector3(max.x, min.y, min.z),
    new THREE.Vector3(max.x, min.y, max.z),
    new THREE.Vector3(max.x, max.y, min.z),
    new THREE.Vector3(max.x, max.y, max.z),
  ];
}

/**
 * Frames a PerspectiveCamera accurately around a bounding box from (azimuth, elevation)
 * using exact projected camera-basis extents so zero corners clip at any aspect ratio.
 */
function updateCameraFit(camera, center, corners, aspect, { azimuth, elevation, margin }, tiltX = 0, tiltY = 0) {
  const safeAspect = Math.max(0.25, aspect);
  camera.aspect = safeAspect;

  const az = azimuth + tiltX;
  const el = THREE.MathUtils.clamp(elevation + tiltY, 0.14, 0.92);

  const cosEl = Math.cos(el);
  const viewDir = new THREE.Vector3(
    Math.sin(az) * cosEl,
    Math.sin(el),
    Math.cos(az) * cosEl,
  ).normalize();

  // Camera right & up basis vectors perpendicular to viewDir
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, viewDir).normalize();
  const up = new THREE.Vector3().crossVectors(viewDir, right).normalize();

  let maxRight = 0;
  let maxUp = 0;
  let maxDepth = 0;
  const delta = new THREE.Vector3();

  for (let i = 0; i < corners.length; i++) {
    delta.subVectors(corners[i], center);
    const rx = Math.abs(delta.dot(right));
    const uy = Math.abs(delta.dot(up));
    const dz = Math.abs(delta.dot(viewDir));
    if (rx > maxRight) maxRight = rx;
    if (uy > maxUp) maxUp = uy;
    if (dz > maxDepth) maxDepth = dz;
  }

  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * safeAspect;

  const distV = (maxUp * margin) / tanHalfV;
  const distH = (maxRight * margin) / tanHalfH;
  const dist = Math.max(distV, distH) + maxDepth * 0.95;

  camera.near = Math.max(0.2, dist - maxDepth * 2.5);
  camera.far = dist + maxDepth * 4.5 + 10;
  camera.position.copy(center).addScaledVector(viewDir, dist);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

/**
 * Adds balanced studio lighting (hemi + soft directional key + cool rim) to a scene.
 */
function addStudioLighting(scene, enableShadows) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0xdce6f5, 0.72);
  const key = new THREE.DirectionalLight(0xffffff, 1.82);
  key.position.set(6.5, 11, 7.5);
  if (enableShadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4.2;
    key.shadow.camera.right = 4.2;
    key.shadow.camera.top = 4.2;
    key.shadow.camera.bottom = -4.2;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 24;
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.025;
    key.shadow.bias = -0.0002;
    key.shadow.radius = 2.5;
  }
  const rim = new THREE.DirectionalLight(0xdbe8ff, 0.58);
  rim.position.set(-6.5, 5.5, -5.5);
  scene.add(hemi, key, rim);
}

/**
 * Instantiates the procedural 3D model for a given normalized service key.
 */
function buildServiceModel(key, materials) {
  switch (key) {
    case 'kassenkraefte':
      return createCheckoutStation(materials, { standaloneLoop: true });
    case 'warenverraeumung':
      return createShelvingUnit(materials, { seedOffset: 1, standaloneLoop: true });
    case 'lagerhelfer':
      return createWarehouseZone(materials, { standaloneLoop: true });
    case 'reinigungskraefte':
      return createCleaningMachine(materials, { standalone: true, standaloneLoop: true });
    default:
      return null;
  }
}

/**
 * Sets fallback CSS state on a list of frame elements.
 */
function setFramesFallback(frames, isFallback) {
  for (const frame of frames) {
    frame.classList.toggle('is-fallback', isFallback);
    frame.classList.toggle('is-webgl-active', !isFallback);
  }
}

/**
 * Initializes the single-context multi-viewport scissor showcase for `leistungen.html`.
 * @param {{
 *   root?: HTMLElement | null,
 *   canvas?: HTMLCanvasElement | null,
 *   frames?: NodeListOf<Element> | Element[]
 * }} options
 * @returns {{ destroy: () => void }}
 */
export function initServicePreview({ root = null, canvas = null, frames = [] } = {}) {
  const frameList =
    frames && frames.length > 0
      ? Array.from(frames)
      : Array.from((root || document).querySelectorAll('.service-3d-frame[data-service-scene]'));

  if (!canvas || frameList.length === 0) {
    setFramesFallback(frameList, true);
    return { destroy() {} };
  }

  const caps = detectCapabilities();
  if (caps.tier === 'none' || caps.reducedMotion || !caps.webgl?.supported) {
    setFramesFallback(frameList, true);
    return { destroy() {} };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: caps.tier !== 'low',
      alpha: true,
      powerPreference: 'default',
    });
  } catch {
    setFramesFallback(frameList, true);
    return { destroy() {} };
  }

  // Adaptive DPR: <= 2 desktop, <= 1.5 tablet, <= 1.25 mobile
  const getMaxDpr = () => {
    const w = window.innerWidth || 1280;
    if (caps.tier === 'high' && w >= 1024) return 2;
    if (w >= 640 && caps.tier !== 'low') return 1.5;
    return 1.25;
  };

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  const enableShadows = caps.tier !== 'low';
  renderer.shadowMap.enabled = enableShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Single shared PMREM RoomEnvironment + single shared material palette
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();

  const palette = createMaterialPalette({
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
  });

  // Build one independent Scene + Camera + Model per valid `.service-3d-frame`
  const entries = [];
  const shadowGeos = [];

  for (const frame of frameList) {
    const rawKey = frame.getAttribute('data-service-scene') || frame.dataset?.serviceScene;
    const key = normalizeServiceKey(rawKey);
    if (!key) continue;

    const cfg = SERVICE_CONFIG[key];
    const scene = new THREE.Scene();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.80;
    addStudioLighting(scene, enableShadows);

    const model = buildServiceModel(key, palette.materials);
    if (!model) continue;

    // Grounded soft radial contact shadow disc tucked cleanly underneath model/plinth
    const shGeo = new THREE.PlaneGeometry(cfg.shadowScale[0], cfg.shadowScale[1]);
    shadowGeos.push(shGeo);
    const shMesh = new THREE.Mesh(shGeo, palette.materials.contactShadow);
    shMesh.rotation.x = -Math.PI / 2;
    shMesh.position.set(0, cfg.shadowY, key === 'lagerhelfer' ? 0.1 : 0);
    shMesh.renderOrder = -2;

    scene.add(shMesh, model.group);

    // Measure full resting bounding box for zero-clip responsive framing
    model.update(0, 0.25);
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.group);
    const boxFinite =
      !box.isEmpty() &&
      Number.isFinite(box.min.x) &&
      Number.isFinite(box.min.y) &&
      Number.isFinite(box.min.z) &&
      Number.isFinite(box.max.x) &&
      Number.isFinite(box.max.y) &&
      Number.isFinite(box.max.z);
    if (!boxFinite && cfg.fallbackBounds) {
      box.set(
        new THREE.Vector3(...cfg.fallbackBounds[0]),
        new THREE.Vector3(...cfg.fallbackBounds[1]),
      );
    }
    // Pad slightly on warehouse & shelving so animated extremes never touch frame edge
    if (key === 'lagerhelfer') {
      box.expandByVector(new THREE.Vector3(0.18, 0.18, 0.22));
    } else if (key === 'kassenkraefte') {
      box.expandByVector(new THREE.Vector3(0.12, 0.1, 0.1));
    } else if (key === 'warenverraeumung') {
      box.expandByVector(new THREE.Vector3(0.1, 0.1, 0.16));
    } else if (key === 'reinigungskraefte') {
      box.expandByVector(new THREE.Vector3(0.08, 0.08, 0.08));
    }

    const center = new THREE.Vector3();
    box.getCenter(center);
    const corners = getBoxCorners(box);

    const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.2, 60);
    updateCameraFit(camera, center, corners, 1.33, cfg);

    entries.push({
      key,
      cfg,
      frame,
      scene,
      camera,
      model,
      center,
      corners,
      localTime: entries.length * 1.15, // subtle phase offset so cards don't pulse in lockstep
      isIntersecting: false,
      lastAspect: 0,
      tiltX: 0,
      tiltY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
    });
  }

  if (entries.length === 0) {
    for (const g of shadowGeos) g.dispose();
    palette.dispose();
    envRT.dispose();
    pmrem.dispose();
    renderer.dispose();
    setFramesFallback(frameList, true);
    return { destroy() {} };
  }

  // WebGL ready — toggle active class so SVG fallbacks cross-fade out cleanly
  setFramesFallback(
    entries.map((e) => e.frame),
    false,
  );
  canvas.classList.add('is-webgl-active');
  if (root) root.classList.add('is-webgl-active');

  const headerEl = document.querySelector('.site-header');
  let disposed = false;
  let contextLost = false;
  let isTabVisible = !document.hidden;
  let isLoopRunning = false;

  const timer = new THREE.Timer();
  timer.connect(document);

  const resize = () => {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));
    renderer.setSize(w, h, false);
    // Invalidate cached aspects so every frame re-fits on next render
    for (const e of entries) e.lastAspect = 0;
  };

  const hasAnyVisibleFrame = () => entries.some((e) => e.isIntersecting);

  const syncVisibilityFromRects = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    let anyVisible = false;
    for (const entry of entries) {
      const rect = entry.frame.getBoundingClientRect();
      const visible = rect.width > 1 && rect.height > 1 && rect.bottom > -120 && rect.top < vh + 120;
      entry.isIntersecting = visible;
      if (visible) anyVisible = true;
    }
    return anyVisible;
  };

  const renderFrame = (dt) => {
    const canvasRect = canvas.getBoundingClientRect();
    const canvasW = canvasRect.width;
    const canvasH = canvasRect.height;
    if (canvasW < 2 || canvasH < 2) return;

    const headerBottom = headerEl ? Math.max(0, headerEl.getBoundingClientRect().bottom) : 0;
    const safeTop = Math.max(canvasRect.top, headerBottom);
    const safeBottom = canvasRect.bottom;
    const safeLeft = canvasRect.left;
    const safeRight = canvasRect.right;

    // Clear full transparent canvas once before drawing scissored viewports
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, canvasW, canvasH);
    renderer.clear(true, true, false);
    renderer.setScissorTest(true);

    const damp = 1 - Math.exp(-8.0 * dt);

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const rect = entry.frame.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;

      // Intersect frame box with safe visible viewport below sticky header
      const clipLeft = Math.max(rect.left, safeLeft);
      const clipRight = Math.min(rect.right, safeRight);
      const clipTop = Math.max(rect.top, safeTop);
      const clipBottom = Math.min(rect.bottom, safeBottom);

      if (clipRight <= clipLeft || clipBottom <= clipTop) {
        // Completely out of safe viewport — pause this model's local clock
        continue;
      }

      // Advance local animation clock only while visible
      entry.localTime += dt;
      entry.model.update(0, entry.localTime);

      // Gentle clamped desktop pointer tilt
      entry.tiltX += (entry.targetTiltX - entry.tiltX) * damp;
      entry.tiltY += (entry.targetTiltY - entry.tiltY) * damp;

      const aspect = rect.width / rect.height;
      updateCameraFit(
        entry.camera,
        entry.center,
        entry.corners,
        aspect,
        entry.cfg,
        entry.tiltX,
        entry.tiltY,
      );
      entry.lastAspect = aspect;

      // Full element rect for viewport (prevents ANY distortion under sticky header!)
      const vpX = rect.left - canvasRect.left;
      const vpY = canvasH - (rect.bottom - canvasRect.top);
      const vpW = rect.width;
      const vpH = rect.height;

      // Clamped safe rect for scissor (prevents painting over `.site-header`!)
      const scX = clipLeft - canvasRect.left;
      const scY = canvasH - (clipBottom - canvasRect.top);
      const scW = clipRight - clipLeft;
      const scH = clipBottom - clipTop;

      renderer.setViewport(vpX, vpY, vpW, vpH);
      renderer.setScissor(scX, scY, scW, scH);
      renderer.clearDepth();
      renderer.render(entry.scene, entry.camera);
    }

    renderer.setScissorTest(false);
  };

  const tick = () => {
    if (disposed || contextLost || !isTabVisible || !hasAnyVisibleFrame()) {
      stopLoop();
      return;
    }

    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    renderFrame(dt);
  };

  const startLoop = () => {
    if (disposed || contextLost || isLoopRunning || !isTabVisible || !hasAnyVisibleFrame()) return;
    isLoopRunning = true;
    renderer.setAnimationLoop(tick);
  };

  const stopLoop = () => {
    if (!isLoopRunning) return;
    isLoopRunning = false;
    renderer.setAnimationLoop(null);
  };

  // Pointer orbit tilt on desktop frames only (disabled on coarse/touch pointers)
  const pointerHandlers = [];
  if (!caps.isTouch) {
    for (const entry of entries) {
      const onMove = (ev) => {
        const rect = entry.frame.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return;
        const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
        entry.targetTiltX = THREE.MathUtils.clamp(nx, -1, 1) * 0.20;
        entry.targetTiltY = THREE.MathUtils.clamp(ny, -1, 1) * 0.12;
      };
      const onLeave = () => {
        entry.targetTiltX = 0;
        entry.targetTiltY = 0;
      };
      entry.frame.addEventListener('pointermove', onMove, { passive: true });
      entry.frame.addEventListener('pointerleave', onLeave, { passive: true });
      pointerHandlers.push({ el: entry.frame, onMove, onLeave });
    }
  }

  // Track which frames intersect viewport to pause rAF completely when none are visible
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (obsEntries) => {
        for (const obs of obsEntries) {
          const entry = entries.find((e) => e.frame === obs.target);
          if (entry) entry.isIntersecting = obs.isIntersecting;
        }
        if (hasAnyVisibleFrame() && isTabVisible && !contextLost) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 },
    );
    for (const entry of entries) io.observe(entry.frame);
  } else {
    for (const entry of entries) entry.isIntersecting = true;
  }

  const onVisibility = () => {
    isTabVisible = !document.hidden;
    if (isTabVisible && hasAnyVisibleFrame() && !contextLost) startLoop();
    else stopLoop();
  };

  const onContextLost = (ev) => {
    ev.preventDefault();
    contextLost = true;
    stopLoop();
    canvas.classList.remove('is-webgl-active');
    if (root) root.classList.remove('is-webgl-active');
    setFramesFallback(
      entries.map((e) => e.frame),
      true,
    );
  };

  const onContextRestored = () => {
    contextLost = false;
    canvas.classList.add('is-webgl-active');
    if (root) root.classList.add('is-webgl-active');
    setFramesFallback(
      entries.map((e) => e.frame),
      false,
    );
    resize();
    startLoop();
  };

  const onScroll = () => {
    if (syncVisibilityFromRects() && isTabVisible && !contextLost) {
      startLoop();
    }
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  resize();
  // Synchronously seed visibility before first frame so initial load never waits for IO
  syncVisibilityFromRects();
  renderFrame(0.016);
  startLoop();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (disposed || contextLost) return;
      resize();
      if (syncVisibilityFromRects() && isTabVisible) {
        renderFrame(0.016);
        startLoop();
      }
    });
  }

  return {
    destroy() {
      if (disposed) return;
      disposed = true;
      stopLoop();

      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      for (const h of pointerHandlers) {
        h.el.removeEventListener('pointermove', h.onMove);
        h.el.removeEventListener('pointerleave', h.onLeave);
      }

      if (io) {
        io.disconnect();
        io = null;
      }

      for (const entry of entries) {
        entry.model.dispose();
      }
      for (const g of shadowGeos) g.dispose();
      palette.dispose();
      envRT.dispose();
      pmrem.dispose();
      timer.dispose();
      renderer.dispose();
    },
  };
}
