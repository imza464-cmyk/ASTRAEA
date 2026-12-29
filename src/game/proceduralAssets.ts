import * as THREE from 'three';
import type { CosmicWonderStyle, EnemyArchetype, RealmId } from './spaceRules';
import type { ShipSkinDef } from './hangarSystem';
import {
  HIPPARCOS_BRIGHT_STARS,
  equatorialToCartesian,
  magnitudeToStarSize,
  spectralClassToRgb,
} from './starCatalog';

export interface PlayerShipRig {
  group: THREE.Group;
  thrusterCones: THREE.Mesh[];
  thrusterMat: THREE.ShaderMaterial;
  warpRing: THREE.Object3D;
  reactorCore: THREE.Mesh;
  engineLight: THREE.PointLight;
  shieldShell: THREE.Mesh;
  glowMaterial: THREE.MeshStandardMaterial;
  hullMaterials: THREE.MeshStandardMaterial[];
  detachableParts: THREE.Object3D[];
  muzzleLeft: THREE.Vector3;
  muzzleRight: THREE.Vector3;
}

export interface EnemyMeshRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  spinParts: THREE.Object3D[];
  telegraphMesh: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveColors: number[];
}

export interface RelicMeshRig {
  group: THREE.Group;
  core: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  beacon: THREE.Mesh;
}

export interface WarpGateRig {
  group: THREE.Group;
  innerRing: THREE.Mesh;
  portalMaterial: THREE.ShaderMaterial;
  barrierMesh: THREE.Mesh;
  accentMaterials: THREE.MeshStandardMaterial[];
}

export function createHullBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal horizontal streaks
  for (let y = 0; y < 256; y += 2) {
    const shade = 122 + Math.floor(Math.sin(y * 0.7) * 8 + (y % 5) * 2);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }

  // Armor panel seams
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Highlight bevel edges & rivets
  ctx.fillStyle = '#b4b4b4';
  for (let x = 6; x < 256; x += 64) {
    for (let y = 6; y < 256; y += 64) {
      ctx.fillRect(x, y, 3, 3);
      ctx.fillRect(x + 50, y, 3, 3);
      ctx.fillRect(x, y + 50, 3, 3);
      ctx.fillRect(x + 50, y + 50, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createAsteroidBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7e7e7e';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Coarse basalt rock strata & mineral blocks
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    const val = rand() > 0.5 ? 168 : 74;
    g.addColorStop(0, `rgba(${val},${val},${val},0.34)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp multi-scale impact craters with sunken dark floor & bright ejecta rim
  for (let i = 0; i < 340; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + Math.pow(rand(), 1.8) * 26;
    const g = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
    g.addColorStop(0.0, 'rgba(22,22,22,0.72)');
    g.addColorStop(0.58, 'rgba(42,42,42,0.48)');
    g.addColorStop(0.80, 'rgba(218,218,218,0.44)');
    g.addColorStop(1.0, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tectonic fracture cracks across asteroid surface
  ctx.strokeStyle = 'rgba(18,18,18,0.52)';
  for (let i = 0; i < 42; i++) {
    ctx.beginPath();
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.moveTo(cx, cy);
    ctx.lineWidth = 0.8 + rand() * 2.1;
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 65;
      cy += (rand() - 0.5) * 65;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function createAsteroidAlbedoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b847d';
  ctx.fillRect(0, 0, size, size);

  let seed = 4817;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Silicate regolith mottling & iron-rich mineral bands
  const tones = ['#736c66', '#9e958a', '#615d63', '#ad9b86', '#56514d', '#8b8a92'];
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 42;
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    const col = tones[Math.floor(rand() * tones.length)];
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(130,124,118,0)');
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Darkened crater interiors & pale mineral rim dust
  for (let i = 0; i < 280; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + Math.pow(rand(), 1.9) * 24;
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0.0, 'rgba(38, 34, 32, 0.56)');
    g.addColorStop(0.76, 'rgba(198, 190, 178, 0.28)');
    g.addColorStop(1.0, 'rgba(130, 124, 118, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createGasGiantTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e2c4a');
  grad.addColorStop(0.14, '#394f75');
  grad.addColorStop(0.28, '#c98a52');
  grad.addColorStop(0.4, '#e6b87a');
  grad.addColorStop(0.5, '#a85a3a');
  grad.addColorStop(0.62, '#df9f62');
  grad.addColorStop(0.74, '#4c5f85');
  grad.addColorStop(0.88, '#28385c');
  grad.addColorStop(1.0, '#141e36');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Atmospheric cloud turbulence bands
  for (let y = 8; y < 248; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 16) {
      const wave = Math.sin(x * 0.03 + y * 0.14) * 3.2 + Math.cos(x * 0.07 - y * 0.09) * 1.8;
      ctx.lineTo(x, y + wave);
    }
    ctx.strokeStyle = y % 12 === 0 ? 'rgba(255, 232, 196, 0.22)' : 'rgba(24, 34, 62, 0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Great Amber Storm oval
  const storm = ctx.createRadialGradient(310, 134, 4, 310, 134, 38);
  storm.addColorStop(0, 'rgba(255, 195, 115, 0.92)');
  storm.addColorStop(0.55, 'rgba(196, 92, 48, 0.65)');
  storm.addColorStop(1, 'rgba(196, 92, 48, 0)');
  ctx.fillStyle = storm;
  ctx.save();
  ctx.scale(1.4, 0.68);
  ctx.beginPath();
  ctx.arc(310 / 1.4, 134 / 0.68, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createPlanetRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 32);

  for (let x = 0; x < 512; x++) {
    const t = x / 512;
    const edgeFade = Math.sin(t * Math.PI);
    const gap = t > 0.56 && t < 0.64 ? 0.08 : 1.0;
    const ripples = 0.55 + 0.45 * Math.sin(t * 78) * Math.cos(t * 23);
    const alpha = Math.max(0, Math.min(0.88, edgeFade * gap * ripples * 0.82));
    const warm = t < 0.58;
    ctx.fillStyle = warm
      ? `rgba(228, 186, 128, ${alpha.toFixed(3)})`
      : `rgba(116, 188, 224, ${(alpha * 0.85).toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNebulaSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(7800, 48, 36);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color(0x38d9f5) },
      uSkyTop: { value: new THREE.Color(0x040814) },
      uSkyMid: { value: new THREE.Color(0x0c1d3e) },
      uSkyBottom: { value: new THREE.Color(0x060b1c) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 uAccent;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyBottom;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec3(13.4, -7.1, 5.3);
          a *= 0.5;
        }
        return v;
      }

      // Renders a distant tilted spiral companion galaxy directly on the celestial sphere
      vec3 distantGalaxy(vec3 d, vec3 centerDir, vec3 axisU, float tilt, float radius, vec3 tint) {
        vec3 axisV = normalize(cross(centerDir, axisU));
        vec3 orthU = normalize(cross(axisV, centerDir));
        float facing = dot(d, centerDir);
        if (facing < 0.85) return vec3(0.0);
        vec2 uv = vec2(dot(d, orthU), dot(d, axisV)) / radius;
        uv.y *= tilt;
        float r = length(uv);
        float angle = atan(uv.y, uv.x);
        float spiral = 0.55 + 0.45 * sin(angle * 2.0 + r * 7.5);
        float disc = exp(-r * r * 3.8) * spiral;
        float core = exp(-r * r * 26.0);
        return tint * (disc * 0.42 + core * 1.15) * smoothstep(0.85, 0.96, facing);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 baseCol = h > 0.5
          ? mix(uSkyMid, uSkyTop, pow((h - 0.5) * 2.0, 0.88))
          : mix(uSkyBottom, uSkyMid, pow(h * 2.0, 0.88));

        // Sweeping tilted Milky Way galactic plane across 360 degrees
        float planeCoord = d.y * 1.48 + d.x * 0.60 - d.z * 0.26;
        float milkyBand = exp(-planeCoord * planeCoord * 2.2);
        float milkyInner = exp(-planeCoord * planeCoord * 8.2);

        // Domain-warped cosmic nebula filaments & star clouds
        vec3 q = vec3(
          fbm(d * 2.9 + vec3(0.0, uTime * 0.0025, 0.0)),
          fbm(d * 2.9 + vec3(5.2, 1.3, -2.4)),
          fbm(d * 2.9 + vec3(-3.1, 4.7, 2.1))
        );
        float clouds = fbm(d * 4.6 + q * 1.68 - vec3(uTime * 0.002, 0.0, 0.0));
        float wisps = fbm(d * 9.2 + q * 1.25);
        float starClouds = smoothstep(0.36, 0.84, fbm(d * 14.0 + q * 0.9)) * milkyInner;

        // Great Rift dark molecular dust lane bisecting the Milky Way plane
        float riftNoise = fbm(d * 6.4 + q * 0.95 + vec3(2.1, -3.4, 1.7));
        float riftCenter = exp(-pow(planeCoord + (riftNoise - 0.5) * 0.26, 2.0) * 28.0);
        float dustRift = smoothstep(0.36, 0.68, riftNoise) * riftCenter;

        vec3 warmCloudCol = mix(vec3(0.96, 0.62, 0.36), vec3(0.72, 0.42, 0.94), q.y);
        vec3 coolCloudCol = mix(uAccent, vec3(0.22, 0.56, 0.98), q.x);
        vec3 galacticDustCol = mix(vec3(0.74, 0.84, 0.98), vec3(1.0, 0.88, 0.68), q.z);

        vec3 col = baseCol * 0.44;
        col += coolCloudCol * smoothstep(0.32, 0.88, clouds) * (0.11 + milkyBand * 0.48);
        col += warmCloudCol * smoothstep(0.46, 0.90, wisps) * (0.07 + milkyBand * 0.38);
        col += galacticDustCol * starClouds * 0.34;

        // Sagittarius-style luminous Galactic Core Bulge
        vec3 galCoreDir = normalize(vec3(0.24, -0.05, -0.97));
        float coreBroad = pow(max(0.0, dot(d, galCoreDir)), 5.5) * (0.45 + milkyBand * 0.55);
        float coreTight = pow(max(0.0, dot(d, galCoreDir)), 26.0);
        col += mix(uAccent, vec3(1.0, 0.84, 0.58), 0.72) * coreBroad * 0.30;
        col += vec3(1.0, 0.92, 0.74) * coreTight * 0.32;

        // Great Rift dark dust absorption for rich astrophotography depth
        col *= 1.0 - dustRift * 0.72;

        // Two distant deep-space spiral companion galaxies (Andromeda-inspired)
        col += distantGalaxy(
          d,
          normalize(vec3(-0.66, 0.36, -0.66)),
          normalize(vec3(0.2, 0.9, 0.35)),
          2.6,
          0.085,
          vec3(0.98, 0.86, 0.72)
        );
        col += distantGalaxy(
          d,
          normalize(vec3(0.74, 0.40, 0.54)),
          normalize(vec3(-0.4, 0.85, 0.3)),
          2.2,
          0.062,
          vec3(0.68, 0.86, 1.0)
        );

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'NebulaSkyDome';
  mesh.frustumCulled = false;
  return mesh;
}

export function createStarfieldPoints(count = 6800): THREE.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbce0ff),
    new THREE.Color(0xffe0b2),
    new THREE.Color(0x88d4ff),
    new THREE.Color(0xffc899),
    new THREE.Color(0xd8b8ff),
    new THREE.Color(0xfff4d9),
  ];

  // Tilted basis matching the Milky Way galactic plane normal (0.60, 1.48, -0.26)
  const galNormal = new THREE.Vector3(0.6, 1.48, -0.26).normalize();
  const galRight = new THREE.Vector3(1, 0, 0).cross(galNormal).normalize();
  const galForward = new THREE.Vector3().crossVectors(galNormal, galRight).normalize();
  const dir = new THREE.Vector3();

  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const catalogCount = Math.min(count, HIPPARCOS_BRIGHT_STARS.length);
  for (let i = 0; i < catalogCount; i++) {
    const star = HIPPARCOS_BRIGHT_STARS[i];
    const pos = equatorialToCartesian(star.raHours, star.decDeg, 5400);
    positions[i * 3] = pos.x;
    positions[i * 3 + 1] = pos.y;
    positions[i * 3 + 2] = pos.z;

    const rgb = spectralClassToRgb(star.spectral);
    colors[i * 3] = rgb.r;
    colors[i * 3 + 1] = rgb.g;
    colors[i * 3 + 2] = rgb.b;

    sizes[i] = magnitudeToStarSize(star.mag);
    phases[i] = i * 0.73;
  }

  for (let i = catalogCount; i < count; i++) {
    const inMilkyWayBand = i % 100 < 56;
    if (inMilkyWayBand) {
      const az = rand() * Math.PI * 2;
      // Gaussian-like spread around the galactic equator
      const spread = ((rand() + rand() + rand()) / 3 - 0.5) * 0.64;
      dir
        .copy(galRight)
        .multiplyScalar(Math.cos(az))
        .addScaledVector(galForward, Math.sin(az))
        .addScaledVector(galNormal, spread)
        .normalize();
    } else {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      dir.set(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta),
      );
    }

    const radius = 3600 + rand() * 3400;
    positions[i * 3] = dir.x * radius;
    positions[i * 3 + 1] = dir.y * radius;
    positions[i * 3 + 2] = dir.z * radius;

    const c = palette[Math.floor(rand() * palette.length)];
    const heroStar = rand() > 0.968;
    const brightness = heroStar ? 0.98 : 0.28 + Math.pow(rand(), 1.45) * 0.62;
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;

    sizes[i] = heroStar ? 4.4 + rand() * 3.4 : 0.95 + Math.pow(rand(), 1.6) * 2.1;
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vIsHero;
      void main() {
        vColor = color;
        vIsHero = step(4.2, aSize);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.86 + 0.14 * sin(uTime * 2.1 + aPhase);
        gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (2400.0 / max(1200.0, -mvPos.z)), 1.0, 9.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vIsHero;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * d * 42.0);
        float halo = exp(-d * 8.2) * 0.34;
        float crossX = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 5.2);
        float crossY = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 5.2);
        float flare = (crossX + crossY) * 0.36 * vIsHero;
        float alpha = clamp(core + halo + flare, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (1.0 + core * 0.55), alpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'DeepSpaceStars';
  points.frustumCulled = false;
  return points;
}

