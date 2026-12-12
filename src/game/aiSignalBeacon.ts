import * as THREE from 'three';

export interface AiSignalBeaconRig {
  readonly group: THREE.Group;
  readonly core: THREE.Mesh;
  readonly ringA: THREE.Mesh;
  readonly ringB: THREE.Mesh;
  readonly beam: THREE.Mesh;
  readonly title: string;
  readonly lore: string;
  readonly position: THREE.Vector3;
  readonly colorHex: number;
  captured: boolean;
}

/**
 * Builds a luminous 3D Quantum Signal Beacon decoded by ASTRAEA-IX in deep space.
 * Features an octahedral prism core, twin counter-rotating gyroscopic rings,
 * and a tall translucent light column visible from long range.
 */
export function createAiSignalBeacon(
  title: string,
  lore: string,
  position: THREE.Vector3,
  colorHex = 0x38f2d4,
): AiSignalBeaconRig {
  const group = new THREE.Group();
  group.position.copy(position);

  const coreGeo = new THREE.OctahedronGeometry(3.4, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.5,
    metalness: 0.35,
    roughness: 0.18,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  const ringAGeo = new THREE.TorusGeometry(6.8, 0.24, 10, 40);
  const ringAMat = new THREE.MeshBasicMaterial({
    color: 0xaef6ff,
    transparent: true,
    opacity: 0.85,
  });
  const ringA = new THREE.Mesh(ringAGeo, ringAMat);
  ringA.rotation.x = Math.PI * 0.35;
  group.add(ringA);

  const ringBGeo = new THREE.TorusGeometry(9.6, 0.18, 10, 44);
  const ringBMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.65,
  });
  const ringB = new THREE.Mesh(ringBGeo, ringBMat);
  ringB.rotation.y = Math.PI * 0.4;
  group.add(ringB);

  const beamGeo = new THREE.CylinderGeometry(0.42, 1.85, 86, 12, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  group.add(beam);

  return {
    group,
    core,
    ringA,
    ringB,
    beam,
    title,
    lore,
    position: position.clone(),
    colorHex,
    captured: false,
  };
}

export function animateAiSignalBeacon(rig: AiSignalBeaconRig, dt: number, elapsed: number): void {
  if (rig.captured) return;
  rig.core.rotation.y += dt * 1.45;
  rig.core.rotation.x += dt * 0.65;
  rig.ringA.rotation.z += dt * 1.1;
  rig.ringA.rotation.x += dt * 0.4;
  rig.ringB.rotation.y -= dt * 0.95;
  rig.ringB.rotation.z -= dt * 0.5;
  const pulse = 1 + Math.sin(elapsed * 3.8) * 0.12;
  rig.core.scale.setScalar(pulse);
  rig.group.position.y = rig.position.y + Math.sin(elapsed * 2.1) * 1.4;
}

export function disposeAiSignalBeacon(rig: AiSignalBeaconRig): void {
  rig.core.geometry.dispose();
  (rig.core.material as THREE.Material).dispose();
  rig.ringA.geometry.dispose();
  (rig.ringA.material as THREE.Material).dispose();
  rig.ringB.geometry.dispose();
  (rig.ringB.material as THREE.Material).dispose();
  rig.beam.geometry.dispose();
  (rig.beam.material as THREE.Material).dispose();
}
