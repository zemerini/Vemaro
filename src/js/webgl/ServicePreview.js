/**
 * Vemaro 2027 — Standalone 3D Service Preview (`ServicePreview.js`)
 * For `leistungen.html`: mounts a single lightweight WebGLRenderer onto
 * `#services-canvas` inside `#servicesStage` and smoothly cross-transitions
 * between the 4 procedural service models centered on clean circular
 * architectural plinths:
 *   'kassenkraefte' | 'warenverraeumung' | 'lagerhelfer' | 'reinigungskraefte'
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectCapabilities } from './capabilities.js';
import { createMaterialPalette } from './materials.js';
import { createCheckoutStation } from './models/checkoutStation.js';
import { createShelvingUnit } from './models/shelvingUnit.js';
import { createWarehouseZone } from './models/warehouseZone.js';
import { createCleaningMachine } from './models/cleaningMachine.js';

const SERVICE_KEYS = [
  'kassenkraefte',
  'warenverraeumung',
  'lagerhelfer',
  'reinigungskraefte',
];

const SERVICE_CAMERA = {
  kassenkraefte: { pos: [4.8, 3.2, 5.2], target: [0.0, 0.9, 0.0], baseRotY: -0.25 },
  warenverraeumung: { pos: [4.6, 2.8, 5.8], target: [0.0, 1.25, 0.0], baseRotY: -0.18 },
  lagerhelfer: { pos: [5.9, 4.4, 6.2], target: [0.0, 1.4, -0.2], baseRotY: -0.22 },
  reinigungskraefte: { pos: [3.2, 2.15, 3.8], target: [0.0, 0.62, 0.0], baseRotY: -0.35 },
};

function normalizeServiceKey(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s.includes('kasse')) return 'kassenkraefte';
  if (s.includes('ware') || s.includes('regal')) return 'warenverraeumung';
  if (s.includes('lager') || s.includes('hub')) return 'lagerhelfer';
  if (s.includes('reinig') || s.includes('clean')) return 'reinigungskraefte';
  return SERVICE_KEYS.includes(s) ? s : 'kassenkraefte';
}

/**
 * Wraps a procedural station centered on a crisp circular museum plinth.
 */