/**
 * Infinite GPU-wrapped 3D parallax star-dust volume centered around the player starship.
 * Gives visceral speed sensation across the vast 3,200m Milky Way sector with zero CPU overhead.
 */
export function createSpaceDustField(count = 760): THREE.Points {
  const BOX_SPAN = 340;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  let seed = 7717;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const palette = [
    new THREE.Color(0xcde8ff),
    new THREE.Color(0x88dcff),
    new THREE.Color(0xfff0d4),
    new THREE.Color(0xb8d4ff),
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * BOX_SPAN;
    positions[i * 3 + 1] = (rand() - 0.5) * BOX_SPAN;
    positions[i * 3 + 2] = (rand() - 0.5) * BOX_SPAN;

    const c = palette[Math.floor(rand() * palette.length)];
    const bright = 0.45 + rand() * 0.45;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;
    sizes[i] = 1.2 + rand() * 1.9;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uShipPos: { value: new THREE.Vector3() },
      uBoost: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aSize;
      uniform vec3 uShipPos;
      uniform float uBoost;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vFade;
      void main() {
        const float SPAN = 340.0;
        const float HALF = 170.0;
        vec3 rel = mod(position - uShipPos + HALF, SPAN) - HALF;
        vec3 wrappedWorld = uShipPos + rel;
        float radial = length(rel);
        float edgeFade = 1.0 - smoothstep(115.0, 168.0, radial);
        float shipHole = smoothstep(8.0, 22.0, radial);
        vFade = edgeFade * shipHole * (0.24 + uBoost * 0.44);
        vColor = mix(color, vec3(0.76, 0.94, 1.0), uBoost * 0.45);
        vec4 mvPos = modelViewMatrix * vec4(wrappedWorld, 1.0);
        float dist = max(14.0, -mvPos.z);
        gl_PointSize = clamp(aSize * (1.0 + uBoost * 0.4) * uPixelRatio * (95.0 / dist), 1.0, 5.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vFade;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 24.0);
        gl_FragColor = vec4(vColor, glow * vFade);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'SpaceDustParallax';
  points.frustumCulled = false;
  return points;
}

export function createGasGiantLandmark(
  planetTex: THREE.CanvasTexture,
  ringTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GasGiantLandmark';

  // Planet sphere
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(46, 40, 32),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: planetTex,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  group.add(sphere);

  // Soft atmospheric rim glow shell
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(48.2, 32, 24),
    new THREE.MeshBasicMaterial({
      color: 0x5cc8ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  group.add(atmo);

  // Planar ring with radial UVs
  const ringGeo = new THREE.RingGeometry(58, 96, 64, 1);
  const posAttr = ringGeo.attributes.position;
  const uvAttr = ringGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const r = Math.sqrt(x * x + y * y);
    uvAttr.setXY(i, (r - 58) / (96 - 58), 0.5);
  }

  const ringMesh = new THREE.Mesh(
    ringGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ringTex,
      transparent: true,
      opacity: 0.82,
      roughness: 0.65,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ringMesh.rotation.x = Math.PI * 0.44;
  ringMesh.rotation.y = 0.22;
  group.add(ringMesh);

  return group;
}

/**
 * Realm 2 (Kristal Nebula) Landmark: Luminous Emerald-Gold Twin Binary Suns + Halo Rings.
 */
export function createBinarySunsLandmark(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BinarySunsLandmark';

  const primaryStar = new THREE.Mesh(
    new THREE.SphereGeometry(52, 36, 28),
    new THREE.MeshBasicMaterial({ color: 0x62ffe0 }),
  );
  primaryStar.position.set(-28, 12, 0);
  group.add(primaryStar);

  const primaryCorona = new THREE.Mesh(
    new THREE.SphereGeometry(64, 28, 20),
    new THREE.MeshBasicMaterial({
      color: 0x2ce6a8,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  primaryCorona.position.copy(primaryStar.position);
  group.add(primaryCorona);

  const companionStar = new THREE.Mesh(
    new THREE.SphereGeometry(30, 30, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe48f }),
  );
  companionStar.position.set(56, -20, 24);
  group.add(companionStar);

  const companionCorona = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  companionCorona.position.copy(companionStar.position);
  group.add(companionCorona);

  const orbitHalo = new THREE.Mesh(
    new THREE.TorusGeometry(96, 1.4, 10, 64),
    new THREE.MeshBasicMaterial({
      color: 0x52ffd8,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  orbitHalo.rotation.x = Math.PI * 0.42;
  orbitHalo.rotation.y = 0.25;
  group.add(orbitHalo);

  return group;
}

/**
 * Realm 3 (Kızıl Demirhane) Landmark: Fractured Molten Magma Planet with Lava Fissures.
 */
export function createMagmaPlanetLandmark(maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MagmaPlanetLandmark';

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1115';
  ctx.fillRect(0, 0, 512, 256);

  // Basalt tectonic plates
  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r = 18 + rand() * 44;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 22, 28, 0.7)' : 'rgba(26, 14, 18, 0.75)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing molten magma rivers & cracks
  for (let i = 0; i < 34; i++) {
    ctx.beginPath();
    let cx = rand() * 512;
    let cy = rand() * 256;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 85;
      cy += (rand() - 0.5) * 45;
      ctx.lineTo(cx, cy);
    }
    ctx.strokeStyle = i % 3 === 0 ? '#ffcc55' : '#ff4d1a';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 4.2;
    ctx.stroke();
  }

  const magmaTex = new THREE.CanvasTexture(canvas);
  magmaTex.colorSpace = THREE.SRGBColorSpace;
  magmaTex.anisotropy = Math.max(1, maxAnisotropy);

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(68, 40, 32),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: magmaTex,
      emissive: 0xff4500,
      emissiveMap: magmaTex,
      emissiveIntensity: 0.95,
      roughness: 0.82,
      metalness: 0.15,
    }),
  );
  group.add(planet);

  const fieryHalo = new THREE.Mesh(
    new THREE.SphereGeometry(73, 32, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff5a22,
      transparent: true,
      opacity: 0.2,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(fieryHalo);

  const emberRing = new THREE.Mesh(
    new THREE.TorusGeometry(102, 2.2, 10, 64),
    new THREE.MeshStandardMaterial({
      color: 0x3b1e22,
      emissive: 0xff4d1a,
      emissiveIntensity: 0.65,
      roughness: 0.6,
      metalness: 0.4,
    }),
  );
  emberRing.rotation.x = Math.PI * 0.46;
  emberRing.rotation.y = -0.3;
  group.add(emberRing);

  return group;
}

/**
 * Realm 4 (Kadim Çekirdek) Landmark: Colossal Golden Astral Dyson Citadel & Pulsar Star.
 */
export function createAstralCitadelLandmark(hullBump: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'AstralCitadelLandmark';

  const pulsar = new THREE.Mesh(
    new THREE.SphereGeometry(38, 32, 24),
    new THREE.MeshBasicMaterial({ color: 0xf6e6ff }),
  );
  group.add(pulsar);

  const pulsarGlow = new THREE.Mesh(
    new THREE.SphereGeometry(54, 28, 20),
    new THREE.MeshBasicMaterial({
      color: 0xc86bff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(pulsarGlow);

  const goldAlloy = new THREE.MeshStandardMaterial({
    color: 0xe6b450,
    bumpMap: hullBump,
    bumpScale: 0.04,
    emissive: 0x452800,
    roughness: 0.26,
    metalness: 0.9,
  });

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(76, 3.2, 12, 64), goldAlloy);
  ringA.rotation.x = Math.PI * 0.36;
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(96, 2.4, 12, 64), goldAlloy);
  ringB.rotation.y = Math.PI * 0.3;
  ringB.rotation.x = -Math.PI * 0.22;
  group.add(ringB);

  const ringC = new THREE.Mesh(new THREE.TorusGeometry(116, 1.8, 10, 64), goldAlloy);
  ringC.rotation.x = Math.PI * 0.5;
  group.add(ringC);

  return group;
}

/**
 * Floating Luminous Crystal Spire Field (used in Realm 2: Kristal Nebula & Realm 4 monoliths).
 */
export function createCrystalSpireField(
  count = 64,
  colorHex = 0x2ce6a8,
  seedOffset = 0,
  avoidPositions: readonly THREE.Vector3[] = [],
  planetAvoids: readonly { position: THREE.Vector3; radius: number }[] = [],
): { mesh: THREE.InstancedMesh; colliders: AsteroidCollider[] } {
  const geo = new THREE.OctahedronGeometry(1.0, 0);
  geo.scale(0.62, 2.8, 0.62);

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.42,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'CrystalSpires';
  mesh.frustumCulled = false;

  const colliders: AsteroidCollider[] = [];
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  let seed = 5507 + seedOffset * 313;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = rand() * Math.PI * 2;
      const dist = 62 + Math.pow(rand(), 0.78) * 860;
      x = Math.cos(angle) * dist;
      z = Math.sin(angle) * dist - 80;
      y = (rand() - 0.5) * 210;

      const nearOrigin = Math.hypot(x, y, z) < 44;
      let nearAvoid = false;
      for (const av of avoidPositions) {
        if (Math.hypot(x - av.x, y - av.y, z - av.z) < 42) {
          nearAvoid = true;
          break;
        }
      }
      if (!nearAvoid) {
        for (const pl of planetAvoids) {
          if (Math.hypot(x - pl.position.x, y - pl.position.y, z - pl.position.z) < pl.radius + 45) {
            nearAvoid = true;
            break;
          }
        }
      }
      if (!nearOrigin && !nearAvoid) break;
    }

    const sc = 3.0 + rand() * 6.8;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI, (rand() - 0.5) * 0.7);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.6), sc);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    c.setHex(colorHex).offsetHSL((rand() - 0.5) * 0.08, 0, (rand() - 0.5) * 0.14);
    mesh.setColorAt(i, c);

    colliders.push({
      position: new THREE.Vector3(x, y, z),
      radius: sc * 1.15,
    });
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { mesh, colliders };
}

function createShipLiveryTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Brushed pearl-titanium aerospace ceramic base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#e2ebf6');
  grad.addColorStop(0.5, '#cbd8ea');
  grad.addColorStop(1, '#b4c4dc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Base roughness: satin aerospace ceramic (~0.36 -> 92)
  rCtx.fillStyle = '#5e5e5e';
  rCtx.fillRect(0, 0, size, size);

  // Subtle brushed metal micro-grain + atmospheric reentry streaking
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(14,22,40,0.045)';
    ctx.fillRect(0, y, size, 1);
  }

  // Individual tonal panel variation (authentic NASA/spacecraft composite tile patches)
  let seed = 7731;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let x = 0; x < size; x += 128) {
    for (let y = 0; y < size; y += 128) {
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle =
        delta > 0
          ? `rgba(255, 255, 255, ${(delta / 180).toFixed(3)})`
          : `rgba(18, 28, 48, ${(-delta / 160).toFixed(3)})`;
      ctx.fillRect(x + 2, y + 2, 124, 124);

      const roughShade = Math.round(78 + rand() * 44);
      rCtx.fillStyle = `rgb(${roughShade},${roughShade},${roughShade})`;
      rCtx.fillRect(x + 2, y + 2, 124, 124);
    }
  }

  // Dark slate composite thermal armor plates (matte rougher surface)
  ctx.fillStyle = '#2d3c56';
  ctx.fillRect(0, 192, size, 108);
  ctx.fillRect(0, 688, size, 84);
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 192, size, 108);
  rCtx.fillRect(0, 688, size, 84);

  // Anodized gold-amber vanguard livery stripe + cyan sensor conduit (glossy)
  ctx.fillStyle = '#f5a623';
  ctx.fillRect(0, 308, size, 28);
  ctx.fillStyle = '#38d9f5';
  ctx.fillRect(0, 348, size, 10);
  rCtx.fillStyle = '#2e2e2e';
  rCtx.fillRect(0, 308, size, 28);
  rCtx.fillRect(0, 348, size, 10);

  // Subtle grime & ambient occlusion along panel seams
  ctx.strokeStyle = 'rgba(12, 20, 36, 0.24)';
  ctx.lineWidth = 9;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Crisp machined panel grooves
  ctx.strokeStyle = 'rgba(14, 22, 38, 0.78)';
  ctx.lineWidth = 3;
  rCtx.strokeStyle = '#c8c8c8';
  rCtx.lineWidth = 4;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  // Aerospace maintenance fasteners, recessed access hatches & micro-stencils
  ctx.fillStyle = 'rgba(16, 26, 44, 0.62)';
  for (let x = 18; x < size; x += 128) {
    for (let y = 18; y < size; y += 128) {
      ctx.fillRect(x, y, 5, 5);
      ctx.fillRect(x + 88, y, 5, 5);
      ctx.fillRect(x, y + 88, 5, 5);
      ctx.fillRect(x + 88, y + 88, 5, 5);
      // Recessed louver vent detail on alternate panels
      if ((x + y) % 256 === 36) {
        for (let v = 0; v < 4; v++) {
          ctx.fillRect(x + 28, y + 36 + v * 9, 36, 4);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Advanced 26-Part Flagship Deep-Space Explorer Cruiser (ASTRAEA-IX VANGUARD).
 * Scaled boldly for dramatic presence, featuring split-tier delta wings,
 * sapphire multi-pane canopy with holographic bridge, spinning dorsal quantum
 * warp-drive ring, quad vector ion engines with GLSL volumetric plasma plumes,
 * dynamic thruster lighting, and aerospace navigation strobes.
 * Forward axis is -Z (Three.js convention).
 */
export function createPlayerStarship(hullBump: THREE.CanvasTexture): PlayerShipRig {
  const group = new THREE.Group();
  group.name = 'ASTRAEA_IX_VanguardCruiser';

  const { map: liveryTex, roughnessMap: liveryRoughTex } = createShipLiveryTextures();

  const ceramicHullMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6e1f0,
    map: liveryTex,
    roughnessMap: liveryRoughTex,
    bumpMap: hullBump,
    bumpScale: 0.024,
    roughness: 0.72,
    metalness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.05,
  });

  const alloyArmorMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c3b57,
    bumpMap: hullBump,
    bumpScale: 0.026,
    roughness: 0.25,
    metalness: 0.88,
    clearcoat: 0.35,
    envMapIntensity: 1.25,
  });

  const darkTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0x182030,
    bumpMap: hullBump,
    bumpScale: 0.018,
    roughness: 0.28,
    metalness: 0.9,
  });

  const goldAlloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5b038,
    emissive: 0x5c3200,
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.5,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x62f5ff,
    emissive: 0x22d8ff,
    emissiveIntensity: 1.15,
    roughness: 0.15,
    metalness: 0.2,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e3b66,
    emissive: 0x0b2e52,
    emissiveIntensity: 0.55,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.45,
    iridescenceIOR: 1.35,
  });

  // Volumetric GLSL Ion Plasma Exhaust Plume Shader (animated Mach shock rings!)
  const thrusterMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
      uBaseColor: { value: new THREE.Color(0x38d9f5) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBoost;
      uniform vec3 uBaseColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y: 1 near nozzle -> 0 at tip
        float along = clamp(vUv.y, 0.0, 1.0);
        float mach = 0.72 + 0.28 * sin(along * 26.0 + uTime * 34.0);
        float coreFade = pow(along, 1.45);
        float edge = pow(abs(dot(vNormal, vViewDir)), 0.7);
        vec3 baseCyan = mix(uBaseColor * 0.55, uBaseColor * 1.15, along);
        vec3 boostGold = mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.92, 0.58), along);
        vec3 col = mix(baseCyan, boostGold, uBoost);
        col = mix(col, vec3(0.84, 0.95, 1.0), smoothstep(0.78, 1.0, along) * 0.42);
        float alpha = clamp(coreFade * edge * mach * (0.48 + uBoost * 0.16), 0.0, 0.68);
        gl_FragColor = vec4(col * (0.68 + uBoost * 0.18), alpha);
      }
    `,
  });

  // 1. Primary sculpted forward command fuselage (sleek faceted Lathe hull)
  const lathePoints = [
    new THREE.Vector2(0.0, 3.25),
    new THREE.Vector2(0.22, 2.75),
    new THREE.Vector2(0.56, 1.75),
    new THREE.Vector2(0.82, 0.55),
    new THREE.Vector2(0.92, -0.75),
    new THREE.Vector2(0.84, -1.95),
    new THREE.Vector2(0.58, -2.55),
    new THREE.Vector2(0.0, -2.55),
  ];
  const fuselageGeo = new THREE.LatheGeometry(lathePoints, 16);
  fuselageGeo.rotateX(-Math.PI / 2);
  fuselageGeo.scale(1.18, 0.62, 1.0);
  const fuselage = new THREE.Mesh(fuselageGeo, ceramicHullMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // 2. Forward armored prow splitter & twin deep-space sensor prongs
  const prowPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 2.2), alloyArmorMat);
  prowPlate.position.set(0, -0.14, -1.65);
  group.add(prowPlate);

  const prongGeo = new THREE.CylinderGeometry(0.045, 0.085, 1.45, 8);
  prongGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const prong = new THREE.Mesh(prongGeo, darkTitaniumMat);
    prong.position.set(side * 0.42, -0.08, -2.85);
    group.add(prong);

    const sensorTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), cyanGlowMat);
    sensorTip.position.set(side * 0.42, -0.08, -3.58);
    group.add(sensorTip);
  }

  // 3. Multi-pane sapphire bridge canopy + titanium structural ribs + holo console
  const canopyGeo = new THREE.SphereGeometry(0.54, 24, 16);
  canopyGeo.scale(0.92, 0.52, 2.35);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.42, -0.75);
  group.add(canopy);

  // Armored canopy frame struts
  for (const zOff of [-1.25, -0.55, 0.12]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.036, 8, 18, Math.PI), darkTitaniumMat);
    rib.position.set(0, 0.36, zOff);
    rib.scale.set(1.0, 0.62, 1.0);
    group.add(rib);
  }

  // Glowing cyan cockpit holo-dash strip inside canopy
  const holoBridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.36), cyanGlowMat);
  holoBridge.position.set(0, 0.34, -1.22);
  group.add(holoBridge);

  // 4. Recessed side turbine intake cowlings with glowing cyan intake louvers
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 1.85), alloyArmorMat);
    intake.position.set(side * 0.98, 0.02, -0.2);
    group.add(intake);

    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), cyanGlowMat);
    louver.position.set(side * 0.98, 0.02, -1.14);
    group.add(louver);
  }

  // 5. Split-Tier Variable-Geometry Swept Delta Wings (Upper main + Lower stabilizer wings!)
  const upperWingShape = new THREE.Shape();
  upperWingShape.moveTo(0.75, -0.95);
  upperWingShape.lineTo(3.55, 0.65);
  upperWingShape.lineTo(3.55, 1.55);
  upperWingShape.lineTo(2.1, 1.48);
  upperWingShape.lineTo(0.78, 1.12);
  upperWingShape.closePath();

  const upperWingGeo = new THREE.ExtrudeGeometry(upperWingShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  upperWingGeo.rotateX(Math.PI / 2);

  const lowerWingShape = new THREE.Shape();
  lowerWingShape.moveTo(0.75, -0.35);
  lowerWingShape.lineTo(2.75, 0.95);
  lowerWingShape.lineTo(2.75, 1.42);
  lowerWingShape.lineTo(0.8, 0.98);
  lowerWingShape.closePath();
  const lowerWingGeo = new THREE.ExtrudeGeometry(lowerWingShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  lowerWingGeo.rotateX(Math.PI / 2);

  // Vertical wingtip stabilizer blade
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0, 0);
  wingletShape.lineTo(1.15, 0);
  wingletShape.lineTo(1.45, 0.72);
  wingletShape.lineTo(0.85, 0.72);
  wingletShape.closePath();
  const wingletGeo = new THREE.ExtrudeGeometry(wingletShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  wingletGeo.rotateY(-Math.PI / 2);

  const portNavMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });
  const starboardNavMat = new THREE.MeshBasicMaterial({ color: 0x2ce6a8 });

  for (const side of [-1, 1]) {
    // Upper titanium main wing
    const upperWing = new THREE.Mesh(upperWingGeo, alloyArmorMat);
    upperWing.position.set(0, 0.16, 0.25);
    upperWing.rotation.z = side * 0.06;
    if (side === -1) upperWing.scale.x = -1;
    upperWing.castShadow = true;
    group.add(upperWing);

    // Lower counter-angled cruiser wing
    const lowerWing = new THREE.Mesh(lowerWingGeo, darkTitaniumMat);
    lowerWing.position.set(0, -0.22, 0.42);
    lowerWing.rotation.z = -side * 0.12;
    if (side === -1) lowerWing.scale.x = -1;
    group.add(lowerWing);

    // Gold-anodized solar radiator panel on upper wing
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.34), goldAlloyMat);
    radiator.position.set(side * 1.92, 0.27, 0.72);
    radiator.rotation.y = -side * 0.48;
    radiator.rotation.z = side * 0.06;
    group.add(radiator);

    // Glowing cyan energy conduit strip along wing spar
    const conduit = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 0.08), cyanGlowMat);
    conduit.position.set(side * 2.02, 0.25, 1.05);
    conduit.rotation.y = -side * 0.48;
    conduit.rotation.z = side * 0.06;
    group.add(conduit);

    // Angled vertical wingtip fin + port/starboard nav strobe light
    const winglet = new THREE.Mesh(wingletGeo, ceramicHullMat);
    winglet.position.set(side * 3.45, 0.22, 0.85);
    winglet.rotation.z = -side * 0.24;
    group.add(winglet);

    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      side === -1 ? portNavMat : starboardNavMat,
    );
    navLight.position.set(side * 3.64, 0.86, 1.85);
    group.add(navLight);
  }

  // 6. Exposed Dorsal Quantum Warp-Drive Ring & Glowing Plasma Reactor Core!
  const warpRingGroup = new THREE.Group();
  warpRingGroup.position.set(0, 0.42, 1.18);

  const outerWarpHalo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 10, 32), goldAlloyMat);
  outerWarpHalo.rotation.x = Math.PI * 0.14;
  warpRingGroup.add(outerWarpHalo);

  const innerWarpHalo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 8, 28), cyanGlowMat);
  innerWarpHalo.rotation.x = Math.PI * 0.14;
  warpRingGroup.add(innerWarpHalo);

  // 4 quantum stator spokes on ring
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), darkTitaniumMat);
    node.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72 * Math.cos(Math.PI * 0.14), 0);
    warpRingGroup.add(node);
  }
  group.add(warpRingGroup);

  const reactorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), cyanGlowMat);
  reactorCore.position.set(0, 0.42, 1.18);
  group.add(reactorCore);

  // Twin armored dorsal tail stabilizers framing the quantum ring
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(1.55, 0);
  finShape.lineTo(1.9, 1.05);
  finShape.lineTo(1.28, 1.05);
  finShape.lineTo(0.45, 0.25);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  finGeo.rotateY(-Math.PI / 2);

  for (const side of [-1, 1]) {
    const tailFin = new THREE.Mesh(finGeo, ceramicHullMat);
    tailFin.position.set(side * 0.88, 0.34, 0.55);
    tailFin.rotation.z = -side * 0.26;
    group.add(tailFin);
  }

  // 7. Quad-Vector Ion Engine Array (2 Main Primary Engines + 2 Outboard Auxiliary Ion Pods)
  const mainNacelleGeo = new THREE.CylinderGeometry(0.34, 0.42, 1.85, 16);
  mainNacelleGeo.rotateX(Math.PI / 2);
  const mainNozzleGeo = new THREE.CylinderGeometry(0.28, 0.38, 0.42, 16);
  mainNozzleGeo.rotateX(Math.PI / 2);
  const mainPlumeGeo = new THREE.ConeGeometry(0.3, 2.25, 16, 1, true);
  mainPlumeGeo.rotateX(Math.PI / 2);
  mainPlumeGeo.translate(0, 0, 1.12);

  const auxNacelleGeo = new THREE.CylinderGeometry(0.19, 0.24, 1.35, 12);
  auxNacelleGeo.rotateX(Math.PI / 2);
  const auxPlumeGeo = new THREE.ConeGeometry(0.18, 1.45, 12, 1, true);
  auxPlumeGeo.rotateX(Math.PI / 2);
  auxPlumeGeo.translate(0, 0, 0.72);

  const thrusterCones: THREE.Mesh[] = [];
  const coreDiscMat = new THREE.MeshBasicMaterial({
    color: 0x52c8e8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const mainCoreGeo = new THREE.CircleGeometry(0.28, 18);
  const auxCoreGeo = new THREE.CircleGeometry(0.16, 14);

  for (const side of [-1, 1]) {
    // Primary oversized main thruster
    const nacelle = new THREE.Mesh(mainNacelleGeo, darkTitaniumMat);
    nacelle.position.set(side * 0.86, -0.06, 1.45);
    group.add(nacelle);

    const nozzle = new THREE.Mesh(mainNozzleGeo, alloyArmorMat);
    nozzle.position.set(side * 0.86, -0.06, 2.45);
    group.add(nozzle);

    const exhaustRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 20), cyanGlowMat);
    exhaustRing.position.set(side * 0.86, -0.06, 2.66);
    group.add(exhaustRing);

    const coreDisc = new THREE.Mesh(mainCoreGeo, coreDiscMat);
    coreDisc.position.set(side * 0.86, -0.06, 2.67);
    group.add(coreDisc);

    const flame = new THREE.Mesh(mainPlumeGeo, thrusterMat);
    flame.position.set(side * 0.86, -0.06, 2.62);
    group.add(flame);
    thrusterCones.push(flame);

    // Outboard auxiliary ion pod mounted beneath wings
    const auxPod = new THREE.Mesh(auxNacelleGeo, alloyArmorMat);
    auxPod.position.set(side * 1.98, -0.14, 1.42);
    group.add(auxPod);

    const auxRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 8, 16), cyanGlowMat);
    auxRing.position.set(side * 1.98, -0.14, 2.1);
    group.add(auxRing);

    const auxCoreDisc = new THREE.Mesh(auxCoreGeo, coreDiscMat);
    auxCoreDisc.position.set(side * 1.98, -0.14, 2.11);
    group.add(auxCoreDisc);

    const auxFlame = new THREE.Mesh(auxPlumeGeo, thrusterMat);
    auxFlame.position.set(side * 1.98, -0.14, 2.08);
    group.add(auxFlame);
    thrusterCones.push(auxFlame);
  }

  // Dynamic rear ion-engine PointLight that washes wings & tail fins in electric cyan/gold!
  const engineLight = new THREE.PointLight(0x38d9f5, 2.1, 11, 2.0);
  engineLight.position.set(0, 0.15, 3.2);
  group.add(engineLight);

  // 8. Twin Wingtip Heavy Scanner / Plasma Rail-Cannons with gold accelerator coils
  const detachableParts: THREE.Object3D[] = [];
  const barrelGeo = new THREE.CylinderGeometry(0.065, 0.095, 1.55, 10);
  barrelGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const podGroup = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.92), darkTitaniumMat);
    housing.position.set(side * 3.15, -0.02, 0.92);
    podGroup.add(housing);

    const barrel = new THREE.Mesh(barrelGeo, alloyArmorMat);
    barrel.position.set(side * 3.15, -0.02, 0.25);
    podGroup.add(barrel);

    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 14), goldAlloyMat);
    coil.position.set(side * 3.15, -0.02, -0.15);
    podGroup.add(coil);

    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), cyanGlowMat);
    emitter.position.set(side * 3.15, -0.02, -0.55);
    podGroup.add(emitter);
    group.add(podGroup);
    if (side === 1) detachableParts.push(podGroup);
  }

  // 9. Wingtip navigation strobes (red port / emerald starboard) & forward sensor canards
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b5c }),
  );
  portLight.position.set(-3.45, 0.04, 1.02);
  group.add(portLight);

  const starboardLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x2ce6a8 }),
  );
  starboardLight.position.set(3.45, 0.04, 1.02);
  group.add(starboardLight);
  detachableParts.push(starboardLight);

  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.36), alloyArmorMat);
    canard.position.set(side * 0.82, -0.05, -2.05);
    canard.rotation.y = side * -0.35;
    canard.rotation.z = side * 0.08;
    group.add(canard);
    if (side === 1) detachableParts.push(canard);
  }

  // 10. Energy deflector shield ellipsoid
  const shieldShell = new THREE.Mesh(
    new THREE.SphereGeometry(3.85, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0x38d9f5,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldShell.scale.set(1.08, 0.45, 1.05);
  group.add(shieldShell);

  return {
    group,
    thrusterCones,
    thrusterMat,
    warpRing: warpRingGroup,
    reactorCore,
    engineLight,
    shieldShell,
    glowMaterial: cyanGlowMat,
    hullMaterials: [ceramicHullMat, alloyArmorMat, goldAlloyMat],
    detachableParts,
    muzzleLeft: new THREE.Vector3(-3.15, -0.02, -0.6),
    muzzleRight: new THREE.Vector3(3.15, -0.02, -0.6),
  };
}

/**
 * Builds one of 3 distinct composite multi-part enemy sentinel archetypes.
 */
export function createEnemyMesh(
  archetype: EnemyArchetype,
  hullBump: THREE.CanvasTexture,
): EnemyMeshRig {
  const group = new THREE.Group();
  const spinParts: THREE.Object3D[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissiveColors: number[] = [];

  const registerMat = (mat: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(mat);
    baseEmissiveColors.push(mat.emissive.getHex());
    return mat;
  };

  if (archetype === 'interceptor') {
    // Crimson-obsidian dart chaser (5 parts)
    const armorMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x26222e,
        bumpMap: hullBump,
        bumpScale: 0.015,
        roughness: 0.42,
        metalness: 0.78,
      }),
    );
    const bladeMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xc92a42,
        emissive: 0x3d0912,
        roughness: 0.25,
        metalness: 0.62,
      }),
    );
    const coreMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xff4d6d,
        emissive: 0xff2244,
        emissiveIntensity: 1.4,
        roughness: 0.15,
        metalness: 0.2,
      }),
    );

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.5, 6), armorMat);
    body.rotation.x = -Math.PI / 2;
    group.add(body);

    const bladeGeo = new THREE.BoxGeometry(2.8, 0.12, 0.9);
    const wings = new THREE.Mesh(bladeGeo, bladeMat);
    wings.position.set(0, 0, 0.25);
    group.add(wings);

    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.4, 5), bladeMat);
      fang.rotation.x = -Math.PI / 2;
      fang.position.set(side * 1.15, 0, -0.55);
      group.add(fang);
    }

    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
    coreMesh.position.set(0, 0.24, -0.25);
    group.add(coreMesh);
    spinParts.push(coreMesh);

    // Telegraph ring
    const telegraphMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.07, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff4d6d,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    telegraphMesh.position.set(0, 0, -0.8);
    group.add(telegraphMesh);

    return {
      group,
      coreMesh,
      spinParts,
      telegraphMesh,
      hitFlashMaterials,
      baseEmissiveColors,
    };
  }

  if (archetype === 'orbiter') {
    // Cobalt-amber gyroscopic flanker (6 parts)
    const hullMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e3a6e,
        bumpMap: hullBump,
        bumpScale: 0.015,
        roughness: 0.34,
        metalness: 0.82,
      }),
    );
    const goldMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8a838,
        emissive: 0x452800,
        roughness: 0.22,
        metalness: 0.9,
      }),
    );
    const coreMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xffcf56,
        emissive: 0xff9f1c,
        emissiveIntensity: 1.5,
        roughness: 0.14,
        metalness: 0.25,
      }),
    );

    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), coreMat);
    group.add(coreMesh);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.15, 10, 24), hullMat);
    group.add(outerRing);
    spinParts.push(outerRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.1, 8, 20), goldMat);
    innerRing.rotation.x = Math.PI / 2;
    group.add(innerRing);
    spinParts.push(innerRing);

    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const pylon = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.0, 6), hullMat);
      pylon.position.set(Math.cos(angle) * 1.85, Math.sin(angle) * 1.85, 0);
      pylon.rotation.z = angle - Math.PI / 2;
      outerRing.add(pylon);
    }

    const telegraphMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.15, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffc43d,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    group.add(telegraphMesh);

    return {
      group,
      coreMesh,
      spinParts,
      telegraphMesh,
      hitFlashMaterials,
      baseEmissiveColors,
    };
  }

  // 'dreadnought': Heavy violet-gold line-of-sight charger (7 parts)
  const heavyArmor = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1d42,
      bumpMap: hullBump,
      bumpScale: 0.025,
      roughness: 0.48,
      metalness: 0.72,
    }),
  );
  const trimGold = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a348,
      emissive: 0x3b2400,
      roughness: 0.25,
      metalness: 0.88,
    }),
  );
  const reactorMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xe66bff,
      emissive: 0xc026d3,
      emissiveIntensity: 1.8,
      roughness: 0.12,
      metalness: 0.2,
    }),
  );

  const mainHull = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 3.0, 6), heavyArmor);
  mainHull.rotation.x = Math.PI / 2;
  group.add(mainHull);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.24, 8, 6), trimGold);
  collar.position.z = -0.8;
  group.add(collar);
  spinParts.push(collar);

  // 4 prow mandibles
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 2.2), heavyArmor);
    jaw.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.35, -1.9);
    group.add(jaw);
  }

  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), reactorMat);
  coreMesh.position.z = -1.25;
  group.add(coreMesh);
  spinParts.push(coreMesh);

  // Sightline laser beam for charge telegraph (extends along -Z)
  const beamGeo = new THREE.CylinderGeometry(0.12, 0.12, 46, 8);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, -24);
  const telegraphMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff3b9a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(telegraphMesh);

  return {
    group,
    coreMesh,
    spinParts,
    telegraphMesh,
    hitFlashMaterials,
    baseEmissiveColors,
  };
}

/**
 * Ancient Star Relic (6-part composite beacon).
 */
export function createStarRelicMesh(): RelicMeshRig {
  const group = new THREE.Group();
  group.name = 'StarRelic';

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe07d,
      emissive: 0xffa600,
      emissiveIntensity: 1.5,
      roughness: 0.16,
      metalness: 0.35,
    }),
  );
  group.add(core);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    emissive: 0x5c3a00,
    roughness: 0.25,
    metalness: 0.9,
  });

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 28), brassMat);
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.06, 8, 28), brassMat);
  ringB.rotation.x = Math.PI / 2;
  group.add(ringB);

  // Orbiting mini crystal shards attached to ringA
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x7ef5ff,
    emissive: 0x20a4c8,
    emissiveIntensity: 1.1,
    roughness: 0.15,
    metalness: 0.2,
  });
  for (const s of [-1, 1]) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), shardMat);
    shard.position.set(s * 1.55, 0, 0);
    ringA.add(shard);
  }

  // Tall soft-fading holographic beacon spire so relics read effortlessly across space
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.18, 26, 12, 1, true);
  const beacon = new THREE.Mesh(
    beaconGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float fadeY = pow(max(0.0, sin(vUv.y * 3.14159265)), 2.2);
          vec3 col = mix(vec3(1.0, 0.72, 0.2), vec3(1.0, 0.94, 0.72), fadeY);
          gl_FragColor = vec4(col, fadeY * 0.42);
        }
      `,
    }),
  );
  group.add(beacon);

  return { group, core, ringA, ringB, beacon };
}

