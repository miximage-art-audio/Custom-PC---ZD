import * as THREE from 'three';
import { BuildComponents, PartId, PostLedCode } from '../types/pc';
import {
  createCpuIhsTexture,
  createMotherboardPcbTexture,
  createPsuLabelTexture,
} from './textures';

export interface AnimatedFan {
  mesh: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speedMul: number;
}

export interface PartNode {
  id: PartId;
  group: THREE.Group;
  assembledPos: THREE.Vector3;
  explodedOffset: THREE.Vector3;
  detachedOffset: THREE.Vector3;
  currentDetached: number;
  clickableMeshes: THREE.Object3D[];
}

export interface BuiltPcRig {
  root: THREE.Group;
  parts: Record<PartId, PartNode>;
  fans: AnimatedFan[];
  rgbMaterials: THREE.MeshStandardMaterial[];
  chassisMaterials: {
    body: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    interior: THREE.MeshStandardMaterial;
    glassBezel: THREE.MeshStandardMaterial;
    glassPane: THREE.MeshPhysicalMaterial;
  };
  powerLedMat: THREE.MeshStandardMaterial;
  debugLeds: Record<'CPU' | 'DRAM' | 'VGA' | 'BOOT', THREE.MeshStandardMaterial>;
  disposables: Array<{ dispose: () => void }>;
  gpuDisplayPortAnchor: THREE.Vector3;
}

function tagClickable(obj: THREE.Object3D, partId: PartId, bucket: THREE.Object3D[]) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.partId = partId;
      bucket.push(child);
    }
  });
}

function createAxialFan(
  radius: number,
  thickness: number,
  hasRgb: boolean,
  accentColor: THREE.Color,
  rgbMaterials: THREE.MeshStandardMaterial[],
  disposables: Array<{ dispose: () => void }>,
  bladeAxis: 'x' | 'y' | 'z' = 'z'
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();

  // Outer fan frame
  const frameGeo = new THREE.CylinderGeometry(radius, radius, thickness, 20, 1, true);
  if (bladeAxis === 'z') frameGeo.rotateX(Math.PI / 2);
  if (bladeAxis === 'x') frameGeo.rotateZ(Math.PI / 2);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.62,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  group.add(frame);
  disposables.push(frameGeo, frameMat);

  // ARGB diffuser ring
  if (hasRgb) {
    const ringGeo = new THREE.TorusGeometry(radius * 0.94, radius * 0.065, 8, 28);
    if (bladeAxis === 'x') ringGeo.rotateY(Math.PI / 2);
    if (bladeAxis === 'y') ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: accentColor.clone(),
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.1,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);
    rgbMaterials.push(ringMat);
    disposables.push(ringGeo, ringMat);
  }

  // Spinning rotor hub + 7 curved/angled blades
  const rotor = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, thickness * 0.72, 16);
  if (bladeAxis === 'z') hubGeo.rotateX(Math.PI / 2);
  if (bladeAxis === 'x') hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x252b38,
    roughness: 0.35,
    metalness: 0.65,
  });
  rotor.add(new THREE.Mesh(hubGeo, hubMat));
  disposables.push(hubGeo, hubMat);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.62, radius * 0.18, thickness * 0.22);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: hasRgb ? 0xcbd5e1 : 0x1e2430,
    emissive: hasRgb ? accentColor.clone() : new THREE.Color(0x000000),
    emissiveIntensity: 0,
    roughness: 0.35,
    metalness: 0.2,
  });
  if (hasRgb) rgbMaterials.push(bladeMat);
  disposables.push(bladeGeo, bladeMat);

  const bladeCount = 7;
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const holder = new THREE.Group();
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    if (bladeAxis === 'z') {
      holder.rotation.z = angle;
      blade.position.x = radius * 0.52;
      blade.rotation.x = 0.42;
    } else if (bladeAxis === 'x') {
      holder.rotation.x = angle;
      blade.rotation.y = Math.PI / 2;
      blade.position.y = radius * 0.52;
      blade.rotation.z = 0.42;
    } else {
      holder.rotation.y = angle;
      blade.rotation.x = Math.PI / 2;
      blade.position.x = radius * 0.52;
      blade.rotation.z = 0.42;
    }
    holder.add(blade);
    rotor.add(holder);
  }

  group.add(rotor);
  return { group, rotor };
}

