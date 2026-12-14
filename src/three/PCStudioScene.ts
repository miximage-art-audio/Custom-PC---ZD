import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BuildComponents,
  CameraPreset,
  CompatibilityReport,
  PartId,
  PowerState,
} from '../types/pc';
import { applyPostDebugLed, buildPcRig, BuiltPcRig } from './pcModelBuilder';
import { ThermalAirflowSystem } from './airflowSystem';
import {
  CASE_FINISHES,
  DEFAULT_APPEARANCE,
  resolveRgbHex,
  StudioAppearance,
} from '../engine/phase3';
import {
  createBrushedMetalBumpTexture,
  createContactShadowTexture,
  createDeskMatTexture,
  createMonitorScreenRenderer,
  MonitorScreenRenderer,
} from './textures';

export interface SceneCallbacks {
  onPartHover: (partId: PartId | null) => void;
  onPartClick: (partId: PartId) => void;
  onUserOrbit?: () => void;
}

export interface SceneSyncPayload {
  presetId: string;
  components: BuildComponents;
  report: CompatibilityReport;
  estimatedFps2k: number;
  estimatedFps4k: number;
  explodeTarget: number; // 0..1
  detachedParts: ReadonlySet<PartId>;
  selectedPart: PartId | null;
  powerState: PowerState;
  showAirflow: boolean;
  airflowSpeedFactor: number;
  thermalIntensity: number;
  guidedTargetPart: PartId | null;
  appearance: StudioAppearance;
  autoTurntable: boolean;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  desk: { pos: [0.06, 1.04, 2.74], target: [0.06, 0.52, 0.0] },
  inside: { pos: [0.76, 0.56, 1.62], target: [0.76, 0.54, 0.0] },
  monitor: { pos: [-0.62, 0.58, 1.48], target: [-0.62, 0.56, -0.16] },
  top: { pos: [0.06, 2.55, 1.35], target: [0.06, 0.42, 0.0] },
};