/**
 * Monumental Realm Warp Portal with destination-colored swirling vortex and
 * optional solid glowing barrier shield when sealed.
 */
export function createWarpGateMonument(
  hullBump: THREE.CanvasTexture,
  portalColorHex = 0x2ce6a8,
  scale = 1.25,
  isWormhole = false,
): WarpGateRig {
  const group = new THREE.Group();
  group.name = 'WarpGateMonument';

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x384866,
    bumpMap: hullBump,
    bumpScale: 0.03,
    roughness: 0.38,
    metalness: 0.82,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: portalColorHex,
    emissive: portalColorHex,
    emissiveIntensity: 0.75,
    roughness: 0.22,
    metalness: 0.65,
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(11.8, 1.2, 12, 40), frameMat);
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.38, 10, 36), accentMat);
  group.add(innerRing);

  // 4 monumental pylon buttresses
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.8, 2.5), frameMat);
    pylon.position.set(Math.cos(angle) * 12.6, Math.sin(angle) * 12.6, 0);
    pylon.rotation.z = angle + Math.PI / 2;
    group.add(pylon);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4.2, 6), accentMat);
    spire.position.set(Math.cos(angle) * 16.2, Math.sin(angle) * 16.2, 0);
    spire.rotation.z = angle - Math.PI / 2;
    group.add(spire);
  }

  // Animated portal vortex shader tinted to destination realm color
  const portalColor = new THREE.Color(portalColorHex);
  const portalMaterial = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uUnlocked: { value: 1 },
      uColor: { value: portalColor },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uUnlocked;
      uniform vec3 uColor;

      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float angle = atan(vUv.y, vUv.x);
        float swirl = sin(angle * 6.0 - uTime * (2.2 + uUnlocked * 3.2) + r * 10.0) * 0.5 + 0.5;
        float rings = sin(r * 18.0 - uTime * 3.8) * 0.5 + 0.5;
        float coreBright = smoothstep(0.55, 0.0, r);

        vec3 lockedCol = vec3(0.28, 0.16, 0.12);
        vec3 openCol = mix(uColor * 0.65, vec3(1.0, 0.98, 0.92), coreBright * 0.55 + rings * 0.25);
        vec3 col = mix(lockedCol, openCol, uUnlocked);
        col += uColor * swirl * (0.2 + uUnlocked * 0.65);

        float edge = smoothstep(1.0, 0.72, r);
        float alpha = edge * (0.28 + uUnlocked * 0.58 + swirl * 0.14);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(9.6, 36), portalMaterial);
  group.add(portalDisc);

  // Translucent physical barrier shield shown ONLY when a gate is sealed
  const barrierMesh = new THREE.Mesh(
    new THREE.CircleGeometry(9.7, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffa630,
      transparent: true,
      opacity: 0.45,
      wireframe: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  barrierMesh.position.z = 0.2;
  barrierMesh.visible = false;
  group.add(barrierMesh);

  // Long Einstein-Rosen Hyper-Tunnel behind Wormhole gates
  if (isWormhole) {
    const tunnelLen = 88;
    const throatGeo = new THREE.CylinderGeometry(11.2, 4.2, tunnelLen, 28, 1, true);
    throatGeo.rotateX(Math.PI * 0.5);
    throatGeo.translate(0, 0, -tunnelLen * 0.5 - 1.2);
    const throatMat = new THREE.MeshBasicMaterial({
      color: portalColorHex,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(throatGeo, throatMat));

    for (let i = 1; i <= 7; i++) {
      const frac = i / 7;
      const ringR = 10.6 - frac * 5.8;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(ringR, 0.24, 8, 32),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xff4df0 : portalColorHex,
          transparent: true,
          opacity: 0.62 - frac * 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.position.z = -i * 12.2;
      group.add(ring);
    }
  }

  group.scale.setScalar(scale);

  return {
    group,
    innerRing,
    portalMaterial,
    barrierMesh,
    accentMaterials: [accentMat],
  };
}

export interface PortalSignRig {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
}

function drawPortalSign(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  accentCss: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Dark glass rounded placard
  const pad = 12;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(w - pad - r, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + r);
  ctx.lineTo(w - pad, h - pad - r);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - r, h - pad);
  ctx.lineTo(pad + r, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  ctx.fillStyle = 'rgba(7, 12, 26, 0.88)';
  ctx.fill();
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Top accent bar
  ctx.fillStyle = accentCss;
  ctx.fillRect(pad + 26, pad + 6, w - (pad + 26) * 2, 5);

  // Destination title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eef4fc';
  ctx.font = '700 44px "Chakra Petch", "Segoe UI", sans-serif';
  ctx.fillText(title, w / 2, h * 0.41);

  // Portal status subtitle
  ctx.fillStyle = accentCss;
  ctx.font = '700 26px "Chakra Petch", "Segoe UI", sans-serif';
  ctx.fillText(subtitle, w / 2, h * 0.74);
}

export function createPortalSignSprite(
  title: string,
  subtitle: string,
  accentCss: string,
): PortalSignRig {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 176;
  drawPortalSign(canvas, title, subtitle, accentCss);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(50, 13.8, 1);
  return { sprite, canvas, texture };
}

export function updatePortalSignSprite(
  sign: PortalSignRig,
  title: string,
  subtitle: string,
  accentCss: string,
): void {
  drawPortalSign(sign.canvas, title, subtitle, accentCss);
  sign.texture.needsUpdate = true;
}

/**
 * Instanced asteroid belt spread across the vast Milky Way sector with safe
 * corridors around player spawn, title left-third, realm portals, and all planets.
 */
export interface AsteroidCollider {
  position: THREE.Vector3;
  radius: number;
}

export function createAsteroidField(
  bumpTex: THREE.CanvasTexture,
  count = 175,
  seedOffset = 0,
  mineralTints: readonly number[] = [0x6e6873, 0x7c7166, 0x566075, 0x87776a, 0x5c5866],
  avoidPositions: readonly THREE.Vector3[] = [],
  planetAvoids: readonly { position: THREE.Vector3; radius: number }[] = [],
): { mesh: THREE.InstancedMesh; colliders: AsteroidCollider[] } {
  // Sculpted photorealistic basalt boulder (subdivision 3 with ridged strata & dual impact craters)
  const geo = new THREE.IcosahedronGeometry(1.0, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.5 + y * 2.1) * Math.cos(z * 2.4 - x * 1.5) * 0.22;
    const ridge = (1.0 - Math.abs(Math.sin(x * 4.7 - z * 3.8 + y * 2.9))) * 0.11;
    const fine = Math.cos(y * 8.4 - z * 7.2) * Math.sin(x * 7.8) * 0.045;
    const craterA = Math.max(0, 0.38 - Math.hypot(x - 0.58, y - 0.42, z - 0.48)) * -0.52;
    const craterB = Math.max(0, 0.32 - Math.hypot(x + 0.52, y + 0.36, z - 0.55)) * -0.44;
    const n = 0.96 + n1 + ridge + fine + craterA + craterB;
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();

  const albedoTex = createAsteroidAlbedoTexture(bumpTex.anisotropy || 4);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.34,
    roughness: 0.9,
    metalness: 0.14,
    envMapIntensity: 0.42,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'AsteroidBelt';
  mesh.frustumCulled = false;

  const colliders: AsteroidCollider[] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  let seed = 9103 + seedOffset * 419;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let attempt = 0; attempt < 28; attempt++) {
      const angle = rand() * Math.PI * 2;
      const dist = 54 + Math.pow(rand(), 0.78) * 1080;
      x = Math.cos(angle) * dist;
      z = Math.sin(angle) * dist - 90;
      y = (rand() - 0.5) * 260;

      const nearOrigin = Math.hypot(x, y, z) < 42;
      const nearCorridor = Math.abs(x) < 22 && Math.abs(y) < 18 && z < 20 && z > -135;
      const nearTitleLeft = x < -8 && x > -95 && z < 16 && z > -110 && Math.abs(y) < 34;
      let nearPortal = false;
      for (const av of avoidPositions) {
        if (Math.hypot(x - av.x, y - av.y, z - av.z) < 44) {
          nearPortal = true;
          break;
        }
      }
      if (!nearPortal) {
        for (const pl of planetAvoids) {
          if (Math.hypot(x - pl.position.x, y - pl.position.y, z - pl.position.z) < pl.radius + 46) {
            nearPortal = true;
            break;
          }
        }
      }
      if (!nearOrigin && !nearCorridor && !nearTitleLeft && !nearPortal) break;
    }

    const baseScale = 2.8 + rand() * 7.8;
    const sx = baseScale * (0.85 + rand() * 0.3);
    const sy = baseScale * (0.78 + rand() * 0.32);
    const sz = baseScale * (0.85 + rand() * 0.3);

    dummy.position.set(x, y, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHex(mineralTints[Math.floor(rand() * mineralTints.length)]);
    color.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    mesh.setColorAt(i, color);

    colliders.push({
      position: new THREE.Vector3(x, y, z),
      radius: Math.max(sx, sy, sz) * 0.88,
    });
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { mesh, colliders };
}

export interface CosmicWonderRig {
  group: THREE.Group;
  spinParts: THREE.Object3D[];
  beaconMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial;
}

/**
 * Ancient Discoverable Cosmic Wonder Monument (3 sculptural silhouettes:
 * astrolabe, monolith, archway) for peaceful Exploration Mode.
 */
export function createCosmicWonderMesh(
  style: CosmicWonderStyle,
  colorHex: number,
  hullBump: THREE.CanvasTexture,
): CosmicWonderRig {
  const group = new THREE.Group();
  group.name = `CosmicWonder_${style}`;
  const spinParts: THREE.Object3D[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b4866,
    bumpMap: hullBump,
    bumpScale: 0.04,
    roughness: 0.46,
    metalness: 0.68,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    emissive: 0x452b00,
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.88,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.16,
    metalness: 0.3,
  });

  if (style === 'astrolabe') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.42, 10, 42), goldMat);
    group.add(outer);
    spinParts.push(outer);

    const mid = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.32, 10, 36), stoneMat);
    mid.rotation.x = Math.PI * 0.42;
    group.add(mid);
    spinParts.push(mid);

    const inner = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.22, 8, 28), goldMat);
    inner.rotation.y = Math.PI * 0.35;
    group.add(inner);
    spinParts.push(inner);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 1), coreMat);
    group.add(orb);
    spinParts.push(orb);
  } else if (style === 'monolith') {
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), stoneMat);
    spire.scale.set(1.0, 3.6, 1.0);
    group.add(spire);

    const haloA = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.26, 8, 32), goldMat);
    haloA.rotation.x = Math.PI * 0.45;
    group.add(haloA);
    spinParts.push(haloA);

    const haloB = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.2, 8, 28), coreMat);
    haloB.rotation.x = Math.PI * 0.55;
    haloB.position.y = 3.2;
    group.add(haloB);
    spinParts.push(haloB);

    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), coreMat);
    crown.position.y = 9.5;
    group.add(crown);
    spinParts.push(crown);
  } else {
    // 'archway': monumental ancient celestial arch
    const arch = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.85, 10, 36, Math.PI * 1.45), stoneMat);
    arch.rotation.z = -Math.PI * 0.225;
    group.add(arch);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.24, 8, 32, Math.PI * 1.4), goldMat);
    trim.rotation.z = -Math.PI * 0.2;
    group.add(trim);

    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.85, 0), coreMat);
    group.add(prism);
    spinParts.push(prism);
  }

  // Tall glowing discovery sky-pillar so wonders are visible from afar across the cosmos
  const beaconMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 44, 12, 1, true),
    beaconMat,
  );
  group.add(beacon);

  return { group, spinParts, beaconMat, coreMat };
}