export function buildPcRig(
  components: BuildComponents,
  options: { isSoftwareGl: boolean; anisotropy: number; brushedBump: THREE.Texture }
): BuiltPcRig {
  const { isSoftwareGl, anisotropy, brushedBump } = options;
  const root = new THREE.Group();
  const fans: AnimatedFan[] = [];
  const rgbMaterials: THREE.MeshStandardMaterial[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const isAtxCase = components.pcCase.formFactor === 'ATX';
  const caseW = isAtxCase ? 0.94 : 0.84; // X axis (depth front-to-back)
  const caseH = isAtxCase ? 1.02 : 0.88; // Y axis
  const caseD = 0.46; // Z axis (width)
  const footH = 0.036;
  const baseY = footH;

  const vendorAccent = new THREE.Color(
    components.cpu.vendor === 'Intel' ? '#38bdf8' : '#f59e0b'
  );
  const gpuAccent = new THREE.Color(components.gpu.accentHex || '#10b981');

  // Shared calibrated PBR materials for the chassis
  const matteChassisMat = new THREE.MeshStandardMaterial({
    color: components.pcCase.showcaseGlass ? 0x161a23 : 0x131720,
    roughness: 0.58,
    metalness: 0.42,
    bumpMap: brushedBump,
    bumpScale: 0.002,
  });
  const anodizedTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2a3140,
    roughness: 0.28,
    metalness: 0.82,
    bumpMap: brushedBump,
    bumpScale: 0.003,
  });
  const darkInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0d1017,
    roughness: 0.72,
    metalness: 0.25,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc87533,
    roughness: 0.26,
    metalness: 0.9,
  });
  const aluminumFinMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2d0,
    roughness: 0.24,
    metalness: 0.88,
  });
  disposables.push(
    matteChassisMat,
    anodizedTrimMat,
    darkInteriorMat,
    copperMat,
    aluminumFinMat
  );

  // =========================================================================
  // 1. STATIC CASE CHASSIS (Grounded at y = 0)
  // =========================================================================
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // 4 Machined aluminum feet with rubber pads (bottom at y = 0)
  const footGeo = new THREE.CylinderGeometry(0.036, 0.042, footH, 16);
  disposables.push(footGeo);
  const footPositions = [
    [-caseW * 0.4, footH / 2, -caseD * 0.38],
    [caseW * 0.4, footH / 2, -caseD * 0.38],
    [-caseW * 0.4, footH / 2, caseD * 0.38],
    [caseW * 0.4, footH / 2, caseD * 0.38],
  ];
  for (const [fx, fy, fz] of footPositions) {
    const foot = new THREE.Mesh(footGeo, anodizedTrimMat);
    foot.position.set(fx, fy, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    chassisGroup.add(foot);
  }

  // Bottom deck, top roof, rear panel, right solid motherboard backplate
  const bottomGeo = new THREE.BoxGeometry(caseW, 0.026, caseD);
  const bottomMesh = new THREE.Mesh(bottomGeo, matteChassisMat);
  bottomMesh.position.set(0, baseY + 0.013, 0);
  bottomMesh.castShadow = true;
  bottomMesh.receiveShadow = true;
  chassisGroup.add(bottomMesh);

  const topGeo = new THREE.BoxGeometry(caseW + 0.01, 0.032, caseD + 0.01);
  const topMesh = new THREE.Mesh(topGeo, matteChassisMat);
  topMesh.position.set(0, baseY + caseH - 0.016, 0);
  topMesh.castShadow = true;
  chassisGroup.add(topMesh);

  // Top magnetic vent grille inset
  const ventGeo = new THREE.BoxGeometry(caseW * 0.72, 0.008, caseD * 0.66);
  const ventMesh = new THREE.Mesh(ventGeo, darkInteriorMat);
  ventMesh.position.set(0.03, baseY + caseH + 0.002, 0);
  chassisGroup.add(ventMesh);

  // Top Front I/O Power Button & Illuminated LED Ring
  const powerBtnGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16);
  const powerLedMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.4,
  });
  const powerBtn = new THREE.Mesh(powerBtnGeo, powerLedMat);
  powerBtn.position.set(caseW * 0.42, baseY + caseH + 0.004, caseD * 0.22);
  chassisGroup.add(powerBtn);

  // Back solid panel (-Z side)
  const backWallGeo = new THREE.BoxGeometry(caseW, caseH, 0.024);
  const backWall = new THREE.Mesh(backWallGeo, matteChassisMat);
  backWall.position.set(0, baseY + caseH / 2, -caseD / 2 + 0.012);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  chassisGroup.add(backWall);

  // Internal motherboard mounting tray
  const trayGeo = new THREE.BoxGeometry(caseW * 0.88, caseH * 0.9, 0.012);
  const tray = new THREE.Mesh(trayGeo, darkInteriorMat);
  tray.position.set(-0.02, baseY + caseH * 0.5, -caseD / 2 + 0.068);
  chassisGroup.add(tray);

  // Rear panel (-X side) with I/O & PCIe structure
  const rearWallGeo = new THREE.BoxGeometry(0.024, caseH, caseD);
  const rearWall = new THREE.Mesh(rearWallGeo, matteChassisMat);
  rearWall.position.set(-caseW / 2 + 0.012, baseY + caseH / 2, 0);
  rearWall.castShadow = true;
  chassisGroup.add(rearWall);

  // Front bezel frame (+X side) — perforated mesh or showcase panoramic glass
  const pillarGeo = new THREE.BoxGeometry(0.028, caseH, 0.028);
  const frontPillarL = new THREE.Mesh(pillarGeo, anodizedTrimMat);
  frontPillarL.position.set(caseW / 2 - 0.014, baseY + caseH / 2, caseD / 2 - 0.014);
  const frontPillarR = new THREE.Mesh(pillarGeo, anodizedTrimMat);
  frontPillarR.position.set(caseW / 2 - 0.014, baseY + caseH / 2, -caseD / 2 + 0.014);
  chassisGroup.add(frontPillarL, frontPillarR);

  // Front accent edge trim
  const frontAccentGeo = new THREE.BoxGeometry(0.008, caseH * 0.88, 0.01);
  const frontAccentMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: vendorAccent.clone(),
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.4,
  });
  rgbMaterials.push(frontAccentMat);
  const frontAccentStrip = new THREE.Mesh(frontAccentGeo, frontAccentMat);
  frontAccentStrip.position.set(caseW / 2 + 0.003, baseY + caseH / 2, caseD / 2 - 0.016);
  chassisGroup.add(frontAccentStrip);

  // Front intake louver slats (if not showcase panoramic glass)
  if (!components.pcCase.showcaseGlass) {
    const slatGeo = new THREE.BoxGeometry(0.014, 0.016, caseD - 0.06);
    disposables.push(slatGeo);
    const slats = 14;
    for (let i = 0; i < slats; i++) {
      const slat = new THREE.Mesh(slatGeo, anodizedTrimMat);
      slat.position.set(
        caseW / 2 - 0.004,
        baseY + 0.1 + (i / (slats - 1)) * (caseH - 0.2),
        0
      );
      slat.rotation.z = 0.28;
      chassisGroup.add(slat);
    }
  } else {
    // Showcase panoramic front glass
    const frontGlassGeo = new THREE.BoxGeometry(0.01, caseH - 0.05, caseD - 0.04);
    const frontGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.2 : 0.32,
      depthWrite: false,
    });
    const frontGlass = new THREE.Mesh(frontGlassGeo, frontGlassMat);
    frontGlass.position.set(caseW / 2 - 0.008, baseY + caseH / 2, 0);
    frontGlass.renderOrder = 4;
    chassisGroup.add(frontGlass);
    disposables.push(frontGlassGeo, frontGlassMat);
  }

  // Lower PSU Shroud with side viewing cutout for PSU wattage badge
  const shroudH = 0.21;
  const shroudTopGeo = new THREE.BoxGeometry(caseW - 0.05, 0.014, caseD - 0.04);
  const shroudTop = new THREE.Mesh(shroudTopGeo, matteChassisMat);
  shroudTop.position.set(0, baseY + shroudH, 0);
  chassisGroup.add(shroudTop);

  const shroudFrontGeo = new THREE.BoxGeometry(caseW * 0.42, shroudH - 0.02, 0.014);
  const shroudFront = new THREE.Mesh(shroudFrontGeo, matteChassisMat);
  shroudFront.position.set(caseW * 0.24, baseY + shroudH / 2, caseD / 2 - 0.03);
  chassisGroup.add(shroudFront);

  // 3 Front Intake Fans (inside +X wall)
  const frontFanCount = isAtxCase ? 3 : 2;
  const fanStartY = baseY + shroudH + 0.14;
  const fanSpan = caseH - shroudH - 0.28;
  for (let i = 0; i < frontFanCount; i++) {
    const fy = fanStartY + (i / (frontFanCount - 1)) * fanSpan;
    const { group: fGrp, rotor } = createAxialFan(
      0.105,
      0.036,
      true,
      vendorAccent,
      rgbMaterials,
      disposables,
      'x'
    );
    fGrp.position.set(caseW / 2 - 0.048, fy, 0.015);
    chassisGroup.add(fGrp);
    fans.push({ mesh: rotor, axis: 'x', speedMul: 1.0 + i * 0.07 });
  }

  // 1 Rear Exhaust Fan (inside -X wall)
  const { group: rearFanGrp, rotor: rearRotor } = createAxialFan(
    0.095,
    0.034,
    components.pcCase.showcaseGlass || components.cooler.hasRgb,
    gpuAccent,
    rgbMaterials,
    disposables,
    'x'
  );
  rearFanGrp.position.set(-caseW / 2 + 0.042, baseY + caseH - 0.19, 0.02);
  chassisGroup.add(rearFanGrp);
  fans.push({ mesh: rearRotor, axis: 'x', speedMul: 1.15 });

  disposables.push(
    bottomGeo,
    topGeo,
    ventGeo,
    powerBtnGeo,
    powerLedMat,
    backWallGeo,
    trayGeo,
    rearWallGeo,
    pillarGeo,
    frontAccentGeo,
    shroudTopGeo,
    shroudFrontGeo
  );

  // =========================================================================
  // 2. REMOVABLE / EXPLODABLE HARDWARE PARTS (8 PartId Groups)
  // =========================================================================
  const parts = {} as Record<PartId, PartNode>;

  const registerPart = (
    id: PartId,
    group: THREE.Group,
    assembledPos: THREE.Vector3,
    explodedOffset: THREE.Vector3,
    detachedOffset: THREE.Vector3
  ) => {
    group.position.copy(assembledPos);
    root.add(group);
    const clickables: THREE.Object3D[] = [];
    tagClickable(group, id, clickables);
    parts[id] = {
      id,
      group,
      assembledPos,
      explodedOffset,
      detachedOffset,
      currentDetached: 0,
      clickableMeshes: clickables,
    };
  };

  // --- PART A: TEMPERED GLASS SIDE PANEL ---
  const glassGroup = new THREE.Group();
  const glassPaneGeo = new THREE.BoxGeometry(caseW - 0.04, caseH - 0.04, 0.012);
  const glassPaneMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.06,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.84,
    thickness: 0.04,
    ior: 1.52,
    transparent: true,
    opacity: isSoftwareGl ? 0.18 : 0.94,
    depthWrite: false,
  });
  const glassPane = new THREE.Mesh(glassPaneGeo, glassPaneMat);
  glassPane.renderOrder = 6;
  glassGroup.add(glassPane);

  // Ceramic dark bezel strips around glass edge
  const bezelHGeo = new THREE.BoxGeometry(caseW - 0.036, 0.026, 0.015);
  const bezelVGeo = new THREE.BoxGeometry(0.026, caseH - 0.036, 0.015);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d13,
    roughness: 0.25,
    metalness: 0.35,
  });
  const bTop = new THREE.Mesh(bezelHGeo, bezelMat);
  bTop.position.y = (caseH - 0.04) / 2 - 0.012;
  const bBot = new THREE.Mesh(bezelHGeo, bezelMat);
  bBot.position.y = -(caseH - 0.04) / 2 + 0.012;
  const bLeft = new THREE.Mesh(bezelVGeo, bezelMat);
  bLeft.position.x = -(caseW - 0.04) / 2 + 0.012;
  const bRight = new THREE.Mesh(bezelVGeo, bezelMat);
  bRight.position.x = (caseW - 0.04) / 2 - 0.012;
  glassGroup.add(bTop, bBot, bLeft, bRight);

  // 4 Knurled thumbscrews
  const screwGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.018, 12);
  screwGeo.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const screw = new THREE.Mesh(screwGeo, anodizedTrimMat);
      screw.position.set(
        sx * ((caseW - 0.08) / 2),
        sy * ((caseH - 0.08) / 2),
        0.008
      );
      glassGroup.add(screw);
    }
  }
  disposables.push(glassPaneGeo, glassPaneMat, bezelHGeo, bezelVGeo, bezelMat, screwGeo);

  registerPart(
    'glass_panel',
    glassGroup,
    new THREE.Vector3(0, baseY + caseH / 2, caseD / 2 - 0.006),
    new THREE.Vector3(0.32, 0.08, 0.86),
    new THREE.Vector3(0.18, 0.04, 0.68)
  );

  // --- PART B: MOTHERBOARD ---
  const mbGroup = new THREE.Group();
  const isAtxMb = components.motherboard.formFactor === 'ATX';
  const mbW = isAtxMb ? 0.54 : 0.48;
  const mbH = isAtxMb ? 0.66 : 0.52;
  const mbCenterX = -caseW / 2 + 0.06 + mbW / 2;
  const mbCenterY = baseY + shroudH + 0.04 + mbH / 2;
  const mbZ = -caseD / 2 + 0.088;

  const pcbTex = createMotherboardPcbTexture(components.motherboard, anisotropy);
  const pcbGeo = new THREE.BoxGeometry(mbW, mbH, 0.014);
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pcbTex,
    roughness: 0.65,
    metalness: 0.2,
  });
  const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
  mbGroup.add(pcbMesh);

  // VRM Heatsinks (Top & Left) + Rear I/O Armor Shroud
  const vrmLeftGeo = new THREE.BoxGeometry(0.095, mbH * 0.36, 0.055);
  const vrmLeft = new THREE.Mesh(vrmLeftGeo, anodizedTrimMat);
  vrmLeft.position.set(-mbW / 2 + 0.055, mbH * 0.22, 0.032);
  mbGroup.add(vrmLeft);

  const vrmTopGeo = new THREE.BoxGeometry(mbW * 0.44, 0.068, 0.046);
  const vrmTop = new THREE.Mesh(vrmTopGeo, anodizedTrimMat);
  vrmTop.position.set(-0.02, mbH / 2 - 0.044, 0.028);
  mbGroup.add(vrmTop);

  // Chipset Heatsink with glowing accent line
  const chipGeo = new THREE.BoxGeometry(0.15, 0.12, 0.028);
  const chipMesh = new THREE.Mesh(chipGeo, anodizedTrimMat);
  chipMesh.position.set(mbW * 0.24, -mbH * 0.24, 0.02);
  mbGroup.add(chipMesh);

  const chipAccentGeo = new THREE.BoxGeometry(0.11, 0.012, 0.008);
  const chipAccentMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: new THREE.Color(components.motherboard.accentHex),
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.2,
  });
  rgbMaterials.push(chipAccentMat);
  const chipAccent = new THREE.Mesh(chipAccentGeo, chipAccentMat);
  chipAccent.position.set(mbW * 0.24, -mbH * 0.24, 0.035);
  mbGroup.add(chipAccent);

  // Steel-reinforced PCIe x16 Slot
  const pcieGeo = new THREE.BoxGeometry(0.24, 0.024, 0.022);
  const pcieMesh = new THREE.Mesh(pcieGeo, aluminumFinMat);
  pcieMesh.position.set(-0.07, -0.05, 0.018);
  mbGroup.add(pcieMesh);

  // 4 DIMM Slots
  const dimmSlotGeo = new THREE.BoxGeometry(0.012, 0.23, 0.018);
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(dimmSlotGeo, darkInteriorMat);
    slot.position.set(0.12 + i * 0.024, 0.14, 0.014);
    mbGroup.add(slot);
  }

  // 4 Real Motherboard POST Debug LEDs (CPU, DRAM, VGA, BOOT)
  const debugLeds = {} as Record<'CPU' | 'DRAM' | 'VGA' | 'BOOT', THREE.MeshStandardMaterial>;
  const ledGeo = new THREE.BoxGeometry(0.012, 0.012, 0.01);
  const ledKeys: Array<'CPU' | 'DRAM' | 'VGA' | 'BOOT'> = ['CPU', 'DRAM', 'VGA', 'BOOT'];
  ledKeys.forEach((key, idx) => {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color('#ef4444'),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const led = new THREE.Mesh(ledGeo, lMat);
    led.position.set(mbW / 2 - 0.025, mbH / 2 - 0.06 - idx * 0.022, 0.012);
    mbGroup.add(led);
    debugLeds[key] = lMat;
    disposables.push(lMat);
  });

  disposables.push(
    pcbTex,
    pcbGeo,
    pcbMat,
    vrmLeftGeo,
    vrmTopGeo,
    chipGeo,
    chipAccentGeo,
    chipAccentMat,
    pcieGeo,
    dimmSlotGeo,
    ledGeo
  );

  registerPart(
    'motherboard',
    mbGroup,
    new THREE.Vector3(mbCenterX, mbCenterY, mbZ),
    new THREE.Vector3(0.0, 0.03, 0.14),
    new THREE.Vector3(0.0, 0.04, 0.34)
  );

  // --- PART C: CPU (PROCESSOR) ---
  const cpuGroup = new THREE.Group();
  const cpuSubGeo = new THREE.BoxGeometry(0.088, 0.098, 0.008);
  const cpuSubMat = new THREE.MeshStandardMaterial({
    color: components.cpu.vendor === 'Intel' ? 0x0f5132 : 0x14532d,
    roughness: 0.45,
    metalness: 0.25,
  });
  cpuGroup.add(new THREE.Mesh(cpuSubGeo, cpuSubMat));

  const cpuIhsTex = createCpuIhsTexture(components.cpu, anisotropy);
  const ihsGeo = new THREE.BoxGeometry(0.072, 0.082, 0.012);
  const ihsMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cpuIhsTex,
    roughness: 0.24,
    metalness: 0.85,
  });
  const ihsMesh = new THREE.Mesh(ihsGeo, ihsMat);
  ihsMesh.position.z = 0.008;
  cpuGroup.add(ihsMesh);

  disposables.push(cpuSubGeo, cpuSubMat, cpuIhsTex, ihsGeo, ihsMat);

  const cpuWorldX = mbCenterX - 0.03;
  const cpuWorldY = mbCenterY + 0.14;
  registerPart(
    'cpu',
    cpuGroup,
    new THREE.Vector3(cpuWorldX, cpuWorldY, mbZ + 0.014),
    new THREE.Vector3(-0.08, 0.11, 0.32),
    new THREE.Vector3(-0.06, 0.08, 0.46)
  );

  // --- PART D: CPU COOLER (Stock / Air Single / Air Dual / AIO 240 / AIO 360) ---
  const coolerGroup = new THREE.Group();
  const cType = components.cooler.type;

  if (cType === 'stock') {
    const hsGeo = new THREE.CylinderGeometry(0.065, 0.068, 0.05, 20);
    hsGeo.rotateX(Math.PI / 2);
    const hs = new THREE.Mesh(hsGeo, aluminumFinMat);
    hs.position.z = 0.025;
    coolerGroup.add(hs);
    const { group: sf, rotor: sr } = createAxialFan(
      0.062,
      0.022,
      false,
      vendorAccent,
      rgbMaterials,
      disposables,
      'z'
    );
    sf.position.z = 0.06;
    coolerGroup.add(sf);
    fans.push({ mesh: sr, axis: 'z', speedMul: 1.5 });
    disposables.push(hsGeo);
  } else if (cType === 'air_single' || cType === 'air_dual') {
    const towers = cType === 'air_dual' ? 2 : 1;
    const baseGeo = new THREE.BoxGeometry(0.078, 0.078, 0.022);
    const base = new THREE.Mesh(baseGeo, copperMat);
    base.position.z = 0.012;
    coolerGroup.add(base);
    disposables.push(baseGeo);

    // Copper heatpipes
    const pipeGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.15, 8);
    pipeGeo.rotateX(Math.PI / 2);
    disposables.push(pipeGeo);
    const pipeOffsets = cType === 'air_dual' ? [-0.032, -0.016, 0, 0.016, 0.032] : [-0.022, 0, 0.022];
    for (const py of pipeOffsets) {
      const pipe = new THREE.Mesh(pipeGeo, copperMat);
      pipe.position.set(0, py, 0.085);
      coolerGroup.add(pipe);
    }

    // Fin stacks + fans
    const towerGeo = new THREE.BoxGeometry(0.062, 0.155, 0.135);
    const capGeo = new THREE.BoxGeometry(0.066, 0.159, 0.012);
    disposables.push(towerGeo, capGeo);

    for (let t = 0; t < towers; t++) {
      const tx = towers === 2 ? (t === 0 ? -0.048 : 0.048) : 0;
      const finBlock = new THREE.Mesh(towerGeo, aluminumFinMat);
      finBlock.position.set(tx, 0, 0.095);
      coolerGroup.add(finBlock);

      const cap = new THREE.Mesh(capGeo, anodizedTrimMat);
      cap.position.set(tx, 0, 0.165);
      coolerGroup.add(cap);

      const { group: tf, rotor: tr } = createAxialFan(
        0.07,
        0.026,
        components.cooler.hasRgb,
        vendorAccent,
        rgbMaterials,
        disposables,
        'x'
      );
      tf.position.set(tx + 0.045, 0, 0.095);
      coolerGroup.add(tf);
      fans.push({ mesh: tr, axis: 'x', speedMul: 1.35 + t * 0.1 });
    }
  } else {
    // AIO 240mm or AIO 360mm Liquid Cooler (Pump Block + LCD Ring + Dual Curved Tubes + Top Radiator + Fans)
    const pumpBodyGeo = new THREE.CylinderGeometry(0.056, 0.06, 0.062, 24);
    pumpBodyGeo.rotateX(Math.PI / 2);
    const pumpBody = new THREE.Mesh(pumpBodyGeo, anodizedTrimMat);
    pumpBody.position.z = 0.034;
    coolerGroup.add(pumpBody);

    const lcdFaceGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.008, 24);
    lcdFaceGeo.rotateX(Math.PI / 2);
    const lcdFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      emissive: vendorAccent.clone(),
      emissiveIntensity: 0,
      roughness: 0.12,
      metalness: 0.3,
    });
    rgbMaterials.push(lcdFaceMat);
    const lcdFace = new THREE.Mesh(lcdFaceGeo, lcdFaceMat);
    lcdFace.position.z = 0.066;
    coolerGroup.add(lcdFace);

    const ringGeo = new THREE.TorusGeometry(0.05, 0.005, 8, 28);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: vendorAccent.clone(),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    rgbMaterials.push(ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.068;
    coolerGroup.add(ring);

    // Top-mounted Radiator (positioned relative to CPU anchor so it sits cleanly beneath roof)
    const radFans = cType === 'aio_360' ? 3 : 2;
    const radLen = cType === 'aio_360' ? 0.64 : 0.44;
    const radY = baseY + caseH - 0.065 - cpuWorldY;
    const radX = 0.09;
    const radZ = 0.095;

    const radGeo = new THREE.BoxGeometry(radLen, 0.036, 0.18);
    const radMesh = new THREE.Mesh(radGeo, matteChassisMat);
    radMesh.position.set(radX, radY, radZ);
    coolerGroup.add(radMesh);

    for (let i = 0; i < radFans; i++) {
      const fx = radX - radLen / 2 + (radLen / radFans) * (i + 0.5);
      const { group: rf, rotor: rr } = createAxialFan(
        0.082,
        0.026,
        true,
        vendorAccent,
        rgbMaterials,
        disposables,
        'y'
      );
      rf.position.set(fx, radY - 0.032, radZ);
      coolerGroup.add(rf);
      fans.push({ mesh: rr, axis: 'y', speedMul: 1.2 + i * 0.08 });
    }

    // Twin braided liquid coolant tubes curving cleanly from pump to radiator
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f2b,
      roughness: 0.72,
      metalness: 0.15,
    });
    for (const offset of [-0.018, 0.018]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.045, offset, 0.045),
        new THREE.Vector3(0.15, offset + 0.06, 0.15),
        new THREE.Vector3(radX + radLen * 0.32, radY - 0.07, radZ + offset * 1.4),
        new THREE.Vector3(radX + radLen * 0.42, radY - 0.01, radZ + offset * 1.1),
      ]);
      const tGeo = new THREE.TubeGeometry(curve, 18, 0.0105, 8, false);
      coolerGroup.add(new THREE.Mesh(tGeo, tubeMat));
      disposables.push(tGeo);
    }

    disposables.push(pumpBodyGeo, lcdFaceGeo, lcdFaceMat, ringGeo, ringMat, radGeo, tubeMat);
  }

  registerPart(
    'cooler',
    coolerGroup,
    new THREE.Vector3(cpuWorldX, cpuWorldY, mbZ + 0.024),
    new THREE.Vector3(0.08, 0.38, 0.48),
    new THREE.Vector3(0.06, 0.28, 0.56)
  );

  // --- PART E: RAM (2 or 4 DDR4/DDR5 DIMMs) ---
  const ramGroup = new THREE.Group();
  const stickCount = components.ram.sticks;
  const stickIndices = stickCount === 4 ? [0, 1, 2, 3] : [1, 3];
  const stickBodyGeo = new THREE.BoxGeometry(0.011, 0.22, 0.062);
  const stickBarGeo = new THREE.BoxGeometry(0.012, 0.218, 0.014);
  const stickMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.34,
    metalness: 0.72,
  });
  const ramRgbMat = new THREE.MeshStandardMaterial({
    color: components.ram.hasRgb ? 0xe2e8f0 : 0x334155,
    emissive: components.ram.hasRgb ? vendorAccent.clone() : new THREE.Color(0x000000),
    emissiveIntensity: 0,
    roughness: 0.22,
    metalness: 0.1,
  });
  if (components.ram.hasRgb) rgbMaterials.push(ramRgbMat);

  for (const slotIdx of stickIndices) {
    const s = new THREE.Mesh(stickBodyGeo, stickMat);
    s.position.set(slotIdx * 0.024, 0, 0.032);
    ramGroup.add(s);

    const bar = new THREE.Mesh(stickBarGeo, ramRgbMat);
    bar.position.set(slotIdx * 0.024, 0, 0.066);
    ramGroup.add(bar);
  }
  disposables.push(stickBodyGeo, stickBarGeo, stickMat, ramRgbMat);

  registerPart(
    'ram',
    ramGroup,
    new THREE.Vector3(mbCenterX + 0.12, mbCenterY + 0.14, mbZ + 0.018),
    new THREE.Vector3(0.34, 0.2, 0.52),
    new THREE.Vector3(0.22, 0.12, 0.54)
  );

  // --- PART F: NVMe M.2 SSD ---
  const ssdGroup = new THREE.Group();
  const ssdPcbGeo = new THREE.BoxGeometry(0.13, 0.036, 0.008);
  const ssdPcbMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.3,
  });
  ssdGroup.add(new THREE.Mesh(ssdPcbGeo, ssdPcbMat));

  const ssdHsGeo = new THREE.BoxGeometry(0.122, 0.034, components.ssd.pcieGen === 5 ? 0.026 : 0.014);
  const ssdHsMat = new THREE.MeshStandardMaterial({
    color: components.ssd.pcieGen === 5 ? 0xd97706 : 0x475569,
    roughness: 0.28,
    metalness: 0.85,
  });
  const ssdHs = new THREE.Mesh(ssdHsGeo, ssdHsMat);
  ssdHs.position.z = components.ssd.pcieGen === 5 ? 0.015 : 0.01;
  ssdGroup.add(ssdHs);

  disposables.push(ssdPcbGeo, ssdPcbMat, ssdHsGeo, ssdHsMat);

  registerPart(
    'ssd',
    ssdGroup,
    new THREE.Vector3(mbCenterX - 0.05, mbCenterY + 0.015, mbZ + 0.016),
    new THREE.Vector3(-0.08, -0.02, 0.32),
    new THREE.Vector3(-0.05, -0.02, 0.44)
  );

  // --- PART G: GRAPHICS CARD (GPU) ---
  const gpuGroup = new THREE.Group();
  const gTier = components.gpu.visualTier;
  const gpuBaseX = mbCenterX - mbW / 2 + 0.02;
  const gpuBaseY = mbCenterY - 0.05;

  if (gTier !== 'onboard') {
    const buildSingleGpuCard = (
      len: number,
      thick: number,
      depth: number,
      fanCount: number,
      yOffset: number,
      isWaterforce: boolean,
      isWorkstationPro: boolean
    ) => {
      const card = new THREE.Group();
      card.position.y = yOffset;

      // Main shroud housing
      const shroudGeo = new THREE.BoxGeometry(len, thick, depth);
      const shroudMat = new THREE.MeshStandardMaterial({
        color: isWorkstationPro ? 0x162033 : isWaterforce ? 0x1a1f2b : 0x1c222e,
        roughness: 0.34,
        metalness: 0.72,
        bumpMap: brushedBump,
        bumpScale: 0.002,
      });
      const shroud = new THREE.Mesh(shroudGeo, shroudMat);
      shroud.position.set(len / 2, 0, depth / 2);
      shroud.castShadow = true;
      card.add(shroud);

      // Brushed metal top backplate
      const bpGeo = new THREE.BoxGeometry(len - 0.01, 0.008, depth - 0.008);
      const bp = new THREE.Mesh(bpGeo, anodizedTrimMat);
      bp.position.set(len / 2, thick / 2 + 0.004, depth / 2);
      card.add(bp);

      // Exposed aluminum cooling fin array along the side
      const finGeo = new THREE.BoxGeometry(len * 0.72, thick * 0.55, 0.012);
      const fin = new THREE.Mesh(finGeo, aluminumFinMat);
      fin.position.set(len * 0.52, -0.002, depth + 0.002);
      card.add(fin);

      // Glowing RGB / Brand edge bar facing the glass window
      const ledBarGeo = new THREE.BoxGeometry(len * 0.56, 0.012, 0.01);
      const ledBarMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: gpuAccent.clone(),
        emissiveIntensity: 0,
        roughness: 0.2,
      });
      rgbMaterials.push(ledBarMat);
      const ledBar = new THREE.Mesh(ledBarGeo, ledBarMat);
      ledBar.position.set(len * 0.44, thick * 0.28, depth + 0.004);
      card.add(ledBar);

      if (isWaterforce) {
        // Illuminated acrylic coolant channel window + chrome fittings
        const waterWinGeo = new THREE.BoxGeometry(len * 0.68, thick * 0.46, 0.012);
        const waterWinMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: new THREE.Color('#f59e0b'),
          emissiveIntensity: 0,
          roughness: 0.14,
          metalness: 0.3,
        });
        rgbMaterials.push(waterWinMat);
        const waterWin = new THREE.Mesh(waterWinGeo, waterWinMat);
        waterWin.position.set(len * 0.52, -0.006, depth + 0.006);
        card.add(waterWin);

        const fitGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.028, 12);
        fitGeo.rotateX(Math.PI / 2);
        const f1 = new THREE.Mesh(fitGeo, aluminumFinMat);
        f1.position.set(len * 0.88, 0.01, depth + 0.016);
        const f2 = new THREE.Mesh(fitGeo, aluminumFinMat);
        f2.position.set(len * 0.88, -0.018, depth + 0.016);
        card.add(f1, f2);
        disposables.push(waterWinGeo, waterWinMat, fitGeo);
      } else {
        // Underside spinning GPU fans
        const fRadius = Math.min(0.064, (len / Math.max(1, fanCount)) * 0.42);
        for (let i = 0; i < fanCount; i++) {
          const fx = (len / fanCount) * (i + 0.5);
          const { group: gf, rotor: gr } = createAxialFan(
            fRadius,
            0.014,
            false,
            gpuAccent,
            rgbMaterials,
            disposables,
            'y'
          );
          gf.position.set(fx, -thick / 2 - 0.003, depth / 2);
          card.add(gf);
          fans.push({ mesh: gr, axis: 'y', speedMul: 1.45 + i * 0.06 });
        }
      }

      // 12V-2x6 power connector header on RTX 5070+ GPUs
      if (components.gpu.requires12v2x6) {
        const plugGeo = new THREE.BoxGeometry(0.036, 0.024, 0.028);
        const plugMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          roughness: 0.4,
          metalness: 0.3,
        });
        const plug = new THREE.Mesh(plugGeo, plugMat);
        plug.position.set(len * 0.72, 0.004, depth + 0.012);
        card.add(plug);
        disposables.push(plugGeo, plugMat);
      }

      // Rear steel PCIe I/O bracket
      const ioGeo = new THREE.BoxGeometry(0.014, thick + 0.026, depth + 0.014);
      const io = new THREE.Mesh(ioGeo, aluminumFinMat);
      io.position.set(-0.007, 0.008, depth / 2);
      card.add(io);

      disposables.push(shroudGeo, shroudMat, bpGeo, finGeo, ledBarGeo, ledBarMat, ioGeo);
      return card;
    };

    if (gTier === 'dual_pro') {
      // Twin Intel Arc Pro B70 32GB x2 workstation GPUs!
      gpuGroup.add(buildSingleGpuCard(0.54, 0.068, 0.21, 1, 0.01, false, true));
      gpuGroup.add(buildSingleGpuCard(0.54, 0.068, 0.21, 1, -0.095, false, true));
    } else if (gTier === 'waterforce') {
      gpuGroup.add(buildSingleGpuCard(0.58, 0.072, 0.23, 0, 0, true, false));
    } else if (gTier === 'flagship') {
      gpuGroup.add(buildSingleGpuCard(0.61, 0.105, 0.245, 3, 0, false, false));
    } else if (gTier === 'triple_fan') {
      gpuGroup.add(buildSingleGpuCard(0.53, 0.088, 0.22, 3, 0, false, false));
    } else if (gTier === 'dual_fan') {
      gpuGroup.add(buildSingleGpuCard(0.44, 0.078, 0.20, 2, 0, false, false));
    } else {
      // compact
      gpuGroup.add(buildSingleGpuCard(0.34, 0.068, 0.18, 1, 0, false, false));
    }
  } else {
    // Onboard iGPU indicator cover over empty PCIe slot (small clickable badge)
    const capGeo = new THREE.BoxGeometry(0.22, 0.028, 0.032);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.4,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(0.14, 0, 0.02);
    gpuGroup.add(cap);
    disposables.push(capGeo, capMat);
  }

  registerPart(
    'gpu',
    gpuGroup,
    new THREE.Vector3(gpuBaseX, gpuBaseY, mbZ + 0.024),
    new THREE.Vector3(0.18, -0.08, 0.64),
    new THREE.Vector3(0.1, -0.05, 0.58)
  );

  // --- PART H: POWER SUPPLY UNIT (PSU) ---
  const psuGroup = new THREE.Group();
  const psuW = 0.34;
  const psuH = 0.165;
  const psuD = 0.31;

  const psuBodyGeo = new THREE.BoxGeometry(psuW, psuH, psuD);
  const psuBodyMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.52,
    metalness: 0.55,
  });
  psuGroup.add(new THREE.Mesh(psuBodyGeo, psuBodyMat));

  // Side wattage / ATX 3.1 CanvasTexture label facing the glass window (+Z)
  const psuLabelTex = createPsuLabelTexture(components.psu, anisotropy);
  const psuLabelGeo = new THREE.PlaneGeometry(psuW - 0.025, psuH - 0.025);
  const psuLabelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: psuLabelTex,
    roughness: 0.45,
    metalness: 0.2,
  });
  const psuLabel = new THREE.Mesh(psuLabelGeo, psuLabelMat);
  psuLabel.position.z = psuD / 2 + 0.002;
  psuGroup.add(psuLabel);

  // Modular power cable bundle arching cleanly into the back tray
  const cableMat = new THREE.MeshStandardMaterial({
    color: components.psu.atx31 ? 0x1e293b : 0x111827,
    roughness: 0.78,
    metalness: 0.1,
  });
  const cCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(psuW / 2, 0.01, 0.03),
    new THREE.Vector3(psuW / 2 + 0.07, 0.04, -0.04),
    new THREE.Vector3(psuW / 2 + 0.04, 0.12, -0.11),
  ]);
  const cGeo = new THREE.TubeGeometry(cCurve, 12, 0.016, 8, false);
  psuGroup.add(new THREE.Mesh(cGeo, cableMat));

  disposables.push(psuBodyGeo, psuBodyMat, psuLabelTex, psuLabelGeo, psuLabelMat, cableMat, cGeo);

  registerPart(
    'psu',
    psuGroup,
    new THREE.Vector3(-caseW / 2 + 0.04 + psuW / 2, baseY + 0.026 + psuH / 2, -0.02),
    new THREE.Vector3(-0.36, -0.02, 0.52),
    new THREE.Vector3(-0.26, 0.0, 0.48)
  );

  return {
    root,
    parts,
    fans,
    rgbMaterials,
    chassisMaterials: {
      body: matteChassisMat,
      trim: anodizedTrimMat,
      interior: darkInteriorMat,
      glassBezel: bezelMat,
      glassPane: glassPaneMat,
    },
    powerLedMat,
    debugLeds,
    disposables,
    gpuDisplayPortAnchor: new THREE.Vector3(-caseW / 2, gpuBaseY, 0.02),
  };
}

export function applyPostDebugLed(
  debugLeds: BuiltPcRig['debugLeds'],
  postErrorCode: PostLedCode,
  isErrorState: boolean
): void {
  const keys: Array<'CPU' | 'DRAM' | 'VGA' | 'BOOT'> = ['CPU', 'DRAM', 'VGA', 'BOOT'];
  for (const key of keys) {
    debugLeds[key].emissiveIntensity = 0;
  }
  if (!isErrorState) return;
  if (postErrorCode === 'CPU' || postErrorCode === 'COOLER') {
    debugLeds.CPU.emissiveIntensity = 3.2;
  } else if (postErrorCode === 'DRAM') {
    debugLeds.DRAM.emissiveIntensity = 3.2;
  } else if (postErrorCode === 'VGA') {
    debugLeds.VGA.emissiveIntensity = 3.2;
  } else {
    debugLeds.BOOT.emissiveIntensity = 3.2;
    debugLeds.CPU.emissiveIntensity = 1.8;
  }
}
