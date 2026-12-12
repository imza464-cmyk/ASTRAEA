import * as THREE from 'three';

const POOL_CAPACITY = 260;

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

/**
 * Zero-GC InstancedMesh pooled particle ring buffer for explosions, sparks,
 * boost trails, and relic collection bursts.
 */
export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly px = new Float32Array(POOL_CAPACITY);
  private readonly py = new Float32Array(POOL_CAPACITY);
  private readonly pz = new Float32Array(POOL_CAPACITY);
  private readonly vx = new Float32Array(POOL_CAPACITY);
  private readonly vy = new Float32Array(POOL_CAPACITY);
  private readonly vz = new Float32Array(POOL_CAPACITY);
  private readonly life = new Float32Array(POOL_CAPACITY);
  private readonly maxLife = new Float32Array(POOL_CAPACITY);
  private readonly baseSize = new Float32Array(POOL_CAPACITY);
  private cursor = 0;

  constructor() {
    const geo = new THREE.OctahedronGeometry(0.24, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, POOL_CAPACITY);
    this.mesh.name = 'ParticlePool';
    this.mesh.frustumCulled = false;

    _scale.set(0, 0, 0);
    _mat4.compose(_pos.set(0, 0, 0), _quat, _scale);
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.mesh.setMatrixAt(i, _mat4);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speedMin: number,
    speedMax: number,
    size: number,
    duration: number,
  ): void {
    _color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % POOL_CAPACITY;

      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const speed = speedMin + Math.random() * (speedMax - speedMin);

      this.px[idx] = origin.x + (Math.random() - 0.5) * 0.4;
      this.py[idx] = origin.y + (Math.random() - 0.5) * 0.4;
      this.pz[idx] = origin.z + (Math.random() - 0.5) * 0.4;
      this.vx[idx] = Math.sin(phi) * Math.cos(theta) * speed;
      this.vy[idx] = Math.cos(phi) * speed;
      this.vz[idx] = Math.sin(phi) * Math.sin(theta) * speed;
      this.life[idx] = duration * (0.7 + Math.random() * 0.5);
      this.maxLife[idx] = this.life[idx];
      this.baseSize[idx] = size * (0.65 + Math.random() * 0.7);
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitDirectional(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    colorHex: number,
    size: number,
    duration: number,
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % POOL_CAPACITY;

    this.px[idx] = origin.x;
    this.py[idx] = origin.y;
    this.pz[idx] = origin.z;
    this.vx[idx] = velocity.x + (Math.random() - 0.5) * 1.4;
    this.vy[idx] = velocity.y + (Math.random() - 0.5) * 1.4;
    this.vz[idx] = velocity.z + (Math.random() - 0.5) * 1.4;
    this.life[idx] = duration;
    this.maxLife[idx] = duration;
    this.baseSize[idx] = size;

    _color.setHex(colorHex);
    this.mesh.setColorAt(idx, _color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let anyUpdated = false;
    const drag = Math.exp(-1.9 * dt);

    for (let i = 0; i < POOL_CAPACITY; i++) {
      if (this.life[i] <= 0) continue;
      anyUpdated = true;

      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.life[i] = 0;
        _scale.set(0, 0, 0);
        _mat4.compose(_pos.set(0, 0, 0), _quat, _scale);
        this.mesh.setMatrixAt(i, _mat4);
        continue;
      }

      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      this.vx[i] *= drag;
      this.vy[i] *= drag;
      this.vz[i] *= drag;

      const t = this.life[i] / this.maxLife[i];
      const s = this.baseSize[i] * t;
      _pos.set(this.px[i], this.py[i], this.pz[i]);
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      this.mesh.setMatrixAt(i, _mat4);
    }

    if (anyUpdated) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear(): void {
    _scale.set(0, 0, 0);
    _mat4.compose(_pos.set(0, 0, 0), _quat, _scale);
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.life[i] = 0;
      this.mesh.setMatrixAt(i, _mat4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
