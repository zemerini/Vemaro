/**
 * Vemaro 2027 — Procedural Warehouse Logistics Zone (Lagerhelfer)
 * Modular steel pallet racking frame with cross-bracing & Electric Blue safety
 * beam trim, slatted Euro-pallets (deck boards + spacer blocks + runners),
 * multi-proportion cardboard shipping boxes with subtle tape strips, and a
 * recognizable manual pallet truck (Hubwagen) with twin beveled forks, load
 * rollers, hydraulic pump, steering wheels, and ergonomic loop tiller handle.
 *
 * Footprint (local): X ∈ [-2.7, +2.7], Z ∈ [-2.2, +2.1], resting on y = 0.
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds a realistic slatted Euro-pallet (1.2 × 0.145 × 0.90 approx.).
 */
function createEuroPallet(geos, woodMat, w = 1.48, d = 1.06, h = 0.16) {
  const pallet = new THREE.Group();
  const deckH = 0.026;
  const runnerH = 0.026;
  const blockH = h - deckH - runnerH;

  // 3 bottom runners
  const runnerGeo = geos.roundedBox(w, runnerH, 0.14, 0.006, 1);
  for (const rz of [-d / 2 + 0.07, 0, d / 2 - 0.07]) {
    const runner = new THREE.Mesh(runnerGeo, woodMat);
    runner.position.set(0, runnerH / 2, rz);
    pallet.add(runner);
  }

  // 9 spacer blocks
  const blockGeo = geos.roundedBox(0.15, blockH, 0.14, 0.006, 1);
  for (const bx of [-w / 2 + 0.085, 0, w / 2 - 0.085]) {
    for (const bz of [-d / 2 + 0.07, 0, d / 2 - 0.07]) {
      const block = new THREE.Mesh(blockGeo, woodMat);
      block.position.set(bx, runnerH + blockH / 2, bz);
      pallet.add(block);
    }
  }

  // 5 top slatted deck boards
  const boardGeo = geos.roundedBox(w, deckH, 0.155, 0.006, 1);
  for (let i = 0; i < 5; i++) {
    const bz = -d / 2 + 0.08 + (i / 4) * (d - 0.16);
    const board = new THREE.Mesh(boardGeo, woodMat);
    board.position.set(0, runnerH + blockH + deckH / 2, bz);
    pallet.add(board);
  }

  return pallet;
}

/**
 * Builds a single cardboard shipping box with crisp tape strip on top.
 */
function createShippingBox(geos, boxMat, tapeMat, w, h, d) {
  const box = new THREE.Group();
  const body = new THREE.Mesh(geos.roundedBox(w, h, d, 0.018, 2), boxMat);
  body.position.y = h / 2;
  box.add(body);

  // Subtle top sealing tape strip
  const tape = new THREE.Mesh(geos.roundedBox(w + 0.004, 0.008, d * 0.18, 0.002, 1), tapeMat);
  tape.position.y = h + 0.002;
  box.add(tape);

  // Fold-down side tape flaps
  const flapGeo = geos.roundedBox(0.01, h * 0.22, d * 0.18, 0.002, 1);
  const flapL = new THREE.Mesh(flapGeo, tapeMat);
  flapL.position.set(-w / 2 - 0.001, h * 0.89, 0);
  const flapR = new THREE.Mesh(flapGeo, tapeMat);
  flapR.position.set(w / 2 + 0.001, h * 0.89, 0);
  box.add(flapL, flapR);

  return box;
}

/**
 * Builds a recognizable manual pallet truck (Hubwagen) in Vemaro Electric Blue & Carbon.
 */