const _scratchPos = new THREE.Vector3();
const _scratchTarget = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PCStudioScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();

  private brushedBump: THREE.CanvasTexture;
  private monitorScreen: MonitorScreenRenderer;
  private monitorScreenMat!: THREE.MeshStandardMaterial;
  private monitorLedMat!: THREE.MeshStandardMaterial;
  private monitorBiasMat!: THREE.MeshStandardMaterial;
  private keyboardLedMat!: THREE.MeshStandardMaterial;

  private pcInteriorLight!: THREE.PointLight;
  private monitorGlowLight!: THREE.PointLight;
  private displayPortCable: THREE.Mesh | null = null;
  private pcRig: BuiltPcRig | null = null;
  private pcAnchor = new THREE.Group();
  private airflow = new ThermalAirflowSystem();
  private guidedPartBeacon!: THREE.Mesh;
  private guidedSlotBeacon!: THREE.Mesh;

  private currentPayload: SceneSyncPayload | null = null;
  private lastBuildSignature = '';

  // Smooth kinematics state
  private explodeCurrent = 0;
  private explodeTarget = 0;
  private fanSpeedCurrent = 0;
  private rgbIntensityCurrent = 0;
  private monitorGlowCurrent = 0;
  private bootProgress = 0;
  private elapsedRunning = 0;
  private lastScreenDrawAt = 0;

  // Camera transition state (cleared on user drag!)
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  // Hover & click tracking
  private hoveredPart: PartId | null = null;
  private pointerDownXY = { x: 0, y: 0 };
  private lastRaycastAt = 0;

  // Render pacing (on-demand when idle, afterDraw when software GL & animating)
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private lastFrameTime = performance.now();
  private staticDisposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1018);
    this.scene.fog = new THREE.FogExp2(0x0c1018, 0.085);

    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 40);
    this.camera.position.set(...CAMERA_PRESETS.desk.pos);

    // Mandatory studio environment map for brushed metals & glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.staticDisposables.push(envTex);
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.brushedBump = createBrushedMetalBumpTexture(maxAniso);
    this.monitorScreen = createMonitorScreenRenderer(maxAniso);
    this.staticDisposables.push(this.brushedBump, this.monitorScreen);

    this.setupLighting();
    this.buildStudioDeskAndMonitor(maxAniso);

    // PC Tower anchor on right side of desk, aligned straight with the desk
    this.pcAnchor.position.set(0.76, 0, -0.02);
    this.pcAnchor.rotation.y = 0;
    this.scene.add(this.pcAnchor);

    // Phase 2: 3D Thermal Airflow Simulation + Guided Assembly Target Beacons
    this.pcAnchor.add(this.airflow.group);

    const partBeaconGeo = new THREE.TorusGeometry(0.11, 0.0085, 10, 32);
    const partBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      depthWrite: false,
    });
    this.guidedPartBeacon = new THREE.Mesh(partBeaconGeo, partBeaconMat);
    this.guidedPartBeacon.visible = false;
    this.guidedPartBeacon.renderOrder = 9;
    this.pcAnchor.add(this.guidedPartBeacon);

    const slotBeaconGeo = new THREE.RingGeometry(0.055, 0.072, 28);
    const slotBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
      depthWrite: false,
    });
    this.guidedSlotBeacon = new THREE.Mesh(slotBeaconGeo, slotBeaconMat);
    this.guidedSlotBeacon.visible = false;
    this.guidedSlotBeacon.renderOrder = 9;
    this.pcAnchor.add(this.guidedSlotBeacon);

    this.staticDisposables.push(partBeaconGeo, partBeaconMat, slotBeaconGeo, slotBeaconMat);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.desk.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 5.4;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Cancel scripted camera transition & showcase turntable immediately so user controls never fight
      this.camGoalPos = null;
      this.camGoalTarget = null;
      if (this.controls.autoRotate) {
        this.controls.autoRotate = false;
        this.callbacks.onUserOrbit?.();
      }
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    this.bindEvents();
  }

  private setupLighting(): void {
    // Cool sky / dark warm studio ground Hemisphere fill
    const hemi = new THREE.HemisphereLight(0xbcd4f5, 0x1a1e28, 0.72);
    this.scene.add(hemi);

    // Warm studio key light (single shadow caster with tight frustum)
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
    keyLight.position.set(2.8, 4.2, 3.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 12;
    const d = 2.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool rim backlight to carve out aluminum bevels & tempered glass edges
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rimLight.position.set(-2.6, 2.4, -2.5);
    this.scene.add(rimLight);

    // Dynamic internal PC RGB PointLight (starts off at intensity 0)
    this.pcInteriorLight = new THREE.PointLight(0xf59e0b, 0, 2.4, 2);
    this.pcInteriorLight.position.set(0.76, 0.56, 0.12);
    this.scene.add(this.pcInteriorLight);

    // Dynamic Monitor screen bounce light onto keyboard/desk
    this.monitorGlowLight = new THREE.PointLight(0x38bdf8, 0, 2.6, 2);
    this.monitorGlowLight.position.set(-0.62, 0.58, 0.36);
    this.scene.add(this.monitorGlowLight);
  }

  private buildStudioDeskAndMonitor(maxAniso: number): void {
    // Cyclorama studio floor beneath desk
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.92,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.78;
    this.scene.add(floor);

    // Sleek architectural studio workbench tabletop (top flush at y = 0)
    const deskW = 3.2;
    const deskD = 1.44;
    const deskThick = 0.055;
    const deskGeo = new THREE.BoxGeometry(deskW, deskThick, deskD);
    const deskMat = new THREE.MeshStandardMaterial({
      color: 0x191d26,
      roughness: 0.62,
      metalness: 0.22,
      bumpMap: this.brushedBump,
      bumpScale: 0.0015,
    });
    const desk = new THREE.Mesh(deskGeo, deskMat);
    desk.position.set(0.05, -deskThick / 2, 0);
    desk.receiveShadow = true;
    this.scene.add(desk);

    // Brushed aluminum front desk edge trim
    const trimGeo = new THREE.BoxGeometry(deskW + 0.004, 0.012, 0.008);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x3b4457,
      roughness: 0.3,
      metalness: 0.85,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0.05, -0.01, deskD / 2 + 0.002);
    this.scene.add(trim);

    // Desk legs
    const legGeo = new THREE.BoxGeometry(0.06, 0.74, 0.06);
    for (const lx of [-1.4, 1.5]) {
      for (const lz of [-0.56, 0.56]) {
        const leg = new THREE.Mesh(legGeo, trimMat);
        leg.position.set(lx, -0.055 - 0.37, lz);
        this.scene.add(leg);
      }
    }

    // Studio Desk Mat (offset Y = 0.004 to prevent Z-fighting)
    const matTex = createDeskMatTexture(maxAniso);
    const matGeo = new THREE.BoxGeometry(1.75, 0.006, 0.86);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: matTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const deskMatMesh = new THREE.Mesh(matGeo, matMaterial);
    deskMatMesh.position.set(-0.55, 0.003, 0.06);
    deskMatMesh.receiveShadow = true;
    this.scene.add(deskMatMesh);

    // Soft radial contact shadow planes beneath PC & Monitor
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const pcShadowGeo = new THREE.PlaneGeometry(1.22, 0.82);
    const pcShadow = new THREE.Mesh(pcShadowGeo, shadowMat);
    pcShadow.rotation.x = -Math.PI / 2;
    pcShadow.rotation.z = 0;
    pcShadow.position.set(0.76, 0.008, -0.02);
    this.scene.add(pcShadow);

    const monShadowGeo = new THREE.PlaneGeometry(0.9, 0.55);
    const monShadow = new THREE.Mesh(monShadowGeo, shadowMat);
    monShadow.rotation.x = -Math.PI / 2;
    monShadow.position.set(-0.62, 0.009, -0.18);
    this.scene.add(monShadow);

    // =========================================================================
    // 3D ULTRAWIDE GAMING MONITOR (Left-Center, aligned straight)
    // =========================================================================
    const monGroup = new THREE.Group();
    monGroup.position.set(-0.62, 0, -0.18);
    monGroup.rotation.y = 0;
    this.scene.add(monGroup);

    const standMat = new THREE.MeshStandardMaterial({
      color: 0x202633,
      roughness: 0.34,
      metalness: 0.8,
    });
    // V-shaped die-cast stand feet
    const footArmGeo = new THREE.BoxGeometry(0.055, 0.018, 0.34);
    const footL = new THREE.Mesh(footArmGeo, standMat);
    footL.position.set(-0.14, 0.015, 0.04);
    footL.rotation.y = 0.55;
    const footR = new THREE.Mesh(footArmGeo, standMat);
    footR.position.set(0.14, 0.015, 0.04);
    footR.rotation.y = -0.55;
    const baseHubGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.024, 16);
    const baseHub = new THREE.Mesh(baseHubGeo, standMat);
    baseHub.position.set(0, 0.018, -0.06);
    monGroup.add(footL, footR, baseHub);

    // Stand column
    const colGeo = new THREE.BoxGeometry(0.072, 0.56, 0.042);
    const col = new THREE.Mesh(colGeo, standMat);
    col.position.set(0, 0.29, -0.075);
    col.rotation.x = 0.06;
    col.castShadow = true;
    monGroup.add(col);

    // Monitor display chassis + thin bezel
    const monW = 1.34;
    const monH = 0.76;
    const screenCenterY = 0.57;

    const bezelGeo = new THREE.BoxGeometry(monW + 0.036, monH + 0.044, 0.032);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x11151e,
      roughness: 0.44,
      metalness: 0.55,
    });
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.position.set(0, screenCenterY, 0.01);
    bezel.castShadow = true;
    monGroup.add(bezel);

    // Bottom chin accent trim & power LED
    const chinGeo = new THREE.BoxGeometry(monW + 0.036, 0.022, 0.036);
    const chin = new THREE.Mesh(chinGeo, standMat);
    chin.position.set(0, screenCenterY - monH / 2 - 0.014, 0.012);
    monGroup.add(chin);

    const monLedGeo = new THREE.BoxGeometry(0.032, 0.005, 0.006);
    this.monitorLedMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const monLed = new THREE.Mesh(monLedGeo, this.monitorLedMat);
    monLed.position.set(monW * 0.42, screenCenterY - monH / 2 - 0.014, 0.031);
    monGroup.add(monLed);

    // Rear ambient LED bias-light strip on monitor back
    const biasGeo = new THREE.BoxGeometry(monW * 0.65, 0.018, 0.012);
    this.monitorBiasMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const bias = new THREE.Mesh(biasGeo, this.monitorBiasMat);
    bias.position.set(0, screenCenterY + 0.08, -0.012);
    monGroup.add(bias);

    // Live CanvasTexture Monitor Display Plane
    const screenGeo = new THREE.PlaneGeometry(monW, monH);
    this.monitorScreenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.monitorScreen.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.monitorScreen.texture,
      emissiveIntensity: 0.04,
      roughness: 0.14,
      metalness: 0.08,
    });
    const screenMesh = new THREE.Mesh(screenGeo, this.monitorScreenMat);
    screenMesh.position.set(0, screenCenterY, 0.028);
    monGroup.add(screenMesh);

    // =========================================================================
    // DESK PERIPHERALS (Compact 75% Mechanical Keyboard + Wireless Mouse)
    // =========================================================================
    const kbGroup = new THREE.Group();
    kbGroup.position.set(-0.62, 0.016, 0.28);
    kbGroup.rotation.y = 0;
    const kbBaseGeo = new THREE.BoxGeometry(0.54, 0.02, 0.2);
    const kbBase = new THREE.Mesh(kbBaseGeo, standMat);
    kbBase.rotation.x = 0.08;
    kbGroup.add(kbBase);

    const kbKeysGeo = new THREE.BoxGeometry(0.49, 0.008, 0.16);
    const kbKeysMat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.68,
      metalness: 0.18,
    });
    const kbKeys = new THREE.Mesh(kbKeysGeo, kbKeysMat);
    kbKeys.position.set(0, 0.012, 0);
    kbKeys.rotation.x = 0.08;
    kbGroup.add(kbKeys);

    // Sculpted mechanical keycap rows for realistic desktop scale
    const rowGeo = new THREE.BoxGeometry(0.47, 0.008, 0.022);
    const rowMat = new THREE.MeshStandardMaterial({
      color: 0x222938,
      roughness: 0.55,
      metalness: 0.2,
    });
    for (let r = 0; r < 5; r++) {
      const row = new THREE.Mesh(rowGeo, rowMat);
      row.position.set(0, 0.017 - r * 0.001, -0.062 + r * 0.031);
      row.rotation.x = 0.08;
      kbGroup.add(row);
    }
    this.staticDisposables.push(rowGeo, rowMat);

    const kbStripGeo = new THREE.BoxGeometry(0.52, 0.005, 0.008);
    this.keyboardLedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const kbStrip = new THREE.Mesh(kbStripGeo, this.keyboardLedMat);
    kbStrip.position.set(0, 0.015, -0.095);
    kbGroup.add(kbStrip);
    this.scene.add(kbGroup);

    // Wireless Mouse
    const mouseGeo = new THREE.CapsuleGeometry(0.032, 0.055, 8, 14);
    mouseGeo.rotateX(Math.PI / 2);
    mouseGeo.scale(1, 0.56, 1);
    const mouseMesh = new THREE.Mesh(mouseGeo, kbKeysMat);
    mouseMesh.position.set(-0.14, 0.022, 0.3);
    mouseMesh.rotation.y = -0.1;
    this.scene.add(mouseMesh);

    // Braided DisplayPort cable routing from back of PC to back of Monitor
    const dpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.29, 0.38, -0.02),
      new THREE.Vector3(0.1, 0.14, -0.32),
      new THREE.Vector3(-0.34, 0.1, -0.38),
      new THREE.Vector3(-0.62, 0.42, -0.24),
    ]);
    const dpGeo = new THREE.TubeGeometry(dpCurve, 24, 0.009, 8, false);
    const dpMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.72,
      metalness: 0.15,
    });
    this.displayPortCable = new THREE.Mesh(dpGeo, dpMat);
    this.scene.add(this.displayPortCable);

    this.staticDisposables.push(
      floorGeo,
      floorMat,
      deskGeo,
      deskMat,
      trimGeo,
      trimMat,
      legGeo,
      matTex,
      matGeo,
      matMaterial,
      shadowTex,
      shadowMat,
      pcShadowGeo,
      monShadowGeo,
      standMat,
      footArmGeo,
      baseHubGeo,
      colGeo,
      bezelGeo,
      bezelMat,
      chinGeo,
      monLedGeo,
      this.monitorLedMat,
      biasGeo,
      this.monitorBiasMat,
      screenGeo,
      this.monitorScreenMat,
      kbBaseGeo,
      kbKeysGeo,
      kbKeysMat,
      kbStripGeo,
      this.keyboardLedMat,
      mouseGeo,
      dpGeo,
      dpMat
    );
  }

  public syncState(payload: SceneSyncPayload): void {
    const prevPower = this.currentPayload?.powerState ?? 'off';
    this.currentPayload = payload;
    this.explodeTarget = payload.explodeTarget;

    // Rebuild 3D PC hardware only when component models actually change
    const c = payload.components;
    const signature = [
      c.cpu.id,
      c.motherboard.id,
      c.gpu.id,
      c.ram.id,
      c.ssd.id,
      c.psu.id,
      c.cooler.id,
      c.pcCase.id,
    ].join('|');

    if (signature !== this.lastBuildSignature) {
      this.rebuildPcModel(c);
      this.lastBuildSignature = signature;
    }

    // Phase 3: Apply live 3D Case Finish & ARGB Theme color
    this.applyCaseFinish(payload.appearance);
    this.applyRgbThemeColor(payload.appearance, c.cpu.vendor, this.elapsedRunning);

    if (payload.powerState === 'booting' && prevPower !== 'booting') {
      this.bootProgress = 0;
    }

    if (this.pcRig) {
      applyPostDebugLed(
        this.pcRig.debugLeds,
        payload.report.postErrorCode,
        payload.powerState === 'error'
      );
    }

    // Phase 2: Toggle 3D Thermal Airflow & prime initial matrices when turned on
    this.airflow.setVisible(payload.showAirflow);
    if (payload.showAirflow) {
      this.airflow.update(0.016, payload.airflowSpeedFactor, payload.thermalIntensity);
    }

    if (!payload.guidedTargetPart) {
      this.guidedPartBeacon.visible = false;
      this.guidedSlotBeacon.visible = false;
    }

    // Phase 4: 3D Showcase Turntable Auto-Orbit
    this.controls.autoRotate = payload.autoTurntable;
    this.controls.autoRotateSpeed = 1.45;

    // Immediate screen redraw for instant state transitions
    this.drawMonitor(0);
    this.requestRender();
  }

  private rebuildPcModel(components: BuildComponents): void {
    if (this.pcRig) {
      this.pcAnchor.remove(this.pcRig.root);
      for (const d of this.pcRig.disposables) {
        d.dispose();
      }
      this.pcRig = null;
    }

    this.pcRig = buildPcRig(components, {
      isSoftwareGl: this.isSoftwareGl,
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      brushedBump: this.brushedBump,
    });
    this.pcAnchor.add(this.pcRig.root);

    // Apply current explode/detach positions immediately so switching presets while exploded feels seamless
    if (this.currentPayload) {
      for (const id of Object.keys(this.pcRig.parts) as PartId[]) {
        const node = this.pcRig.parts[id];
        node.currentDetached = this.currentPayload.detachedParts.has(id) ? 1 : 0;
        node.group.position
          .copy(node.assembledPos)
          .addScaledVector(node.explodedOffset, this.explodeCurrent)
          .addScaledVector(node.detachedOffset, node.currentDetached * (1 - this.explodeCurrent * 0.55));
      }
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private applyCaseFinish(appearance: StudioAppearance): void {
    if (!this.pcRig) return;
    const finish = CASE_FINISHES[appearance.caseFinish] ?? CASE_FINISHES.obsidian;
    const m = this.pcRig.chassisMaterials;
    m.body.color.setHex(finish.bodyHex);
    m.body.roughness = finish.roughness;
    m.body.metalness = finish.metalness;
    m.trim.color.setHex(finish.trimHex);
    m.interior.color.setHex(finish.interiorHex);
    m.glassBezel.color.setHex(finish.glassBezelHex);
    m.glassPane.color.setHex(finish.glassTintHex);
    if (this.isSoftwareGl) {
      m.glassPane.opacity = finish.glassOpacitySoftware;
    }
  }

  private applyRgbThemeColor(
    appearance: StudioAppearance,
    vendor: 'Intel' | 'AMD',
    elapsedSec: number
  ): void {
    const hex = resolveRgbHex(appearance.rgbTheme, vendor, elapsedSec);
    this.pcInteriorLight.color.setHex(hex);
    this.monitorBiasMat.emissive.setHex(hex);
    this.keyboardLedMat.emissive.setHex(hex);
    if (this.pcRig) {
      for (const mat of this.pcRig.rgbMaterials) {
        mat.emissive.setHex(hex);
      }
    }
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.camGoalPos = new THREE.Vector3(...cfg.pos);
    this.camGoalTarget = new THREE.Vector3(...cfg.target);
    this.requestRender();
  }

  public focusPart(partId: PartId): void {
    if (!this.pcRig) return;
    const node = this.pcRig.parts[partId];
    if (!node) return;
    node.group.getWorldPosition(_scratchTarget);
    this.camGoalTarget = _scratchTarget.clone();
    this.camGoalPos = _scratchTarget.clone().add(new THREE.Vector3(0.32, 0.22, 1.05));
    this.requestRender();
  }

  public captureSnapshotDataUrl(caption: {
    presetId: string;
    specLine: string;
    budgetLine: string;
  }): string {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    if (!ctx) return src.toDataURL('image/png');

    ctx.drawImage(src, 0, 0);

    // Subtle branded studio spec footer strip on snapshot PNG
    const barH = Math.max(54, Math.round(out.height * 0.08));
    ctx.fillStyle = 'rgba(11, 14, 20, 0.88)';
    ctx.fillRect(0, out.height - barH, out.width, barH);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, out.height - barH, out.width, 2);

    const padX = Math.round(out.width * 0.025);
    const titleSize = Math.max(15, Math.round(barH * 0.34));
    const subSize = Math.max(12, Math.round(barH * 0.25));

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${titleSize}px "Chakra Petch", sans-serif`;
    ctx.fillText(`RIGFORGE 3D  ·  ${caption.presetId}`, padX, out.height - barH * 0.52);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `500 ${subSize}px "IBM Plex Sans Thai", sans-serif`;
    ctx.fillText(caption.specLine, padX, out.height - barH * 0.18);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f59e0b';
    ctx.font = `700 ${titleSize}px "JetBrains Mono", monospace`;
    ctx.fillText(caption.budgetLine, out.width - padX, out.height - barH * 0.36);

    return out.toDataURL('image/png');
  }

  private drawMonitor(nowMs: number): void {
    if (!this.currentPayload) return;
    this.lastScreenDrawAt = nowMs;
    this.monitorScreen.draw({
      powerState: this.currentPayload.powerState,
      bootProgress: this.bootProgress,
      time: this.elapsedRunning,
      components: this.currentPayload.components,
      report: this.currentPayload.report,
      presetId: this.currentPayload.presetId,
      estimatedFps2k: this.currentPayload.estimatedFps2k,
      estimatedFps4k: this.currentPayload.estimatedFps4k,
    });
  }

  private stepFrame(dt: number, nowMs: number): boolean {
    let keepAnimating = false;
    const payload = this.currentPayload;

    // 1. Smooth Camera Preset Transition
    if (this.camGoalPos && this.camGoalTarget) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.camGoalPos, alpha);
      this.controls.target.lerp(this.camGoalTarget, alpha);
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.008 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.008
      ) {
        this.camera.position.copy(this.camGoalPos);
        this.controls.target.copy(this.camGoalTarget);
        this.camGoalPos = null;
        this.camGoalTarget = null;
      } else {
        keepAnimating = true;
      }
    }

    // 2. Smooth Explode-All & Per-Part Disassembly Damping
    const prevExplode = this.explodeCurrent;
    this.explodeCurrent = THREE.MathUtils.damp(
      this.explodeCurrent,
      this.explodeTarget,
      7.5,
      dt
    );
    if (Math.abs(this.explodeCurrent - this.explodeTarget) > 0.002) {
      keepAnimating = true;
    } else if (prevExplode !== this.explodeTarget) {
      this.explodeCurrent = this.explodeTarget;
    }

    if (this.pcRig && payload) {
      for (const id of Object.keys(this.pcRig.parts) as PartId[]) {
        const node = this.pcRig.parts[id];
        const targetDet = payload.detachedParts.has(id) ? 1 : 0;
        node.currentDetached = THREE.MathUtils.damp(node.currentDetached, targetDet, 8.5, dt);
        if (Math.abs(node.currentDetached - targetDet) > 0.002) {
          keepAnimating = true;
        } else {
          node.currentDetached = targetDet;
        }

        _scratchPos
          .copy(node.assembledPos)
          .addScaledVector(node.explodedOffset, this.explodeCurrent)
          .addScaledVector(
            node.detachedOffset,
            node.currentDetached * (1 - this.explodeCurrent * 0.55)
          );
        node.group.position.copy(_scratchPos);
      }
    }

    // 3. Power-On / Boot / Running Effects (Fans, RGB, Monitor Screen Glow)
    const pState = payload?.powerState ?? 'off';
    const appearance = payload?.appearance ?? DEFAULT_APPEARANCE;
    const brightnessScale = appearance.rgbBrightness / 100;
    const isPowered = pState === 'booting' || pState === 'running';
    const isCustomRgbPreview = !isPowered && pState !== 'error' && appearance.rgbTheme !== 'auto';
    const fanTarget = isPowered ? 1 : 0;
    const rgbTarget = isPowered
      ? brightnessScale
      : pState === 'error'
        ? 0.18
        : isCustomRgbPreview
          ? 0.42 * brightnessScale
          : 0;
    const monitorGlowTarget =
      pState === 'running' ? 1.15 : pState === 'booting' ? 0.85 : pState === 'error' ? 0.9 : 0.04;

    this.fanSpeedCurrent = THREE.MathUtils.damp(this.fanSpeedCurrent, fanTarget, 2.6, dt);
    this.rgbIntensityCurrent = THREE.MathUtils.damp(this.rgbIntensityCurrent, rgbTarget, 4.2, dt);
    this.monitorGlowCurrent = THREE.MathUtils.damp(
      this.monitorGlowCurrent,
      monitorGlowTarget,
      5.0,
      dt
    );

    if (
      Math.abs(this.fanSpeedCurrent - fanTarget) > 0.004 ||
      Math.abs(this.rgbIntensityCurrent - rgbTarget) > 0.004 ||
      Math.abs(this.monitorGlowCurrent - monitorGlowTarget) > 0.004
    ) {
      keepAnimating = true;
    }

    if (isPowered || (isCustomRgbPreview && appearance.rgbTheme === 'rainbow')) {
      this.elapsedRunning += dt;
      keepAnimating = true;
    }

    if (pState === 'booting') {
      this.bootProgress = Math.min(1, this.bootProgress + dt / 2.2);
      keepAnimating = true;
    }

    // Update live ARGB Spectrum hue cycling when rainbow theme is active
    if (payload && appearance.rgbTheme === 'rainbow' && (isPowered || isCustomRgbPreview)) {
      this.applyRgbThemeColor(appearance, payload.components.cpu.vendor, this.elapsedRunning);
    }

    // Update spinning fans
    if (this.pcRig && this.fanSpeedCurrent > 0.01) {
      const baseOmega = this.fanSpeedCurrent * 14.5 * dt;
      for (const f of this.pcRig.fans) {
        const deltaAngle = baseOmega * f.speedMul;
        if (f.axis === 'x') f.mesh.rotation.x += deltaAngle;
        else if (f.axis === 'y') f.mesh.rotation.y += deltaAngle;
        else f.mesh.rotation.z += deltaAngle;
      }
    }

    // Update ARGB materials, Power LED, Monitor Screen Emissive & Studio Bounce Lights
    if (this.pcRig) {
      const shimmer = isPowered ? 0.9 + 0.1 * Math.sin(this.elapsedRunning * 3.1) : 1;
      for (const mat of this.pcRig.rgbMaterials) {
        mat.emissiveIntensity = this.rgbIntensityCurrent * 2.45 * shimmer;
      }
      this.pcRig.powerLedMat.emissiveIntensity = isPowered ? 3.0 : pState === 'error' ? 1.8 : 0;
      this.pcRig.powerLedMat.emissive.setHex(pState === 'error' ? 0xef4444 : 0xf59e0b);
    }

    this.pcInteriorLight.intensity = this.rgbIntensityCurrent * 2.2;
    this.monitorScreenMat.emissiveIntensity = this.monitorGlowCurrent;
    this.monitorGlowLight.intensity =
      pState === 'running' ? 1.1 : pState === 'booting' ? 0.65 : pState === 'error' ? 0.55 : 0;
    this.monitorGlowLight.color.setHex(pState === 'error' ? 0xef4444 : 0x38bdf8);

    this.monitorLedMat.emissive.setHex(
      pState === 'running' ? 0x10b981 : pState === 'booting' ? 0xf59e0b : pState === 'error' ? 0xef4444 : 0x000000
    );
    this.monitorLedMat.emissiveIntensity = pState === 'off' ? 0 : 2.5;
    this.monitorBiasMat.emissiveIntensity = (isPowered ? 1.35 : isCustomRgbPreview ? 0.55 : 0) * brightnessScale;
    this.keyboardLedMat.emissiveIntensity = (isPowered ? 1.25 : isCustomRgbPreview ? 0.45 : 0) * brightnessScale;

    // Redraw animated monitor screen at ~20fps on GPU (or ~8fps on software WebGL) while booting/running
    const screenInterval = this.isSoftwareGl ? 130 : 45;
    if ((pState === 'booting' || pState === 'running') && nowMs - this.lastScreenDrawAt >= screenInterval) {
      this.drawMonitor(nowMs);
    }

    // 4. Phase 2: 3D Thermal Airflow Streamlines & Particles
    if (payload?.showAirflow) {
      this.airflow.update(dt, payload.airflowSpeedFactor, payload.thermalIntensity);
      keepAnimating = true;
    }

    // 5. Phase 2: Guided Assembly 3D Target Highlight Beacons
    const guidedPart = payload?.guidedTargetPart ?? null;
    if (guidedPart && this.pcRig && this.pcRig.parts[guidedPart]) {
      const node = this.pcRig.parts[guidedPart];
      const pulse = 1 + 0.08 * Math.sin(nowMs * 0.006);
      this.guidedPartBeacon.visible = true;
      this.guidedPartBeacon.position.copy(node.group.position);
      this.guidedPartBeacon.scale.setScalar(pulse);
      this.guidedPartBeacon.lookAt(this.camera.position);

      const isDetached = payload?.detachedParts.has(guidedPart) ?? false;
      this.guidedSlotBeacon.visible = isDetached;
      if (isDetached) {
        this.guidedSlotBeacon.position.copy(node.assembledPos);
        this.guidedSlotBeacon.scale.setScalar(1 + 0.06 * Math.cos(nowMs * 0.005));
        this.guidedSlotBeacon.lookAt(this.camera.position);
      }
      keepAnimating = true;
    } else {
      this.guidedPartBeacon.visible = false;
      this.guidedSlotBeacon.visible = false;
    }

    if (this.controls.autoRotate) {
      keepAnimating = true;
    }

    this.controls.update();
    return keepAnimating;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame((nowMs) => {
      if (this.disposed) return;
      this.renderDirty = false;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameTime) / 1000));
      this.lastFrameTime = nowMs;

      const needsMore = this.stepFrame(dt, nowMs);
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || needsMore) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  private pickPart(clientX: number, clientY: number): PartId | null {
    if (!this.pcRig) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointer, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const id of Object.keys(this.pcRig.parts) as PartId[]) {
      targets.push(...this.pcRig.parts[id].clickableMeshes);
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.partId as PartId) ?? null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownXY = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownXY.x,
      e.clientY - this.pointerDownXY.y
    );
    if (dist > 6) return; // Dragged to orbit, not a click
    const picked = this.pickPart(e.clientX, e.clientY);
    if (picked) {
      this.callbacks.onPartClick(picked);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastRaycastAt < 65) return;
    this.lastRaycastAt = now;

    const picked = this.pickPart(e.clientX, e.clientY);
    if (picked !== this.hoveredPart) {
      this.hoveredPart = picked;
      this.renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
      this.callbacks.onPartHover(picked);
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.requestRender();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = () => {
    this.requestRender();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.airflow.dispose();
    if (this.pcRig) {
      for (const d of this.pcRig.disposables) d.dispose();
      this.pcRig = null;
    }
    for (const d of this.staticDisposables) d.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