export interface AstralWispRig {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

/**
 * Peaceful luminous Astral Manta / Starlight Wisp gliding gracefully across Exploration Mode realms.
 */
export function createAstralWispRig(colorHex: number): AstralWispRig {
  const group = new THREE.Group();
  group.name = 'AstralWisp';

  const bodyMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wingMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), bodyMat);
  core.scale.set(0.8, 0.5, 2.2);
  group.add(core);

  const wingGeo = new THREE.ConeGeometry(1.4, 2.4, 3);
  wingGeo.rotateZ(Math.PI / 2);
  wingGeo.scale(1.0, 0.14, 1.0);

  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-1.1, 0, 0.2);
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.scale.x = -1;
  rightWing.position.set(1.1, 0, 0.2);
  group.add(rightWing);

  return { group, leftWing, rightWing };
}

export interface ScannerPulseRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

/**
 * Expanding Fresnel holographic harmonic scan-wave sphere for Exploration Mode.
 */
export function createScannerPulseMesh(): ScannerPulseRig {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0x38e4ff) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float viewDist = length(viewVec);
        vec3 V = viewVec / max(viewDist, 0.0001);
        vec3 N = vNormal / max(length(vNormal), 0.0001);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(0.0, 1.0 - ndotv), 2.6);
        float camFade = smoothstep(1.5, 6.5, viewDist);
        float rings = 0.72 + 0.28 * sin(vLocalPos.y * 28.0);
        float alpha = clamp(fresnel * rings * uOpacity * camFade * 1.45, 0.0, 0.85);
        gl_FragColor = vec4(uColor * (1.05 + fresnel * 0.45), alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28), material);
  mesh.visible = false;
  mesh.name = 'CosmicScannerPulse';
  return { mesh, material };
}

