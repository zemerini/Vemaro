/**
 * Vemaro 2027 — Procedural Checkout Station (Kassenkräfte)
 * Rounded architectural-miniature retail checkout lane with solid connected
 * geometry, flush recessed flatbed barcode scanner with Electric Blue crosshair
 * pulse, low-profile rear optical gate, cashier touchscreen on articulated VESA
 * knuckle arm, distinct customer-facing price display, articulated payment
 * terminal with collar bracket, compact receipt printer with DoubleSide curled
 * stub, bagging scale tray with divider ridges, and 5 distinct unbranded retail
 * products moving in synchronized non-overlapping flow.
 *
 * Shared parametric constants:
 *   DECK_TOP_Y  = 0.88
 *   BELT_TOP_Y  = 0.908
 *   SCANNER_X   = 0.56
 *
 * Footprint (local): X ∈ [-2.05, +2.05], Z ∈ [-0.62, +0.62], resting on y = 0.
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

export const DECK_TOP_Y = 0.88;
export const BELT_TOP_Y = 0.908;
export const SCANNER_X = 0.56;

const BELT_START_X = -1.90;
const BELT_END_X = 0.26;
const BELT_LEN = BELT_END_X - BELT_START_X; // 2.16
const BELT_CENTER_X = (BELT_START_X + BELT_END_X) * 0.5; // -0.82
const BELT_WIDTH = 0.60; // z ∈ [-0.30, +0.30]

const SCANNER_GLASS_W = 0.48;
const SCANNER_GLASS_D = 0.46;
const SCANNER_GLASS_TOP_Y = 0.896;

const BAGGING_START_X = 0.96;
const BAGGING_END_X = 1.88;
const BAGGING_LEN = BAGGING_END_X - BAGGING_START_X; // 0.92
const BAGGING_CENTER_X = (BAGGING_START_X + BAGGING_END_X) * 0.5; // 1.42
const BAGGING_TOP_Y = 0.907;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Returns the exact resting surface Y under a product at world-local X.
 */
function surfaceYAtX(x) {
  if (x <= BELT_END_X) return BELT_TOP_Y;
  // Transition onto flush recessed scanner bezel / glass
  const scanLeft = SCANNER_X - SCANNER_GLASS_W * 0.5;
  const scanRight = SCANNER_X + SCANNER_GLASS_W * 0.5;
  if (x < scanLeft) {
    return THREE.MathUtils.lerp(BELT_TOP_Y, SCANNER_GLASS_TOP_Y, smoothstep(BELT_END_X, scanLeft, x));
  }
  if (x <= scanRight) {
    return SCANNER_GLASS_TOP_Y;
  }
  if (x < BAGGING_START_X) {
    return THREE.MathUtils.lerp(SCANNER_GLASS_TOP_Y, BAGGING_TOP_Y, smoothstep(scanRight, BAGGING_START_X, x));
  }
  return BAGGING_TOP_Y;
}

/**
 * Creates a rounded retail checkout station.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ conveyorTexture?: THREE.Texture | null, standaloneLoop?: boolean }} [options]
 */
