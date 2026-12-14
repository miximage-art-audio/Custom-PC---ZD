import * as THREE from 'three';

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

const COLOR_COOL = new THREE.Color('#38bdf8'); // Intake cool cyan-blue
const COLOR_WARM = new THREE.Color('#f59e0b'); // Mid-chassis warming amber
const COLOR_HOT = new THREE.Color('#ef4444'); // Exhaust heated red-coral

interface StreamParticle {
  curveIndex: number;
  offset: number;
  speedMul: number;
  scaleMul: number;
}

/**
 * 3D Instanced Thermal Airflow Visualization System
 * Renders realistic front-to-rear and front-to-top aerodynamic airflow paths
 * transitioning smoothly from cool intake (blue) to hot exhaust (amber/red).
 */
export class ThermalAirflowSystem {
  public readonly group = new THREE.Group();
  private curves: THREE.CatmullRomCurve3[] = [];
  private instanced: THREE.InstancedMesh;
  private particles: StreamParticle[] = [];
  private ribbonMeshes: THREE.Mesh[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private phase = 0;

  constructor() {
    this.group.visible = false;

    // 6 engineered airflow streamlines in PC local space (+X front intake -> -X rear / +Y top exhaust)
    this.curves = [
      // 1. Top-front intake -> RAM/CPU -> Top AIO exhaust (front half)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.80, 0.04),
        new THREE.Vector3(0.32, 0.78, 0.06),
        new THREE.Vector3(0.12, 0.82, 0.04),
        new THREE.Vector3(0.06, 1.02, 0.03),
        new THREE.Vector3(0.06, 1.18, 0.03),
      ]),
      // 2. Mid-upper intake -> CPU Cooler -> Top-rear AIO exhaust
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.72, -0.02),
        new THREE.Vector3(0.24, 0.70, 0.0),
        new THREE.Vector3(-0.08, 0.78, 0.02),
        new THREE.Vector3(-0.18, 1.02, 0.02),
        new THREE.Vector3(-0.20, 1.18, 0.02),
      ]),
      // 3. Mid intake -> CPU/VRM -> Rear exhaust fan (upper stream)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.60, 0.05),
        new THREE.Vector3(0.22, 0.62, 0.07),
        new THREE.Vector3(-0.12, 0.72, 0.05),
        new THREE.Vector3(-0.42, 0.82, 0.03),
        new THREE.Vector3(-0.64, 0.85, 0.03),
      ]),
      // 4. Mid intake -> Across GPU backplate -> Rear exhaust fan (lower stream)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.52, -0.03),
        new THREE.Vector3(0.20, 0.54, 0.02),
        new THREE.Vector3(-0.16, 0.66, 0.03),
        new THREE.Vector3(-0.44, 0.77, 0.02),
        new THREE.Vector3(-0.64, 0.80, 0.02),
      ]),
      // 5. Lower-front intake -> Under & through GPU fin stack -> Rising to rear exhaust
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.36, 0.06),
        new THREE.Vector3(0.22, 0.34, 0.08),
        new THREE.Vector3(-0.06, 0.44, 0.07),
        new THREE.Vector3(-0.34, 0.68, 0.04),
        new THREE.Vector3(-0.62, 0.76, 0.04),
      ]),
      // 6. Lower-front intake -> GPU thermal plume -> Rising to top-center exhaust
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.40, -0.02),
        new THREE.Vector3(0.26, 0.39, 0.0),
        new THREE.Vector3(0.02, 0.52, 0.04),
        new THREE.Vector3(-0.06, 0.88, 0.05),
        new THREE.Vector3(-0.06, 1.18, 0.05),
      ]),
    ];

    // Subtle translucent aerodynamic guide tubes
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.disposables.push(ribbonMat);

    for (const curve of this.curves) {
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.0042, 6, false);
      const mesh = new THREE.Mesh(tubeGeo, ribbonMat);
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.ribbonMeshes.push(mesh);
      this.disposables.push(tubeGeo);
    }

    // 72 instanced aerodynamic arrow-streak cones (12 per curve)
    const countPerCurve = 12;
    const totalCount = this.curves.length * countPerCurve;
    const coneGeo = new THREE.ConeGeometry(0.014, 0.068, 6);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.disposables.push(coneGeo, coneMat);

    this.instanced = new THREE.InstancedMesh(coneGeo, coneMat, totalCount);
    this.instanced.frustumCulled = false;
    this.instanced.renderOrder = 8;
    this.group.add(this.instanced);

    for (let c = 0; c < this.curves.length; c++) {
      for (let i = 0; i < countPerCurve; i++) {
        this.particles.push({
          curveIndex: c,
          offset: i / countPerCurve + (c % 2) * 0.03,
          speedMul: 0.88 + (c % 3) * 0.12,
          scaleMul: 0.85 + (i % 3) * 0.14,
        });
      }
    }

    // Initialize matrices immediately so first visible frame is valid
    this.update(0.016, 0.6, 0.7);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public update(dt: number, speedFactor: number, thermalIntensity: number): void {
    if (!this.group.visible) return;
    this.phase += dt * 0.42 * speedFactor;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const t = (p.offset + this.phase * p.speedMul) % 1;
      const curve = this.curves[p.curveIndex];

      curve.getPointAt(t, _pos);
      curve.getTangentAt(t, _tan).normalize();
      _quat.setFromUnitVectors(_up, _tan);

      // Gentle taper at entry & exit ends
      const edgeFade = Math.sin(t * Math.PI);
      const s = p.scaleMul * (0.45 + 0.65 * edgeFade);
      _scale.set(s, s * 1.15, s);

      _mat4.compose(_pos, _quat, _scale);
      this.instanced.setMatrixAt(i, _mat4);

      // Color gradient along flow: vivid cool cyan-blue intake (0..0.32) -> warm amber across CPU/GPU (0.32..0.68) -> hot red exhaust (0.68..1.0)
      if (t <= 0.32) {
        _color.copy(COLOR_COOL);
      } else {
        const heatT = Math.min(1, ((t - 0.32) / 0.68) * (0.78 + 0.38 * thermalIntensity));
        if (heatT < 0.52) {
          _color.copy(COLOR_COOL).lerp(COLOR_WARM, heatT / 0.52);
        } else {
          _color.copy(COLOR_WARM).lerp(COLOR_HOT, (heatT - 0.52) / 0.48);
        }
      }
      this.instanced.setColorAt(i, _color);
    }

    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
