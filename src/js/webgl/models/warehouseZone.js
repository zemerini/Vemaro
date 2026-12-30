/**
 * Vemaro 2027 — Procedural Warehouse Logistics Zone (Lagerhelfer)
 * Modular steel pallet racking frame with cross-bracing & Electric Blue safety
 * beam trim, slatted Euro-pallets (deck boards + spacer blocks + runners),
 * multi-proportion cardboard shipping boxes with subtle tape strips resting
 * flush at exact deck/box surfaces, and a recognizable manual pallet truck
 * (Hubwagen) aligned straight toward the Euro-pallet entry slot.
 *
 * Footprint (local): X ∈ [-2.55, +2.45], Z ∈ [-1.85, +2.35], resting on y = 0.
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Calm organizing cycle for standalone showcases:
 * stack & align (0..0.52) → calm stacked hold (0.52..0.80) → graceful reset (0.80..1.0).
 */
function standaloneCycleProgress(time, speed = 0.12) {
  const cycle = ((time * speed) % 1 + 1) % 1;
  if (cycle < 0.52) {
    return smoothstep(0.0, 0.52, cycle);
  }
  if (cycle < 0.80) {
    return 1.0;
  }
  return 1.0 - smoothstep(0.80, 1.0, cycle);
}

/**
 * Builds a realistic slatted Euro-pallet (exact height = h, bottom at y = 0).
 */
function createEuroPallet(geos, woodMat, w = 1.48, d = 1.06, h = 0.16) {
  const pallet = new THREE.Group();
  const deckH = 0.026;
  const runnerH = 0.026;
  const blockH = h - deckH - runnerH; // 0.108 clearance for forks!

  // 3 bottom runners
  const runnerGeo = geos.roundedBox(w, runnerH, 0.14, 0.005, 1);
  for (const rz of [-d / 2 + 0.07, 0, d / 2 - 0.07]) {
    const runner = new THREE.Mesh(runnerGeo, woodMat);
    runner.position.set(0, runnerH / 2, rz);
    pallet.add(runner);
  }

  // 9 spacer blocks (gaps along Z: [-0.39, -0.07] & [+0.07, +0.39])
  const blockGeo = geos.roundedBox(0.15, blockH, 0.14, 0.005, 1);
  for (const bx of [-w / 2 + 0.085, 0, w / 2 - 0.085]) {
    for (const bz of [-d / 2 + 0.07, 0, d / 2 - 0.07]) {
      const block = new THREE.Mesh(blockGeo, woodMat);
      block.position.set(bx, runnerH + blockH / 2, bz);
      pallet.add(block);
    }
  }

  // 5 top slatted deck boards (top exactly at y = h)
  const boardGeo = geos.roundedBox(w, deckH, 0.155, 0.005, 1);
  for (let i = 0; i < 5; i++) {
    const bz = -d / 2 + 0.08 + (i / 4) * (d - 0.16);
    const board = new THREE.Mesh(boardGeo, woodMat);
    board.position.set(0, runnerH + blockH + deckH / 2, bz);
    pallet.add(board);
  }

  return pallet;
}

/**
 * Builds a single cardboard shipping box with crisp tape strip on top (bottom at y = 0).
 */
function createShippingBox(geos, boxMat, tapeMat, w, h, d) {
  const box = new THREE.Group();
  const body = new THREE.Mesh(geos.roundedBox(w, h, d, 0.016, 2), boxMat);
  body.position.y = h / 2;
  box.add(body);

  // Subtle top sealing tape strip
  const tape = new THREE.Mesh(geos.roundedBox(w + 0.003, 0.006, d * 0.18, 0.002, 1), tapeMat);
  tape.position.y = h + 0.002;
  box.add(tape);

  // Fold-down side tape flaps
  const flapGeo = geos.roundedBox(0.008, h * 0.22, d * 0.18, 0.002, 1);
  const flapL = new THREE.Mesh(flapGeo, tapeMat);
  flapL.position.set(-w / 2 - 0.001, h * 0.89, 0);
  const flapR = new THREE.Mesh(flapGeo, tapeMat);
  flapR.position.set(w / 2 + 0.001, h * 0.89, 0);
  box.add(flapL, flapR);

  return box;
}

/**
 * Builds a recognizable manual pallet truck (Hubwagen) in Vemaro Electric Blue & Carbon.
 * Local forks extend along -Z so `rotation.y = +Math.PI / 2` points forks straight toward -X!
 */
