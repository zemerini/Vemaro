/**
 * Vemaro 2027 — Procedural Retail Gondola Shelving Unit (Warenverräumung)
 * Modular architectural steel shelving with slotted upright columns, angled
 * kickplates, 4 cantilevered shelves, Electric Blue price-rail highlight tier,
 * slim metal dividers, and varied unbranded retail packages (standard cartons,
 * wide boxes, cylindrical bottles with necks/caps, and canisters) rendered via
 * InstancedMesh at physical scale 1.0 that glide smoothly into neat facing rows.
 *
 * Footprint (local): X ∈ [-2.25, +2.25], Z ∈ [-0.52, +0.52], resting on y = 0.
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes calm continuous wave progress [0..1] for standalone showcases:
 * fill (0..0.48) → serene hold (0.48..0.78) → graceful reset (0.78..1.0).
 */
function standaloneWaveProgress(time, speed = 0.14) {
  const cycle = ((time * speed) % 1 + 1) % 1;
  if (cycle < 0.48) {
    return smoothstep(0.0, 0.48, cycle);
  }
  if (cycle < 0.78) {
    return 1.0;
  }
  return 1.0 - smoothstep(0.78, 1.0, cycle);
}

/**
 * Builds a single modular 2-bay retail gondola shelving unit.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ seedOffset?: number, standaloneLoop?: boolean }} [options]
 */
