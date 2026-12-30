/**
 * Vemaro 2027 — Procedural Checkout Station (Kassenkräfte)
 * Rounded industrial retail checkout lane with animated conveyor belt,
 * recessed barcode scanner + Electric Blue scan pulse, bagging scale tray,
 * articulated payment terminal, cashier monitor on aluminium arm, compact
 * receipt printer with curled paper stub, chrome divider bar, and 5 distinct
 * unbranded retail products gliding along the belt.
 *
 * Footprint (local): X ∈ [-2.1, +2.1], Z ∈ [-0.82, +0.82], resting on y = 0.
 */

import * as THREE from 'three';
import { createGeometryCache, setShadowFlags } from '../geometry-utils.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Creates a rounded retail checkout station.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>['materials']} materials
 * @param {{ conveyorTexture?: THREE.Texture | null }} [options]
 */
export function createCheckoutStation(materials, options = {}) {
  const group = new THREE.Group();
  group.name = 'CheckoutStation';
  const geos = createGeometryCache();

  // Clone conveyor texture locally so belt scroll stays independent when used standalone
  let localConveyorMat = materials.conveyorBelt;
  let ownsConveyorMat = false;
  let localConveyorTex = options.conveyorTexture || null;

  if (materials.conveyorBelt.map) {
    localConveyorTex = materials.conveyorBelt.map.clone();
    localConveyorTex.colorSpace = THREE.SRGBColorSpace;
    localConveyorTex.wrapS = THREE.RepeatWrapping;
    localConveyorTex.wrapT = THREE.ClampToEdgeWrapping;
    localConveyorTex.needsUpdate = true;
    localConveyorMat = materials.conveyorBelt.clone();
    localConveyorMat.map = localConveyorTex;
    ownsConveyorMat = true;
  }

  // Own subtle glowing scan bar material so pulse opacity doesn't affect other stations
  const scanBeamMat = materials.scanGlow.clone();
  scanBeamMat.opacity = 0.35;

  const scanPlaneMat = new THREE.MeshBasicMaterial({
    color: 0x245bff,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // ── Base plinth & recessed toe-kick ─────────────────────────────
  const kickplate = new THREE.Mesh(geos.roundedBox(3.96, 0.11, 1.06, 0.03, 2), materials.slateDark);
  kickplate.position.set(0, 0.055, 0);
  group.add(kickplate);

  // Main curved/beveled counter cabinet
  const cabinet = new THREE.Mesh(geos.roundedBox(4.06, 0.72, 1.18, 0.09, 4), materials.porcelain);
  cabinet.position.set(0, 0.46, 0);
  group.add(cabinet);

  // Subtle Electric Blue architectural recessed stripe wrapping customer-facing front
  const frontAccent = new THREE.Mesh(geos.roundedBox(3.62, 0.045, 0.03, 0.014, 2), materials.electricBlue);
  frontAccent.position.set(-0.08, 0.68, 0.595);
  group.add(frontAccent);

  // Side accent trim strips on rounded ends
  const endAccentL = new THREE.Mesh(geos.roundedBox(0.03, 0.045, 0.74, 0.012, 2), materials.electricBlue);
  endAccentL.position.set(-2.03, 0.68, 0);
  group.add(endAccentL);

  // Top brushed aluminium counter deck surrounding belt & scanner
  const deckPlate = new THREE.Mesh(geos.roundedBox(4.14, 0.075, 1.24, 0.032, 3), materials.archWhite);
  deckPlate.position.set(0, 0.855, 0);
  group.add(deckPlate);

  // Brushed aluminium edge bumper trim
  const trimFront = new THREE.Mesh(geos.roundedBox(4.16, 0.028, 0.024, 0.01, 2), materials.aluminium);
  trimFront.position.set(0, 0.858, 0.625);
  group.add(trimFront);

  // ── Dark matte conveyor belt ────────────────────────────────────
  const beltHousing = new THREE.Mesh(geos.roundedBox(2.26, 0.045, 0.72, 0.02, 2), materials.slateDark);
  beltHousing.position.set(-0.84, 0.905, 0.04);
  group.add(beltHousing);

  const beltSurfaceGeo = new THREE.PlaneGeometry(2.14, 0.62);
  const beltSurface = new THREE.Mesh(beltSurfaceGeo, localConveyorMat);
  beltSurface.rotation.x = -Math.PI / 2;
  beltSurface.position.set(-0.84, 0.931, 0.04);
  beltSurface.receiveShadow = true;
  group.add(beltSurface);

  // Side guide rails flanking the conveyor
  const railGeo = geos.roundedBox(2.2, 0.055, 0.04, 0.016, 2);
  const railFront = new THREE.Mesh(railGeo, materials.aluminium);
  railFront.position.set(-0.84, 0.935, 0.375);
  const railBack = new THREE.Mesh(railGeo, materials.aluminium);
  railBack.position.set(-0.84, 0.935, -0.295);
  group.add(railFront, railBack);

  // End conveyor rollers
  const rollerGeo = geos.cylinder(0.026, 0.026, 0.66, 16);
  const rollerL = new THREE.Mesh(rollerGeo, materials.chrome);
  rollerL.rotation.x = Math.PI / 2;
  rollerL.position.set(-1.93, 0.918, 0.04);
  const rollerR = new THREE.Mesh(rollerGeo, materials.chrome);
  rollerR.rotation.x = Math.PI / 2;
  rollerR.position.set(0.25, 0.918, 0.04);
  group.add(rollerL, rollerR);

  // ── Recessed barcode scanner & glowing Electric Blue scan line ──
  const scannerFrame = new THREE.Mesh(geos.roundedBox(0.62, 0.04, 0.56, 0.02, 2), materials.aluminiumDark);
  scannerFrame.position.set(0.64, 0.905, 0.04);
  group.add(scannerFrame);

  const scannerGlass = new THREE.Mesh(geos.roundedBox(0.5, 0.018, 0.44, 0.008, 2), materials.glassScanner);
  scannerGlass.position.set(0.64, 0.923, 0.04);
  group.add(scannerGlass);

  // Vertical side optical scanner arch (sleek minimalist gate)
  const scannerTower = new THREE.Mesh(geos.roundedBox(0.32, 0.24, 0.075, 0.025, 3), materials.slateDark);
  scannerTower.position.set(0.64, 1.02, -0.24);
  group.add(scannerTower);

  const towerWindow = new THREE.Mesh(geos.roundedBox(0.22, 0.14, 0.015, 0.006, 2), materials.glassScanner);
  towerWindow.position.set(0.64, 1.03, -0.198);
  group.add(towerWindow);

  // Animated blue scan line strip across recessed glass
  const scanLine = new THREE.Mesh(geos.roundedBox(0.018, 0.01, 0.36, 0.004, 2), scanBeamMat);
  scanLine.position.set(0.64, 0.938, 0.04);
  group.add(scanLine);

  // Subtle vertical scan curtain plane rising briefly from scanner
  const scanCurtainGeo = new THREE.PlaneGeometry(0.42, 0.24);
  const scanCurtain = new THREE.Mesh(scanCurtainGeo, scanPlaneMat);
  scanCurtain.position.set(0.64, 1.04, 0.04);
  group.add(scanCurtain);

  // ── Brushed metallic bagging scale tray (+X end) ───────────────
  const baggingWell = new THREE.Mesh(geos.roundedBox(0.92, 0.04, 0.86, 0.025, 2), materials.aluminium);
  baggingWell.position.set(1.52, 0.905, 0.0);
  group.add(baggingWell);

  // Slightly recessed bagging plate with fine metallic ridge dividers
  const bagInsert = new THREE.Mesh(geos.roundedBox(0.8, 0.016, 0.72, 0.012, 2), materials.chrome);
  bagInsert.position.set(1.52, 0.924, 0.0);
  group.add(bagInsert);

  const bagLip = new THREE.Mesh(geos.roundedBox(0.055, 0.08, 0.84, 0.02, 2), materials.porcelain);
  bagLip.position.set(1.98, 0.93, 0.0);
  group.add(bagLip);

  // ── Cashier monitor on articulated satin aluminium arm ──────────
  const monitorBase = new THREE.Mesh(geos.cylinder(0.09, 0.11, 0.045, 20), materials.aluminiumDark);
  monitorBase.position.set(0.82, 0.915, -0.44);
  group.add(monitorBase);

  const monitorPost = new THREE.Mesh(geos.cylinder(0.028, 0.032, 0.46, 16), materials.aluminium);
  monitorPost.position.set(0.82, 1.15, -0.44);
  group.add(monitorPost);

  const monitorPivot = new THREE.Group();
  monitorPivot.position.set(0.82, 1.38, -0.42);
  monitorPivot.rotation.y = -0.34;
  monitorPivot.rotation.x = -0.18;

  const monitorBody = new THREE.Mesh(geos.roundedBox(0.56, 0.36, 0.042, 0.022, 3), materials.slateDark);
  monitorPivot.add(monitorBody);

  const monitorScreen = new THREE.Mesh(geos.roundedBox(0.5, 0.3, 0.012, 0.01, 2), materials.screenDark);
  monitorScreen.position.set(0, 0, 0.02);
  monitorPivot.add(monitorScreen);

  // Subtle Electric Blue UI bar on screen
  const uiBar = new THREE.Mesh(geos.roundedBox(0.36, 0.035, 0.006, 0.003, 1), materials.electricBlue);
  uiBar.position.set(-0.04, 0.09, 0.028);
  monitorPivot.add(uiBar);
  const uiRow1 = new THREE.Mesh(geos.roundedBox(0.28, 0.02, 0.006, 0.003, 1), materials.softBlue);
  uiRow1.position.set(-0.08, 0.02, 0.028);
  monitorPivot.add(uiRow1);
  const uiRow2 = new THREE.Mesh(geos.roundedBox(0.2, 0.02, 0.006, 0.003, 1), materials.softBlue);
  uiRow2.position.set(-0.12, -0.03, 0.028);
  monitorPivot.add(uiRow2);

  // Thin status LED dot under screen bezel
  const ledDot = new THREE.Mesh(geos.cylinder(0.008, 0.008, 0.008, 10), materials.electricBlue);
  ledDot.rotation.x = Math.PI / 2;
  ledDot.position.set(0.21, -0.155, 0.022);
  monitorPivot.add(ledDot);
  group.add(monitorPivot);

  // ── Articulated payment terminal stand (customer side) ──────────
  const termBase = new THREE.Mesh(geos.cylinder(0.052, 0.068, 0.03, 16), materials.aluminiumDark);
  termBase.position.set(0.76, 0.905, 0.48);
  group.add(termBase);

  const termNeck = new THREE.Mesh(geos.cylinder(0.018, 0.022, 0.24, 14), materials.aluminium);
  termNeck.position.set(0.76, 1.03, 0.48);
  group.add(termNeck);

  const termHead = new THREE.Group();
  termHead.position.set(0.76, 1.155, 0.50);
  termHead.rotation.x = -0.52;
  termHead.rotation.y = 0.22;

  const termBody = new THREE.Mesh(geos.roundedBox(0.18, 0.26, 0.052, 0.024, 3), materials.slateDark);
  termHead.add(termBody);

  const termScreen = new THREE.Mesh(geos.roundedBox(0.138, 0.095, 0.01, 0.006, 2), materials.screenDark);
  termScreen.position.set(0, 0.058, 0.026);
  termHead.add(termScreen);

  const termTapStrip = new THREE.Mesh(geos.roundedBox(0.12, 0.016, 0.008, 0.004, 1), materials.electricBlue);
  termTapStrip.position.set(0, 0.116, 0.026);
  termHead.add(termTapStrip);

  // Tactile rounded keypad buttons (3×4 grid)
  const keyGeo = geos.roundedBox(0.028, 0.018, 0.012, 0.004, 1);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const mat =
        row === 3 && col === 2
          ? materials.electricBlue
          : row === 3 && col === 0
            ? materials.slateLight
            : materials.porcelain;
      const key = new THREE.Mesh(keyGeo, mat);
      key.position.set((col - 1) * 0.04, -0.022 - row * 0.028, 0.027);
      termHead.add(key);
    }
  }
  group.add(termHead);

  // ── Compact receipt printer with curled paper stub ──────────────
  const printerGroup = new THREE.Group();
  printerGroup.position.set(0.32, 0.96, -0.44);

  const printerBody = new THREE.Mesh(geos.roundedBox(0.22, 0.145, 0.24, 0.028, 3), materials.porcelain);
  printerGroup.add(printerBody);

  const printerTop = new THREE.Mesh(geos.roundedBox(0.19, 0.025, 0.19, 0.01, 2), materials.slateDark);
  printerTop.position.set(0, 0.068, 0.01);
  printerGroup.add(printerTop);

  // Slot & curled paper receipt stub
  const paperGeo = new THREE.PlaneGeometry(0.105, 0.12, 1, 8);
  const posAttr = paperGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const t = (py + 0.06) / 0.12;
    posAttr.setZ(i, Math.pow(t, 1.8) * 0.055);
  }
  paperGeo.computeVertexNormals();
  const paperStub = new THREE.Mesh(paperGeo, materials.paperWhite);
  paperStub.position.set(0, 0.125, -0.01);
  paperStub.rotation.x = -0.22;
  printerGroup.add(paperStub);
  group.add(printerGroup);

  // ── Minimal cashier lane number pylon ───────────────────────────
  const pylonBase = new THREE.Mesh(geos.cylinder(0.045, 0.058, 0.04, 16), materials.aluminiumDark);
  pylonBase.position.set(1.88, 0.91, -0.44);
  const pylonStem = new THREE.Mesh(geos.cylinder(0.022, 0.024, 0.92, 16), materials.aluminium);
  pylonStem.position.set(1.88, 1.38, -0.44);
  const pylonHead = new THREE.Mesh(geos.roundedBox(0.14, 0.22, 0.14, 0.032, 3), materials.electricBlue);
  pylonHead.position.set(1.88, 1.9, -0.44);
  const pylonGlowRing = new THREE.Mesh(geos.roundedBox(0.15, 0.032, 0.15, 0.012, 2), materials.archWhite);
  pylonGlowRing.position.set(1.88, 1.83, -0.44);
  group.add(pylonBase, pylonStem, pylonHead, pylonGlowRing);

  // ── Chrome customer divider bar ─────────────────────────────────
  const dividerBar = new THREE.Mesh(geos.roundedBox(0.05, 0.038, 0.44, 0.016, 2), materials.chrome);
  dividerBar.position.set(-1.35, 0.952, 0.04);
  dividerBar.rotation.y = 0.06;
  const dividerTip = new THREE.Mesh(geos.roundedBox(0.054, 0.042, 0.05, 0.016, 2), materials.electricBlue);
  dividerTip.position.set(0, 0, 0.195);
  dividerBar.add(dividerTip);
  group.add(dividerBar);

  // ── Customer guide bollards (front subtle architecture) ─────────
  const bollardGeo = geos.cylinder(0.036, 0.04, 0.72, 14);
  const bollardBaseGeo = geos.cylinder(0.095, 0.105, 0.025, 18);
  for (const bx of [-1.85, 0.05]) {
    const bBase = new THREE.Mesh(bollardBaseGeo, materials.aluminiumDark);
    bBase.position.set(bx, 0.0125, 0.92);
    const bPost = new THREE.Mesh(bollardGeo, materials.aluminium);
    bPost.position.set(bx, 0.37, 0.92);
    const bCap = new THREE.Mesh(geos.cylinder(0.038, 0.038, 0.04, 14), materials.electricBlue);
    bCap.position.set(bx, 0.74, 0.92);
    group.add(bBase, bPost, bCap);
  }
  const railSpan = new THREE.Mesh(geos.cylinder(0.014, 0.014, 1.9, 12), materials.chrome);
  railSpan.rotation.z = Math.PI / 2;
  railSpan.position.set(-0.9, 0.64, 0.92);
  group.add(railSpan);

  // ── 5 Distinct Unbranded Retail Products on Conveyor ────────────
  const products = [];

  // 1. Tall porcelain bottle with Electric Blue cap
  const p1 = new THREE.Group();
  const p1Body = new THREE.Mesh(geos.cylinder(0.068, 0.072, 0.24, 18), materials.prodWhite);
  p1Body.position.y = 0.12;
  const p1Label = new THREE.Mesh(geos.cylinder(0.071, 0.071, 0.09, 18), materials.prodBlue);
  p1Label.position.y = 0.11;
  const p1Neck = new THREE.Mesh(geos.cylinder(0.026, 0.05, 0.055, 16), materials.prodWhite);
  p1Neck.position.y = 0.265;
  const p1Cap = new THREE.Mesh(geos.cylinder(0.029, 0.029, 0.038, 16), materials.deepBlue);
  p1Cap.position.y = 0.31;
  p1.add(p1Body, p1Label, p1Neck, p1Cap);
  group.add(p1);
  products.push({ mesh: p1, startX: -1.68, endX: 1.24, z: -0.08, rotY: 0.2 });

  // 2. Beveled tall carton (milk / beverage pack)
  const p2 = new THREE.Group();
  const p2Body = new THREE.Mesh(geos.roundedBox(0.14, 0.29, 0.14, 0.016, 2), materials.prodSlate);
  p2Body.position.y = 0.145;
  const p2Band = new THREE.Mesh(geos.roundedBox(0.145, 0.07, 0.145, 0.012, 2), materials.prodWhite);
  p2Band.position.y = 0.17;
  const p2Cap = new THREE.Mesh(geos.cylinder(0.022, 0.022, 0.028, 14), materials.electricBlue);
  p2Cap.position.set(0.025, 0.302, 0.025);
  p2.add(p2Body, p2Band, p2Cap);
  group.add(p2);
  products.push({ mesh: p2, startX: -1.16, endX: 1.54, z: 0.14, rotY: -0.18 });

  // 3. Rounded minimalist jar with charcoal lid
  const p3 = new THREE.Group();
  const p3Body = new THREE.Mesh(geos.cylinder(0.078, 0.072, 0.16, 18), materials.prodSand);
  p3Body.position.y = 0.08;
  const p3Band = new THREE.Mesh(geos.cylinder(0.079, 0.078, 0.06, 18), materials.prodWhite);
  p3Band.position.y = 0.075;
  const p3Lid = new THREE.Mesh(geos.cylinder(0.076, 0.076, 0.036, 18), materials.slateDark);
  p3Lid.position.y = 0.176;
  p3.add(p3Body, p3Band, p3Lid);
  group.add(p3);
  products.push({ mesh: p3, startX: -0.68, endX: 1.72, z: -0.05, rotY: 0.1 });

  // 4. Wide dry-goods beveled box
  const p4 = new THREE.Group();
  const p4Body = new THREE.Mesh(geos.roundedBox(0.24, 0.18, 0.14, 0.018, 2), materials.prodSage);
  p4Body.position.y = 0.09;
  const p4Accent = new THREE.Mesh(geos.roundedBox(0.244, 0.04, 0.144, 0.008, 2), materials.prodCharcoal);
  p4Accent.position.y = 0.135;
  p4.add(p4Body, p4Accent);
  group.add(p4);
  products.push({ mesh: p4, startX: -0.22, endX: 1.38, z: 0.17, rotY: 0.24 });

  // 5. Slender matte navy bottle
  const p5 = new THREE.Group();
  const p5Body = new THREE.Mesh(geos.capsule(0.056, 0.14, 6, 16), materials.prodNavy);
  p5Body.position.y = 0.125;
  const p5Cap = new THREE.Mesh(geos.cylinder(0.025, 0.028, 0.045, 14), materials.aluminium);
  p5Cap.position.y = 0.258;
  p5.add(p5Body, p5Cap);
  group.add(p5);
  products.push({ mesh: p5, startX: -1.94, endX: 1.62, z: 0.15, rotY: -0.1 });

  setShadowFlags(group, true, true);
  scanLine.castShadow = false;
  scanLine.receiveShadow = false;
  scanCurtain.castShadow = false;
  scanCurtain.receiveShadow = false;
  beltSurface.castShadow = false;

  // Track local paper geometry for clean disposal
  geos.register('checkout_belt_surface', beltSurfaceGeo);
  geos.register('checkout_scan_curtain', scanCurtainGeo);
  geos.register('checkout_paper_stub', paperGeo);

  let lastProgress = -1;

  function setProgress(progress = 0, time = 0) {
    const p = Math.max(0, Math.min(1, progress));
    lastProgress = p;

    // Conveyor belt UV scroll
    if (localConveyorTex) {
      localConveyorTex.offset.x = -(p * 1.45);
    }

    // Move divider bar smoothly along customer queue
    dividerBar.position.x = THREE.MathUtils.lerp(-1.42, -0.52, smoothstep(0.05, 0.85, p));

    // Slide each product along conveyor, across scanner glass, onto bagging tray
    let nearScanner = 0;
    for (let i = 0; i < products.length; i++) {
      const item = products[i];
      // Stagger progression slightly so they travel in a believable retail flow
      const localStart = i * 0.04;
      const localP = smoothstep(localStart, 0.88 + i * 0.025, p);
      const x = THREE.MathUtils.lerp(item.startX, item.endX, localP);
      // Slight gentle lift over scanner bezel edge & settle into bagging zone
      const scanDist = Math.abs(x - 0.64);
      if (scanDist < 0.34) {
        nearScanner = Math.max(nearScanner, 1 - scanDist / 0.34);
      }
      item.mesh.position.set(x, 0.931, item.z);
      item.mesh.rotation.y = item.rotY + Math.sin(localP * Math.PI) * 0.08;
    }

    // Calm Electric Blue barcode scan line pulse
    const sweep = Math.sin(time * 2.8 + p * 10.0) * 0.17;
    scanLine.position.x = 0.64 + sweep;
    const pulse = 0.25 + 0.5 * nearScanner + 0.18 * (0.5 + 0.5 * Math.sin(time * 3.4));
    scanBeamMat.opacity = Math.min(0.95, pulse);
    scanPlaneMat.opacity = 0.06 + nearScanner * 0.22 + 0.04 * (0.5 + 0.5 * Math.sin(time * 3.4));
    scanCurtain.scale.y = 0.72 + nearScanner * 0.42;
    scanCurtain.position.y = 0.93 + scanCurtain.scale.y * 0.12;
  }

  // Initialize default resting pose
  setProgress(0.28, 0);

  return {
    group,
    setProgress,
    update(progress, time) {
      setProgress(progress ?? lastProgress, time ?? 0);
    },
    dispose() {
      geos.dispose();
      scanBeamMat.dispose();
      scanPlaneMat.dispose();
      if (ownsConveyorMat) {
        localConveyorMat.dispose();
      }
      if (localConveyorTex && ownsConveyorMat) {
        localConveyorTex.dispose();
      }
    },
  };
}
