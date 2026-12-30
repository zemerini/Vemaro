/**
 * Vemaro 2027 — Procedural Retail Gondola Shelving Unit (Warenverräumung)
 * Modular architectural steel shelving with slotted upright columns, angled
 * kickplates, 4 cantilevered shelves, Electric Blue price-rail highlight tier,
 * slim metal dividers, and 32–36 unbranded retail product packages rendered
 * efficiently via InstancedMesh that smoothly glide into neat facing rows.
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
 * Builds a single modular 2-bay retail gondola shelving unit.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ seedOffset?: number }} [options]
 */
export function createShelvingUnit(materials, options = {}) {
  const { seedOffset = 0 } = options;
  const group = new THREE.Group();
  group.name = 'ShelvingUnit';
  const geos = createGeometryCache();

  const width = 4.32;
  const depth = 0.92;
  const height = 2.52;
  const halfW = width / 2;

  // ── Base kickplate & levelling feet ─────────────────────────────
  const kickplate = new THREE.Mesh(geos.roundedBox(width - 0.08, 0.14, depth - 0.08, 0.024, 2), materials.slateDark);
  kickplate.position.set(0, 0.07, 0);
  group.add(kickplate);

  // Clean recessed satin aluminium base skirt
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

    // Subtle dark perforation slot strip on both faces of each upright
    for (const sz of [-0.044, 0.044]) {
      const strip = new THREE.Mesh(slotStripGeo, materials.slateLight);
      strip.position.set(cx, height / 2 + 0.04, sz);
      group.add(strip);
    }

    // Brushed top cap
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
  const shelfDepth = 0.40;
  const shelfGeo = geos.roundedBox(width - 0.12, 0.042, shelfDepth, 0.012, 2);
  const railGeo = geos.roundedBox(width - 0.16, 0.036, 0.018, 0.005, 1);
  const bracketGeo = geos.roundedBox(0.028, 0.095, shelfDepth - 0.06, 0.006, 1);
  const dividerGeo = geos.roundedBox(0.014, 0.085, shelfDepth - 0.05, 0.004, 1);

  for (let tier = 0; tier < shelfLevels.length; tier++) {
    const sy = shelfLevels[tier];
    const isHighlightTier = tier === 1 || tier === 2;

    for (const side of [1, -1]) {
      const sz = side * (shelfDepth / 2 + 0.025);
      const shelf = new THREE.Mesh(shelfGeo, materials.porcelain);
      shelf.position.set(0, sy, sz);
      group.add(shelf);

      // Price rail strip along outer lip (Electric Blue highlight on middle tiers!)
      const railMat = isHighlightTier ? materials.electricBlue : materials.aluminium;
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, sy - 0.004, side * (shelfDepth + 0.022));
      group.add(rail);

      // Cantilevered brackets under each shelf
      for (const bx of [-halfW + 0.22, 0, halfW - 0.22]) {
        const bracket = new THREE.Mesh(bracketGeo, materials.aluminiumDark);
        bracket.position.set(bx, sy - 0.055, side * (shelfDepth * 0.42 + 0.02));
        group.add(bracket);
      }

      // Slim metal shelf dividers separating product blocks
      for (const dx of [-1.05, 1.05]) {
        const divider = new THREE.Mesh(dividerGeo, materials.aluminium);
        divider.position.set(dx, sy + 0.062, sz);
        group.add(divider);
      }
    }
  }

  // ── 36 Organized Unbranded Product Packages via InstancedMesh ────
  // Split into beveled cartons (24) & cylindrical bottles (12) on the front-facing
  // side + minimal rear filler cartons (12) so the gondola looks complete from 360°
  const cartonGeo = geos.roundedBox(0.26, 0.32, 0.21, 0.022, 2);
  const bottleGeo = geos.cylinder(0.085, 0.09, 0.34, 16);

  const cartonPalette = [
    new THREE.Color(0xf8fafc), // Crisp porcelain white
    new THREE.Color(0xd9e3f5), // Soft pale blue
    new THREE.Color(0x3b6ef6), // Vemaro Blue accent package
    new THREE.Color(0xbfd0cc), // Muted sage
    new THREE.Color(0xdfd3c0), // Soft warm sand
    new THREE.Color(0x4e5868), // Slate neutral
  ];

  const cartonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.04,
  });

  const bottleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.08,
  });

  const cartonSpecs = [];
  const bottleSpecs = [];

  // Deterministic pseudo-random helper
  let seed = 1337 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Populate front (+Z) shelves richly + back (-Z) shelves lightly for rear 3/4 views
  const xs = [-1.72, -1.36, -0.68, -0.32, 0.36, 0.72, 1.40, 1.76];

  for (let tier = 0; tier < shelfLevels.length; tier++) {
    const sy = shelfLevels[tier] + 0.021; // top surface of shelf
    for (let xi = 0; xi < xs.length; xi++) {
      const x = xs[xi];
      const useBottle = (tier === 2 && xi < 4) || (tier === 0 && xi >= 4);
      const scaleY = 0.78 + ((xi + tier) % 3) * 0.14;
      const scaleX = 0.86 + ((xi * 2 + tier) % 3) * 0.09;
      const color = cartonPalette[(xi + tier * 2 + seedOffset) % cartonPalette.length];

      // Front row
      const item = {
        targetX: x,
        targetY: sy + (useBottle ? 0.17 * scaleY : 0.16 * scaleY),
        targetZ: 0.24,
        startOffsetX: (rand() - 0.5) * 0.18,
        startOffsetY: 0.0 + (tier >= 1 ? 0.08 + rand() * 0.1 : 0.0),
        startOffsetZ: 0.22 + rand() * 0.18,
        startRotY: (rand() - 0.5) * 0.45,
        scaleX,
        scaleY,
        scaleZ: 0.92 + ((xi + tier) % 2) * 0.1,
        delay: (tier * 0.12 + xi * 0.045) * 0.85,
        color,
        isDynamic: tier >= 1 && xi % 2 === 1, // Half of items visibly restock/align during scroll
      };

      if (useBottle) {
        bottleSpecs.push(item);
      } else {
        cartonSpecs.push(item);
      }

      // Rear row (every second slot for clean depth at low triangle cost)
      if (xi % 2 === 0) {
        cartonSpecs.push({
          targetX: x + 0.12,
          targetY: sy + 0.16 * scaleY,
          targetZ: -0.24,
          startOffsetX: 0,
          startOffsetY: 0,
          startOffsetZ: 0,
          startRotY: 0,
          scaleX: 0.95,
          scaleY,
          scaleZ: 0.95,
          delay: 0,
          color: cartonPalette[(xi + tier + 1) % cartonPalette.length],
          isDynamic: false,
        });
      }
    }
  }

  const cartonsMesh = new THREE.InstancedMesh(cartonGeo, cartonMat, cartonSpecs.length);
  cartonsMesh.castShadow = true;
  cartonsMesh.receiveShadow = true;
  cartonsMesh.frustumCulled = false;

  const bottlesMesh = new THREE.InstancedMesh(bottleGeo, bottleMat, bottleSpecs.length);
  bottlesMesh.castShadow = true;
  bottlesMesh.receiveShadow = true;
  bottlesMesh.frustumCulled = false;

  for (let i = 0; i < cartonSpecs.length; i++) {
    cartonsMesh.setColorAt(i, cartonSpecs[i].color);
  }
  if (cartonsMesh.instanceColor) cartonsMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < bottleSpecs.length; i++) {
    bottlesMesh.setColorAt(i, bottleSpecs[i].color);
  }
  if (bottlesMesh.instanceColor) bottlesMesh.instanceColor.needsUpdate = true;

  group.add(cartonsMesh, bottlesMesh);

  setShadowFlags(group, true, true);

  const dummy = new THREE.Object3D();

  function applySpecs(mesh, specs, progress) {
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      if (!s.isDynamic) {
        dummy.position.set(s.targetX, s.targetY, s.targetZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.scaleX, s.scaleY, s.scaleZ);
      } else {
        const localP = smoothstep(s.delay * 0.6, 0.55 + s.delay * 0.42, progress);
        const inv = 1 - localP;
        // Ease neatly down & backward into exact facing row
        dummy.position.set(
          s.targetX + s.startOffsetX * inv,
          s.targetY + s.startOffsetY * inv,
          s.targetZ + s.startOffsetZ * inv,
        );
        dummy.rotation.set(0, s.startRotY * inv, 0);
        // Subtle pop-in scale stability so resting items never vanish at 0
        const settleScale = 0.72 + 0.28 * smoothstep(0.0, 0.35, localP);
        dummy.scale.set(s.scaleX * settleScale, s.scaleY * settleScale, s.scaleZ * settleScale);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  let lastProgress = -1;

  function setProgress(progress = 0) {
    const p = Math.max(0, Math.min(1, progress));
    if (Math.abs(p - lastProgress) < 0.0005) return;
    lastProgress = p;
    applySpecs(cartonsMesh, cartonSpecs, p);
    applySpecs(bottlesMesh, bottleSpecs, p);
  }

  setProgress(0.35);

  return {
    group,
    setProgress,
    update(progress) {
      setProgress(progress ?? lastProgress);
    },
    dispose() {
      cartonsMesh.dispose();
      bottlesMesh.dispose();
      cartonMat.dispose();
      bottleMat.dispose();
      geos.dispose();
    },
  };
}