export function applyShipSkin(rig: PlayerShipRig, skin: ShipSkinDef): void {
  if (rig.hullMaterials[0]) rig.hullMaterials[0].color.setHex(skin.hullHex);
  if (rig.hullMaterials[1]) rig.hullMaterials[1].color.setHex(skin.armorHex);
  if (rig.hullMaterials[2]) rig.hullMaterials[2].color.setHex(skin.trimHex);
  rig.glowMaterial.color.setHex(skin.glowHex);
  rig.glowMaterial.emissive.setHex(skin.glowHex);
  rig.thrusterMat.uniforms.uBaseColor.value.setHex(skin.glowHex);
  rig.engineLight.color.setHex(skin.glowHex);
}

/**
 * Towering composite Realm Boss warship (~3.2× dreadnought scale) with
 * counter-rotating energy halos, heavy pylons, and pulsing reactor core.
 */
export function createBossMesh(
  realmId: RealmId,
  accentHex: number,
  coreHex: number,
  hullBump: THREE.CanvasTexture,
): EnemyMeshRig {
  const group = new THREE.Group();
  group.name = `ASTRAEA_Boss_${realmId}`;
  const spinParts: THREE.Object3D[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissiveColors: number[] = [];

  const registerMat = (mat: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(mat);
    baseEmissiveColors.push(mat.emissive.getHex());
    return mat;
  };

  const armorMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2230,
      bumpMap: hullBump,
      bumpScale: 0.04,
      metalness: 0.85,
      roughness: 0.3,
      emissive: 0x05070c,
      emissiveIntensity: 0.2,
    }),
  );

  const trimMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.85,
      metalness: 0.72,
      roughness: 0.22,
    }),
  );

  const coreMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: coreHex,
      emissive: coreHex,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.15,
    }),
  );

  // Main dreadnought-class armored hull monolith
  const hull = new THREE.Mesh(new THREE.OctahedronGeometry(4.6, 1), armorMat);
  hull.scale.set(1.25, 0.72, 1.35);
  group.add(hull);

  // Central reactor eye
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 16), coreMat);
  coreMesh.position.set(0, 0, 2.8);
  group.add(coreMesh);

  // Side wing pylons + weapon pods
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 6.2), armorMat);
    pylon.position.set(side * 6.2, 0, -0.4);
    pylon.rotation.z = side * -0.18;
    group.add(pylon);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 7.6), trimMat);
    blade.position.set(side * 7.8, 0.4, 0.8);
    group.add(blade);
  }

  // Counter-rotating energy rings
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.36, 10, 48), trimMat);
  ringOuter.rotation.x = Math.PI * 0.12;
  group.add(ringOuter);
  spinParts.push(ringOuter);

  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(6.3, 0.26, 8, 36), coreMat);
  ringInner.rotation.y = Math.PI * 0.35;
  group.add(ringInner);
  spinParts.push(ringInner);

  const telegraphMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 18, 14),
    new THREE.MeshBasicMaterial({
      color: coreHex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  telegraphMesh.position.set(0, 0, 3.8);
  group.add(telegraphMesh);

  return {
    group,
    coreMesh,
    spinParts,
    telegraphMesh,
    hitFlashMaterials,
    baseEmissiveColors,
  };
}

/**
 * Generates a procedural cosmic PMREM environment texture so metallic hulls,
 * enemy armor, star gates, and boss rings catch rich cinematic nebula & solar reflections.
 */
export function createSpaceEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060b1c);

  // Warm solar reflection disc
  const sunPanel = new THREE.Mesh(
    new THREE.SphereGeometry(6, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 1.15) }),
  );
  sunPanel.position.set(22, 16, -18);
  envScene.add(sunPanel);

  // Cool cyan galactic horizon strip
  const cyanStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 9),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.32, 1.15, 1.65),
      side: THREE.DoubleSide,
    }),
  );
  cyanStrip.position.set(-20, 4, 14);
  cyanStrip.lookAt(0, 0, 0);
  envScene.add(cyanStrip);

  // Violet-magenta nebula bounce strip
  const nebulaStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.95, 0.34, 1.25),
      side: THREE.DoubleSide,
    }),
  );
  nebulaStrip.position.set(14, -14, 18);
  nebulaStrip.lookAt(0, 0, 0);
  envScene.add(nebulaStrip);

  // Subtle rim highlight overhead
  const zenithStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 6),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 0.78, 1.35),
      side: THREE.DoubleSide,
    }),
  );
  zenithStrip.position.set(0, 24, 0);
  zenithStrip.rotation.x = Math.PI * 0.5;
  envScene.add(zenithStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  return rt.texture;
}