export function createCheckoutStation(materials, options = {}) {
  const { standaloneLoop = false } = options;
  const group = new THREE.Group();
  group.name = 'CheckoutStation';
  const geos = createGeometryCache();

  // Local conveyor material clone so UV scroll is independent per instance
  let localConveyorMat = materials.conveyorBelt;
  let ownsConveyorMat = false;
  let localConveyorTex = options.conveyorTexture || null;

  if (materials.conveyorBelt.map) {
    localConveyorTex = materials.conveyorBelt.map.clone();
    localConveyorTex.colorSpace = THREE.SRGBColorSpace;
    localConveyorTex.wrapS = THREE.RepeatWrapping;
    localConveyorTex.wrapT = THREE.ClampToEdgeWrapping;
    localConveyorTex.repeat.set(2.5, 1);
    localConveyorTex.needsUpdate = true;
    localConveyorMat = materials.conveyorBelt.clone();
    localConveyorMat.map = localConveyorTex;
    ownsConveyorMat = true;
  }

  // Dedicated emissive-like scan indicator materials (independent pulse per station)
  const scanBeamMat = materials.scanGlow.clone();
  scanBeamMat.opacity = 0.28;

  const displayPulseMat = new THREE.MeshBasicMaterial({
    color: 0x245bff,
    transparent: true,
    opacity: 0.32,
  });

  // ── 1. Solid Base Kickplate (y = 0.00..0.11) ────────────────────
  const kickplate = new THREE.Mesh(geos.roundedBox(3.88, 0.11, 1.04, 0.03, 2), materials.slateDark);
  kickplate.position.set(0, 0.055, 0);
  group.add(kickplate);

  // ── 2. Beveled Porcelain Counter Cabinet (y = 0.11..0.81) ───────
  const cabinet = new THREE.Mesh(geos.roundedBox(3.98, 0.70, 1.16, 0.085, 4), materials.porcelain);
  cabinet.position.set(0, 0.46, 0);
  group.add(cabinet);

  // Subtle Electric Blue recessed architectural stripes (front & entry end)
  const frontAccent = new THREE.Mesh(geos.roundedBox(3.52, 0.042, 0.026, 0.012, 2), materials.electricBlue);
  frontAccent.position.set(-0.04, 0.65, 0.583);
  group.add(frontAccent);

  const rearAccent = new THREE.Mesh(geos.roundedBox(3.52, 0.032, 0.022, 0.01, 2), materials.slateLight);
  rearAccent.position.set(-0.04, 0.65, -0.582);
  group.add(rearAccent);

  const endAccentL = new THREE.Mesh(geos.roundedBox(0.026, 0.042, 0.70, 0.01, 2), materials.electricBlue);
  endAccentL.position.set(-1.993, 0.65, 0);
  group.add(endAccentL);

  // ── 3. Brushed Counter Deck Plate (y = 0.81..0.88) ──────────────
  const deckPlate = new THREE.Mesh(geos.roundedBox(4.06, 0.07, 1.22, 0.028, 3), materials.archWhite);
  deckPlate.position.set(0, 0.845, 0);
  group.add(deckPlate);

  // Clean brushed aluminium perimeter bumper trim flush on deck sides
  const trimFront = new THREE.Mesh(geos.roundedBox(4.02, 0.026, 0.02, 0.008, 2), materials.aluminium);
  trimFront.position.set(0, 0.848, 0.612);
  const trimRear = new THREE.Mesh(geos.roundedBox(4.02, 0.026, 0.02, 0.008, 2), materials.aluminium);
  trimRear.position.set(0, 0.848, -0.612);
  group.add(trimFront, trimRear);

  // ── 4. Recessed Matte Conveyor Trough (x ∈ [-1.90, +0.26]) ──────
  const troughBase = new THREE.Mesh(
    geos.roundedBox(BELT_LEN + 0.08, 0.026, BELT_WIDTH + 0.06, 0.012, 2),
    materials.slateDark,
  );
  troughBase.position.set(BELT_CENTER_X, DECK_TOP_Y + 0.013, 0);
  group.add(troughBase);

  // Dark inner recess strips along belt flanks
  const recessFlankGeo = geos.roundedBox(BELT_LEN + 0.02, 0.012, 0.018, 0.004, 1);
  for (const rz of [-BELT_WIDTH * 0.5 - 0.008, BELT_WIDTH * 0.5 + 0.008]) {
    const flank = new THREE.Mesh(recessFlankGeo, materials.rubber);
    flank.position.set(BELT_CENTER_X, DECK_TOP_Y + 0.026, rz);
    group.add(flank);
  }

  // Conveyor belt surface resting exactly at BELT_TOP_Y = 0.908
  const beltSurfaceGeo = new THREE.PlaneGeometry(BELT_LEN, BELT_WIDTH);
  const beltSurface = new THREE.Mesh(beltSurfaceGeo, localConveyorMat);
  beltSurface.rotation.x = -Math.PI / 2;
  beltSurface.position.set(BELT_CENTER_X, BELT_TOP_Y, 0);
  beltSurface.receiveShadow = true;
  group.add(beltSurface);

  // End chrome rollers sitting flush at trough ends (x = -1.90 and x = +0.26)
  const rollerGeo = geos.cylinder(0.018, 0.018, BELT_WIDTH + 0.004, 18);
  const rollerHousingGeo = geos.roundedBox(0.044, 0.032, BELT_WIDTH + 0.04, 0.01, 2);
  for (const rx of [BELT_START_X, BELT_END_X]) {
    const rHousing = new THREE.Mesh(rollerHousingGeo, materials.aluminiumDark);
    rHousing.position.set(rx, DECK_TOP_Y + 0.014, 0);
    const roller = new THREE.Mesh(rollerGeo, materials.chrome);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, BELT_TOP_Y - 0.016, 0);
    group.add(rHousing, roller);
  }

  // Low brushed aluminium guide rails flanking z = ±0.32, ending cleanly at x = +0.28
  const railStart = -1.92;
  const railEnd = 0.28;
  const railLen = railEnd - railStart; // 2.20
  const railCenterX = (railStart + railEnd) * 0.5; // -0.82
  const railGeo = geos.roundedBox(railLen, 0.048, 0.034, 0.012, 2);
  const railCapGeo = geos.roundedBox(0.032, 0.052, 0.038, 0.012, 2);
  for (const rz of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(railGeo, materials.aluminium);
    rail.position.set(railCenterX, DECK_TOP_Y + 0.024, rz);
    const capL = new THREE.Mesh(railCapGeo, materials.aluminiumDark);
    capL.position.set(railStart, DECK_TOP_Y + 0.026, rz);
    const capR = new THREE.Mesh(railCapGeo, materials.aluminiumDark);
    capR.position.set(railEnd, DECK_TOP_Y + 0.026, rz);
    group.add(rail, capL, capR);
  }

  // Smooth chamfered stainless bridge from belt end (0.26) into scanner bezel (0.30)
  const preScannerBridge = new THREE.Mesh(geos.roundedBox(0.06, 0.018, 0.54, 0.008, 2), materials.aluminium);
  preScannerBridge.position.set(0.28, DECK_TOP_Y + 0.009, 0);
  group.add(preScannerBridge);

  // ── 5. Flush Recessed Flatbed Barcode Scanner (SCANNER_X = 0.56) ──
  const scannerBezel = new THREE.Mesh(geos.roundedBox(0.56, 0.018, 0.54, 0.012, 2), materials.aluminiumDark);
  scannerBezel.position.set(SCANNER_X, DECK_TOP_Y + 0.009, 0);
  group.add(scannerBezel);

  // Flatbed glass pane: y = 0.882..0.896, w = 0.48, d = 0.46
  const scannerGlass = new THREE.Mesh(
    geos.roundedBox(SCANNER_GLASS_W, 0.014, SCANNER_GLASS_D, 0.004, 1),
    materials.glassScanner,
  );
  scannerGlass.position.set(SCANNER_X, 0.889, 0);
  group.add(scannerGlass);

  // Thin internal recessed Electric Blue laser crosshair strips
  const crossStripX = new THREE.Mesh(geos.roundedBox(0.36, 0.004, 0.010, 0.002, 1), scanBeamMat);
  crossStripX.position.set(SCANNER_X, SCANNER_GLASS_TOP_Y + 0.001, 0);
  const crossStripZ = new THREE.Mesh(geos.roundedBox(0.010, 0.004, 0.34, 0.002, 1), scanBeamMat);
  crossStripZ.position.set(SCANNER_X, SCANNER_GLASS_TOP_Y + 0.001, 0);

  // Subtle corner optical ticks framing the laser zone
  const tickGeo = geos.roundedBox(0.055, 0.004, 0.008, 0.001, 1);
  const tickZGeo = geos.roundedBox(0.008, 0.004, 0.055, 0.001, 1);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = new THREE.Mesh(tickGeo, scanBeamMat);
      tx.position.set(SCANNER_X + sx * 0.145, SCANNER_GLASS_TOP_Y + 0.001, sz * 0.165);
      const tz = new THREE.Mesh(tickZGeo, scanBeamMat);
      tz.position.set(SCANNER_X + sx * 0.17, SCANNER_GLASS_TOP_Y + 0.001, sz * 0.14);
      group.add(tx, tz);
    }
  }
  group.add(crossStripX, crossStripZ);

  // Compact low-profile vertical side scanner gate seated firmly on deck at z = -0.34
  const gateBase = new THREE.Mesh(geos.roundedBox(0.36, 0.022, 0.10, 0.008, 2), materials.aluminiumDark);
  gateBase.position.set(SCANNER_X, DECK_TOP_Y + 0.011, -0.34);
  const gateBody = new THREE.Mesh(geos.roundedBox(0.32, 0.185, 0.074, 0.022, 3), materials.slateDark);
  gateBody.position.set(SCANNER_X, DECK_TOP_Y + 0.112, -0.34);
  const gateWindow = new THREE.Mesh(geos.roundedBox(0.23, 0.115, 0.012, 0.005, 2), materials.glassScanner);
  gateWindow.position.set(SCANNER_X, DECK_TOP_Y + 0.116, -0.300);
  const gateLed = new THREE.Mesh(geos.roundedBox(0.16, 0.010, 0.006, 0.002, 1), scanBeamMat);
  gateLed.position.set(SCANNER_X, DECK_TOP_Y + 0.116, -0.293);
  group.add(gateBase, gateBody, gateWindow, gateLed);

  // ── 6. Bagging Tray (x ∈ [0.96, 1.88], z ∈ [-0.38, +0.38]) ──────
  // Smooth chamfered transition ramp from scanner bezel (0.82) to tray (0.96)
  const rampGeo = geos.roundedBox(0.18, 0.022, 0.56, 0.008, 2);
  const ramp = new THREE.Mesh(rampGeo, materials.aluminium);
  ramp.position.set(0.89, DECK_TOP_Y + 0.013, 0);
  ramp.rotation.z = 0.055;
  group.add(ramp);

  // Tray outer brushed aluminium frame seated flush on DECK_TOP_Y
  const baggingTray = new THREE.Mesh(
    geos.roundedBox(BAGGING_LEN + 0.04, 0.022, 0.78, 0.016, 2),
    materials.aluminium,
  );
  baggingTray.position.set(BAGGING_CENTER_X, DECK_TOP_Y + 0.011, 0);
  group.add(baggingTray);

  // Recessed brushed chrome scale plate (top surface at BAGGING_TOP_Y = 0.907)
  const bagInsert = new THREE.Mesh(
    geos.roundedBox(BAGGING_LEN - 0.08, 0.010, 0.68, 0.01, 2),
    materials.chrome,
  );
  bagInsert.position.set(BAGGING_CENTER_X, BAGGING_TOP_Y - 0.005, 0);
  group.add(bagInsert);

  // Metallic divider ridges running cleanly along X
  const ridgeGeo = geos.roundedBox(BAGGING_LEN - 0.14, 0.006, 0.012, 0.002, 1);
  for (const rz of [-0.22, -0.075, 0.075, 0.22]) {
    const ridge = new THREE.Mesh(ridgeGeo, materials.aluminiumDark);
    ridge.position.set(BAGGING_CENTER_X, BAGGING_TOP_Y + 0.002, rz);
    group.add(ridge);
  }

  // Subtle rounded end lip enclosing +X edge of bagging tray
  const bagLip = new THREE.Mesh(geos.roundedBox(0.048, 0.058, 0.78, 0.016, 2), materials.porcelain);
  bagLip.position.set(BAGGING_END_X + 0.014, DECK_TOP_Y + 0.029, 0);
  group.add(bagLip);

  // ── 7. Cashier Touchscreen Monitor (base flange + column + VESA arm) ──
  const monBaseX = 0.86;
  const monBaseZ = -0.49;

  const monFlange = new THREE.Mesh(geos.cylinder(0.076, 0.096, 0.032, 20), materials.aluminiumDark);
  monFlange.position.set(monBaseX, DECK_TOP_Y + 0.016, monBaseZ);
  group.add(monFlange);

  const monColumnH = 0.44;
  const monColumn = new THREE.Mesh(geos.cylinder(0.022, 0.026, monColumnH, 16), materials.aluminium);
  monColumn.position.set(monBaseX, DECK_TOP_Y + 0.032 + monColumnH * 0.5, monBaseZ);
  group.add(monColumn);

  const monKnuckleY = DECK_TOP_Y + 0.032 + monColumnH - 0.01;
  const monArmPivot = new THREE.Group();
  monArmPivot.position.set(monBaseX, monKnuckleY, monBaseZ);
  monArmPivot.rotation.y = -0.32;

  // Knuckle collar clamped around column top
  const monCollar = new THREE.Mesh(geos.cylinder(0.036, 0.036, 0.064, 16), materials.aluminiumDark);
  monArmPivot.add(monCollar);

  // Horizontal VESA cantilever arm extending rearward-to-forward into monitor backplate
  const monArm = new THREE.Mesh(geos.roundedBox(0.042, 0.042, 0.115, 0.01, 2), materials.aluminiumDark);
  monArm.position.set(0, 0, 0.056);
  monArmPivot.add(monArm);

  // VESA knuckle ball/plate joining arm cleanly into rear monitor casing
  const vesaPlate = new THREE.Mesh(geos.roundedBox(0.11, 0.11, 0.022, 0.008, 2), materials.slateDark);
  vesaPlate.position.set(0, 0, 0.108);
  monArmPivot.add(vesaPlate);

  const monHead = new THREE.Group();
  monHead.position.set(0, 0, 0.128);
  monHead.rotation.x = -0.14;

  // Monitor rear housing (thickness 0.042 -> back at z = -0.021 seats cleanly onto VESA plate!)
  const monBody = new THREE.Mesh(geos.roundedBox(0.54, 0.34, 0.042, 0.02, 3), materials.slateDark);
  monHead.add(monBody);

  // Dark glass touchscreen face (front face only)
  const monScreen = new THREE.Mesh(geos.roundedBox(0.49, 0.29, 0.008, 0.008, 2), materials.screenDark);
  monScreen.position.set(0, 0, 0.021);
  monHead.add(monScreen);

  // Crisp subtle Electric Blue checkout UI bars
  const uiHeader = new THREE.Mesh(geos.roundedBox(0.36, 0.032, 0.005, 0.002, 1), materials.electricBlue);
  uiHeader.position.set(-0.035, 0.085, 0.026);
  const uiRow1 = new THREE.Mesh(geos.roundedBox(0.28, 0.018, 0.005, 0.002, 1), materials.softBlue);
  uiRow1.position.set(-0.075, 0.022, 0.026);
  const uiRow2 = new THREE.Mesh(geos.roundedBox(0.22, 0.018, 0.005, 0.002, 1), materials.softBlue);
  uiRow2.position.set(-0.105, -0.024, 0.026);
  const uiTotal = new THREE.Mesh(geos.roundedBox(0.11, 0.036, 0.005, 0.002, 1), materials.electricBlue);
  uiTotal.position.set(0.145, -0.085, 0.026);
  const monLed = new THREE.Mesh(geos.cylinder(0.007, 0.007, 0.006, 10), displayPulseMat);
  monLed.rotation.x = Math.PI / 2;
  monLed.position.set(0.21, -0.15, 0.022);
  monHead.add(uiHeader, uiRow1, uiRow2, uiTotal, monLed);

  monArmPivot.add(monHead);
  group.add(monArmPivot);

  // ── 8. Customer-Facing Price Display (slim pole, angled forward-right) ──
  const custX = 1.28;
  const custZ = -0.49;

  const custFlange = new THREE.Mesh(geos.cylinder(0.048, 0.062, 0.026, 16), materials.aluminiumDark);
  custFlange.position.set(custX, DECK_TOP_Y + 0.013, custZ);
  const custPoleH = 0.34;
  const custPole = new THREE.Mesh(geos.cylinder(0.014, 0.016, custPoleH, 14), materials.aluminium);
  custPole.position.set(custX, DECK_TOP_Y + 0.026 + custPoleH * 0.5, custZ);
  group.add(custFlange, custPole);

  const custPivot = new THREE.Group();
  custPivot.position.set(custX, DECK_TOP_Y + 0.026 + custPoleH, custZ);
  custPivot.rotation.y = 0.36;

  const custCollar = new THREE.Mesh(geos.cylinder(0.024, 0.024, 0.042, 14), materials.aluminiumDark);
  const custArm = new THREE.Mesh(geos.roundedBox(0.026, 0.026, 0.062, 0.006, 2), materials.aluminiumDark);
  custArm.position.set(0, 0, 0.03);
  custPivot.add(custCollar, custArm);

  const custHead = new THREE.Group();
  custHead.position.set(0, 0, 0.066);
  custHead.rotation.x = -0.12;

  const custBody = new THREE.Mesh(geos.roundedBox(0.28, 0.14, 0.032, 0.016, 3), materials.slateDark);
  const custScreen = new THREE.Mesh(geos.roundedBox(0.24, 0.10, 0.006, 0.005, 2), materials.screenDark);
  custScreen.position.set(0, 0, 0.017);
  const custPriceBar = new THREE.Mesh(geos.roundedBox(0.11, 0.022, 0.005, 0.002, 1), materials.porcelain);
  custPriceBar.position.set(0.045, 0.01, 0.021);
  // Active scan indicator bar pulsing in sync with the flatbed scanner
  const custScanIndicator = new THREE.Mesh(geos.roundedBox(0.19, 0.014, 0.005, 0.002, 1), displayPulseMat);
  custScanIndicator.position.set(0, -0.028, 0.021);
  custHead.add(custBody, custScreen, custPriceBar, custScanIndicator);
  custPivot.add(custHead);
  group.add(custPivot);

  // ── 9. Articulated Payment Terminal (flush flange + collar bracket) ──
  const termX = 0.56;
  const termZ = 0.47;

  const termFlange = new THREE.Mesh(geos.cylinder(0.048, 0.062, 0.028, 16), materials.aluminiumDark);
  termFlange.position.set(termX, DECK_TOP_Y + 0.014, termZ);
  group.add(termFlange);

  const termPivot = new THREE.Group();
  termPivot.position.set(termX, DECK_TOP_Y + 0.028, termZ);
  termPivot.rotation.y = 0.18;

  // Angled neck rising seamlessly from base flange
  const termNeckLen = 0.21;
  const termNeck = new THREE.Mesh(geos.cylinder(0.016, 0.020, termNeckLen, 14), materials.aluminium);
  termNeck.position.set(0, termNeckLen * 0.48, -0.016);
  termNeck.rotation.x = -0.16;
  termPivot.add(termNeck);

  // Solid collar bracket seated directly at top of angled neck joining rear of head
  const collarY = 0.196;
  const collarZ = -0.032;
  const termCollar = new THREE.Mesh(geos.cylinder(0.026, 0.026, 0.046, 14), materials.aluminiumDark);
  termCollar.position.set(0, collarY, collarZ);
  termCollar.rotation.x = -0.16;
  const termBracket = new THREE.Mesh(geos.roundedBox(0.056, 0.056, 0.054, 0.01, 2), materials.aluminiumDark);
  termBracket.position.set(0, collarY + 0.01, collarZ + 0.02);
  termBracket.rotation.x = -0.48;
  termPivot.add(termCollar, termBracket);

  const termHead = new THREE.Group();
  termHead.position.set(0, collarY + 0.024, collarZ + 0.052);
  termHead.rotation.x = -0.48;

  const termBody = new THREE.Mesh(geos.roundedBox(0.175, 0.25, 0.048, 0.022, 3), materials.slateDark);
  termHead.add(termBody);

  const termScreen = new THREE.Mesh(geos.roundedBox(0.132, 0.09, 0.008, 0.005, 2), materials.screenDark);
  termScreen.position.set(0, 0.055, 0.024);
  const termTapStrip = new THREE.Mesh(geos.roundedBox(0.118, 0.014, 0.006, 0.003, 1), materials.electricBlue);
  termTapStrip.position.set(0, 0.11, 0.025);
  termHead.add(termScreen, termTapStrip);

  // 3×4 tactile rounded keypad facing customer (+Z)
  const keyGeo = geos.roundedBox(0.027, 0.017, 0.010, 0.004, 1);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const mat =
        row === 3 && col === 2
          ? materials.electricBlue
          : row === 3 && col === 0
            ? materials.slateLight
            : materials.porcelain;
      const key = new THREE.Mesh(keyGeo, mat);
      key.position.set((col - 1) * 0.039, -0.022 - row * 0.027, 0.025);
      termHead.add(key);
    }
  }
  termPivot.add(termHead);
  group.add(termPivot);

  // ── 10. Compact Receipt Printer (flush on DECK_TOP_Y + DoubleSide stub) ──
  const printerGroup = new THREE.Group();
  printerGroup.position.set(0.16, DECK_TOP_Y, -0.48);

  const printerBody = new THREE.Mesh(geos.roundedBox(0.20, 0.13, 0.22, 0.024, 3), materials.porcelain);
  printerBody.position.y = 0.065;
  printerGroup.add(printerBody);

  const printerTop = new THREE.Mesh(geos.roundedBox(0.17, 0.022, 0.17, 0.008, 2), materials.slateDark);
  printerTop.position.set(0, 0.126, 0.008);
  printerGroup.add(printerTop);

  const paperSlot = new THREE.Mesh(geos.roundedBox(0.115, 0.008, 0.018, 0.002, 1), materials.rubber);
  paperSlot.position.set(0, 0.136, -0.02);
  printerGroup.add(paperSlot);

  // Curved receipt stub exiting cleanly from recessed slot (DoubleSide)
  const paperMat = materials.paperWhite.clone();
  paperMat.side = THREE.DoubleSide;
  const paperGeo = new THREE.PlaneGeometry(0.098, 0.115, 1, 8);
  const posAttr = paperGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const t = Math.max(0, Math.min(1, (py + 0.0575) / 0.115));
    posAttr.setZ(i, Math.pow(t, 1.85) * 0.052);
  }
  paperGeo.computeVertexNormals();
  const paperStub = new THREE.Mesh(paperGeo, paperMat);
  paperStub.position.set(0, 0.184, -0.022);
  paperStub.rotation.x = -0.18;
  printerGroup.add(paperStub);
  group.add(printerGroup);

  // ── 11. Minimal Cashier Lane Pylon (compact balanced height) ────
  const pylonBase = new THREE.Mesh(geos.cylinder(0.042, 0.054, 0.032, 16), materials.aluminiumDark);
  pylonBase.position.set(1.82, DECK_TOP_Y + 0.016, -0.49);
  const pylonStem = new THREE.Mesh(geos.cylinder(0.020, 0.022, 0.70, 16), materials.aluminium);
  pylonStem.position.set(1.82, DECK_TOP_Y + 0.032 + 0.35, -0.49);
  const pylonHead = new THREE.Mesh(geos.roundedBox(0.13, 0.18, 0.13, 0.028, 3), materials.electricBlue);
  pylonHead.position.set(1.82, DECK_TOP_Y + 0.032 + 0.70 + 0.08, -0.49);
  const pylonRing = new THREE.Mesh(geos.roundedBox(0.138, 0.026, 0.138, 0.01, 2), materials.archWhite);
  pylonRing.position.set(1.82, DECK_TOP_Y + 0.032 + 0.70 + 0.02, -0.49);
  group.add(pylonBase, pylonStem, pylonHead, pylonRing);

  // ── 12. Chrome Customer Divider Bar (parked cleanly near belt edge) ──
  const dividerBar = new THREE.Mesh(geos.roundedBox(0.38, 0.034, 0.042, 0.014, 2), materials.chrome);
  dividerBar.position.set(-1.35, BELT_TOP_Y + 0.017, 0.252);
  const dividerTip = new THREE.Mesh(geos.roundedBox(0.046, 0.036, 0.046, 0.014, 2), materials.electricBlue);
  dividerTip.position.set(0.175, 0, 0);
  dividerBar.add(dividerTip);
  group.add(dividerBar);

  // ── 13. Five Distinct Unbranded Retail Products ─────────────────
  const products = [];

  // 1. Tall porcelain bottle with Electric Blue cap
  const p1 = new THREE.Group();
  const p1Body = new THREE.Mesh(geos.cylinder(0.064, 0.068, 0.22, 18), materials.prodWhite);
  p1Body.position.y = 0.11;
  const p1Label = new THREE.Mesh(geos.cylinder(0.067, 0.067, 0.082, 18), materials.prodBlue);
  p1Label.position.y = 0.105;
  const p1Neck = new THREE.Mesh(geos.cylinder(0.024, 0.046, 0.048, 16), materials.prodWhite);
  p1Neck.position.y = 0.244;
  const p1Cap = new THREE.Mesh(geos.cylinder(0.027, 0.027, 0.034, 16), materials.deepBlue);
  p1Cap.position.y = 0.285;
  p1.add(p1Body, p1Label, p1Neck, p1Cap);
  group.add(p1);
  products.push({
    mesh: p1,
    beltZ: -0.02,
    slotX: 1.18,
    slotZ: -0.15,
    startOrder: 4, // frontmost item reaches bagging tray first
    rotY: 0.18,
  });

  // 2. Beveled beverage carton
  const p2 = new THREE.Group();
  const p2Body = new THREE.Mesh(geos.roundedBox(0.13, 0.26, 0.13, 0.016, 2), materials.prodSlate);
  p2Body.position.y = 0.13;
  const p2Band = new THREE.Mesh(geos.roundedBox(0.134, 0.065, 0.134, 0.01, 2), materials.prodWhite);
  p2Band.position.y = 0.155;
  const p2Cap = new THREE.Mesh(geos.cylinder(0.02, 0.02, 0.026, 14), materials.electricBlue);
  p2Cap.position.set(0.024, 0.272, 0.024);
  p2.add(p2Body, p2Band, p2Cap);
  group.add(p2);
  products.push({
    mesh: p2,
    beltZ: 0.02,
    slotX: 1.44,
    slotZ: 0.15,
    startOrder: 3,
    rotY: -0.16,
  });

  // 3. Rounded matte jar with charcoal lid
  const p3 = new THREE.Group();
  const p3Body = new THREE.Mesh(geos.cylinder(0.072, 0.068, 0.145, 18), materials.prodSand);
  p3Body.position.y = 0.0725;
  const p3Band = new THREE.Mesh(geos.cylinder(0.073, 0.072, 0.055, 18), materials.prodWhite);
  p3Band.position.y = 0.068;
  const p3Lid = new THREE.Mesh(geos.cylinder(0.071, 0.071, 0.032, 18), materials.slateDark);
  p3Lid.position.y = 0.161;
  p3.add(p3Body, p3Band, p3Lid);
  group.add(p3);
  products.push({
    mesh: p3,
    beltZ: -0.01,
    slotX: 1.72,
    slotZ: -0.15,
    startOrder: 2,
    rotY: 0.12,
  });

  // 4. Wide dry-goods beveled box
  const p4 = new THREE.Group();
  const p4Body = new THREE.Mesh(geos.roundedBox(0.22, 0.17, 0.13, 0.016, 2), materials.prodSage);
  p4Body.position.y = 0.085;
  const p4Accent = new THREE.Mesh(geos.roundedBox(0.224, 0.036, 0.134, 0.008, 2), materials.prodCharcoal);
  p4Accent.position.y = 0.125;
  p4.add(p4Body, p4Accent);
  group.add(p4);
  products.push({
    mesh: p4,
    beltZ: 0.01,
    slotX: 1.20,
    slotZ: 0.15,
    startOrder: 1,
    rotY: 0.22,
  });

  // 5. Slender matte navy canister
  const p5 = new THREE.Group();
  const p5Body = new THREE.Mesh(geos.cylinder(0.052, 0.056, 0.22, 18), materials.prodNavy);
  p5Body.position.y = 0.11;
  const p5Band = new THREE.Mesh(geos.cylinder(0.055, 0.055, 0.034, 18), materials.aluminium);
  p5Band.position.y = 0.185;
  const p5Cap = new THREE.Mesh(geos.cylinder(0.032, 0.036, 0.042, 16), materials.aluminiumDark);
  p5Cap.position.y = 0.241;
  p5.add(p5Body, p5Band, p5Cap);
  group.add(p5);
  products.push({
    mesh: p5,
    beltZ: -0.02,
    slotX: 1.70,
    slotZ: 0.15,
    startOrder: 0,
    rotY: -0.1,
  });

  setShadowFlags(group, true, true);
  beltSurface.castShadow = false;
  crossStripX.castShadow = false;
  crossStripX.receiveShadow = false;
  crossStripZ.castShadow = false;
  crossStripZ.receiveShadow = false;
  gateLed.castShadow = false;
  gateLed.receiveShadow = false;

  // Register non-cached geometries for disposal
  geos.register('checkout_belt_surface', beltSurfaceGeo);
  geos.register('checkout_paper_stub', paperGeo);

  let lastProgress = 0.28;

  // Sorted front-to-back order for clean single-file storyboard flow
  const orderedIndices = [0, 1, 2, 3, 4].sort((a, b) => products[b].startOrder - products[a].startOrder);

  function setProgress(progress = 0, time = 0) {
    const p = Math.max(0, Math.min(1, progress));
    lastProgress = p;

    let nearScanner = 0;

    if (standaloneLoop) {
      // Calm continuous conveyor loop using elapsed time
      const loopSpeed = 0.095; // full traverse ~10.5s
      const entryX = -1.80;
      const exitX = 1.78;
      const travelLen = exitX - entryX; // 3.58m

      if (localConveyorTex) {
        // Match belt texture UV offset cleanly to physical travel speed
        localConveyorTex.offset.x = -(time * loopSpeed * (travelLen / BELT_LEN) * 2.5);
      }

      dividerBar.position.x = -1.42;

      for (let i = 0; i < products.length; i++) {
        const item = products[i];
        const phase = (time * loopSpeed + i / products.length) % 1;
        const x = entryX + phase * travelLen;

        // Smooth scale ease strictly within 0.15m of entry/exit ends
        const enterEase = smoothstep(0, 0.15, x - entryX);
        const exitEase = smoothstep(0, 0.15, exitX - x);
        const s = Math.max(0.001, Math.min(enterEase, exitEase));

        // Glide smoothly toward bagging lane center on tray
        const trayBlend = smoothstep(0.92, 1.18, x);
        const z = THREE.MathUtils.lerp(item.beltZ, item.slotZ * 0.55, trayBlend);
        const y = surfaceYAtX(x);

        const scanDist = Math.abs(x - SCANNER_X);
        if (scanDist < 0.22 && s > 0.5) {
          nearScanner = Math.max(nearScanner, 1 - scanDist / 0.22);
        }

        item.mesh.position.set(x, y, z);
        item.mesh.scale.setScalar(s);
        item.mesh.rotation.y = item.rotY + Math.sin(phase * Math.PI * 2) * 0.06;
      }
    } else {
      // Storyboard mode: deterministic single-file flow into non-overlapping 2×3 bagging slots
      if (localConveyorTex) {
        localConveyorTex.offset.x = -(p * 1.55);
      }

      dividerBar.position.x = -1.48;

      const startPositions = [-0.22, -0.60, -0.98, -1.36, -1.72]; // single-file spacing >= 0.36m
      for (let rank = 0; rank < orderedIndices.length; rank++) {
        const item = products[orderedIndices[rank]];
        const startX = startPositions[rank];
        const tStart = rank * 0.10;
        const tEnd = Math.min(1.0, 0.46 + rank * 0.13);
        const localP = smoothstep(tStart, tEnd, p);
        const x = THREE.MathUtils.lerp(startX, item.slotX, localP);

        // Stay single-file along belt/scanner; fan out into 2×3 slots ONLY past scanner (x > 0.90)
        const trayBlend = smoothstep(0.88, 1.14, x);
        const z = THREE.MathUtils.lerp(item.beltZ, item.slotZ, trayBlend);
        const y = surfaceYAtX(x);

        const scanDist = Math.abs(x - SCANNER_X);
        if (scanDist < 0.24) {
          nearScanner = Math.max(nearScanner, 1 - scanDist / 0.24);
        }

        item.mesh.position.set(x, y, z);
        item.mesh.scale.setScalar(1.0);
        item.mesh.rotation.y = item.rotY + Math.sin(localP * Math.PI) * 0.06;
      }
    }

    // Crisp synchronized Electric Blue pulse across flatbed crosshair, side gate LED, & customer display
    const ambient = 0.14 + 0.08 * (0.5 + 0.5 * Math.sin(time * 2.4));
    const pulse = Math.min(1.0, ambient + nearScanner * 0.82);
    scanBeamMat.opacity = 0.22 + pulse * 0.78;
    displayPulseMat.opacity = 0.24 + pulse * 0.76;
  }

  setProgress(standaloneLoop ? 0 : 0.28, 0);

  return {
    group,
    setProgress,
    update(progress, time) {
      setProgress(progress ?? lastProgress, time ?? 0);
    },
    dispose() {
      geos.dispose();
      scanBeamMat.dispose();
      displayPulseMat.dispose();
      paperMat.dispose();
      if (ownsConveyorMat) {
        localConveyorMat.dispose();
      }
      if (localConveyorTex && ownsConveyorMat) {
        localConveyorTex.dispose();
      }
    },
  };
}
