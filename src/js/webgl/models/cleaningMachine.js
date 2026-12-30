/**
 * Vemaro 2027 — Procedural Commercial Floor Scrubber (Reinigungskräfte)
 * Walk-behind floor scrubber: contoured rounded main body shell (Porcelain
 * white + Electric Blue panels), upper recovery tank with translucent water
 * level windows, rear rubber-tired wheels + front caster with fork yoke,
 * circular front scrub deck with twin counter-rotating brush discs, curved
 * rear parabolic squeegee connected via a solid centered clevis/pivot bracket
 * (zero gap!), angled steering column with ergonomic loop handle, expanding
 * glossy clean-floor wake, and an optional beveled porcelain tiled floor slab
 * in standalone mode.
 *
 * Local orientation: travels along +X (front scrub deck faces +X).
 * Wheels, brushes, and squeegee rubber blade rest flush on y = 0.
 */

import * as THREE from 'three';
import { createBeveledPlateGeometry, createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Creates a commercial walk-behind floor scrubber with expanding clean-floor wake.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ travelRange?: number, standalone?: boolean, standaloneLoop?: boolean }} [options]
 */
export function createCleaningMachine(materials, options = {}) {
  const { travelRange = 2.8, standalone = false, standaloneLoop = false } = options;
  const group = new THREE.Group();
  group.name = 'CleaningMachineZone';
  const geos = createGeometryCache();

  // ── Optional Architectural Porcelain Tiled Floor Slab (standalone mode) ──
  let localFloorMat = null;
  let localFloorTex = null;
  if (standalone) {
    const slabW = 4.2;
    const slabD = 2.3;
    const slabH = 0.14;

    // Beveled porcelain plinth body resting with top flush at y = 0
    const plinthGeo = createBeveledPlateGeometry(slabW, slabD, slabH, 0.16, 6);
    const plinth = new THREE.Mesh(plinthGeo, materials.plinthSide);
    plinth.position.set(0, -slabH, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);
    geos.register('scrubber_standalone_plinth', plinthGeo);

    // Subtle Electric Blue hairline chamfer reveal around plinth mid-edge
    const plinthStripe = new THREE.Mesh(
      geos.roundedBox(slabW - 0.08, 0.02, slabD - 0.08, 0.12, 3),
      materials.electricBlue,
    );
    plinthStripe.position.set(0, -slabH * 0.5, 0);
    group.add(plinthStripe);

    // Crisp tiled porcelain surface overlay flush at y = 0.0
    if (materials.floorTile.map) {
      localFloorTex = materials.floorTile.map.clone();
      localFloorTex.colorSpace = THREE.SRGBColorSpace;
      localFloorTex.wrapS = THREE.RepeatWrapping;
      localFloorTex.wrapT = THREE.RepeatWrapping;
      localFloorTex.repeat.set(2.0, 1.1);
      localFloorTex.needsUpdate = true;
      localFloorMat = materials.floorTile.clone();
      localFloorMat.map = localFloorTex;
    }

    const tileGeo = createBeveledPlateGeometry(slabW - 0.12, slabD - 0.12, 0.014, 0.12, 5);
    const tileSlab = new THREE.Mesh(tileGeo, localFloorMat || materials.floorTile);
    tileSlab.position.set(0, -0.014, 0);
    tileSlab.receiveShadow = true;
    tileSlab.castShadow = false;
    group.add(tileSlab);
    geos.register('scrubber_standalone_tiles', tileGeo);
  }

  // Dedicated clean trail material clone so opacity can animate smoothly per instance
  const trailMat = materials.cleanTrail.clone();
  trailMat.opacity = 0.0;

  // Glossy clean-floor wake plane sitting just above the floor surface (y = 0.008)
  const trailWidth = 1.18;
  const trailGeo = new THREE.PlaneGeometry(1, trailWidth);
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.rotation.x = -Math.PI / 2;
  trailMesh.position.set(0, 0.008, 0);
  trailMesh.receiveShadow = true;
  trailMesh.castShadow = false;
  group.add(trailMesh);

  // Moving scrubber chassis assembly
  const machine = new THREE.Group();
  machine.name = 'FloorScrubber';

  // ── Rear rubber-tired wheels (flush at y = 0) & front caster ────
  const rearWheelR = 0.165;
  const rearWheelGeo = geos.cylinder(rearWheelR, rearWheelR, 0.075, 22);
  const rearHubGeo = geos.cylinder(0.088, 0.088, 0.085, 16);
  for (const wz of [-0.34, 0.34]) {
    const wheel = new THREE.Mesh(rearWheelGeo, materials.rubber);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.24, rearWheelR, wz);
    const hub = new THREE.Mesh(rearHubGeo, materials.aluminium);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(-0.24, rearWheelR, wz);
    machine.add(wheel, hub);
  }

  // Front swivel caster tucked behind scrub deck with solid fork yoke
  const casterR = 0.075;
  const casterWheel = new THREE.Mesh(geos.cylinder(casterR, casterR, 0.05, 16), materials.rubber);
  casterWheel.rotation.x = Math.PI / 2;
  casterWheel.position.set(0.20, casterR, 0);
  const casterYoke = new THREE.Mesh(geos.roundedBox(0.075, 0.095, 0.08, 0.012, 2), materials.aluminiumDark);
  casterYoke.position.set(0.20, 0.115, 0);
  machine.add(casterWheel, casterYoke);

  // ── Chassis base pan ────────────────────────────────────────────
  const chassis = new THREE.Mesh(geos.roundedBox(0.92, 0.14, 0.62, 0.05, 3), materials.slateDark);
  chassis.position.set(-0.08, 0.19, 0);
  machine.add(chassis);

  // ── Front circular scrub deck housing (+X front) ────────────────
  const deckRim = new THREE.Mesh(geos.cylinder(0.42, 0.44, 0.16, 28), materials.slateDark);
  deckRim.position.set(0.46, 0.15, 0);
  machine.add(deckRim);

  const deckCap = new THREE.Mesh(geos.cylinder(0.39, 0.41, 0.08, 28), materials.electricBlue);
  deckCap.position.set(0.46, 0.25, 0);
  machine.add(deckCap);

  // Splash bumper collar wrapping front arc (+X)
  const bumperArc = Math.PI * 1.15;
  const bumperGeo = new THREE.TorusGeometry(0.425, 0.028, 10, 28, bumperArc);
  bumperGeo.rotateX(Math.PI / 2);
  bumperGeo.rotateY(bumperArc * 0.5);
  const bumper = new THREE.Mesh(bumperGeo, materials.rubber);
  bumper.position.set(0.46, 0.115, 0);
  machine.add(bumper);

  // Twin counter-rotating soft brush discs resting flush on y = 0
  const brushes = [];
  const brushDiscGeo = geos.cylinder(0.185, 0.195, 0.068, 20);
  const bristleRingGeo = geos.cylinder(0.16, 0.16, 0.072, 12);
  for (const bz of [-0.18, 0.18]) {
    const brushGroup = new THREE.Group();
    brushGroup.position.set(0.46, 0.036, bz);

    const disc = new THREE.Mesh(brushDiscGeo, materials.softBlue);
    const bristles = new THREE.Mesh(bristleRingGeo, materials.electricBlue);
    // Radial bristle indicator stripe so counter-rotation reads clearly
    const notch = new THREE.Mesh(geos.roundedBox(0.33, 0.018, 0.034, 0.008, 1), materials.archWhite);
    notch.position.y = -0.014;
    brushGroup.add(disc, bristles, notch);
    machine.add(brushGroup);
    brushes.push(brushGroup);
  }

  // ── Contoured main body shell (Porcelain + Electric Blue) ───────
  const mainBody = new THREE.Mesh(geos.roundedBox(0.86, 0.56, 0.62, 0.14, 4), materials.porcelain);
  mainBody.position.set(-0.08, 0.52, 0);
  machine.add(mainBody);

  const nose = new THREE.Mesh(geos.roundedBox(0.52, 0.34, 0.5, 0.12, 4), materials.porcelain);
  nose.position.set(0.28, 0.42, 0);
  nose.rotation.z = -0.32;
  machine.add(nose);

  const sidePanelGeo = geos.roundedBox(0.56, 0.22, 0.036, 0.04, 3);
  for (const sz of [-0.305, 0.305]) {
    const panel = new THREE.Mesh(sidePanelGeo, materials.electricBlue);
    panel.position.set(-0.04, 0.46, sz);
    machine.add(panel);
  }

  // ── Upper recovery water tank + translucent level sight strip ───
  const recoveryTank = new THREE.Mesh(geos.roundedBox(0.76, 0.34, 0.56, 0.11, 4), materials.archWhite);
  recoveryTank.position.set(-0.1, 0.90, 0);
  machine.add(recoveryTank);

  const lid = new THREE.Mesh(geos.roundedBox(0.62, 0.055, 0.44, 0.026, 3), materials.slateDark);
  lid.position.set(-0.1, 1.07, 0);
  machine.add(lid);

  const sightGeo = geos.roundedBox(0.18, 0.19, 0.025, 0.012, 2);
  for (const sz of [-0.275, 0.275]) {
    const sight = new THREE.Mesh(sightGeo, materials.waterTank);
    sight.position.set(0.08, 0.89, sz);
    machine.add(sight);
  }

  const statusBar = new THREE.Mesh(geos.roundedBox(0.03, 0.04, 0.26, 0.012, 2), materials.electricBlue);
  statusBar.position.set(0.32, 0.92, 0);
  machine.add(statusBar);

  // ── Parabolic Rear Squeegee Linked via Centered Clevis Bracket ──
  // Rotate arc geometry directly so its apex lies EXACTLY at (-sqRadius, 0, 0) in XZ plane
  const sqRadius = 0.44;
  const sqArc = Math.PI * 0.66;
  const sqCenterX = -0.32;
  const sqApexX = sqCenterX - sqRadius; // exact apex at x = -0.76, z = 0

  // Rear aluminium pivot arm joining chassis rear (-0.44, 0.16, 0) to pivot pin (-0.76, 0.125, 0)
  const armStartX = -0.44;
  const armStartY = 0.165;
  const armEndX = sqApexX; // -0.76
  const armEndY = 0.125;
  const armLen = Math.hypot(armStartX - armEndX, armStartY - armEndY);
  const armAngle = Math.atan2(armStartY - armEndY, armStartX - armEndX);

  const squeegeeArm = new THREE.Mesh(geos.roundedBox(armLen + 0.04, 0.044, 0.072, 0.014, 2), materials.aluminium);
  squeegeeArm.position.set((armStartX + armEndX) * 0.5, (armStartY + armEndY) * 0.5, 0);
  squeegeeArm.rotation.z = armAngle;
  machine.add(squeegeeArm);

  // Centered vertical clevis pivot pin + U-yoke clamping flush around the parabolic housing apex
  const pivotPin = new THREE.Mesh(geos.cylinder(0.042, 0.046, 0.10, 16), materials.aluminiumDark);
  pivotPin.position.set(sqApexX, 0.105, 0);
  machine.add(pivotPin);

  const clevisTop = new THREE.Mesh(geos.roundedBox(0.095, 0.026, 0.11, 0.008, 2), materials.aluminiumDark);
  clevisTop.position.set(sqApexX, 0.092, 0);
  const clevisCheekGeo = geos.roundedBox(0.092, 0.056, 0.022, 0.006, 2);
  const clevisCheekL = new THREE.Mesh(clevisCheekGeo, materials.slateDark);
  clevisCheekL.position.set(sqApexX, 0.064, -0.044);
  const clevisCheekR = new THREE.Mesh(clevisCheekGeo, materials.slateDark);
  clevisCheekR.position.set(sqApexX, 0.064, 0.044);
  machine.add(clevisTop, clevisCheekL, clevisCheekR);

  // Parabolic aluminium squeegee housing (tube radius 0.030 -> centered y = 0.062, spans 0.032..0.092)
  const sqCurveGeo = new THREE.TorusGeometry(sqRadius, 0.030, 10, 28, sqArc);
  sqCurveGeo.rotateX(Math.PI / 2);
  // rotateY maps (cos θ, 0, sin θ) -> (cos(θ - φ), 0, sin(θ - φ));
  // with θ_mid = sqArc/2, set φ = θ_mid - π so midpoint hits (-1, 0, 0)
  sqCurveGeo.rotateY(sqArc * 0.5 - Math.PI);
  const sqBody = new THREE.Mesh(sqCurveGeo, materials.aluminium);
  sqBody.position.set(sqCenterX, 0.062, 0);
  machine.add(sqBody);

  // Soft dark rubber squeegee blade resting EXACTLY on y = 0 (tube radius 0.022 at y = 0.022)
  const sqBladeGeo = new THREE.TorusGeometry(sqRadius, 0.022, 8, 28, sqArc);
  sqBladeGeo.rotateX(Math.PI / 2);
  sqBladeGeo.rotateY(sqArc * 0.5 - Math.PI);
  const sqBlade = new THREE.Mesh(sqBladeGeo, materials.rubber);
  sqBlade.position.set(sqCenterX, 0.022, 0);
  machine.add(sqBlade);

  // Small squeegee trailing guide wheels flush on y = 0 with solid axle brackets
  const wingAngle = sqArc * 0.5;
  const wingX = sqCenterX - sqRadius * Math.cos(wingAngle) - 0.035;
  const wingZ = sqRadius * Math.sin(wingAngle) - 0.02;
  const sqWheelGeo = geos.cylinder(0.028, 0.028, 0.026, 12);
  const sqBracketGeo = geos.roundedBox(0.055, 0.042, 0.022, 0.006, 1);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sqWheelGeo, materials.slateDark);
    sw.rotation.x = Math.PI / 2;
    sw.position.set(wingX, 0.028, side * wingZ);
    const sb = new THREE.Mesh(sqBracketGeo, materials.aluminiumDark);
    sb.position.set(wingX + 0.025, 0.048, side * (wingZ - 0.01));
    machine.add(sw, sb);
  }

  // ── Angled steering column + ergonomic loop handle ──────────────
  const column = new THREE.Group();
  column.position.set(-0.46, 0.72, 0);
  column.rotation.z = 0.42;

  const colPostL = new THREE.Mesh(geos.cylinder(0.024, 0.028, 0.66, 14), materials.slateDark);
  colPostL.position.set(0, 0.33, -0.18);
  const colPostR = new THREE.Mesh(geos.cylinder(0.024, 0.028, 0.66, 14), materials.slateDark);
  colPostR.position.set(0, 0.33, 0.18);
  column.add(colPostL, colPostR);

  const consoleBox = new THREE.Mesh(geos.roundedBox(0.18, 0.14, 0.48, 0.04, 3), materials.slateDark);
  consoleBox.position.set(0, 0.68, 0);
  column.add(consoleBox);

  const dialScreen = new THREE.Mesh(geos.roundedBox(0.08, 0.014, 0.14, 0.005, 1), materials.screenDark);
  dialScreen.position.set(0.02, 0.752, 0);
  dialScreen.rotation.z = -0.16;
  column.add(dialScreen);

  const btnBlue = new THREE.Mesh(geos.cylinder(0.022, 0.022, 0.022, 12), materials.electricBlue);
  btnBlue.position.set(0.02, 0.752, -0.13);
  const btnGrey = new THREE.Mesh(geos.cylinder(0.022, 0.022, 0.022, 12), materials.aluminium);
  btnGrey.position.set(0.02, 0.752, 0.13);
  column.add(btnBlue, btnGrey);

  const handleBar = new THREE.Mesh(geos.cylinder(0.024, 0.024, 0.56, 16), materials.rubber);
  handleBar.rotation.x = Math.PI / 2;
  handleBar.position.set(-0.14, 0.70, 0);
  column.add(handleBar);

  const hStrutL = new THREE.Mesh(geos.roundedBox(0.16, 0.036, 0.036, 0.012, 2), materials.aluminium);
  hStrutL.position.set(-0.07, 0.70, -0.26);
  const hStrutR = new THREE.Mesh(geos.roundedBox(0.16, 0.036, 0.036, 0.012, 2), materials.aluminium);
  hStrutR.position.set(-0.07, 0.70, 0.26);
  column.add(hStrutL, hStrutR);

  const bail = new THREE.Mesh(geos.cylinder(0.014, 0.014, 0.34, 12), materials.electricBlue);
  bail.rotation.x = Math.PI / 2;
  bail.position.set(-0.095, 0.675, 0);
  column.add(bail);

  machine.add(column);
  group.add(machine);

  setShadowFlags(machine, true, true);

  geos.register('scrubber_trail', trailGeo);
  geos.register('scrubber_bumper', bumperGeo);
  geos.register('scrubber_sq_body', sqCurveGeo);
  geos.register('scrubber_sq_blade', sqBladeGeo);

  let lastProgress = standalone ? 0.45 : 0.25;

  function setProgress(progress = 0, time = 0) {
    const p = Math.max(0, Math.min(1, progress));
    lastProgress = p;

    let moveP = 0;
    let wakeAlpha = 0;

    if (standaloneLoop) {
      // Serene forward cleaning pass across the porcelain slab, then fade wake & ease reset
      const cycle = ((time * 0.14) % 1 + 1) % 1;
      if (cycle < 0.70) {
        moveP = smoothstep(0.0, 0.70, cycle);
        wakeAlpha = smoothstep(0.02, 0.20, moveP) * 0.72;
      } else if (cycle < 0.84) {
        moveP = 1.0;
        wakeAlpha = (1.0 - smoothstep(0.70, 0.84, cycle)) * 0.72;
      } else {
        moveP = 1.0 - smoothstep(0.84, 1.0, cycle);
        wakeAlpha = 0.0;
      }
    } else {
      moveP = smoothstep(0.04, 0.94, p);
      wakeAlpha = smoothstep(0.02, 0.35, moveP) * 0.68;
    }

    const startX = standalone ? -0.92 : -travelRange * 0.5;
    const endX = standalone ? 0.92 : travelRange * 0.5;
    const machineX = THREE.MathUtils.lerp(startX, endX, moveP);
    machine.position.set(machineX, 0, 0);

    // Continuously counter-rotating twin scrub brushes
    const spin = time * 3.2 + moveP * Math.PI * 10.0;
    brushes[0].rotation.y = spin;
    brushes[1].rotation.y = -spin;

    // Expand specular clean-floor wake right behind the squeegee apex
    const wakeStart = standalone ? -1.85 : startX - 0.85;
    const wakeEnd = machineX + sqApexX + 0.04;
    const wakeLen = Math.max(0.06, wakeEnd - wakeStart);
    trailMesh.scale.x = wakeLen;
    trailMesh.position.x = wakeStart + wakeLen * 0.5;
    trailMat.opacity = wakeAlpha;
  }

  setProgress(lastProgress, 0);

  return {
    group,
    setProgress,
    update(progress, time = 0) {
      setProgress(progress ?? lastProgress, time);
    },
    dispose() {
      geos.dispose();
      trailMat.dispose();
      if (localFloorMat) localFloorMat.dispose();
      if (localFloorTex) localFloorTex.dispose();
    },
  };
}