export interface WarpSpeedLinesRig {
  lines: THREE.LineSegments;
  material: THREE.LineBasicMaterial;
}

/**
 * Cinematic hyper-boost star-streak tunnel attached around the player ship.
 */
export function createWarpSpeedLines(count = 140): WarpSpeedLinesRig {
  const positions = new Float32Array(count * 2 * 3);
  let seed = 7731;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 6.5 + rand() * 19.0;
    const z = -8 - rand() * 58;
    const len = 4.5 + rand() * 9.5;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const idx = i * 6;
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
    positions[idx + 3] = x;
    positions[idx + 4] = y;
    positions[idx + 5] = z + len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0x7aeaff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  lines.name = 'WarpSpeedLines';
  return { lines, material };
}

/**
 * Sleek glowing proton torpedo for player homing missile salvos.
 */
export function createHomingMissileMesh(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.9, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xff7b29,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.7,
    }),
  );
  body.rotation.x = -Math.PI * 0.5;
  group.add(body);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffaa44,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.position.z = 0.85;
  group.add(glow);
  return group;
}

/**
 * Expanding additive shockwave ring for explosions and EMP Nova blasts.
 */
export function createShockwaveRingMesh(hexColor: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(0.76, 1.0, 36);
  const mat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI * 0.5;
  return mesh;
}

/**
 * Floating 3D combat loot capsule (Repair / Overdrive / Missile Reload).
 */
