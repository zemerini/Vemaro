/**
 * Vemaro 2027 — Main Interactive 3D Diorama Experience (`Experience.js`)
 *
 * Manages the Three.js r188 WebGLRenderer, RoomEnvironment PMREM studio
 * lighting, tight soft PCFShadowMap shadows, 6-chapter camera choreography
 * (shifted cleanly into the right ~55% on desktop viewports), gentle pointer
 * parallax, adaptive DPR, visibility pausing, idle throttling, full WebGL
 * context loss/restoration recovery, and clean resource disposal.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMaterialPalette } from './materials.js';
import { createRetailBuilding } from './models/retailBuilding.js';

// Subtle chapter atmosphere palettes synced with CSS --stage-bg
const CHAPTER_BG_COLORS = [
  new THREE.Color(0xfafbfd), // 1: Hero
  new THREE.Color(0xf4f7fc), // 2: Kassenkräfte
  new THREE.Color(0xfafbfd), // 3: Warenverräumung
  new THREE.Color(0xf2f5fa), // 4: Lagerhelfer
  new THREE.Color(0xffffff), // 5: Reinigungskräfte (brighter & calmer)
  new THREE.Color(0xeef3ff), // 6: Übersicht
];

/**
 * 6-chapter studio camera poses.
 * `shift` offsets the lookAt target along camera-LEFT on desktop (>= 1024px)
 * so the 3D miniature sits prominently in the right ~55% of the viewport,
 * completely clear of left-column editorial typography.
 */