function createPalletTruck(geos, materials) {
  const truck = new THREE.Group();
  truck.name = 'PalletTruck';

  const forkLen = 1.18;
  const forkW = 0.18;
  const forkH = 0.056;
  const forkSpacing = 0.42;

  // Twin beveled steel forks
  const forkGeo = geos.roundedBox(forkW, forkH, forkLen, 0.014, 2);
  const tipGeo = geos.roundedBox(forkW * 0.82, forkH * 0.65, 0.1, 0.012, 2);
  const rollerGeo = geos.cylinder(0.032, 0.032, 0.075, 14);

  for (const fx of [-forkSpacing / 2, forkSpacing / 2]) {
    const fork = new THREE.Mesh(forkGeo, materials.electricBlue);
    fork.position.set(fx, 0.088, -forkLen / 2 - 0.06);
    truck.add(fork);

    const tip = new THREE.Mesh(tipGeo, materials.deepBlue);
    tip.position.set(fx, 0.076, -forkLen - 0.08);
    truck.add(tip);

    // Tandem front load rollers tucked beneath each fork tip
    for (const rz of [-forkLen + 0.08, -forkLen + 0.19]) {
      const roller = new THREE.Mesh(rollerGeo, materials.rubber);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(fx, 0.032, rz);
      truck.add(roller);
    }
  }

  // Fork backrest bridge plate
  const bridge = new THREE.Mesh(geos.roundedBox(forkSpacing + forkW + 0.04, 0.28, 0.075, 0.02, 2), materials.slateDark);
  bridge.position.set(0, 0.24, -0.05);
  truck.add(bridge);

  // Hydraulic pump housing cylinder & base yoke
  const pumpBase = new THREE.Mesh(geos.roundedBox(0.28, 0.16, 0.24, 0.024, 2), materials.slateDark);
  pumpBase.position.set(0, 0.16, 0.09);
  truck.add(pumpBase);

  const pumpCyl = new THREE.Mesh(geos.cylinder(0.072, 0.082, 0.28, 18), materials.aluminiumDark);
  pumpCyl.position.set(0, 0.3, 0.11);
  truck.add(pumpCyl);

  const pumpPiston = new THREE.Mesh(geos.cylinder(0.034, 0.034, 0.16, 14), materials.chrome);
  pumpPiston.position.set(0, 0.44, 0.11);
  truck.add(pumpPiston);

  // Twin rear steering wheels
  const steerWheelGeo = geos.cylinder(0.092, 0.092, 0.06, 18);
  const steerHubGeo = geos.cylinder(0.042, 0.042, 0.068, 14);
  for (const wx of [-0.085, 0.085]) {
    const wheel = new THREE.Mesh(steerWheelGeo, materials.rubber);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.092, 0.16);
    const hub = new THREE.Mesh(steerHubGeo, materials.aluminium);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.092, 0.16);
    truck.add(wheel, hub);
  }

  // Articulated tiller arm + ergonomic loop handle
  const tillerPivot = new THREE.Group();
  tillerPivot.position.set(0, 0.28, 0.17);
  tillerPivot.rotation.x = 0.28; // natural slight lean backward

  const shaft = new THREE.Mesh(geos.cylinder(0.024, 0.03, 0.78, 14), materials.slateDark);
  shaft.position.set(0, 0.39, 0);
  tillerPivot.add(shaft);

  // Curved loop grip head
  const gripLeft = new THREE.Mesh(geos.cylinder(0.018, 0.018, 0.18, 12), materials.slateDark);
  gripLeft.position.set(-0.11, 0.84, 0);
  gripLeft.rotation.z = -0.2;
  const gripRight = new THREE.Mesh(geos.cylinder(0.018, 0.018, 0.18, 12), materials.slateDark);
  gripRight.position.set(0.11, 0.84, 0);
  gripRight.rotation.z = 0.2;
  const gripTop = new THREE.Mesh(geos.roundedBox(0.28, 0.046, 0.046, 0.022, 3), materials.electricBlue);
  gripTop.position.set(0, 0.92, 0);
  const gripBottom = new THREE.Mesh(geos.roundedBox(0.21, 0.038, 0.04, 0.016, 2), materials.slateDark);
  gripBottom.position.set(0, 0.76, 0);
  // Release lever inside loop
  const releaseLever = new THREE.Mesh(geos.roundedBox(0.09, 0.016, 0.026, 0.006, 1), materials.aluminium);
  releaseLever.position.set(0, 0.84, 0.012);
  tillerPivot.add(gripLeft, gripRight, gripTop, gripBottom, releaseLever);

  truck.add(tillerPivot);
  return truck;
}

/**
 * Creates the full warehouse zone.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 */