export function createCombatLootMesh(kind: 'repair' | 'overdrive' | 'missile'): THREE.Group {
  const palette =
    kind === 'repair'
      ? { core: 0x3bf09c, ring: 0x8dffca }
      : kind === 'overdrive'
        ? { core: 0xffcf40, ring: 0xfff0a8 }
        : { core: 0xff7b36, ring: 0xffba85 };

  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: palette.core,
      emissive: palette.core,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.5,
    }),
  );
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.11, 8, 28),
    new THREE.MeshBasicMaterial({
      color: palette.ring,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(halo);
  return group;
}

export interface VolumetricNebulaCloud {
  sprite: THREE.Sprite;
  baseOpacity: number;
  rotSpeed: number;
  baseRadius: number;
}

export interface VolumetricNebulaFieldRig {
  group: THREE.Group;
  clouds: VolumetricNebulaCloud[];
  textures: THREE.Texture[];
  materials: THREE.SpriteMaterial[];
}

function createNebulaCloudTexture(hexA: string, hexB: string, seedOffset: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    let s = (4109 + seedOffset * 977) >>> 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    ctx.clearRect(0, 0, size, size);
    // Layered soft volumetric puffs
    for (let i = 0; i < 14; i++) {
      const cx = size * (0.28 + rand() * 0.44);
      const cy = size * (0.28 + rand() * 0.44);
      const r = size * (0.16 + rand() * 0.28);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      const col = i % 2 === 0 ? hexA : hexB;
      grad.addColorStop(0.0, col);
      grad.addColorStop(0.55, col.replace(/[\d.]+\)$/, '0.16)'));
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a fly-through 3D multi-layered volumetric parallax nebula field
 * calibrated to each Milky Way realm so space has tangible depth as the ship flies.
 */
export function createVolumetricNebulaField(
  realm: RealmId,
  count = 40,
): VolumetricNebulaFieldRig {
  const palettes: Record<RealmId, [string, string, string]> = {
    helios: ['rgba(255, 168, 76, 0.34)', 'rgba(64, 198, 255, 0.30)', 'rgba(130, 110, 255, 0.24)'],
    crystal: ['rgba(44, 230, 168, 0.34)', 'rgba(56, 210, 255, 0.30)', 'rgba(110, 255, 210, 0.24)'],
    forge: ['rgba(255, 108, 62, 0.36)', 'rgba(255, 194, 72, 0.30)', 'rgba(190, 62, 128, 0.26)'],
    citadel: ['rgba(210, 104, 255, 0.36)', 'rgba(92, 152, 255, 0.30)', 'rgba(255, 178, 110, 0.24)'],
    andromeda: ['rgba(0, 245, 212, 0.34)', 'rgba(220, 62, 255, 0.30)', 'rgba(65, 130, 255, 0.26)'],
  };
  const pal = palettes[realm];
  const textures = [
    createNebulaCloudTexture(pal[0], pal[1], 1),
    createNebulaCloudTexture(pal[1], pal[2], 2),
    createNebulaCloudTexture(pal[2], pal[0], 3),
  ];

  const group = new THREE.Group();
  group.name = `VolumetricNebulaField_${realm}`;
  const clouds: VolumetricNebulaCloud[] = [];
  const materials: THREE.SpriteMaterial[] = [];

  let seed = realm.charCodeAt(0) * 1337 + 5521;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const tex = textures[i % textures.length];
    const baseOpacity = 0.08 + rand() * 0.11;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    const angle = rand() * Math.PI * 2;
    const dist = 360 + rand() * 2150;
    const y = (rand() - 0.5) * 680;
    const scale = 280 + rand() * 520;
    sprite.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
    sprite.scale.set(scale * (1.0 + rand() * 0.45), scale, 1);
    mat.rotation = rand() * Math.PI * 2;
    group.add(sprite);
    materials.push(mat);
    clouds.push({
      sprite,
      baseOpacity,
      rotSpeed: (rand() - 0.5) * 0.035,
      baseRadius: scale * 0.5,
    });
  }

  return { group, clouds, textures, materials };
}

/**
 * Updates nebula cloud slow rotation and smooth proximity fade so flying
 * straight through a 3D gas cloud feels volumetric without harsh pop-in.
 */
export function updateVolumetricNebulaField(
  rig: VolumetricNebulaFieldRig | null,
  shipPos: THREE.Vector3,
  dt: number,
): void {
  if (!rig) return;
  for (const c of rig.clouds) {
    c.sprite.material.rotation += dt * c.rotSpeed;
    const d = shipPos.distanceTo(c.sprite.position);
    const nearFade = THREE.MathUtils.smoothstep(d, c.baseRadius * 0.25, c.baseRadius * 1.15);
    c.sprite.material.opacity = c.baseOpacity * (0.22 + 0.78 * nearFade);
  }
}

export function disposeVolumetricNebulaField(rig: VolumetricNebulaFieldRig): void {
  for (const m of rig.materials) m.dispose();
  for (const t of rig.textures) t.dispose();
}

export interface CockpitInteriorRig {
  group: THREE.Group;
  flightStickPivot: THREE.Group;
  throttlePivot: THREE.Group;
  horizonBar: THREE.Mesh;
  boostBarFill: THREE.Mesh;
  hullBarFill: THREE.Mesh;
  hullBarMat: THREE.MeshBasicMaterial;
  alertLedMat: THREE.MeshBasicMaterial;
  mfdGlowMat: THREE.MeshBasicMaterial;
}

/**
 * Builds an immersive first-person 3D starship cockpit interior (Star Citizen /
 * Elite Dangerous inspired) with titanium canopy struts, sculpted dashboard,
 * 3 holographic MFD panels, animated HOTAS flight stick & throttle lever.
 */
export function createCockpitInterior(hullBump: THREE.CanvasTexture): CockpitInteriorRig {
  const group = new THREE.Group();
  group.name = 'ASTRAEA_CockpitInterior';

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x182235,
    roughness: 0.42,
    metalness: 0.82,
    bumpMap: hullBump,
    bumpScale: 0.015,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2b3b58,
    roughness: 0.32,
    metalness: 0.88,
  });
  const darkConsoleMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    roughness: 0.55,
    metalness: 0.5,
  });
  const mfdGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38d9f5,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mfdBorderMat = new THREE.MeshBasicMaterial({
    color: 0x5be8ff,
    transparent: true,
    opacity: 0.72,
  });
  const alertLedMat = new THREE.MeshBasicMaterial({
    color: 0x2ce6a8,
  });

  // 1. Main angled lower dashboard deck
  const dashMain = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.95), frameMat);
  dashMain.position.set(0, -0.78, -1.25);
  dashMain.rotation.x = 0.22;
  group.add(dashMain);

  const dashGlareShield = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.06, 0.52), trimMat);
  dashGlareShield.position.set(0, -0.58, -1.32);
  dashGlareShield.rotation.x = 0.14;
  group.add(dashGlareShield);

  // Side consoles (left & right)
  for (const side of [-1, 1]) {
    const sideDesk = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 1.35), darkConsoleMat);
    sideDesk.position.set(side * 1.08, -0.74, -0.72);
    sideDesk.rotation.z = side * 0.22;
    group.add(sideDesk);

    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 1.15), mfdBorderMat);
    sideAccent.position.set(side * 0.89, -0.61, -0.72);
    group.add(sideAccent);
  }

  // 2. Titanium Canopy Struts (A-pillars + upper bow arch) framing deep space
  const strutGeo = new THREE.BoxGeometry(0.055, 1.78, 0.07);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(strutGeo, frameMat);
    pillar.position.set(side * 1.18, 0.16, -1.16);
    pillar.rotation.z = side * 0.24;
    pillar.rotation.x = -0.18;
    group.add(pillar);

    // Secondary outer wing shoulder visible through lower side glass
    const noseShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 1.8), trimMat);
    noseShoulder.position.set(side * 1.55, -0.68, -2.55);
    noseShoulder.rotation.y = side * 0.16;
    group.add(noseShoulder);
  }

  const topArch = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.065, 0.08), frameMat);
  topArch.position.set(0, 0.98, -1.02);
  group.add(topArch);

  // Subtle holographic canopy status strip on upper arch
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.02), alertLedMat);
  topLed.position.set(0, 0.935, -1.01);
  group.add(topLed);

  // 3. Three Holographic MFD Panels (Left: Hull, Center: Horizon+Boost, Right: Systems)
  const makeMfdFrame = (x: number, y: number, z: number, rotY: number, w: number, h: number) => {
    const panel = new THREE.Group();
    panel.position.set(x, y, z);
    panel.rotation.y = rotY;
    panel.rotation.x = -0.16;

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mfdGlowMat);
    panel.add(glass);

    const topEdge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, 0.01), mfdBorderMat);
    topEdge.position.y = h * 0.5;
    const botEdge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, 0.01), mfdBorderMat);
    botEdge.position.y = -h * 0.5;
    panel.add(topEdge, botEdge);
    group.add(panel);
    return panel;
  };

  // Left MFD: Hull Integrity Gauge
  const leftMfd = makeMfdFrame(-0.66, -0.45, -1.16, 0.28, 0.44, 0.24);
  const hullBarMat = new THREE.MeshBasicMaterial({ color: 0x38f2d4 });
  const hullBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.036),
    new THREE.MeshBasicMaterial({ color: 0x102438, transparent: true, opacity: 0.7 }),
  );
  hullBarBg.position.set(0, -0.02, 0.005);
  leftMfd.add(hullBarBg);

  const hullBarFill = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.026), hullBarMat);
  hullBarFill.position.set(0, -0.02, 0.01);
  leftMfd.add(hullBarFill);

  // Center MFD: Artificial Horizon + Boost Capacitor
  const centerMfd = makeMfdFrame(0, -0.43, -1.24, 0, 0.56, 0.26);
  const horizonBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x8de8ff }),
  );
  horizonBar.position.set(0, 0.025, 0.01);
  centerMfd.add(horizonBar);

  const boostBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.022),
    new THREE.MeshBasicMaterial({ color: 0xf5a623 }),
  );
  boostBarFill.position.set(0, -0.075, 0.01);
  centerMfd.add(boostBarFill);

  // Right MFD: Tactical Telemetry Wavebars
  const rightMfd = makeMfdFrame(0.66, -0.45, -1.16, -0.28, 0.44, 0.24);
  for (let i = 0; i < 4; i++) {
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28 - i * 0.04, 0.012),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffa630 : 0x5be8ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    line.position.set(-0.02 * i, 0.055 - i * 0.038, 0.01);
    rightMfd.add(line);
  }

  // 4. Animated Right-Hand HOTAS Flight Stick
  const flightStickPivot = new THREE.Group();
  flightStickPivot.position.set(0.56, -0.78, -0.78);
  const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.07, 12), darkConsoleMat);
  flightStickPivot.add(stickBase);
  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.28, 10), frameMat);
  stickShaft.position.y = 0.15;
  flightStickPivot.add(stickShaft);
  const stickGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.07), trimMat);
  stickGrip.position.set(0, 0.29, -0.01);
  flightStickPivot.add(stickGrip);
  const stickTrigger = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.03, 0.02), alertLedMat);
  stickTrigger.position.set(0, 0.32, -0.042);
  flightStickPivot.add(stickTrigger);
  group.add(flightStickPivot);

  // 5. Animated Left-Hand Throttle Lever
  const throttlePivot = new THREE.Group();
  throttlePivot.position.set(-0.58, -0.78, -0.78);
  const thrArm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.04), frameMat);
  thrArm.position.y = 0.11;
  throttlePivot.add(thrArm);
  const thrHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.075), trimMat);
  thrHandle.position.set(0, 0.22, 0);
  throttlePivot.add(thrHandle);
  const thrGlow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.02), mfdBorderMat);
  thrGlow.position.set(0, 0.246, -0.02);
  throttlePivot.add(thrGlow);
  group.add(throttlePivot);

  // Soft interior cockpit ambient bounce light
  const cockpitLight = new THREE.PointLight(0x45c8ff, 0.9, 3.2, 2.0);
  cockpitLight.position.set(0, -0.15, -0.75);
  group.add(cockpitLight);

  group.visible = false;
  return {
    group,
    flightStickPivot,
    throttlePivot,
    horizonBar,
    boostBarFill,
    hullBarFill,
    hullBarMat,
    alertLedMat,
    mfdGlowMat,
  };
}

/**
 * Distinct extraterrestrial bio-crystalline Andromeda galaxy enemy vessels
 * (3-fold radial obsidian blades + magenta/cyan singularity core) so crossing
 * the Wormhole introduces visibly alien adversaries.
 */
