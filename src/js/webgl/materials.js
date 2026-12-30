/**
 * Vemaro 2027 — Centralized Architectural PBR Material Palette
 * Matte porcelain white, satin anodised aluminium, soft slate neutrals,
 * restrained glass (transmission-free for single-pass speed), natural kraft
 * cardboard, and selective Electric Blue (#245BFF / #133BC4) accents.
 */

import * as THREE from 'three';

/**
 * Creates a subtle architectural terrazzo / porcelain tile CanvasTexture.
 * Kept crisp and whisper-quiet so shadows and Electric Blue accents lead.
 */
function createFloorTileTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm-cool porcelain base
  ctx.fillStyle = '#F3F6FB';
  ctx.fillRect(0, 0, size, size);

  // Extremely subtle mineral speckling
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const alpha = 0.03 + rand() * 0.05;
    ctx.fillStyle = rand() > 0.35 ? `rgba(148, 163, 184, ${alpha})` : `rgba(255, 255, 255, ${alpha + 0.04})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Architectural 4×4 grout grid
  ctx.strokeStyle = 'rgba(139, 149, 165, 0.22)';
  ctx.lineWidth = 2;
  const step = size / 4;
  for (let i = 0; i <= 4; i++) {
    const pos = Math.round(i * step);
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Micro bevel highlight next to grout line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const pos = Math.round(i * step) + 2;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

/**
 * Creates a subtle dark matte rubber conveyor belt texture with chevron ribs.
 */
function createConveyorTexture(maxAnisotropy = 4) {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#252C37';
  ctx.fillRect(0, 0, w, h);

  // Fine transverse grip ribs
  const ribSpacing = 32;
  for (let x = 0; x < w; x += ribSpacing) {
    ctx.fillStyle = '#313A47';
    ctx.fillRect(x, 0, 4, h);
    ctx.fillStyle = '#1B2029';
    ctx.fillRect(x + 4, 0, 2, h);
  }

  // Subtle side guide rails painted on belt edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(0, 4, w, 3);
  ctx.fillRect(0, h - 7, w, 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2.5, 1);
  texture.anisotropy = Math.min(4, maxAnisotropy);
  return texture;
}

/**
 * Creates a soft radial contact shadow disc texture for grounding the diorama plinth.
 */
export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(0.72, 'rgba(36, 91, 255, 0.045)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Creates a soft directional clean-floor sheen gradient texture (fades at ends).
 */
export function createCleanSheenTexture() {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gradY.addColorStop(0.18, 'rgba(219, 234, 254, 0.85)');
  gradY.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
  gradY.addColorStop(0.82, 'rgba(219, 234, 254, 0.85)');
  gradY.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal edge fade at start/end so trail merges naturally into the tile
  ctx.globalCompositeOperation = 'destination-in';
  const gradX = ctx.createLinearGradient(0, 0, w, 0);
  gradX.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gradX.addColorStop(0.12, 'rgba(255, 255, 255, 1)');
  gradX.addColorStop(0.88, 'rgba(255, 255, 255, 1)');
  gradX.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Creates a natural cardboard kraft texture with subtle corrugated grain & tape hint.
 */
function createKraftTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#CCB696';
  ctx.fillRect(0, 0, size, size);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(138, 108, 72, 0.08)' : 'rgba(244, 232, 212, 0.1)';
    ctx.fillRect(x, y, len, 1.5);
  }

  // Subtle horizontal tape seam hint
  ctx.fillStyle = 'rgba(235, 224, 200, 0.42)';
  ctx.fillRect(0, size * 0.46, size, size * 0.08);
  ctx.strokeStyle = 'rgba(145, 120, 88, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  return texture;
}

/**
 * Instantiates the shared Vemaro architectural material palette.
 * @param {{ maxAnisotropy?: number }} [options]
 */
export function createMaterialPalette({ maxAnisotropy = 4 } = {}) {
  const floorTileTex = createFloorTileTexture(maxAnisotropy);
  const conveyorTex = createConveyorTexture(maxAnisotropy);
  const kraftTex = createKraftTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const cleanSheenTex = createCleanSheenTexture();

  const textures = [floorTileTex, conveyorTex, kraftTex, contactShadowTex, cleanSheenTex];

  const materials = {
    // Architectural porcelain & crisp structural whites
    porcelain: new THREE.MeshStandardMaterial({
      color: 0xf4f6fa,
      roughness: 0.78,
      metalness: 0.02,
    }),
    archWhite: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.02,
    }),
    plinthSide: new THREE.MeshStandardMaterial({
      color: 0xe6ebf3,
      roughness: 0.72,
      metalness: 0.04,
    }),
    floorTile: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTileTex,
      roughness: 0.52,
      metalness: 0.04,
    }),
    zoneInlay: new THREE.MeshStandardMaterial({
      color: 0xd9e3f5,
      roughness: 0.62,
      metalness: 0.05,
    }),
    zoneInlayBlue: new THREE.MeshStandardMaterial({
      color: 0x245bff,
      roughness: 0.45,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
    }),

    // Metals — satin anodised aluminium & brushed steel
    aluminium: new THREE.MeshStandardMaterial({
      color: 0xcdd5e0,
      roughness: 0.28,
      metalness: 0.78,
    }),
    aluminiumDark: new THREE.MeshStandardMaterial({
      color: 0x7b8798,
      roughness: 0.34,
      metalness: 0.74,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.92,
    }),

    // Neutral soft slate plastics & industrial rubber
    slateDark: new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      roughness: 0.52,
      metalness: 0.08,
    }),
    slate: new THREE.MeshStandardMaterial({
      color: 0x4e5868,
      roughness: 0.48,
      metalness: 0.06,
    }),
    slateLight: new THREE.MeshStandardMaterial({
      color: 0x8b95a5,
      roughness: 0.48,
      metalness: 0.08,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x262c36,
      roughness: 0.86,
      metalness: 0.02,
    }),
    conveyorBelt: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: conveyorTex,
      roughness: 0.72,
      metalness: 0.06,
    }),

    // Restrained tinted architectural glass (opacity-based for single render pass!)
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.26,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      depthWrite: false,
    }),
    glassScanner: new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
    waterTank: new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.18,
      metalness: 0.02,
      transparent: true,
      opacity: 0.44,
      clearcoat: 0.4,
      depthWrite: false,
    }),

    // Vemaro Electric Blue signature accents
    electricBlue: new THREE.MeshStandardMaterial({
      color: 0x245bff,
      roughness: 0.34,
      metalness: 0.14,
    }),
    deepBlue: new THREE.MeshStandardMaterial({
      color: 0x133bc4,
      roughness: 0.38,
      metalness: 0.16,
    }),
    softBlue: new THREE.MeshStandardMaterial({
      color: 0xdde7ff,
      roughness: 0.58,
      metalness: 0.04,
    }),
    scanGlow: new THREE.MeshBasicMaterial({
      color: 0x245bff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),

    // Natural warehouse materials
    kraft: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kraftTex,
      roughness: 0.88,
      metalness: 0.0,
    }),
    kraftLight: new THREE.MeshStandardMaterial({
      color: 0xd8c6aa,
      roughness: 0.86,
      metalness: 0.0,
    }),
    kraftDark: new THREE.MeshStandardMaterial({
      color: 0xb79f7d,
      roughness: 0.9,
      metalness: 0.0,
    }),
    palletWood: new THREE.MeshStandardMaterial({
      color: 0xcab08a,
      roughness: 0.88,
      metalness: 0.0,
    }),
    tapeCream: new THREE.MeshStandardMaterial({
      color: 0xe9dfc9,
      roughness: 0.62,
      metalness: 0.02,
    }),

    // Unbranded refined retail product finishes (muted architectural palette)
    prodWhite: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.04,
    }),
    prodSlate: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.44,
      metalness: 0.05,
    }),
    prodBlue: new THREE.MeshStandardMaterial({
      color: 0x3b6ef6,
      roughness: 0.4,
      metalness: 0.06,
    }),
    prodNavy: new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.44,
      metalness: 0.08,
    }),
    prodSage: new THREE.MeshStandardMaterial({
      color: 0xbfd0cc,
      roughness: 0.48,
      metalness: 0.02,
    }),
    prodSand: new THREE.MeshStandardMaterial({
      color: 0xdfd3c0,
      roughness: 0.52,
      metalness: 0.02,
    }),
    prodCharcoal: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.46,
      metalness: 0.06,
    }),
    screenDark: new THREE.MeshStandardMaterial({
      color: 0x172033,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.1,
    }),
    paperWhite: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),

    // Special grounded effects
    contactShadow: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    cleanTrail: new THREE.MeshPhysicalMaterial({
      color: 0xeef5ff,
      map: cleanSheenTex,
      transparent: true,
      opacity: 0.0,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    }),
  };

  function dispose() {
    for (const tex of textures) tex.dispose();
    for (const mat of Object.values(materials)) mat.dispose();
  }

  return {
    materials,
    textures: {
      floorTileTex,
      conveyorTex,
      kraftTex,
      contactShadowTex,
      cleanSheenTex,
    },
    dispose,
  };
}