export function createShelvingUnit(materials, options = {}) {
  const { seedOffset = 0, standaloneLoop = false } = options;
  const group = new THREE.Group();
  group.name = 'ShelvingUnit';
  const geos = createGeometryCache();

  const width = 4.32;
  const depth = 0.92;
  const height = 2.52;
  const halfW = width / 2;

  // ── Base kickplate & levelling skirt ────────────────────────────
  const kickplate = new THREE.Mesh(geos.roundedBox(width - 0.08, 0.14, depth - 0.08, 0.024, 2), materials.slateDark);
  kickplate.position.set(0, 0.07, 0);
  group.add(kickplate);

  const baseTrim = new THREE.Mesh(geos.roundedBox(width + 0.02, 0.036, depth + 0.02, 0.012, 2), materials.aluminium);
  baseTrim.position.set(0, 0.155, 0);
  group.add(baseTrim);

  // ── Vertical upright columns (left, center, right) ──────────────
  const colPositions = [-halfW + 0.06, 0, halfW - 0.06];
  const colGeo = geos.roundedBox(0.075, height, 0.085, 0.014, 2);
  const slotStripGeo = geos.roundedBox(0.026, height - 0.24, 0.018, 0.004, 1);

  for (const cx of colPositions) {
    const col = new THREE.Mesh(colGeo, materials.porcelain);
    col.position.set(cx, height / 2, 0);
    group.add(col);

    for (const sz of [-0.044, 0.044]) {
      const strip = new THREE.Mesh(slotStripGeo, materials.slateLight);
      strip.position.set(cx, height / 2 + 0.04, sz);
      group.add(strip);
    }

    const cap = new THREE.Mesh(geos.roundedBox(0.095, 0.045, 0.11, 0.012, 2), materials.aluminium);
    cap.position.set(cx, height + 0.02, 0);
    group.add(cap);
  }

  // Center spine backboard panel
  const backPanel = new THREE.Mesh(geos.roundedBox(width - 0.16, height - 0.22, 0.048, 0.012, 2), materials.archWhite);
  backPanel.position.set(0, height / 2 + 0.05, 0);
  group.add(backPanel);

  // Minimalist top header beam + subtle Electric Blue gondola crest
  const topBeam = new THREE.Mesh(geos.roundedBox(width + 0.04, 0.085, 0.14, 0.02, 2), materials.porcelain);
  topBeam.position.set(0, height + 0.01, 0);
  group.add(topBeam);

  const crestLine = new THREE.Mesh(geos.roundedBox(width - 0.36, 0.022, 0.152, 0.006, 1), materials.electricBlue);
  crestLine.position.set(0, height + 0.01, 0);
  group.add(crestLine);

  // ── 4 Cantilevered shelves on BOTH front (+Z) & back (-Z) faces ──
  const shelfLevels = [0.22, 0.80, 1.38, 1.96];
  const shelfThick = 0.042;
  const shelfHalfT = shelfThick * 0.5;
  const shelfDepth = 0.42;
  const shelfGeo = geos.roundedBox(width - 0.12, shelfThick, shelfDepth, 0.012, 2);
  const railGeo = geos.roundedBox(width - 0.16, 0.036, 0.018, 0.005, 1);
  const bracketGeo = geos.roundedBox(0.028, 0.095, shelfDepth - 0.06, 0.006, 1);
  const dividerGeo = geos.roundedBox(0.014, 0.085, shelfDepth - 0.05, 0.004, 1);

  for (let tier = 0; tier < shelfLevels.length; tier++) {
    const sy = shelfLevels[tier];
    const isHighlightTier = tier === 1 || tier === 2;

    for (const side of [1, -1]) {
      const sz = side * (shelfDepth / 2 + 0.024);
      const shelf = new THREE.Mesh(shelfGeo, materials.porcelain);
      shelf.position.set(0, sy, sz);
      group.add(shelf);

      const railMat = isHighlightTier ? materials.electricBlue : materials.aluminium;
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, sy - 0.003, side * (shelfDepth + 0.021));
      group.add(rail);

      for (const bx of [-halfW + 0.22, 0, halfW - 0.22]) {
        const bracket = new THREE.Mesh(bracketGeo, materials.aluminiumDark);
        bracket.position.set(bx, sy - 0.054, side * (shelfDepth * 0.42 + 0.02));
        group.add(bracket);
      }

      for (const dx of [-1.05, 1.05]) {
        const divider = new THREE.Mesh(dividerGeo, materials.aluminium);
        divider.position.set(dx, sy + shelfHalfT + 0.0425, sz);
        group.add(divider);
      }
    }
  }

  // ── Instanced Unbranded Product Varieties (scale strictly 1.0!) ──
  // 1) Tall/standard beveled cartons
  const cartonGeo = geos.roundedBox(0.24, 0.30, 0.19, 0.02, 2);
  // 2) Wide dry-goods boxes
  const wideBoxGeo = geos.roundedBox(0.30, 0.21, 0.20, 0.02, 2);
  // 3) Cylindrical bottles + separate caps seated flush on top
  const bottleGeo = geos.cylinder(0.072, 0.078, 0.27, 16);
  const capGeo = geos.cylinder(0.032, 0.038, 0.045, 12);

  const productPalette = [
    new THREE.Color(0xf8fafc), // Crisp porcelain white
    new THREE.Color(0xd9e3f5), // Soft pale blue
    new THREE.Color(0x3b6ef6), // Vemaro Blue accent package
    new THREE.Color(0xbfd0cc), // Muted sage
    new THREE.Color(0xdfd3c0), // Soft warm sand
    new THREE.Color(0x4e5868), // Slate neutral
  ];

  const capPalette = [
    new THREE.Color(0x133bc4),
    new THREE.Color(0x3b4454),
    new THREE.Color(0x245bff),
    new THREE.Color(0xcdd5e0),
  ];

  const cartonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.04,
  });

  const bottleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.08,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.12,
  });

  const cartonSpecs = [];
  const wideBoxSpecs = [];
  const bottleSpecs = [];

  let seed = 1337 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const xs = [-1.72, -1.36, -0.68, -0.32, 0.36, 0.72, 1.40, 1.76];

  for (let tier = 0; tier < shelfLevels.length; tier++) {
    const shelfTopY = shelfLevels[tier] + shelfHalfT; // exact top surface of cantilevered shelf
    for (let xi = 0; xi < xs.length; xi++) {
      const x = xs[xi];
      const color = productPalette[(xi + tier * 2 + seedOffset) % productPalette.length];

      // Pick silhouette deterministically per shelf tier & slot
      let kind = 'carton';
      if ((tier === 2 && xi < 4) || (tier === 0 && xi >= 4)) {
        kind = 'bottle';
      } else if ((tier === 1 && xi >= 4) || (tier === 3 && xi % 3 === 1)) {
        kind = 'wide';
      }

      const scaleY = kind === 'bottle' ? 0.88 + ((xi + tier) % 3) * 0.12 : 0.86 + ((xi + tier) % 3) * 0.1;
      const scaleX = 0.92 + ((xi * 2 + tier) % 2) * 0.08;
      const baseHeight = kind === 'bottle' ? 0.27 : kind === 'wide' ? 0.21 : 0.30;
      const halfH = (baseHeight * scaleY) * 0.5;

      // Exact grounded target Y on shelf top + safe front staging offset (stays over shelf surface!)
      const isDynamic = tier >= 1 && xi % 2 === 1;
      const spec = {
        targetX: x,
        targetY: shelfTopY + halfH,
        targetZ: 0.19,
        startOffsetX: (rand() - 0.5) * 0.055,
        // Gentle physical settle lift <= 0.045m (strictly below the shelf above!)
        startOffsetY: 0.02 + rand() * 0.024,
        // Staged forward on shelf edge (+0.14..0.19m → z = 0.33..0.38, inside shelf front lip 0.44)
        startOffsetZ: 0.14 + rand() * 0.05,
        startRotY: (rand() - 0.5) * 0.30,
        scaleX,
        scaleY,
        scaleZ: 0.95,
        halfH,
        delay: (tier * 0.10 + xi * 0.04) * 0.78,
        color,
        capColor: capPalette[(xi + tier) % capPalette.length],
        isDynamic,
      };

      if (kind === 'bottle') {
        bottleSpecs.push(spec);
      } else if (kind === 'wide') {
        wideBoxSpecs.push(spec);
      } else {
        cartonSpecs.push(spec);
      }

      // Rear row (+Z mirrored cleanly to -Z) so the gondola reads richly from 360°
      if (xi % 2 === 0) {
        const rearHalfH = 0.15 * 0.92;
        cartonSpecs.push({
          targetX: x + 0.08,
          targetY: shelfTopY + rearHalfH,
          targetZ: -0.21,
          startOffsetX: 0,
          startOffsetY: 0,
          startOffsetZ: 0,
          startRotY: 0,
          scaleX: 0.95,
          scaleY: 0.92,
          scaleZ: 0.94,
          halfH: rearHalfH,
          delay: 0,
          color: productPalette[(xi + tier + 1) % productPalette.length],
          capColor: capPalette[0],
          isDynamic: false,
        });
      }
    }
  }

  const cartonsMesh = new THREE.InstancedMesh(cartonGeo, cartonMat, cartonSpecs.length);
  cartonsMesh.castShadow = true;
  cartonsMesh.receiveShadow = true;
  cartonsMesh.frustumCulled = false;

  const wideBoxesMesh = new THREE.InstancedMesh(wideBoxGeo, cartonMat, wideBoxSpecs.length);
  wideBoxesMesh.castShadow = true;
  wideBoxesMesh.receiveShadow = true;
  wideBoxesMesh.frustumCulled = false;

  const bottlesMesh = new THREE.InstancedMesh(bottleGeo, bottleMat, bottleSpecs.length);
  bottlesMesh.castShadow = true;
  bottlesMesh.receiveShadow = true;
  bottlesMesh.frustumCulled = false;

  const capsMesh = new THREE.InstancedMesh(capGeo, capMat, bottleSpecs.length);
  capsMesh.castShadow = true;
  capsMesh.receiveShadow = true;
  capsMesh.frustumCulled = false;

  cartonSpecs.forEach((s, i) => cartonsMesh.setColorAt(i, s.color));
  if (cartonsMesh.instanceColor) cartonsMesh.instanceColor.needsUpdate = true;

  wideBoxSpecs.forEach((s, i) => wideBoxesMesh.setColorAt(i, s.color));
  if (wideBoxesMesh.instanceColor) wideBoxesMesh.instanceColor.needsUpdate = true;

  bottleSpecs.forEach((s, i) => {
    bottlesMesh.setColorAt(i, s.color);
    capsMesh.setColorAt(i, s.capColor);
  });
  if (bottlesMesh.instanceColor) bottlesMesh.instanceColor.needsUpdate = true;
  if (capsMesh.instanceColor) capsMesh.instanceColor.needsUpdate = true;

  group.add(cartonsMesh, wideBoxesMesh, bottlesMesh, capsMesh);
  setShadowFlags(group, true, true);

  const dummy = new THREE.Object3D();
  const capDummy = new THREE.Object3D();

  function applySpecs(mesh, specs, progress, pairedCapsMesh = null) {
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      if (!s.isDynamic) {
        dummy.position.set(s.targetX, s.targetY, s.targetZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.scaleX, s.scaleY, s.scaleZ);
      } else {
        const localP = smoothstep(s.delay * 0.5, 0.52 + s.delay * 0.44, progress);
        const inv = 1 - localP;
        // Slide smoothly backward & straighten with tiny vertical settle (no ballooning!)
        dummy.position.set(
          s.targetX + s.startOffsetX * inv,
          s.targetY + s.startOffsetY * inv,
          s.targetZ + s.startOffsetZ * inv,
        );
        dummy.rotation.set(0, s.startRotY * inv, 0);
        // Physical rigid scale strictly 1.0 of item's manufactured dimensions
        dummy.scale.set(s.scaleX, s.scaleY, s.scaleZ);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (pairedCapsMesh) {
        capDummy.position.set(
          dummy.position.x,
          dummy.position.y + s.halfH + 0.0225,
          dummy.position.z,
        );
        capDummy.rotation.copy(dummy.rotation);
        capDummy.scale.set(1, 1, 1);
        capDummy.updateMatrix();
        pairedCapsMesh.setMatrixAt(i, capDummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (pairedCapsMesh) pairedCapsMesh.instanceMatrix.needsUpdate = true;
  }

  let lastApplied = -1;

  function setProgress(progress = 0, time = 0) {
    const p = standaloneLoop ? standaloneWaveProgress(time, 0.14) : Math.max(0, Math.min(1, progress));
    if (Math.abs(p - lastApplied) < 0.0004) return;
    lastApplied = p;
    applySpecs(cartonsMesh, cartonSpecs, p);
    applySpecs(wideBoxesMesh, wideBoxSpecs, p);
    applySpecs(bottlesMesh, bottleSpecs, p, capsMesh);
  }

  setProgress(standaloneLoop ? 0 : 0.35, 0);

  return {
    group,
    setProgress,
    update(progress, time = 0) {
      setProgress(progress ?? lastApplied, time);
    },
    dispose() {
      cartonsMesh.dispose();
      wideBoxesMesh.dispose();
      bottlesMesh.dispose();
      capsMesh.dispose();
      cartonMat.dispose();
      bottleMat.dispose();
      capMat.dispose();
      geos.dispose();
    },
  };
}