const CHAPTER_POSES = [
  // 1. Hero — Bright 3/4 exterior pavilion, roof gently hovering
  {
    pos: [16.8, 11.4, 18.2],
    focus: [-0.2, 1.85, -0.2],
    shift: 4.15,
    fov: 34,
    roofOpen: 0.08,
    checkout: 0.22,
    shelving: 0.30,
    warehouse: 0.24,
    cleaning: 0.16,
    envIntensity: 0.72,
    keyIntensity: 1.72,
  },
  // 2. Kassenkräfte — Roof lifted, close into checkout counter & belt
  {
    pos: [0.15, 3.85, 8.2],
    focus: [-3.7, 1.05, 2.55],
    shift: 1.78,
    fov: 32,
    roofOpen: 1.0,
    checkout: 0.85,
    shelving: 0.35,
    warehouse: 0.28,
    cleaning: 0.18,
    envIntensity: 0.74,
    keyIntensity: 1.76,
  },
  // 3. Warenverräumung — Tracking cleanly across twin parallel gondola aisles
  {
    pos: [2.8, 4.45, 4.35],
    focus: [-2.95, 1.32, -2.35],
    shift: 1.98,
    fov: 34,
    roofOpen: 1.0,
    checkout: 0.92,
    shelving: 0.95,
    warehouse: 0.35,
    cleaning: 0.24,
    envIntensity: 0.75,
    keyIntensity: 1.78,
  },
  // 4. Lagerhelfer — Elevated architectural view over racking & pallet truck
  {
    pos: [10.4, 7.2, 5.6],
    focus: [4.1, 1.48, -2.1],
    shift: 2.05,
    fov: 34,
    roofOpen: 1.0,
    checkout: 0.92,
    shelving: 0.98,
    warehouse: 0.96,
    cleaning: 0.28,
    envIntensity: 0.74,
    keyIntensity: 1.76,
  },
  // 5. Reinigungskräfte — Lower bright perspective along reflective floor zone
  {
    pos: [9.4, 3.45, 7.9],
    focus: [3.35, 0.72, 3.05],
    shift: 1.72,
    fov: 33,
    roofOpen: 1.0,
    checkout: 0.92,
    shelving: 1.0,
    warehouse: 0.98,
    cleaning: 0.95,
    envIntensity: 0.88,
    keyIntensity: 1.94,
  },
  // 6. Final Overview — Open wide diorama uniting all 4 service areas
  {
    pos: [14.8, 13.8, 16.8],
    focus: [0.0, 1.15, -0.25],
    shift: 3.9,
    fov: 35,
    roofOpen: 1.0,
    checkout: 0.95,
    shelving: 1.0,
    warehouse: 1.0,
    cleaning: 0.96,
    envIntensity: 0.80,
    keyIntensity: 1.84,
  },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes interpolated chapter state from continuous scroll progress [0..1].
 */
function sampleChapterState(progress) {
  const count = CHAPTER_POSES.length;
  const scaled = clamp(progress, 0, 1) * (count - 1);
  const idxA = Math.floor(scaled);
  const idxB = Math.min(count - 1, idxA + 1);
  const rawT = scaled - idxA;
  // Slightly eased inter-chapter glide for architectural poise
  const t = smoothstep(0.0, 1.0, rawT);

  const a = CHAPTER_POSES[idxA];
  const b = CHAPTER_POSES[idxB];

  return {
    posX: lerp(a.pos[0], b.pos[0], t),
    posY: lerp(a.pos[1], b.pos[1], t),
    posZ: lerp(a.pos[2], b.pos[2], t),
    focusX: lerp(a.focus[0], b.focus[0], t),
    focusY: lerp(a.focus[1], b.focus[1], t),
    focusZ: lerp(a.focus[2], b.focus[2], t),
    shift: lerp(a.shift, b.shift, t),
    fov: lerp(a.fov, b.fov, t),
    roofOpen: lerp(a.roofOpen, b.roofOpen, t),
    checkout: lerp(a.checkout, b.checkout, t),
    shelving: lerp(a.shelving, b.shelving, t),
    warehouse: lerp(a.warehouse, b.warehouse, t),
    cleaning: lerp(a.cleaning, b.cleaning, t),
    envIntensity: lerp(a.envIntensity, b.envIntensity, t),
    keyIntensity: lerp(a.keyIntensity, b.keyIntensity, t),
    idxA,
    idxB,
    blendT: t,
  };
}

export class VemaroExperience {
  /**
   * @param {{
   *   canvas: HTMLCanvasElement,
   *   shell?: HTMLElement | null,
   *   fallbackEl?: HTMLElement | null,
   *   tier?: 'high' | 'medium' | 'low' | 'none',
   *   onContextChange?: (lost: boolean) => void
   * }} options
   */
  constructor({ canvas, shell = null, fallbackEl = null, tier = 'high', onContextChange = null }) {
    this.canvas = canvas;
    this.shell = shell;
    this.fallbackEl = fallbackEl;
    this.tier = tier;
    this.onContextChange = onContextChange;

    this.disposed = false;
    this.contextLost = false;
    this.isVisible = true;
    this.isTabVisible = !document.hidden;
    this.isLoopRunning = false;
    this.lastActivityTime = performance.now();

    // Target vs damped state
    this.targetProgress = 0;
    this.currentProgress = 0;
    this.activeChapter = 0;

    // Gentle desktop pointer parallax
    this.pointerTargetX = 0;
    this.pointerTargetY = 0;
    this.pointerX = 0;
    this.pointerY = 0;

    // Reusable math vectors (zero per-frame allocations)
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._worldUp = new THREE.Vector3(0, 1, 0);
    this._focusVec = new THREE.Vector3();
    this._lookVec = new THREE.Vector3();
    this._bgColor = new THREE.Color();

    this.width = 1;
    this.height = 1;
    this.isDesktop = window.innerWidth >= 1024;
    this.maxPixelRatio = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1.25;
    this.enableShadows = tier !== 'low';
    this.shadowMapSize = tier === 'high' ? 2048 : 1024;

    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this._initRenderer();
    this._initScene();
    this._initListeners();

    this.resize();
    this._applyState(0, 0);
    this.renderer.render(this.scene, this.camera);
    this._startLoop();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.tier !== 'low',
      alpha: true,
      powerPreference: this.tier === 'low' ? 'low-power' : 'high-performance',
    });

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    if (this.enableShadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    } else {
      this.renderer.shadowMap.enabled = false;
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Clean studio PMREM reflections from RoomEnvironment
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.72;
    roomEnv.dispose();

    // Subtle studio lighting hierarchy
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8e2f0, 0.65);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.72);
    this.keyLight.position.set(11, 19, 13);
    if (this.enableShadows) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
      this.keyLight.shadow.camera.left = -12.5;
      this.keyLight.shadow.camera.right = 12.5;
      this.keyLight.shadow.camera.top = 11.5;
      this.keyLight.shadow.camera.bottom = -11.5;
      this.keyLight.shadow.camera.near = 4;
      this.keyLight.shadow.camera.far = 42;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.keyLight.shadow.normalBias = 0.03;
      this.keyLight.shadow.bias = -0.0002;
      this.keyLight.shadow.radius = 3;
    }
    this.scene.add(this.keyLight);

    // Subtle cool studio rim light separating rear porcelain edges
    this.rimLight = new THREE.DirectionalLight(0xdbe8ff, 0.55);
    this.rimLight.position.set(-12, 8.5, -10);
    this.scene.add(this.rimLight);

    // Camera
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 95);

    // Material palette + procedural miniature retail world
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.palette = createMaterialPalette({ maxAnisotropy });
    this.world = createRetailBuilding(this.palette.materials);
    this.scene.add(this.world.group);

    // Warm up programs once so first scroll step has zero stutter
    this.renderer.compile(this.scene, this.camera);
  }

  _initListeners() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize, { passive: true });

    this._onVisibilityChange = () => {
      this.isTabVisible = !document.hidden;
      if (this.isTabVisible && this.isVisible && !this.contextLost) {
        this._wakeLoop();
      } else {
        this._stopLoop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    // Subtle desktop pointer parallax
    this._onPointerMove = (e) => {
      if (!this.isDesktop) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.pointerTargetX = clamp(nx, -1, 1);
      this.pointerTargetY = clamp(ny, -1, 1);
      this._wakeLoop();
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });

    // WebGL context loss & recovery
    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this._stopLoop();
      if (this.fallbackEl) {
        this.fallbackEl.hidden = false;
        this.fallbackEl.classList.add('is-active');
      }
      if (this.onContextChange) this.onContextChange(true);
    };

    this._onContextRestored = () => {
      this.contextLost = false;
      if (this.fallbackEl) {
        this.fallbackEl.classList.remove('is-active');
      }
      if (this.onContextChange) this.onContextChange(false);
      this._applyState(this.currentProgress, this.timer.getElapsed());
      this.renderer.render(this.scene, this.camera);
      this._wakeLoop();
    };

    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    // Pause rendering whenever story stage scrolls completely out of viewport
    if ('IntersectionObserver' in window && (this.shell || this.canvas)) {
      this._observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          this.isVisible = entry ? entry.isIntersecting : true;
          if (this.isVisible && this.isTabVisible && !this.contextLost) {
            this._wakeLoop();
          } else {
            this._stopLoop();
          }
        },
        { rootMargin: '120px 0px 120px 0px', threshold: 0.01 },
      );
      this._observer.observe(this.shell || this.canvas);
    }
  }

  /**
   * Updates target scroll progress [0..1] and active chapter index [0..5].
   * @param {number} progress
   * @param {number} [chapterIndex]
   */
  setState(progress, chapterIndex) {
    const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
    this.targetProgress = p;
    if (typeof chapterIndex === 'number' && Number.isFinite(chapterIndex)) {
      this.activeChapter = clamp(Math.round(chapterIndex), 0, CHAPTER_POSES.length - 1);
    }
    this._wakeLoop();
  }

  /**
   * Explicitly jumps/targets a 1-indexed chapter (1..6).
   * @param {number} chapter
   */
  setActiveChapter(chapter) {
    const idx = clamp((chapter || 1) - 1, 0, CHAPTER_POSES.length - 1);
    this.activeChapter = idx;
    this.targetProgress = idx / (CHAPTER_POSES.length - 1);
    this._wakeLoop();
  }

  /**
   * Resizes camera & renderer cleanly to match the canvas container.
   */
  resize() {
    if (this.disposed) return;
    const parent = this.canvas.parentElement || document.documentElement;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));

    this.width = w;
    this.height = h;
    this.isDesktop = window.innerWidth >= 1024;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.setSize(w, h, false);

    this._applyState(this.currentProgress, this.timer.getElapsed());
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this._wakeLoop();
  }

  _applyState(progress, elapsed) {
    const s = sampleChapterState(progress);

    // Subtle pointer parallax offset scaled gently by viewport & chapter depth
    const parallaxScale = this.isDesktop ? 0.52 : 0.0;
    const pX = this.pointerX * parallaxScale;
    const pY = this.pointerY * parallaxScale * 0.45;

    // Gentle living breathing motion only on Hero / Overview while active
    const ambientAmp = progress < 0.14 || progress > 0.86 ? 0.06 : 0.025;
    const breathY = Math.sin(elapsed * 0.72) * ambientAmp;

    // Base camera position with subtle parallax & responsive pullback on narrower screens
    const narrowFactor = this.isDesktop ? 1.0 : this.width < 640 ? 1.38 : 1.18;
    const dx = (s.posX - s.focusX) * narrowFactor;
    const dy = (s.posY - s.focusY) * narrowFactor;
    const dz = (s.posZ - s.focusZ) * narrowFactor;

    this.camera.position.set(
      s.focusX + dx + pX,
      s.focusY + dy - pY + breathY,
      s.focusZ + dz,
    );

    if (Math.abs(this.camera.fov - s.fov) > 0.02) {
      this.camera.fov = s.fov;
      this.camera.updateProjectionMatrix();
    }

    // Compute camera-local right vector so shifting the lookAt target LEFT places
    // the 3D miniature cleanly in the RIGHT ~55% on desktop viewports!
    this._focusVec.set(s.focusX, s.focusY, s.focusZ);
    this._forward.subVectors(this._focusVec, this.camera.position).normalize();
    this._right.crossVectors(this._forward, this._worldUp).normalize();

    const desktopShift = this.isDesktop ? s.shift : 0.0;
    this._lookVec.copy(this._focusVec).addScaledVector(this._right, -desktopShift);
    this.camera.lookAt(this._lookVec);

    // Update lighting brightness smoothly (Chapter 5 slightly brighter & calmer)
    this.scene.environmentIntensity = s.envIntensity;
    this.keyLight.intensity = s.keyIntensity;

    // Coordinate subtle stage background custom property when shell exists
    if (this.shell) {
      this._bgColor.lerpColors(
        CHAPTER_BG_COLORS[s.idxA],
        CHAPTER_BG_COLORS[s.idxB],
        s.blendT,
      );
      this.shell.style.setProperty('--stage-bg', `#${this._bgColor.getHexString()}`);
    }

    // Animate lifting roof & all 4 operational stations
    this.world.update({
      roofOpen: s.roofOpen,
      checkoutProgress: s.checkout,
      shelvingProgress: s.shelving,
      warehouseProgress: s.warehouse,
      cleaningProgress: s.cleaning,
      time: elapsed,
    });
  }

  _tick() {
    if (this.disposed || this.contextLost || !this.isVisible || !this.isTabVisible) {
      this._stopLoop();
      return;
    }

    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const elapsed = this.timer.getElapsed();

    // Smooth exponential damping toward target scroll & pointer
    const damp = 1 - Math.exp(-8.5 * dt);
    const prevP = this.currentProgress;
    const prevPX = this.pointerX;
    const prevPY = this.pointerY;

    this.currentProgress += (this.targetProgress - this.currentProgress) * damp;
    this.pointerX += (this.pointerTargetX - this.pointerX) * damp;
    this.pointerY += (this.pointerTargetY - this.pointerY) * damp;

    const deltaP = Math.abs(this.targetProgress - this.currentProgress);
    const deltaPtr =
      Math.abs(this.pointerTargetX - this.pointerX) +
      Math.abs(this.pointerTargetY - this.pointerY);

    if (deltaP < 0.0002) this.currentProgress = this.targetProgress;
    if (deltaPtr < 0.0008) {
      this.pointerX = this.pointerTargetX;
      this.pointerY = this.pointerTargetY;
    }

    const moving =
      Math.abs(this.currentProgress - prevP) > 0.00008 ||
      Math.abs(this.pointerX - prevPX) > 0.0004 ||
      Math.abs(this.pointerY - prevPY) > 0.0004 ||
      deltaP > 0.0002;

    if (moving) {
      this.lastActivityTime = performance.now();
    }

    // Idle throttling: keep subtle ambient life briefly on scanner/brushes/hero,
    // and relax to idle pause if user has stopped scrolling/moving for > 2.2s on static views
    const idleMs = performance.now() - this.lastActivityTime;
    const hasSubtleActiveMotion =
      this.currentProgress < 0.28 ||
      (this.currentProgress > 0.68 && this.currentProgress < 0.88);

    if (!moving && idleMs > (hasSubtleActiveMotion ? 4500 : 1800)) {
      this._stopLoop();
      return;
    }

    this._applyState(this.currentProgress, elapsed);
    this.renderer.render(this.scene, this.camera);
  }

  _wakeLoop() {
    this.lastActivityTime = performance.now();
    if (this.disposed || this.contextLost || !this.isVisible || !this.isTabVisible) return;
    if (!this.isLoopRunning) {
      this._startLoop();
    }
  }

  _startLoop() {
    if (this.disposed || this.isLoopRunning || this.contextLost) return;
    this.isLoopRunning = true;
    this.renderer.setAnimationLoop(() => this._tick());
  }

  _stopLoop() {
    if (!this.isLoopRunning) return;
    this.isLoopRunning = false;
    this.renderer.setAnimationLoop(null);
  }

  /**
   * Releases all event listeners, observers, GPU geometries, materials,
   * textures, PMREM target, timer, and WebGL renderer state.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._stopLoop();

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);

    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }

    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    if (this.palette) {
      this.palette.dispose();
      this.palette = null;
    }
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }

    this.timer.dispose();
    this.renderer.dispose();
  }
}
