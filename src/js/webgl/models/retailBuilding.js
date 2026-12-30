/**
 * Vemaro 2027 — Architectural Miniature Retail Pavilion (`retailBuilding.js`)
 * "Eine Arbeitswelt. Vier Bereiche."
 *
 * Houses all 4 cleanly spaced operational service stations on a beveled
 * 16 × 12 architectural plinth with terrazzo/porcelain floor grid, cutaway
 * exterior walls (front +Z & right +X open for diorama readability), curtain
 * glass storefront, sliding entrance doors, sleek Electric Blue fascia line,
 * soft grounded radial contact shadow disc, and an animated lifting roof
 * assembly with skylight louver slats & rooftop HVAC miniature pods.
 */

import * as THREE from 'three';
import { createBeveledPlateGeometry, createGeometryCache, setShadowFlags } from '../geometry-utils.js';
import { createCheckoutStation } from './checkoutStation.js';
import { createShelvingUnit } from './shelvingUnit.js';
import { createWarehouseZone } from './warehouseZone.js';
import { createCleaningMachine } from './cleaningMachine.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Helper: thin floor zone hairline border frame sitting cleanly at y = 0.008.
 */
function createZoneOutline(geos, mat, w, d, stroke = 0.05) {
  const frame = new THREE.Group();
  const barX = geos.roundedBox(w, 0.008, stroke, 0.002, 1);
  const barZ = geos.roundedBox(stroke, 0.008, d, 0.002, 1);

  const n = new THREE.Mesh(barX, mat);
  n.position.set(0, 0.008, -d / 2);
  const s = new THREE.Mesh(barX, mat);
  s.position.set(0, 0.008, d / 2);
  const e = new THREE.Mesh(barZ, mat);
  e.position.set(w / 2, 0.008, 0);
  const wBar = new THREE.Mesh(barZ, mat);
  wBar.position.set(-w / 2, 0.008, 0);

  n.receiveShadow = true;
  s.receiveShadow = true;
  e.receiveShadow = true;
  wBar.receiveShadow = true;
  n.castShadow = false;
  s.castShadow = false;
  e.castShadow = false;
  wBar.castShadow = false;

  frame.add(n, s, e, wBar);
  return frame;
}

/**
 * Builds the complete retail diorama world uniting all 4 service stations.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 */