export function createAlienEnemyMesh(
  archetype: EnemyArchetype,
  hullBump: THREE.CanvasTexture,
): EnemyMeshRig {
  const group = new THREE.Group();
  group.name = `AndromedaAlien_${archetype}`;
  const spinParts: THREE.Object3D[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissiveColors: number[] = [];

  const scale = archetype === 'dreadnought' ? 1.55 : archetype === 'orbiter' ? 1.18 : 0.96;
  const accentHex = archetype === 'dreadnought' ? 0xff3df0 : archetype === 'orbiter' ? 0x00f5d4 : 0x8d5bff;

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161224,
    bumpMap: hullBump,
    bumpScale: 0.04,
    roughness: 0.28,
    metalness: 0.88,
    emissive: 0x090516,
  });
  const bioGlowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.4,
  });
  hitFlashMaterials.push(obsidianMat, bioGlowMat);
  baseEmissiveColors.push(0x090516, accentHex);

  // Singularity crystal core
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.05 * scale, 0), bioGlowMat);
  group.add(coreMesh);
  spinParts.push(coreMesh);

  // 3-fold curved alien scythe wings
  const wingRing = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.45 * scale, 3.2 * scale, 5),
      obsidianMat,
    );
    blade.position.set(Math.cos(a) * 1.9 * scale, Math.sin(a) * 1.9 * scale, 0.2);
    blade.rotation.z = a - Math.PI * 0.5;
    blade.rotation.x = 0.25;
    wingRing.add(blade);

    const vein = new THREE.Mesh(
      new THREE.BoxGeometry(0.12 * scale, 2.2 * scale, 0.14 * scale),
      bioGlowMat,
    );
    vein.position.set(Math.cos(a) * 1.7 * scale, Math.sin(a) * 1.7 * scale, 0.35);
    vein.rotation.z = a - Math.PI * 0.5;
    wingRing.add(vein);
  }
  group.add(wingRing);
  spinParts.push(wingRing);

  // Counter-rotating alien halo
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.3 * scale, 0.12 * scale, 8, 24),
    bioGlowMat,
  );
  group.add(halo);
  spinParts.push(halo);

  const telegraphMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.4 * scale, 14, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff4df0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  telegraphMesh.position.z = 1.2 * scale;
  group.add(telegraphMesh);

  return {
    group,
    coreMesh,
    spinParts,
    telegraphMesh,
    hitFlashMaterials,
    baseEmissiveColors,
  };
}

export interface PassingGalaxyItem {
  obj: THREE.Object3D;
  speed: number;
  rotSpeed: number;
  baseRadius: number;
  angle: number;
}

export interface WormholeJumpTunnelRig {
  mesh: THREE.Group;
  material: THREE.ShaderMaterial;
  capMaterial: THREE.ShaderMaterial;
  passingObjects: PassingGalaxyItem[];
  setMalfunctionIntensity: (v: number) => void;
}

function createSpiralGalaxyTexture(coreHex: string, armHex: string, seedOffset: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.clearRect(0, 0, size, size);

    // Soft outer galactic halo
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.46);
    halo.addColorStop(0.0, coreHex);
    halo.addColorStop(0.24, armHex);
    halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
    ctx.fill();

    // Crisp spiral arms composed of tiny star clusters
    let s = (7713 + seedOffset * 541) >>> 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const arms = 2 + (seedOffset % 2);
    for (let i = 0; i < 260; i++) {
      const arm = i % arms;
      const frac = Math.pow(rand(), 0.72);
      const r = 6 + frac * (size * 0.42);
      const theta = arm * ((Math.PI * 2) / arms) + frac * 4.2 + (rand() - 0.5) * 0.55;
      const x = cx + Math.cos(theta) * r;
      const y = cy + Math.sin(theta) * r * 0.62;
      const starR = 0.7 + (1 - frac) * 1.9;
      ctx.fillStyle = i % 5 === 0 ? '#ffffff' : coreHex;
      ctx.globalAlpha = 0.35 + (1 - frac) * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, starR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Calm, cinematic, eye-friendly intergalactic Wormhole transit corridor:
 * opaque deep-cosmos enclosure with passing spiral galaxies, soft nebula dust,
 * and drifting ancient shipwreck silhouettes flying past the cockpit window
 * (zero harsh hypnotic stripes) while blocking 100% of the outside universe.
 */
export function createWormholeJumpTunnel(): WormholeJumpTunnelRig {
  const group = new THREE.Group();
  group.name = 'WormholeJumpTunnel';

  // Calm deep-void opaque enclosure cylinder (blocks outside scene cleanly without eye strain)
  const geo = new THREE.CylinderGeometry(16, 12, 130, 32, 1, true);
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0, -58);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.NormalBlending,
    depthTest: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uMalfunction: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDepth;
      void main() {
        vUv = uv;
        vDepth = clamp(-position.z / 120.0, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMalfunction;
      varying vec2 vUv;
      varying float vDepth;
      void main() {
        float ang = vUv.x * 6.2831853;
        // Very soft, slow-breathing deep intergalactic nebula haze (no hypnotic stripes)
        float hazeA = 0.5 + 0.5 * sin(ang * 2.0 + vDepth * 3.0 - uTime * 0.9);
        float hazeB = 0.5 + 0.5 * cos(ang * 3.0 - vDepth * 4.0 - uTime * 0.6);
        vec3 deepSpace = vec3(0.014, 0.022, 0.055);
        vec3 nebCool = vec3(0.04, 0.14, 0.24) * hazeA * 0.65;
        vec3 nebWarm = vec3(0.14, 0.05, 0.22) * hazeB * 0.55;
        vec3 alertRed = vec3(0.38, 0.06, 0.04) * uMalfunction * (0.55 + 0.45 * sin(uTime * 16.0));
        vec3 col = deepSpace + nebCool + nebWarm + alertRed;
        // Gentle luminous horizon pull at the far end
        col += vec3(0.12, 0.34, 0.46) * smoothstep(0.68, 1.0, vDepth) * 0.65;
        gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
      }
    `,
  });

  const wallMesh = new THREE.Mesh(geo, material);
  wallMesh.frustumCulled = false;
  group.add(wallMesh);

  // Sealed soft distant cosmic horizon end-cap (no harsh white strobe)
  const capGeo = new THREE.CircleGeometry(15, 32);
  const capMaterial = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    depthTest: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uMalfunction: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMalfunction;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        vec3 centerGlow = mix(vec3(0.22, 0.68, 0.78), vec3(0.85, 0.26, 0.18), uMalfunction);
        vec3 col = mix(centerGlow, vec3(0.015, 0.025, 0.06), smoothstep(0.04, 0.85, r));
        gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
      }
    `,
  });
  const capMesh = new THREE.Mesh(capGeo, capMaterial);
  capMesh.position.set(0, 0, -118);
  capMesh.frustumCulled = false;
  group.add(capMesh);

  // Passing Spiral Galaxies gliding smoothly past the cockpit
  const passingObjects: PassingGalaxyItem[] = [];
  const galaxyTexes = [
    createSpiralGalaxyTexture('rgba(255, 240, 200, 0.95)', 'rgba(80, 175, 255, 0.48)', 1),
    createSpiralGalaxyTexture('rgba(210, 255, 245, 0.95)', 'rgba(44, 230, 180, 0.45)', 2),
    createSpiralGalaxyTexture('rgba(255, 215, 248, 0.95)', 'rgba(182, 92, 255, 0.46)', 3),
    createSpiralGalaxyTexture('rgba(255, 232, 185, 0.95)', 'rgba(255, 132, 72, 0.44)', 4),
  ];

  let seed = 4812;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 18; i++) {
    const mat = new THREE.SpriteMaterial({
      map: galaxyTexes[i % galaxyTexes.length],
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const angle = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const baseRadius = 5.4 + rand() * 5.8;
    const z = -10 - rand() * 105;
    const sc = 4.2 + rand() * 6.5;
    sprite.position.set(Math.cos(angle) * baseRadius, Math.sin(angle) * baseRadius, z);
    sprite.scale.set(sc * 1.35, sc, 1);
    mat.rotation = rand() * Math.PI * 2;
    sprite.frustumCulled = false;
    group.add(sprite);
    passingObjects.push({
      obj: sprite,
      speed: 36 + rand() * 26,
      rotSpeed: (rand() - 0.5) * 0.35,
      baseRadius,
      angle,
    });
  }

  // Drifting ancient broken ship debris silhouettes passing inside the intergalactic void
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0x3a465e,
    roughness: 0.72,
    metalness: 0.55,
    emissive: 0x160a08,
  });
  const debrisGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6238 });
  for (let i = 0; i < 6; i++) {
    const hull = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 2.8), debrisMat);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 1.4), debrisMat);
    fin.position.set(0.6, 0.45, 0.3);
    fin.rotation.z = 0.4;
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), debrisGlowMat);
    spark.position.set(-0.5, 0.1, -0.9);
    hull.add(plate, fin, spark);

    const angle = rand() * Math.PI * 2;
    const baseRadius = 4.8 + rand() * 4.4;
    const z = -18 - rand() * 95;
    hull.position.set(Math.cos(angle) * baseRadius, Math.sin(angle) * baseRadius, z);
    hull.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    hull.frustumCulled = false;
    group.add(hull);
    passingObjects.push({
      obj: hull,
      speed: 48 + rand() * 24,
      rotSpeed: (rand() - 0.5) * 1.4,
      baseRadius,
      angle,
    });
  }

  group.visible = false;
  return {
    mesh: group,
    material,
    capMaterial,
    passingObjects,
    setMalfunctionIntensity: (v: number) => {
      material.uniforms.uMalfunction.value = v;
      capMaterial.uniforms.uMalfunction.value = v;
    },
  };
}

export interface ShipWreckRig {
  group: THREE.Group;
  beaconLight: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  debrisPieces: THREE.Object3D[];
}

/**
 * Builds an explorable 3D derelict starship wreck floating in deep space:
 * split scorched fuselage, sheared wing, drifting hull plates, and a blinking SOS beacon.
 */
export function createShipWreckMesh(hullBump: THREE.CanvasTexture, seed = 1): ShipWreckRig {
  const group = new THREE.Group();
  group.name = `ShipWreck_${seed}`;

  const scorchedMat = new THREE.MeshStandardMaterial({
    color: 0x3b4558,
    bumpMap: hullBump,
    bumpScale: 0.05,
    roughness: 0.78,
    metalness: 0.62,
  });
  const charredMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e29,
    roughness: 0.9,
    metalness: 0.35,
  });
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xff6b38,
  });

  // Front broken hull half
  const frontHull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 9.5), scorchedMat);
  frontHull.position.set(-1.8, 0.4, -3.2);
  frontHull.rotation.set(0.18, 0.25, -0.32);
  group.add(frontHull);

  // Rear sheared engine section tilted away
  const rearHull = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 7.6, 10), charredMat);
  rearHull.rotation.x = Math.PI * 0.5;
  rearHull.position.set(3.4, -1.1, 4.6);
  rearHull.rotation.z = 0.55;
  group.add(rearHull);

  // Torn wing slab
  const tornWing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 3.4), scorchedMat);
  tornWing.position.set(-5.8, -0.8, -1.2);
  tornWing.rotation.set(0.28, -0.2, 0.45);
  group.add(tornWing);

  // Blinking SOS emergency salvage beacon + halo
  const beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), beaconMat);
  beaconLight.position.set(-0.8, 2.4, -2.5);
  group.add(beaconLight);

  const salvageRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.14, 8, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff9f40,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  salvageRing.rotation.x = Math.PI * 0.5;
  group.add(salvageRing);

  // Drifting loose armor plates orbiting the wreck
  const debrisPieces: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 1.8), scorchedMat);
    plate.position.set(Math.cos(a) * 8.5, (i % 2 === 0 ? 1 : -1) * 2.2, Math.sin(a) * 8.5);
    plate.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    group.add(plate);
    debrisPieces.push(plate);
  }

  return { group, beaconLight, beaconMat, debrisPieces };
}