export function createWarehouseZone(materials) {
  const group = new THREE.Group();
  group.name = 'WarehouseZone';
  const geos = createGeometryCache();

  // ── Modular Steel Pallet Racking Frame ──────────────────────────
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0, 0, -1.05);

  const rackH = 3.38;
  const rackD = 1.24;
  const frameXs = [-2.35, -0.05, 2.25];

  const uprightGeo = geos.roundedBox(0.095, rackH, 0.095, 0.012, 2);
  const footplateGeo = geos.roundedBox(0.19, 0.036, 0.19, 0.008, 2);
  const hBraceGeo = geos.roundedBox(0.04, 0.045, rackD - 0.1, 0.008, 1);

  for (const fx of frameXs) {
    for (const fz of [-rackD / 2, rackD / 2]) {
      const post = new THREE.Mesh(uprightGeo, materials.slateDark);
      post.position.set(fx, rackH / 2, fz);
      rackGroup.add(post);

      const foot = new THREE.Mesh(footplateGeo, materials.aluminiumDark);
      foot.position.set(fx, 0.018, fz);
      rackGroup.add(foot);
    }

    // Horizontal & diagonal cross-bracing inside each upright H-frame
    for (const by of [0.55, 1.55, 2.55]) {
      const hBrace = new THREE.Mesh(hBraceGeo, materials.aluminiumDark);
      hBrace.position.set(fx, by, 0);
      rackGroup.add(hBrace);
    }

    const diagLen = Math.hypot(rackD - 0.12, 1.0);
    const diagAngle = Math.atan2(1.0, rackD - 0.12);
    const diagGeo = geos.roundedBox(0.032, 0.032, diagLen, 0.006, 1);

    const d1 = new THREE.Mesh(diagGeo, materials.aluminiumDark);
    d1.position.set(fx, 1.05, 0);
    d1.rotation.x = diagAngle;
    const d2 = new THREE.Mesh(diagGeo, materials.aluminiumDark);
    d2.position.set(fx, 2.05, 0);
    d2.rotation.x = -diagAngle;
    rackGroup.add(d1, d2);
  }

  // Horizontal load beams (Electric Blue signature brand safety trim!)
  const beamLevels = [1.42, 2.74];
  const beamSpan = frameXs[2] - frameXs[0];
  const beamGeo = geos.roundedBox(beamSpan + 0.06, 0.115, 0.078, 0.014, 2);
  const deckBarGeo = geos.roundedBox(0.06, 0.032, rackD - 0.06, 0.006, 1);

  for (const by of beamLevels) {
    for (const bz of [-rackD / 2, rackD / 2]) {
      const beam = new THREE.Mesh(beamGeo, materials.electricBlue);
      beam.position.set(-0.05, by, bz);
      rackGroup.add(beam);
    }
    // Cross support bars across both bays
    for (const dx of [-1.75, -1.2, -0.65, 0.55, 1.1, 1.65]) {
      const dBar = new THREE.Mesh(deckBarGeo, materials.aluminium);
      dBar.position.set(dx, by + 0.04, 0);
      rackGroup.add(dBar);
    }
  }

  // Subtle floor bumper guards protecting front uprights
  const guardGeo = geos.roundedBox(0.24, 0.18, 0.24, 0.025, 2);
  for (const fx of frameXs) {
    const guard = new THREE.Mesh(guardGeo, materials.deepBlue);
    guard.position.set(fx, 0.09, rackD / 2 + 0.16);
    rackGroup.add(guard);
  }

  group.add(rackGroup);

  // ── Rack Pallets & Loaded Shipping Boxes ────────────────────────
  const loadedSpots = [
    // Lower floor bay L
    { x: -1.2, y: 0, z: -1.05, stack: 1 },
    // Lower floor bay R
    { x: 1.1, y: 0, z: -1.05, stack: 2 },
    // Mid beam bay L
    { x: -1.2, y: 1.48, z: -1.05, stack: 2 },
    // Mid beam bay R
    { x: 1.1, y: 1.48, z: -1.05, stack: 1 },
    // Top beam bay L
    { x: -1.2, y: 2.8, z: -1.05, stack: 1 },
  ];

  const rackAnimatedBoxes = [];

  loadedSpots.forEach((spot, idx) => {
    const p = createEuroPallet(geos, materials.palletWood, 1.46, 1.06, 0.155);
    p.position.set(spot.x, spot.y, spot.z);
    group.add(p);

    const baseY = spot.y + 0.155;
    if (spot.stack === 1) {
      const b1 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.66, 0.56, 0.82);
      b1.position.set(spot.x - 0.34, baseY, spot.z - 0.02);
      const b2 = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.62, 0.44, 0.72);
      b2.position.set(spot.x + 0.35, baseY, spot.z + 0.04);
      const b3 = createShippingBox(geos, materials.kraftDark, materials.tapeCream, 0.56, 0.34, 0.52);
      b3.position.set(spot.x + 0.34, baseY + 0.44, spot.z + 0.02);
      group.add(b1, b2, b3);
      if (idx === 4) {
        rackAnimatedBoxes.push({ mesh: b3, targetX: b3.position.x, targetY: b3.position.y, targetZ: b3.position.z, shiftX: 0.18, shiftY: 0.22, shiftRot: 0.24 });
      }
    } else {
      const b1 = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.68, 0.46, 0.86);
      b1.position.set(spot.x - 0.33, baseY, spot.z);
      const b2 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.64, 0.46, 0.82);
      b2.position.set(spot.x + 0.36, baseY, spot.z);
      const b3 = createShippingBox(geos, materials.kraftDark, materials.tapeCream, 1.18, 0.38, 0.74);
      b3.position.set(spot.x - 0.02, baseY + 0.46, spot.z - 0.02);
      group.add(b1, b2, b3);
      if (idx === 2) {
        rackAnimatedBoxes.push({ mesh: b3, targetX: b3.position.x, targetY: b3.position.y, targetZ: b3.position.z, shiftX: -0.14, shiftY: 0.18, shiftRot: -0.16 });
      }
    }
  });

  // ── Foreground Staging Euro-Pallet + Organizing Boxes ───────────
  const stagingPallet = createEuroPallet(geos, materials.palletWood, 1.48, 1.06, 0.16);
  stagingPallet.position.set(-0.92, 0, 1.02);
  group.add(stagingPallet);

  const stBaseY = 0.16;
  const st1 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.68, 0.5, 0.86);
  st1.position.set(-1.26, stBaseY, 1.02);
  group.add(st1);

  const st2 = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.64, 0.48, 0.82);
  const st3 = createShippingBox(geos, materials.kraftDark, materials.tapeCream, 0.62, 0.38, 0.64);
  const st4 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.54, 0.32, 0.52);
  group.add(st2, st3, st4);

  const stagingAnimated = [
    { mesh: st2, startX: -0.15, startY: 0.0, startZ: 1.56, startRot: 0.38, endX: -0.58, endY: stBaseY, endZ: 1.02, endRot: 0.02, delay: 0.02 },
    { mesh: st3, startX: 0.08, startY: 0.42, startZ: 1.48, startRot: -0.28, endX: -1.24, endY: stBaseY + 0.5, endZ: 1.0, endRot: -0.02, delay: 0.18 },
    { mesh: st4, startX: -0.45, startY: 0.68, startZ: 1.38, startRot: 0.22, endX: -0.6, endY: stBaseY + 0.48, endZ: 0.98, endRot: 0.0, delay: 0.32 },
  ];

  // ── Manual Pallet Truck (Hubwagen) ──────────────────────────────
  const palletTruck = createPalletTruck(geos, materials);
  palletTruck.position.set(1.06, 0, 1.56);
  palletTruck.rotation.y = -0.24;
  group.add(palletTruck);

  // One neatly packed box riding slightly behind on floor beside pallet truck
  const looseBox = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.52, 0.4, 0.58);
  looseBox.position.set(2.02, 0, 0.52);
  looseBox.rotation.y = 0.16;
  group.add(looseBox);

  setShadowFlags(group, true, true);

  let lastProgress = -1;

  function setProgress(progress = 0) {
    const p = Math.max(0, Math.min(1, progress));
    if (Math.abs(p - lastProgress) < 0.0005) return;
    lastProgress = p;

    // Staging boxes lift & glide smoothly onto Euro-pallet into tidy grid
    for (const b of stagingAnimated) {
      const lp = smoothstep(b.delay, 0.62 + b.delay * 0.35, p);
      const arc = Math.sin(lp * Math.PI) * 0.18;
      b.mesh.position.set(
        THREE.MathUtils.lerp(b.startX, b.endX, lp),
        THREE.MathUtils.lerp(b.startY, b.endY, lp) + arc,
        THREE.MathUtils.lerp(b.startZ, b.endZ, lp),
      );
      b.mesh.rotation.y = THREE.MathUtils.lerp(b.startRot, b.endRot, lp);
    }

    // Subtle settle on upper rack boxes
    for (const rb of rackAnimatedBoxes) {
      const inv = 1 - smoothstep(0.1, 0.78, p);
      rb.mesh.position.set(
        rb.targetX + rb.shiftX * inv,
        rb.targetY + rb.shiftY * inv,
        rb.targetZ,
      );
      rb.mesh.rotation.y = rb.shiftRot * inv;
    }

    // Pallet truck glides cleanly forward & squares up with the staging pallet
    const tp = smoothstep(0.08, 0.92, p);
    palletTruck.position.set(
      THREE.MathUtils.lerp(1.16, 0.32, tp),
      0,
      THREE.MathUtils.lerp(1.52, 1.06, tp),
    );
    palletTruck.rotation.y = THREE.MathUtils.lerp(-0.28, -Math.PI / 2, tp);
  }

  setProgress(0.32);

  return {
    group,
    setProgress,
    update(progress) {
      setProgress(progress ?? lastProgress);
    },
    dispose() {
      geos.dispose();
    },
  };
}