function createPalletTruck(geos, materials) {
  const truck = new THREE.Group();
  truck.name = 'PalletTruck';

  const forkLen = 1.18;
  const forkW = 0.18;
  const forkH = 0.052;
  const forkSpacing = 0.42; // fork centers at ±0.21 -> spans [±0.12, ±0.30], clears pallet blocks!

  // Twin beveled steel forks (y ∈ [0.058, 0.110] -> clears bottom runner 0.026 & deck board 0.134!)
  const forkGeo = geos.roundedBox(forkW, forkH, forkLen, 0.012, 2);
  const tipGeo = geos.roundedBox(forkW * 0.82, forkH * 0.65, 0.10, 0.01, 2);
  const rollerGeo = geos.cylinder(0.032, 0.032, 0.075, 14);

  for (const fx of [-forkSpacing / 2, forkSpacing / 2]) {
    const fork = new THREE.Mesh(forkGeo, materials.electricBlue);
    fork.position.set(fx, 0.084, -forkLen / 2 - 0.06);
    truck.add(fork);

    const tip = new THREE.Mesh(tipGeo, materials.deepBlue);
    tip.position.set(fx, 0.074, -forkLen - 0.08);
    truck.add(tip);

    // Tandem front load rollers resting flush on y = 0
    for (const rz of [-forkLen + 0.08, -forkLen + 0.20]) {
      const roller = new THREE.Mesh(rollerGeo, materials.rubber);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(fx, 0.032, rz);
      truck.add(roller);
    }
  }

  // Fork backrest bridge plate connecting forks solidly to pump housing
  const bridge = new THREE.Mesh(
    geos.roundedBox(forkSpacing + forkW + 0.04, 0.26, 0.075, 0.018, 2),
    materials.slateDark,
  );
  bridge.position.set(0, 0.22, -0.05);
  truck.add(bridge);

  // Hydraulic pump housing cylinder & base yoke
  const pumpBase = new THREE.Mesh(geos.roundedBox(0.28, 0.15, 0.24, 0.022, 2), materials.slateDark);
  pumpBase.position.set(0, 0.165, 0.09);
  truck.add(pumpBase);

  const pumpCyl = new THREE.Mesh(geos.cylinder(0.07, 0.08, 0.26, 18), materials.aluminiumDark);
  pumpCyl.position.set(0, 0.295, 0.11);
  truck.add(pumpCyl);

  const pumpPiston = new THREE.Mesh(geos.cylinder(0.032, 0.032, 0.15, 14), materials.chrome);
  pumpPiston.position.set(0, 0.43, 0.11);
  truck.add(pumpPiston);

  // Twin rear steering wheels resting flush on y = 0 (radius = 0.092)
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
  tillerPivot.position.set(0, 0.27, 0.17);
  tillerPivot.rotation.x = 0.26;

  const shaft = new THREE.Mesh(geos.cylinder(0.024, 0.03, 0.76, 14), materials.slateDark);
  shaft.position.set(0, 0.38, 0);
  tillerPivot.add(shaft);

  const gripLeft = new THREE.Mesh(geos.cylinder(0.018, 0.018, 0.18, 12), materials.slateDark);
  gripLeft.position.set(-0.11, 0.82, 0);
  gripLeft.rotation.z = -0.2;
  const gripRight = new THREE.Mesh(geos.cylinder(0.018, 0.018, 0.18, 12), materials.slateDark);
  gripRight.position.set(0.11, 0.82, 0);
  gripRight.rotation.z = 0.2;
  const gripTop = new THREE.Mesh(geos.roundedBox(0.28, 0.044, 0.044, 0.02, 3), materials.electricBlue);
  gripTop.position.set(0, 0.90, 0);
  const gripBottom = new THREE.Mesh(geos.roundedBox(0.21, 0.036, 0.038, 0.014, 2), materials.slateDark);
  gripBottom.position.set(0, 0.74, 0);
  const releaseLever = new THREE.Mesh(geos.roundedBox(0.09, 0.016, 0.024, 0.006, 1), materials.aluminium);
  releaseLever.position.set(0, 0.82, 0.012);
  tillerPivot.add(gripLeft, gripRight, gripTop, gripBottom, releaseLever);

  truck.add(tillerPivot);
  return truck;
}

/**
 * Creates the full warehouse zone.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ standaloneLoop?: boolean }} [options]
 */