export function createRetailBuilding(materials) {
  const group = new THREE.Group();
  group.name = 'VemaroRetailWorld';
  const geos = createGeometryCache();

  const W = 16.0;
  const D = 12.0;
  const wallH = 4.55;
  const wallT = 0.32;

  // Dedicated transparent clones for the lifting roof so opacity fades cleanly
  // with zero shader recompiles on the walls/plinth.
  const roofMats = {
    porcelain: materials.porcelain.clone(),
    archWhite: materials.archWhite.clone(),
    aluminium: materials.aluminium.clone(),
    slate: materials.slate.clone(),
    electricBlue: materials.electricBlue.clone(),
    glass: materials.glass.clone(),
  };
  for (const mat of Object.values(roofMats)) {
    mat.transparent = true;
  }
  const roofBaseOpacities = {
    porcelain: 1.0,
    archWhite: 1.0,
    aluminium: 1.0,
    slate: 1.0,
    electricBlue: 1.0,
    glass: 0.28,
  };

  // ── Grounded Contact Shadow Disc ────────────────────────────────
  const shadowGeo = new THREE.PlaneGeometry(25.5, 20.5);
  const shadowDisc = new THREE.Mesh(shadowGeo, materials.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0.4, -0.74, 0.3);
  shadowDisc.renderOrder = -2;
  group.add(shadowDisc);
  geos.register('world_shadow_disc', shadowGeo);

  // ── Beveled Architectural Plinth Slab (top surface at y = 0.0) ──
  const plinthGeo = createBeveledPlateGeometry(W, D, 0.52, 0.38, 8);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinthSide);
  plinth.position.set(0, -0.52, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  geos.register('world_plinth', plinthGeo);

  // Recessed shadow skirt underneath plinth for crisp museum-model float
  const skirt = new THREE.Mesh(geos.roundedBox(W - 0.9, 0.2, D - 0.9, 0.14, 3), materials.slateDark);
  skirt.position.set(0, -0.61, 0);
  skirt.castShadow = true;
  group.add(skirt);

  // Subtle Electric Blue hairline chamfer reveal around plinth edge
  const plinthStripe = new THREE.Mesh(geos.roundedBox(W - 0.16, 0.036, D - 0.16, 0.22, 3), materials.electricBlue);
  plinthStripe.position.set(0, -0.26, 0);
  group.add(plinthStripe);

  // Crisp terrazzo porcelain interior floor tile slab
  const floorGeo = createBeveledPlateGeometry(W - 0.36, D - 0.36, 0.024, 0.28, 6);
  const floorSlab = new THREE.Mesh(floorGeo, materials.floorTile);
  floorSlab.position.set(0, -0.02, 0);
  floorSlab.receiveShadow = true;
  floorSlab.castShadow = false;
  group.add(floorSlab);
  geos.register('world_floor', floorGeo);

  // Subtle front (+Z) & right (+X) open cutaway threshold aluminium edge trim
  const trimFront = new THREE.Mesh(geos.roundedBox(W - 0.45, 0.04, 0.14, 0.015, 2), materials.aluminium);
  trimFront.position.set(0, 0.02, D / 2 - 0.18);
  trimFront.receiveShadow = true;
  const trimRight = new THREE.Mesh(geos.roundedBox(0.14, 0.04, D - 0.45, 0.015, 2), materials.aluminium);
  trimRight.position.set(W / 2 - 0.18, 0.02, 0);
  trimRight.receiveShadow = true;
  group.add(trimFront, trimRight);

  // ── Subtle Floor Zone Hairline Markers ──────────────────────────
  const zoneFrames = new THREE.Group();
  const zCheckout = createZoneOutline(geos, materials.zoneInlay, 4.9, 2.7);
  zCheckout.position.set(-3.75, 0, 2.55);
  const zShelving = createZoneOutline(geos, materials.zoneInlay, 5.2, 4.2);
  zShelving.position.set(-2.95, 0, -2.35);
  const zWarehouse = createZoneOutline(geos, materials.zoneInlay, 6.0, 5.1);
  zWarehouse.position.set(4.15, 0, -2.25);
  const zCleaning = createZoneOutline(geos, materials.zoneInlayBlue, 5.6, 2.8);
  zCleaning.position.set(3.45, 0, 3.05);
  zoneFrames.add(zCheckout, zShelving, zWarehouse, zCleaning);
  group.add(zoneFrames);

  // ── Cutaway Exterior Walls (Back -Z & Left -X only) ─────────────
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'CutawayWalls';

  // Back wall (-Z) — clean architectural solid wall with slim upper ribbon clerestory
  const backLower = new THREE.Mesh(geos.roundedBox(W - 0.24, 3.25, wallT, 0.04, 2), materials.porcelain);
  backLower.position.set(0, 1.625, -D / 2 + wallT / 2 + 0.08);
  wallsGroup.add(backLower);

  const backUpper = new THREE.Mesh(geos.roundedBox(W - 0.24, 0.65, wallT, 0.03, 2), materials.porcelain);
  backUpper.position.set(0, wallH - 0.325, -D / 2 + wallT / 2 + 0.08);
  wallsGroup.add(backUpper);

  // Clerestory tinted glass ribbon on back wall
  const backGlass = new THREE.Mesh(geos.roundedBox(W - 1.1, 0.68, 0.06, 0.01, 1), materials.glass);
  backGlass.position.set(0, 3.58, -D / 2 + wallT / 2 + 0.08);
  backGlass.castShadow = false;
  wallsGroup.add(backGlass);

  // Vertical aluminium pilasters along back wall dividing bays cleanly
  const pilasterGeo = geos.roundedBox(0.16, wallH, wallT + 0.08, 0.024, 2);
  for (const px of [-7.72, -3.85, 0.0, 3.85, 7.72]) {
    const pil = new THREE.Mesh(pilasterGeo, materials.aluminium);
    pil.position.set(px, wallH / 2, -D / 2 + wallT / 2 + 0.08);
    wallsGroup.add(pil);
  }

  // Interior baseboard plinth strip along back wall
  const backBase = new THREE.Mesh(geos.roundedBox(W - 0.44, 0.16, 0.06, 0.014, 1), materials.slateDark);
  backBase.position.set(0, 0.08, -D / 2 + wallT + 0.08);
  wallsGroup.add(backBase);

  // Subtle architectural back wall fascia header + Electric Blue stripe
  const backFascia = new THREE.Mesh(geos.roundedBox(W - 0.08, 0.34, wallT + 0.18, 0.04, 2), materials.archWhite);
  backFascia.position.set(0, wallH + 0.1, -D / 2 + wallT / 2 + 0.1);
  wallsGroup.add(backFascia);

  const backBlueStrip = new THREE.Mesh(geos.roundedBox(W - 0.2, 0.065, 0.04, 0.012, 1), materials.electricBlue);
  backBlueStrip.position.set(0, wallH + 0.08, -D / 2 + wallT + 0.19);
  wallsGroup.add(backBlueStrip);

  // Exterior back sign-band stripe for rear 3/4 hero silhouette
  const backOuterStrip = new THREE.Mesh(geos.roundedBox(W - 0.2, 0.075, 0.04, 0.012, 1), materials.electricBlue);
  backOuterStrip.position.set(0, wallH + 0.08, -D / 2 - 0.01);
  wallsGroup.add(backOuterStrip);

  // Left wall (-X) — modern glazed storefront curtain wall + sliding doors
  const leftX = -W / 2 + wallT / 2 + 0.08;

  // Lower solid knee wall behind shelving (z = -5.8 to +1.0)
  const leftKnee = new THREE.Mesh(geos.roundedBox(wallT, 0.88, 6.8, 0.03, 2), materials.porcelain);
  leftKnee.position.set(leftX, 0.44, -2.4);
  wallsGroup.add(leftKnee);

  // Left wall upper solid lintel header spanning entire depth
  const leftHeader = new THREE.Mesh(geos.roundedBox(wallT, 0.82, D - 0.24, 0.03, 2), materials.porcelain);
  leftHeader.position.set(leftX, wallH - 0.41, 0);
  wallsGroup.add(leftHeader);

  // Storefront mullion columns along left exterior
  const leftMullionGeo = geos.roundedBox(wallT + 0.06, wallH, 0.13, 0.02, 2);
  for (const mz of [-5.75, -3.55, -1.35, 0.95, 2.0, 4.3, 5.75]) {
    const mullion = new THREE.Mesh(leftMullionGeo, materials.aluminium);
    mullion.position.set(leftX, wallH / 2, mz);
    wallsGroup.add(mullion);
  }

  // Horizontal transom bar over sliding entrance doors
  const doorTransom = new THREE.Mesh(geos.roundedBox(wallT + 0.05, 0.11, 2.38, 0.02, 2), materials.aluminiumDark);
  doorTransom.position.set(leftX, 2.86, 3.15);
  wallsGroup.add(doorTransom);

  // Curtain glass window panes (between mullions)
  const winPane1 = new THREE.Mesh(geos.roundedBox(0.06, 2.88, 6.65, 0.01, 1), materials.glass);
  winPane1.position.set(leftX, 2.31, -2.4);
  winPane1.castShadow = false;
  wallsGroup.add(winPane1);

  const winPaneSide = new THREE.Mesh(geos.roundedBox(0.06, 2.88, 1.0, 0.01, 1), materials.glass);
  winPaneSide.position.set(leftX, 2.31, 1.48);
  winPaneSide.castShadow = false;
  wallsGroup.add(winPaneSide);

  const winPaneFront = new THREE.Mesh(geos.roundedBox(0.06, 2.88, 1.38, 0.01, 1), materials.glass);
  winPaneFront.position.set(leftX, 2.31, 5.02);
  winPaneFront.castShadow = false;
  wallsGroup.add(winPaneFront);

  // Sliding glass entrance doors (animated slight welcoming open gap)
  const doorLeft = new THREE.Group();
  const doorPaneGeo = geos.roundedBox(0.06, 2.74, 1.05, 0.012, 1);
  const doorFrameTopGeo = geos.roundedBox(0.09, 0.08, 1.07, 0.01, 1);
  const doorFrameSideGeo = geos.roundedBox(0.09, 2.76, 0.07, 0.01, 1);
  const handleGeo = geos.cylinder(0.014, 0.014, 0.62, 12);

  function buildSlidingLeaf(isLeft) {
    const leaf = new THREE.Group();
    const pane = new THREE.Mesh(doorPaneGeo, materials.glass);
    pane.castShadow = false;
    const fTop = new THREE.Mesh(doorFrameTopGeo, materials.aluminiumDark);
    fTop.position.y = 1.34;
    const fBot = new THREE.Mesh(doorFrameTopGeo, materials.aluminiumDark);
    fBot.position.y = -1.34;
    const fEdgeA = new THREE.Mesh(doorFrameSideGeo, materials.aluminium);
    fEdgeA.position.z = -0.5;
    const fEdgeB = new THREE.Mesh(doorFrameSideGeo, materials.aluminium);
    fEdgeB.position.z = 0.5;
    const pull = new THREE.Mesh(handleGeo, materials.electricBlue);
    pull.position.set(0.075, -0.05, isLeft ? 0.36 : -0.36);
    leaf.add(pane, fTop, fBot, fEdgeA, fEdgeB, pull);
    return leaf;
  }

  const leafL = buildSlidingLeaf(true);
  leafL.position.set(leftX + 0.04, 1.41, 2.62);
  const leafR = buildSlidingLeaf(false);
  leafR.position.set(leftX + 0.04, 1.41, 3.68);
  doorLeft.add(leafL, leafR);
  wallsGroup.add(doorLeft);

  // Subtle recessed entrance mat inside doors
  const mat = new THREE.Mesh(geos.roundedBox(0.95, 0.02, 2.15, 0.01, 1), materials.slateDark);
  mat.position.set(leftX + 0.66, 0.012, 3.15);
  mat.receiveShadow = true;
  mat.castShadow = false;
  wallsGroup.add(mat);

  // Sleek left exterior fascia + Electric Blue brand stripe
  const leftFascia = new THREE.Mesh(geos.roundedBox(wallT + 0.18, 0.34, D - 0.08, 0.04, 2), materials.archWhite);
  leftFascia.position.set(leftX, wallH + 0.1, 0);
  wallsGroup.add(leftFascia);

  const leftBlueOuter = new THREE.Mesh(geos.roundedBox(0.04, 0.085, D - 0.24, 0.012, 1), materials.electricBlue);
  leftBlueOuter.position.set(leftX - wallT / 2 - 0.095, wallH + 0.08, 0);
  wallsGroup.add(leftBlueOuter);

  // Minimal geometric brand badge on upper left-front corner fascia
  const badge = new THREE.Mesh(geos.roundedBox(0.07, 0.22, 1.55, 0.03, 2), materials.electricBlue);
  badge.position.set(leftX - wallT / 2 - 0.1, wallH + 0.1, 4.6);
  wallsGroup.add(badge);
  const badgeBar = new THREE.Mesh(geos.roundedBox(0.08, 0.05, 0.9, 0.012, 1), materials.archWhite);
  badgeBar.position.set(leftX - wallT / 2 - 0.11, wallH + 0.1, 4.6);
  wallsGroup.add(badgeBar);

  // Front-right architectural cutaway corner column (slim low-profile aluminium post
  // so hero exterior looks like a complete pavilion yet never blocks interior views!)
  const frontCornerPost = new THREE.Mesh(geos.roundedBox(0.18, wallH, 0.18, 0.03, 2), materials.aluminium);
  frontCornerPost.position.set(W / 2 - 0.18, wallH / 2, -D / 2 + 0.24);
  wallsGroup.add(frontCornerPost);

  const sideCornerPost = new THREE.Mesh(geos.roundedBox(0.18, wallH, 0.18, 0.03, 2), materials.aluminium);
  sideCornerPost.position.set(-W / 2 + 0.24, wallH / 2, D / 2 - 0.18);
  wallsGroup.add(sideCornerPost);

  setShadowFlags(wallsGroup, true, true);
  // Keep glass shadow-free for crisp clean interior daylight
  backGlass.castShadow = false;
  winPane1.castShadow = false;
  winPaneSide.castShadow = false;
  winPaneFront.castShadow = false;
  group.add(wallsGroup);

  // ── Animated Lifting Roof Assembly (Chapter 1 closed → Chapters 2–6 open) ──
  const roofGroup = new THREE.Group();
  roofGroup.name = 'LiftingRoofAssembly';
  const roofBaseY = wallH + 0.26;

  // Perimeter cantilevered roof frame (built from 4 beams so skylight wells open cleanly!)
  const beamThick = 0.26;
  const rBeamN = new THREE.Mesh(geos.roundedBox(W + 0.36, beamThick, 2.2, 0.06, 3), roofMats.porcelain);
  rBeamN.position.set(0, 0.13, -D / 2 + 0.92);
  const rBeamS = new THREE.Mesh(geos.roundedBox(W + 0.36, beamThick, 2.2, 0.06, 3), roofMats.porcelain);
  rBeamS.position.set(0, 0.13, D / 2 - 0.92);
  const rBeamW = new THREE.Mesh(geos.roundedBox(2.2, beamThick, D - 3.6, 0.05, 3), roofMats.porcelain);
  rBeamW.position.set(-W / 2 + 0.92, 0.13, 0);
  const rBeamE = new THREE.Mesh(geos.roundedBox(2.2, beamThick, D - 3.6, 0.05, 3), roofMats.porcelain);
  rBeamE.position.set(W / 2 - 0.92, 0.13, 0);
  roofGroup.add(rBeamN, rBeamS, rBeamW, rBeamE);

  // Subtle recessed parapet lip ringing roof perimeter
  const pLipN = new THREE.Mesh(geos.roundedBox(W + 0.34, 0.22, 0.26, 0.04, 2), roofMats.archWhite);
  pLipN.position.set(0, 0.34, -D / 2 - 0.03);
  const pLipS = new THREE.Mesh(geos.roundedBox(W + 0.34, 0.22, 0.26, 0.04, 2), roofMats.archWhite);
  pLipS.position.set(0, 0.34, D / 2 + 0.03);
  const pLipW = new THREE.Mesh(geos.roundedBox(0.26, 0.22, D + 0.22, 0.04, 2), roofMats.archWhite);
  pLipW.position.set(-W / 2 - 0.03, 0.34, 0);
  const pLipE = new THREE.Mesh(geos.roundedBox(0.26, 0.22, D + 0.22, 0.04, 2), roofMats.archWhite);
  pLipE.position.set(W / 2 + 0.03, 0.34, 0);
  roofGroup.add(pLipN, pLipS, pLipW, pLipE);

  // Signature thin Electric Blue fascia rim on front (+Z) & right (+X) roof canopy edge
  const rAccentS = new THREE.Mesh(geos.roundedBox(W + 0.4, 0.058, 0.045, 0.012, 1), roofMats.electricBlue);
  rAccentS.position.set(0, 0.13, D / 2 + 0.19);
  const rAccentE = new THREE.Mesh(geos.roundedBox(0.045, 0.058, D + 0.38, 0.012, 1), roofMats.electricBlue);
  rAccentE.position.set(W / 2 + 0.19, 0.13, 0);
  roofGroup.add(rAccentS, rAccentE);

  // Central skylight deck divided into 3 glass bays by satin aluminium ribs
  for (const ribX of [-2.4, 2.4]) {
    const rib = new THREE.Mesh(geos.roundedBox(0.24, 0.28, D - 3.6, 0.03, 2), roofMats.aluminium);
    rib.position.set(ribX, 0.14, 0);
    roofGroup.add(rib);
  }

  // Skylight low-opacity glass sheets
  const skyGlass = new THREE.Mesh(geos.roundedBox(W - 4.1, 0.05, D - 4.0, 0.01, 1), roofMats.glass);
  skyGlass.position.set(0, 0.14, 0);
  roofGroup.add(skyGlass);

  // Architectural skylight louver slats for crisp Apple-campus roof rhythm
  const slatGeo = geos.roundedBox(W - 4.3, 0.055, 0.22, 0.012, 1);
  for (let i = -6; i <= 6; i++) {
    const slat = new THREE.Mesh(slatGeo, roofMats.archWhite);
    slat.position.set(0, 0.22, i * 0.54);
    slat.rotation.x = 0.24;
    roofGroup.add(slat);
  }

  // Two sleek miniature rooftop HVAC technical pods on rear roof deck
  for (const hx of [-4.6, 3.8]) {
    const pod = new THREE.Mesh(geos.roundedBox(1.8, 0.48, 1.15, 0.09, 3), roofMats.porcelain);
    pod.position.set(hx, 0.46, -D / 2 + 0.92);
    const fanRim = new THREE.Mesh(geos.cylinder(0.32, 0.34, 0.08, 20), roofMats.aluminium);
    fanRim.position.set(hx - 0.36, 0.72, -D / 2 + 0.92);
    const fanCore = new THREE.Mesh(geos.cylinder(0.24, 0.24, 0.04, 16), roofMats.slate);
    fanCore.position.set(hx - 0.36, 0.73, -D / 2 + 0.92);
    const grille = new THREE.Mesh(geos.roundedBox(0.54, 0.22, 0.04, 0.01, 1), roofMats.slate);
    grille.position.set(hx + 0.4, 0.46, -D / 2 + 1.5);
    roofGroup.add(pod, fanRim, fanCore, grille);
  }

  roofGroup.position.set(0, roofBaseY, 0);
  setShadowFlags(roofGroup, false, true);
  group.add(roofGroup);

  // ── Mount the 4 Operational Service Zones Inside Floorplan ──────
  // Zone 1: Checkout Station (Front-Left)
  const checkout = createCheckoutStation(materials);
  checkout.group.position.set(-3.75, 0, 2.55);
  group.add(checkout.group);

  // Zone 2: Retail Shelving Gondolas — 2 parallel clean aisles (Back-Left / Center)
  const shelfRowA = createShelvingUnit(materials, { seedOffset: 0 });
  shelfRowA.group.position.set(-2.95, 0, -3.55);
  const shelfRowB = createShelvingUnit(materials, { seedOffset: 3 });
  shelfRowB.group.position.set(-2.95, 0, -1.15);
  group.add(shelfRowA.group, shelfRowB.group);

  // Zone 3: Warehouse Logistics Zone (Back-Right)
  const warehouse = createWarehouseZone(materials);
  warehouse.group.position.set(4.15, 0, -2.55);
  group.add(warehouse.group);

  // Zone 4: Commercial Floor Scrubber & Clean-Floor Wake (Front-Right)
  const cleaning = createCleaningMachine(materials, { travelRange: 3.1, standalone: false });
  cleaning.group.position.set(3.45, 0, 3.05);
  group.add(cleaning.group);

  let currentRoofOpen = -1;

  /**
   * Smoothly lifts and fades the architectural roof assembly.
   * @param {number} open 0 = closed/hovering, 1 = lifted & hidden
   */
  function setRoofOpen(open = 0) {
    const t = Math.max(0, Math.min(1, open));
    if (Math.abs(t - currentRoofOpen) < 0.0005) return;
    currentRoofOpen = t;

    const lift = smoothstep(0, 1, t);
    roofGroup.position.y = roofBaseY + lift * 5.8;

    const opacityFactor = 1 - smoothstep(0.18, 0.92, t);
    roofGroup.visible = opacityFactor > 0.015;

    if (roofGroup.visible) {
      for (const [key, mat] of Object.entries(roofMats)) {
        mat.opacity = roofBaseOpacities[key] * opacityFactor;
      }
    }

    // Subtle welcoming slide of entrance glass doors as roof opens
    const doorGap = 0.08 + lift * 0.22;
    leafL.position.z = 2.62 - doorGap;
    leafR.position.z = 3.68 + doorGap;
  }

  /**
   * Updates all zones together for chapter/story progress.
   */
  function update({
    roofOpen = 0.08,
    checkoutProgress = 0.25,
    shelvingProgress = 0.35,
    warehouseProgress = 0.3,
    cleaningProgress = 0.22,
    time = 0,
  } = {}) {
    setRoofOpen(roofOpen);
    checkout.update(checkoutProgress, time);
    shelfRowA.update(shelvingProgress, time);
    shelfRowB.update(Math.min(1, shelvingProgress * 0.92 + 0.04), time);
    warehouse.update(warehouseProgress, time);
    cleaning.update(cleaningProgress, time);
  }

  setRoofOpen(0.08);

  return {
    group,
    roofGroup,
    zones: {
      checkout,
      shelfRowA,
      shelfRowB,
      warehouse,
      cleaning,
    },
    setRoofOpen,
    update,
    dispose() {
      checkout.dispose();
      shelfRowA.dispose();
      shelfRowB.dispose();
      warehouse.dispose();
      cleaning.dispose();
      for (const mat of Object.values(roofMats)) mat.dispose();
      geos.dispose();
    },
  };
}
