/**
 * Vemaro 2027 — Procedural Commercial Floor Scrubber (Reinigungskräfte)
 * Recognizable walk-behind floor scrubber: contoured rounded main body shell
 * (Porcelain white + Electric Blue panels), upper recovery tank with translucent
 * water level strip, rear rubber-tired wheels + front caster, circular front
 * scrub deck with twin rotating brush discs, curved rear squeegee blade on
 * pivoted aluminium arm, angled steering column with ergonomic loop handle, and
 * an expanding glossy clean-floor trail gliding cleanly behind it.
 *
 * Local orientation: travels along +X (front scrub deck faces +X).
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Creates a commercial walk-behind floor scrubber with expanding clean-floor wake.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ travelRange?: number, standalone?: boolean }} [options]
 */
export function createCleaningMachine(materials, options = {}) {
  const { travelRange = 2.8, standalone = false } = options;
  const group = new THREE.Group();
  group.name = 'CleaningMachineZone';
  const geos = createGeometryCache();

  // Dedicated clean trail material clone so opacity can animate smoothly per instance
  const trailMat = materials.cleanTrail.clone();
  trailMat.opacity = 0.0;

  // Glossy clean-floor wake plane sitting just above the floor grid
  const trailWidth = 1.24;
  const trailBaseLen = standalone ? 1.85 : travelRange + 0.9;
  const trailGeo = new THREE.PlaneGeometry(1, trailWidth);
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.rotation.x = -Math.PI / 2;
  trailMesh.position.set(0, 0.011, 0);
  trailMesh.receiveShadow = true;
  trailMesh.castShadow = false;
  group.add(trailMesh);

  // Moving scrubber chassis assembly
  const machine = new THREE.Group();
  machine.name = 'FloorScrubber';

  // ── Rear rubber-tired wheels & front caster ─────────────────────
  const rearWheelGeo = geos.cylinder(0.165, 0.165, 0.075, 22);
  const rearHubGeo = geos.cylinder(0.088, 0.088, 0.085, 16);
  for (const wz of [-0.34, 0.34]) {
    const wheel = new THREE.Mesh(rearWheelGeo, materials.rubber);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.24, 0.165, wz);
    const hub = new THREE.Mesh(rearHubGeo, materials.aluminium);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(-0.24, 0.165, wz);
    machine.add(wheel, hub);
  }

  // Front swivel caster tucked behind scrub deck
  const casterWheel = new THREE.Mesh(geos.cylinder(0.075, 0.075, 0.05, 16), materials.rubber);
  casterWheel.rotation.x = Math.PI / 2;
  casterWheel.position.set(0.24, 0.075, 0);
  machine.add(casterWheel);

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

  // Subtle splash bumper collar wrapping front arc
  const bumperGeo = new THREE.TorusGeometry(0.425, 0.028, 10, 28, Math.PI * 1.15);
  const bumper = new THREE.Mesh(bumperGeo, materials.rubber);
  bumper.rotation.x = Math.PI / 2;
  bumper.rotation.z = -Math.PI * 0.575;
  bumper.position.set(0.46, 0.115, 0);
  machine.add(bumper);

  // Rotating twin soft brush discs peeking crisply beneath the deck
  const brushes = [];
  const brushDiscGeo = geos.cylinder(0.185, 0.195, 0.068, 20);
  const bristleRingGeo = geos.cylinder(0.16, 0.16, 0.076, 12);
  for (const bz of [-0.18, 0.18]) {
    const brushGroup = new THREE.Group();
    brushGroup.position.set(0.46, 0.04, bz);

    const disc = new THREE.Mesh(brushDiscGeo, materials.softBlue);
    const bristles = new THREE.Mesh(bristleRingGeo, materials.electricBlue);
    // Radial bristle indicator notches so rotation reads clearly
    const notch = new THREE.Mesh(geos.roundedBox(0.34, 0.02, 0.036, 0.008, 1), materials.archWhite);
    notch.position.y = -0.02;
    brushGroup.add(disc, bristles, notch);
    machine.add(brushGroup);
    brushes.push(brushGroup);
  }

  // ── Contoured main body shell (Porcelain + Electric Blue) ───────
  const mainBody = new THREE.Mesh(geos.roundedBox(0.86, 0.56, 0.62, 0.14, 4), materials.porcelain);
  mainBody.position.set(-0.08, 0.52, 0);
  machine.add(mainBody);

  // Lower sloped front fairing connecting body down over scrub deck
  const nose = new THREE.Mesh(geos.roundedBox(0.52, 0.34, 0.5, 0.12, 4), materials.porcelain);
  nose.position.set(0.28, 0.42, 0);
  nose.rotation.z = -0.32;
  machine.add(nose);

  // Electric Blue side accent panels on both flanks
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

  // Recessed dark tank lid with handle recess
  const lid = new THREE.Mesh(geos.roundedBox(0.62, 0.055, 0.44, 0.026, 3), materials.slateDark);
  lid.position.set(-0.1, 1.07, 0);
  machine.add(lid);

  // Translucent blue water level sight windows on both sides
  const sightGeo = geos.roundedBox(0.18, 0.19, 0.025, 0.012, 2);
  for (const sz of [-0.275, 0.275]) {
    const sight = new THREE.Mesh(sightGeo, materials.waterTank);
    sight.position.set(0.08, 0.89, sz);
    machine.add(sight);
  }

  // Minimal front status light bar
  const statusBar = new THREE.Mesh(geos.roundedBox(0.03, 0.04, 0.26, 0.012, 2), materials.electricBlue);
  statusBar.position.set(0.32, 0.92, 0);
  machine.add(statusBar);

  // ── Curved rear parabolic squeegee blade on pivoted arm ─────────
  const squeegeeArm = new THREE.Mesh(geos.roundedBox(0.36, 0.045, 0.07, 0.015, 2), materials.aluminium);
  squeegeeArm.position.set(-0.56, 0.15, 0);
  squeegeeArm.rotation.z = 0.22;
  machine.add(squeegeeArm);

  const squeegeePivot = new THREE.Mesh(geos.cylinder(0.05, 0.055, 0.1, 14), materials.aluminiumDark);
  squeegeePivot.position.set(-0.72, 0.11, 0);
  machine.add(squeegeePivot);

  // Parabolic squeegee housing
  const sqCurveGeo = new THREE.TorusGeometry(0.46, 0.034, 8, 22, Math.PI * 0.68);
  const sqBody = new THREE.Mesh(sqCurveGeo, materials.aluminium);
  sqBody.rotation.x = Math.PI / 2;
  sqBody.rotation.z = Math.PI * 0.66;
  sqBody.position.set(-0.34, 0.068, 0);
  machine.add(sqBody);

  // Soft dark rubber blade contacting the floor
  const sqBladeGeo = new THREE.TorusGeometry(0.46, 0.022, 6, 22, Math.PI * 0.68);
  const sqBlade = new THREE.Mesh(sqBladeGeo, materials.rubber);
  sqBlade.rotation.x = Math.PI / 2;
  sqBlade.rotation.z = Math.PI * 0.66;
  sqBlade.position.set(-0.34, 0.022, 0);
  machine.add(sqBlade);

  // Small squeegee guide wheels
  const sqWheelGeo = geos.cylinder(0.028, 0.028, 0.028, 12);
  for (const sz of [-0.36, 0.36]) {
    const sw = new THREE.Mesh(sqWheelGeo, materials.slateDark);
    sw.rotation.x = Math.PI / 2;
    sw.position.set(-0.62, 0.028, sz);
    machine.add(sw);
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

  // Control console bridge
  const consoleBox = new THREE.Mesh(geos.roundedBox(0.18, 0.14, 0.48, 0.04, 3), materials.slateDark);
  consoleBox.position.set(0, 0.68, 0);
  column.add(consoleBox);

  // Mini clean blue status pill & tactile dials
  const dialScreen = new THREE.Mesh(geos.roundedBox(0.08, 0.014, 0.14, 0.005, 1), materials.screenDark);
  dialScreen.position.set(0.02, 0.752, 0);
  dialScreen.rotation.z = -0.16;
  column.add(dialScreen);

  const btnBlue = new THREE.Mesh(geos.cylinder(0.022, 0.022, 0.022, 12), materials.electricBlue);
  btnBlue.position.set(0.02, 0.752, -0.13);
  const btnGrey = new THREE.Mesh(geos.cylinder(0.022, 0.022, 0.022, 12), materials.aluminium);
  btnGrey.position.set(0.02, 0.752, 0.13);
  column.add(btnBlue, btnGrey);

  // Ergonomic rear loop grip bar
  const handleBar = new THREE.Mesh(geos.cylinder(0.024, 0.024, 0.56, 16), materials.rubber);
  handleBar.rotation.x = Math.PI / 2;
  handleBar.position.set(-0.14, 0.70, 0);
  column.add(handleBar);

  const hStrutL = new THREE.Mesh(geos.roundedBox(0.16, 0.036, 0.036, 0.012, 2), materials.aluminium);
  hStrutL.position.set(-0.07, 0.70, -0.26);
  const hStrutR = new THREE.Mesh(geos.roundedBox(0.16, 0.036, 0.036, 0.012, 2), materials.aluminium);
  hStrutR.position.set(-0.07, 0.70, 0.26);
  column.add(hStrutL, hStrutR);

  // Electric Blue safety bail trigger inside loop
  const bail = new THREE.Mesh(geos.cylinder(0.014, 0.014, 0.34, 12), materials.electricBlue);
  bail.rotation.x = Math.PI / 2;
  bail.position.set(-0.095, 0.675, 0);
  column.add(bail);

  machine.add(column);
  group.add(machine);

  setShadowFlags(machine, true, true);
  // Register non-cached geometries for clean disposal
  geos.register('scrubber_trail', trailGeo);
  geos.register('scrubber_bumper', bumperGeo);
  geos.register('scrubber_sq_body', sqCurveGeo);
  geos.register('scrubber_sq_blade', sqBladeGeo);

  let lastProgress = -1;

  function setProgress(progress = 0, time = 0) {
    const p = Math.max(0, Math.min(1, progress));
    lastProgress = p;

    // Gentle forward glide across the floor zone
    const startX = standalone ? -0.35 : -travelRange * 0.5;
    const endX = standalone ? 0.38 : travelRange * 0.5;
    const moveP = smoothstep(0.04, 0.94, p);
    const machineX = THREE.MathUtils.lerp(startX, endX, moveP);
    machine.position.set(machineX, 0, 0);

    // Subtle counter-rotating twin scrub brushes driven by both scroll & ambient time
    const spin = time * 2.4 + moveP * Math.PI * 10.0;
    brushes[0].rotation.y = spin;
    brushes[1].rotation.y = -spin;

    // Expand glossy clean-floor wake right behind the squeegee
    const wakeStart = standalone ? -1.15 : startX - 0.85;
    const wakeEnd = machineX - 0.52;
    const wakeLen = Math.max(0.08, wakeEnd - wakeStart);
    trailMesh.scale.x = wakeLen;
    trailMesh.position.x = wakeStart + wakeLen / 2;
    trailMat.opacity = standalone
      ? 0.42 + 0.18 * (0.5 + 0.5 * Math.sin(time * 1.4))
      : smoothstep(0.02, 0.35, moveP) * 0.68;

    // Also clamp unused trailBaseLen reference nicely
    void trailBaseLen;
  }

  setProgress(standalone ? 0.55 : 0.25, 0);

  return {
    group,
    setProgress,
    update(progress, time) {
      setProgress(progress ?? lastProgress, time ?? 0);
    },
    dispose() {
      geos.dispose();
      trailMat.dispose();
    },
  };
}