export function createWarehouseZone(materials, options = {}) {
  const { standaloneLoop = false } = options;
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

  // Horizontal load beams (Electric Blue safety trim) with flush cross-support deck bars
  const beamH = 0.115;
  const beamLevels = [1.42, 2.74]; // beam tops at 1.4775 & 2.7975
  const beamSpan = frameXs[2] - frameXs[0];
  const beamGeo = geos.roundedBox(beamSpan + 0.06, beamH, 0.078, 0.014, 2);
  const deckBarH = 0.032;
  const deckBarGeo = geos.roundedBox(0.06, deckBarH, rackD - 0.06, 0.006, 1);

  for (const by of beamLevels) {
    const beamTopY = by + beamH * 0.5;
    for (const bz of [-rackD / 2, rackD / 2]) {
      const beam = new THREE.Mesh(beamGeo, materials.electricBlue);
      beam.position.set(-0.05, by, bz);
      rackGroup.add(beam);
    }
    // Support bars sit flush with beam top surface (zero gap, zero clipping)
    for (const dx of [-1.75, -1.2, -0.65, 0.55, 1.1, 1.65]) {
      const dBar = new THREE.Mesh(deckBarGeo, materials.aluminium);
      dBar.position.set(dx, beamTopY - deckBarH * 0.5, 0);
      rackGroup.add(dBar);
    }
  }

  // Floor bumper guards protecting front uprights
  const guardGeo = geos.roundedBox(0.24, 0.18, 0.24, 0.024, 2);
  for (const fx of frameXs) {
    const guard = new THREE.Mesh(guardGeo, materials.deepBlue);
    guard.position.set(fx, 0.09, rackD / 2 + 0.16);
    rackGroup.add(guard);
  }

  group.add(rackGroup);

  // ── Rack Pallets & Loaded Shipping Boxes (exact beamTopY heights) ──
  const palletH = 0.155;
  const level1Y = beamLevels[0] + beamH * 0.5; // 1.4775
  const level2Y = beamLevels[1] + beamH * 0.5; // 2.7975

  const loadedSpots = [
    { x: -1.2, y: 0, z: -1.05, stack: 1 },
    { x: 1.1, y: 0, z: -1.05, stack: 2 },
    { x: -1.2, y: level1Y, z: -1.05, stack: 2 },
    { x: 1.1, y: level1Y, z: -1.05, stack: 1 },
    { x: -1.2, y: level2Y, z: -1.05, stack: 1 },
  ];

  const rackAnimatedBoxes = [];

  loadedSpots.forEach((spot, idx) => {
    const p = createEuroPallet(geos, materials.palletWood, 1.46, 1.06, palletH);
    p.position.set(spot.x, spot.y, spot.z);
    group.add(p);

    const baseY = spot.y + palletH;
    if (spot.stack === 1) {
      const b1 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.66, 0.56, 0.82);
      b1.position.set(spot.x - 0.34, baseY, spot.z - 0.02);
      const b2 = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.62, 0.44, 0.72);
      b2.position.set(spot.x + 0.35, baseY, spot.z + 0.04);
      const b3 = createShippingBox(geos, materials.kraftDark, materials.tapeCream, 0.56, 0.34, 0.52);
      b3.position.set(spot.x + 0.34, baseY + 0.44, spot.z + 0.02);
      group.add(b1, b2, b3);
      if (idx === 4) {
        // Subtle straight-slide alignment on top box (always resting flush on b2!)
        rackAnimatedBoxes.push({
          mesh: b3,
          targetX: b3.position.x,
          targetY: b3.position.y,
          targetZ: b3.position.z,
          shiftX: 0.04,
          shiftY: 0,
          shiftZ: 0.06,
          shiftRot: 0.16,
        });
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
        rackAnimatedBoxes.push({
          mesh: b3,
          targetX: b3.position.x,
          targetY: b3.position.y,
          targetZ: b3.position.z,
          shiftX: -0.04,
          shiftY: 0,
          shiftZ: 0.05,
          shiftRot: -0.10,
        });
      }
    }
  });

  // ── Foreground Staging Euro-Pallet + Organizing Boxes ───────────
  const stagingPalletH = 0.16;
  const stagingPallet = createEuroPallet(geos, materials.palletWood, 1.48, 1.06, stagingPalletH);
  stagingPallet.position.set(-0.92, 0, 1.02);
  group.add(stagingPallet);

  const stBaseY = stagingPalletH;
  // Static anchor box sitting cleanly on left half of staging pallet (x ∈ [-1.60, -0.92])
  const st1 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.68, 0.50, 0.86);
  st1.position.set(-1.26, stBaseY, 1.02);
  group.add(st1);

  // 3 animated organizing boxes starting FLUSH on floor (y = 0) clear of pallet & Hubwagen forks!
  const st2 = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.64, 0.48, 0.82);
  const st3 = createShippingBox(geos, materials.kraftDark, materials.tapeCream, 0.62, 0.38, 0.64);
  const st4 = createShippingBox(geos, materials.kraft, materials.tapeCream, 0.54, 0.32, 0.52);
  group.add(st2, st3, st4);

  const stagingAnimated = [
    // st2 glides from floor staging row onto right half of pallet (clears st1 by 0.04m!)
    {
      mesh: st2,
      startX: -0.44,
      startY: 0.0,
      startZ: 2.02,
      startRot: 0.24,
      endX: -0.56,
      endY: stBaseY,
      endZ: 1.02,
      endRot: 0.0,
      delay: 0.0,
      endTime: 0.46,
      arcH: 0.26,
    },
    // st3 glides from floor onto top of static st1 (exact y = stBaseY + 0.50 = 0.66)
    {
      mesh: st3,
      startX: -1.24,
      startY: 0.0,
      startZ: 1.94,
      startRot: -0.20,
      endX: -1.26,
      endY: stBaseY + 0.50,
      endZ: 1.02,
      endRot: 0.0,
      delay: 0.20,
      endTime: 0.68,
      arcH: 0.34,
    },
    // st4 glides from floor onto top of st2 AFTER st2 has landed (exact y = stBaseY + 0.48 = 0.64)
    {
      mesh: st4,
      startX: 0.30,
      startY: 0.0,
      startZ: 1.90,
      startRot: 0.18,
      endX: -0.56,
      endY: stBaseY + 0.48,
      endZ: 1.02,
      endRot: 0.0,
      delay: 0.44,
      endTime: 0.90,
      arcH: 0.36,
    },
  ];

  // ── Manual Pallet Truck (Hubwagen) aligned straight toward pallet entry ──
  // With rotation.y = +Math.PI / 2, local forks (-Z) point straight along world -X!
  const palletTruck = createPalletTruck(geos, materials);
  group.add(palletTruck);

  // Separate neat staging carton parked clear of truck steering wheels & handle
  const looseBox = createShippingBox(geos, materials.kraftLight, materials.tapeCream, 0.52, 0.40, 0.58);
  looseBox.position.set(2.04, 0, 0.08);
  looseBox.rotation.y = 0.14;
  group.add(looseBox);

  setShadowFlags(group, true, true);

  let lastApplied = -1;

  function setProgress(progress = 0, time = 0) {
    const p = standaloneLoop ? standaloneCycleProgress(time, 0.11) : Math.max(0, Math.min(1, progress));
    if (Math.abs(p - lastApplied) < 0.0004) return;
    lastApplied = p;

    for (const b of stagingAnimated) {
      const lp = smoothstep(b.delay, b.endTime, p);
      // Smooth physical lifting arc that lands flush on pallet / lower box
      const arc = Math.sin(lp * Math.PI) * b.arcH;
      b.mesh.position.set(
        THREE.MathUtils.lerp(b.startX, b.endX, lp),
        THREE.MathUtils.lerp(b.startY, b.endY, lp) + arc,
        THREE.MathUtils.lerp(b.startZ, b.endZ, lp),
      );
      b.mesh.rotation.y = THREE.MathUtils.lerp(b.startRot, b.endRot, lp);
    }

    for (const rb of rackAnimatedBoxes) {
      const inv = 1 - smoothstep(0.1, 0.78, p);
      rb.mesh.position.set(
        rb.targetX + rb.shiftX * inv,
        rb.targetY + rb.shiftY * inv,
        rb.targetZ + rb.shiftZ * inv,
      );
      rb.mesh.rotation.y = rb.shiftRot * inv;
    }

    // Pallet truck squares up cleanly and slides forks into right-hand entry slot of pallet (x = -0.18)
    const tp = smoothstep(0.12, 0.94, p);
    palletTruck.position.set(
      THREE.MathUtils.lerp(1.56, 0.98, tp),
      0,
      THREE.MathUtils.lerp(1.14, 1.02, tp),
    );
    palletTruck.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.16, Math.PI / 2, tp);
  }

  setProgress(standaloneLoop ? 0 : 0.32, 0);

  return {
    group,
    setProgress,
    update(progress, time = 0) {
      setProgress(progress ?? lastApplied, time);
    },
    dispose() {
      geos.dispose();
    },
  };
}