function buildPlinthWrapper(modelGroup, materials, radius = 2.65) {
  const wrapper = new THREE.Group();

  const plinthGeo = new THREE.CylinderGeometry(radius, radius + 0.14, 0.24, 48);
  const plinth = new THREE.Mesh(plinthGeo, materials.porcelain);
  plinth.position.y = -0.12;
  plinth.receiveShadow = true;
  plinth.castShadow = true;

  const ringGeo = new THREE.TorusGeometry(radius + 0.02, 0.022, 10, 64);
  const ring = new THREE.Mesh(ringGeo, materials.electricBlue);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.02;

  const shadowGeo = new THREE.PlaneGeometry(radius * 3.1, radius * 3.1);
  const shadow = new THREE.Mesh(shadowGeo, materials.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.245;

  wrapper.add(shadow, plinth, ring, modelGroup);

  return {
    wrapper,
    dispose() {
      plinthGeo.dispose();
      ringGeo.dispose();
      shadowGeo.dispose();
    },
  };
}

/**
 * Initializes the lightweight 3D service preview stage on `leistungen.html`.
 * @param {{
 *   stage?: HTMLElement | null,
 *   canvas?: HTMLCanvasElement | null,
 *   sections?: NodeListOf<Element> | Element[]
 * }} options
 * @returns {{ destroy: () => void, setService: (key: string) => void }}
 */
export function initServicePreview({ stage = null, canvas = null, sections = [] } = {}) {
  const caps = detectCapabilities();

  // Only mount WebGL on desktop when WebGL is supported and reduced motion is off
  if (!canvas || caps.tier === 'none' || !caps.isDesktop) {
    if (stage) stage.classList.add('is-fallback');
    return {
      destroy() {},
      setService() {},
    };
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
    if (stage) stage.classList.add('is-fallback');
    return { destroy() {}, setService() {} };
  }

  const maxPixelRatio = caps.tier === 'high' ? 2 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const enableShadows = caps.tier !== 'low';
  renderer.shadowMap.enabled = enableShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.78;
  roomEnv.dispose();

  const hemi = new THREE.HemisphereLight(0xffffff, 0xdce6f5, 0.65);
  const key = new THREE.DirectionalLight(0xffffff, 1.78);
  key.position.set(7, 12, 8);
  if (enableShadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 26;
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.025;
    key.shadow.bias = -0.0002;
  }
  const rim = new THREE.DirectionalLight(0xdbe8ff, 0.55);
  rim.position.set(-7, 6, -6);
  scene.add(hemi, key, rim);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 60);
  const palette = createMaterialPalette({ maxAnisotropy: renderer.capabilities.getMaxAnisotropy() });

  // Instantiate the 4 standalone models wrapped on circular plinths
  const models = {
    kassenkraefte: createCheckoutStation(palette.materials),
    warenverraeumung: createShelvingUnit(palette.materials, { seedOffset: 1 }),
    lagerhelfer: createWarehouseZone(palette.materials),
    reinigungskraefte: createCleaningMachine(palette.materials, { standalone: true }),
  };

  const entries = {
    kassenkraefte: {
      model: models.kassenkraefte,
      ...buildPlinthWrapper(models.kassenkraefte.group, palette.materials, 2.7),
      scale: 0.001,
    },
    warenverraeumung: {
      model: models.warenverraeumung,
      ...buildPlinthWrapper(models.warenverraeumung.group, palette.materials, 2.75),
      scale: 0.001,
    },
    lagerhelfer: {
      model: models.lagerhelfer,
      ...buildPlinthWrapper(models.lagerhelfer.group, palette.materials, 3.25),
      scale: 0.001,
    },
    reinigungskraefte: {
      model: models.reinigungskraefte,
      ...buildPlinthWrapper(models.reinigungskraefte.group, palette.materials, 1.95),
      scale: 0.001,
    },
  };

  for (const keyName of SERVICE_KEYS) {
    const entry = entries[keyName];
    entry.wrapper.visible = false;
    entry.wrapper.scale.setScalar(0.001);
    scene.add(entry.wrapper);
  }

  let activeKey = 'kassenkraefte';
  entries[activeKey].wrapper.visible = true;
  entries[activeKey].scale = 1.0;
  entries[activeKey].wrapper.scale.setScalar(1.0);

  // Camera damping targets
  const camPos = new THREE.Vector3(...SERVICE_CAMERA[activeKey].pos);
  const camTarget = new THREE.Vector3(...SERVICE_CAMERA[activeKey].target);
  const desiredPos = camPos.clone();
  const desiredTarget = camTarget.clone();

  let pointerX = 0;
  let pointerY = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;

  let disposed = false;
  let contextLost = false;
  let isVisible = true;
  let isTabVisible = !document.hidden;
  let isLoopRunning = false;

  const timer = new THREE.Timer();
  timer.connect(document);

  const resize = () => {
    if (disposed) return;
    const host = stage || canvas.parentElement || document.documentElement;
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || 480));
    const h = Math.max(1, Math.round(rect.height || 420));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(w, h, false);
  };

  const setActiveService = (rawKey) => {
    const next = normalizeServiceKey(rawKey);
    activeKey = next;
    const cfg = SERVICE_CAMERA[next];
    desiredPos.set(...cfg.pos);
    desiredTarget.set(...cfg.target);
    if (stage) stage.setAttribute('data-active-service', next);
    startLoop();
  };

  const tick = () => {
    if (disposed || contextLost || !isVisible || !isTabVisible) {
      stopLoop();
      return;
    }

    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();
    const damp = 1 - Math.exp(-7.5 * dt);

    pointerX += (pointerTargetX - pointerX) * damp;
    pointerY += (pointerTargetY - pointerY) * damp;

    camPos.lerp(desiredPos, damp);
    camTarget.lerp(desiredTarget, damp);

    camera.position.set(
      camPos.x + pointerX * 0.45,
      camPos.y - pointerY * 0.25,
      camPos.z,
    );
    camera.lookAt(camTarget);

    // Smooth scale cross-transition between service plinths
    for (const k of SERVICE_KEYS) {
      const entry = entries[k];
      const targetScale = k === activeKey ? 1.0 : 0.0;
      entry.scale += (targetScale - entry.scale) * (1 - Math.exp(-9.0 * dt));

      if (entry.scale < 0.015 && k !== activeKey) {
        entry.wrapper.visible = false;
        entry.scale = 0;
        continue;
      }

      entry.wrapper.visible = true;
      entry.wrapper.scale.setScalar(Math.max(0.01, entry.scale));
      const baseRot = SERVICE_CAMERA[k].baseRotY;
      entry.wrapper.rotation.y = baseRot + Math.sin(t * 0.42) * 0.14 + pointerX * 0.18;

      // Gentle alive loop animation tailored to each service
      const loopP = 0.5 + 0.45 * Math.sin(t * 0.72);
      entry.model.update(loopP, t);
    }

    renderer.render(scene, camera);
  };

  const startLoop = () => {
    if (disposed || contextLost || isLoopRunning || !isVisible || !isTabVisible) return;
    isLoopRunning = true;
    renderer.setAnimationLoop(tick);
  };

  const stopLoop = () => {
    if (!isLoopRunning) return;
    isLoopRunning = false;
    renderer.setAnimationLoop(null);
  };

  // Listeners & observers
  const onPointerMove = (e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    pointerTargetX = Math.max(-1, Math.min(1, nx));
    pointerTargetY = Math.max(-1, Math.min(1, ny));
  };
  const onVisibility = () => {
    isTabVisible = !document.hidden;
    if (isTabVisible && isVisible) startLoop();
    else stopLoop();
  };
  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    stopLoop();
    if (stage) stage.classList.add('is-fallback');
  };
  const onContextRestored = () => {
    contextLost = false;
    if (stage) stage.classList.remove('is-fallback');
    startLoop();
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  let stageObserver = null;
  if ('IntersectionObserver' in window && (stage || canvas)) {
    stageObserver = new IntersectionObserver(
      (obsEntries) => {
        isVisible = obsEntries[0] ? obsEntries[0].isIntersecting : true;
        if (isVisible && isTabVisible) startLoop();
        else stopLoop();
      },
      { rootMargin: '80px 0px', threshold: 0.01 },
    );
    stageObserver.observe(stage || canvas);
  }

  // Observe `[data-service-section]` elements to switch models automatically on scroll
  let sectionObserver = null;
  const sectionList =
    sections && sections.length
      ? Array.from(sections)
      : Array.from(document.querySelectorAll('[data-service-section]'));

  if ('IntersectionObserver' in window && sectionList.length > 0) {
    sectionObserver = new IntersectionObserver(
      (obsEntries) => {
        let best = null;
        for (const entry of obsEntries) {
          if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
            best = entry;
          }
        }
        if (best) {
          const key = best.target.getAttribute('data-service-section') || best.target.id;
          setActiveService(key);
        }
      },
      { rootMargin: '-32% 0px -32% 0px', threshold: [0.1, 0.35, 0.65] },
    );
    for (const sec of sectionList) sectionObserver.observe(sec);
  }

  resize();
  startLoop();

  return {
    setService: setActiveService,
    setActiveService,
    destroy() {
      if (disposed) return;
      disposed = true;
      stopLoop();

      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      if (stageObserver) stageObserver.disconnect();
      if (sectionObserver) sectionObserver.disconnect();

      for (const k of SERVICE_KEYS) {
        entries[k].model.dispose();
        entries[k].dispose();
      }
      palette.dispose();
      envRT.dispose();
      pmrem.dispose();
      timer.dispose();
      renderer.dispose();
    },
  };
}
