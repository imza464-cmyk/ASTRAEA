import * as THREE from 'three';
import { getPlanetOrbitCaptureRadius } from './odysseyStory';
import type { RealmId } from './spaceRules';

export type PlanetKind = 'gasGiant' | 'terran' | 'ice' | 'magma' | 'desert' | 'amethyst';

export function getPlanetEnvironmentTelemetry(kind: PlanetKind): string {
  switch (kind) {
    case 'terran':
      return '🌿 YAŞANABİLİR BİYOSFER · 21 °C · O₂ %21 · KUTUP AURORASI';
    case 'magma':
      return '🔥 AŞIRI KOŞUL: 1.480 K LAV FIRTINASI · YÜKSEK RADYASYON';
    case 'ice':
      return '❄ AŞIRI KOŞUL: -215 °C KRİYO FIRTINA · DERİN BUZUL';
    case 'desert':
      return '🏜 SERT KOŞUL: 68 °C SİLİKAT KUM FIRTINASI · KURAK';
    case 'gasGiant':
      return '🌀 AŞIRI BASINÇ: 920 km/s SÜPER FIRTINA · 420 BAR';
    case 'amethyst':
      return '⚡ AŞIRI KOŞUL: İYON FIRTINASI · 1.150 km/s AMETİST RÜZGARI';
  }
}

export interface CelestialAnimItem {
  spinMesh?: THREE.Object3D;
  spinSpeed?: number;
  cloudMesh?: THREE.Object3D;
  cloudSpeed?: number;
  orbitPivot?: THREE.Object3D;
  orbitSpeed?: number;
  shaderMat?: THREE.ShaderMaterial;
  keplerOrbit?: {
    group: THREE.Object3D;
    bodyInfo: PlanetBodyInfo;
    radius: number;
    y: number;
    angle: number;
    angularSpeed: number;
    ringMat?: THREE.ShaderMaterial;
  };
  cometOrbit?: {
    group: THREE.Object3D;
    rx: number;
    rz: number;
    yAmp: number;
    angle: number;
    speed: number;
    sunPos: THREE.Vector3;
  };
}

export interface StationInfo {
  name: string;
  position: THREE.Vector3;
  colorCss: string;
}

export interface PlanetBodyInfo {
  name: string;
  kind: PlanetKind;
  position: THREE.Vector3;
  radius: number;
  colorCss: string;
  orbitRingMat?: THREE.MeshBasicMaterial;
}

export interface RealmSolarSystem {
  group: THREE.Group;
  animItems: CelestialAnimItem[];
  textures: THREE.Texture[];
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
  sunDirection: THREE.Vector3;
  planetBodies: PlanetBodyInfo[];
  station: StationInfo;
}

const PLANET_BIOME_ID: Record<PlanetKind, number> = {
  terran: 0,
  gasGiant: 1,
  ice: 2,
  desert: 3,
  magma: 4,
  amethyst: 5,
};

const GLSL_NOISE_3D = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm4(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.06 + vec3(13.7, -9.2, 6.4);
      a *= 0.5;
    }
    return v;
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p = p * 2.08 + vec3(-7.3, 11.4, -5.1);
      a *= 0.5;
    }
    return v;
  }

  float ridged3(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    float w = 1.0;
    for (int i = 0; i < 3; i++) {
      float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
      n = n * n * w;
      w = clamp(n * 1.6, 0.0, 1.0);
      v += n * a;
      p = p * 2.18 + vec3(4.9, -12.3, 8.1);
      a *= 0.48;
    }
    return v;
  }
`;

/**
 * Photorealistic 3D procedural planet surface ShaderMaterial.
 * Zero UV pole pinching, analytic 3D tangent-plane normal perturbation,
 * physical day/night terminator with warm Rayleigh twilight scatter,
 * ocean/ice specular glint, Fresnel atmospheric rim, and nocturnal city/lava glow.
 */
function createPhotorealPlanetMaterial(
  kind: PlanetKind,
  seed: number,
  atmoColorHex: number,
  sunDir: THREE.Vector3,
  sunColorHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBiome: { value: PLANET_BIOME_ID[kind] },
      uSeed: { value: seed },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(sunColorHex) },
      uAtmoColor: { value: new THREE.Color(atmoColorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldRight;
      varying vec3 vWorldUp;
      varying vec3 vWorldFwd;

      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vWorldRight = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWorldUp = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vWorldFwd = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform int uBiome;
      uniform float uSeed;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAtmoColor;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldRight;
      varying vec3 vWorldUp;
      varying vec3 vWorldFwd;

      ${GLSL_NOISE_3D}

      // Unified height field for analytic normal perturbation per biome
      float sampleHeight(vec3 p, vec3 sOff) {
        if (uBiome == 0) {
          // Terran: warped continents + sharp alpine mountain ridges
          vec3 q = p * 2.25 + sOff;
          float warp = fbm3(q * 1.45 + vec3(3.1, -2.4, 5.2));
          float cont = fbm4(q + vec3(warp * 0.95));
          float land = max(0.0, cont - 0.50);
          float mtns = ridged3(p * 7.8 + sOff * 1.3) * smoothstep(0.05, 0.24, land);
          return land * 1.35 + mtns * 0.72;
        }
        if (uBiome == 1 || uBiome == 5) {
          // Gas & Amethyst giants: soft cloud-top altitude bands + eddy swells
          float swirl = fbm3(p * 3.8 + sOff);
          float lat = p.y * 6.5 + (swirl - 0.5) * 1.85;
          float bands = sin(lat * 3.1) * 0.5 + 0.5;
          float eddies = fbm3(vec3(p.x * 6.2, p.y * 12.0, p.z * 6.2) + sOff + vec3(swirl * 1.4));
          return bands * 0.35 + eddies * 0.25;
        }
        if (uBiome == 2) {
          // Cryo-ice: smooth glacial plates cut by sharp tectonic rifts
          float rifts = ridged3(p * 6.8 + sOff);
          float plates = fbm4(p * 3.2 + sOff);
          return plates * 0.55 - smoothstep(0.68, 0.92, rifts) * 0.75;
        }
        if (uBiome == 3) {
          // Martian desert: rugged highlands, monumental canyon rifts & craters
          float macro = fbm4(p * 2.8 + sOff);
          float ridges = ridged3(p * 6.5 + sOff * 0.8);
          float canyon = smoothstep(0.72, 0.95, ridged3(p * 3.9 + sOff * 1.7));
          return macro * 0.7 + ridges * 0.45 - canyon * 0.85;
        }
        // Magma: fractured jagged basalt tectonic plates separated by recessed lava channels
        float crust = ridged3(p * 5.2 + sOff);
        float rough = fbm4(p * 7.4 + sOff * 1.2);
        return smoothstep(0.28, 0.62, crust) * 0.75 + rough * 0.35;
      }

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 sOff = vec3(
          sin(uSeed * 1.31) * 7.5,
          cos(uSeed * 0.77) * 7.5,
          sin(uSeed * 2.13) * 7.5
        );

        vec3 Ngeom = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Analytic 3D finite-difference surface gradient for crisp topographic relief
        float eps = 0.012;
        float h0 = sampleHeight(p, sOff);
        float hx = sampleHeight(normalize(p + vec3(eps, 0.0, 0.0)), sOff);
        float hy = sampleHeight(normalize(p + vec3(0.0, eps, 0.0)), sOff);
        float hz = sampleHeight(normalize(p + vec3(0.0, 0.0, eps)), sOff);
        vec3 localGrad = vec3(hx - h0, hy - h0, hz - h0) / eps;

        // Transform gradient into world space and project onto tangent plane
        vec3 worldGrad =
          vWorldRight * localGrad.x +
          vWorldUp * localGrad.y +
          vWorldFwd * localGrad.z;
        vec3 tangentGrad = worldGrad - Ngeom * dot(worldGrad, Ngeom);

        float bumpStrength = 0.22;
        if (uBiome == 1 || uBiome == 5) bumpStrength = 0.07;
        else if (uBiome == 3) bumpStrength = 0.24;
        else if (uBiome == 4) bumpStrength = 0.30;
        else if (uBiome == 2) bumpStrength = 0.26;

        vec3 N = normalize(Ngeom - tangentGrad * bumpStrength);

        vec3 albedo = vec3(0.5);
        vec3 emissive = vec3(0.0);
        float specMask = 0.0;
        float specPower = 48.0;
        float atmoStrength = 0.78;
        float NdotLgeom = dot(Ngeom, L);

        if (uBiome == 0) {
          // ── TERRAN LIVING EXOPLANET ──
          vec3 q = p * 2.25 + sOff;
          float warp = fbm3(q * 1.45 + vec3(3.1, -2.4, 5.2));
          float cont = fbm4(q + vec3(warp * 0.95));
          float detail = fbm3(p * 11.5 + sOff * 1.9);
          float mtns = ridged3(p * 7.8 + sOff * 1.3);
          float absLat = abs(p.y);
          float polarIce = smoothstep(0.76, 0.90, absLat + (detail - 0.5) * 0.14);

          if (cont < 0.50) {
            // Deep bathymetry ocean -> turquoise continental shelf
            float depthT = clamp(cont / 0.50, 0.0, 1.0);
            vec3 abyss = vec3(0.014, 0.055, 0.145);
            vec3 pelagic = vec3(0.035, 0.145, 0.32);
            vec3 shelf = vec3(0.08, 0.40, 0.52);
            albedo = mix(abyss, pelagic, smoothstep(0.18, 0.78, depthT));
            albedo = mix(albedo, shelf, smoothstep(0.84, 0.995, depthT));
            // Smooth ocean normals with subtle micro-ripple
            N = normalize(mix(Ngeom, N, 0.14));
            specMask = 0.92;
            specPower = 72.0;
          } else {
            // Continents: coastline -> emerald forests -> arid deserts -> rocky peaks -> alpine snow
            float elev = clamp((cont - 0.50) * 3.1, 0.0, 1.0);
            float humidity = fbm3(p * 3.6 + sOff * 2.3 + vec3(4.0, -1.5, 2.0));
            float aridBand = exp(-pow((absLat - 0.34) * 3.8, 2.0)) * smoothstep(0.32, 0.72, 1.0 - humidity);

            vec3 coastSand = vec3(0.56, 0.52, 0.38);
            vec3 forest = mix(vec3(0.09, 0.26, 0.12), vec3(0.19, 0.39, 0.16), detail);
            vec3 savanna = vec3(0.46, 0.44, 0.22);
            vec3 desert = mix(vec3(0.66, 0.52, 0.32), vec3(0.78, 0.62, 0.40), detail);
            vec3 rock = mix(vec3(0.30, 0.27, 0.25), vec3(0.45, 0.42, 0.39), mtns);
            vec3 snow = vec3(0.88, 0.93, 0.98);

            albedo = mix(coastSand, forest, smoothstep(0.0, 0.08, elev));
            albedo = mix(albedo, savanna, smoothstep(0.28, 0.62, aridBand) * 0.65);
            albedo = mix(albedo, desert, smoothstep(0.45, 0.80, aridBand));
            float mtnMask = smoothstep(0.42, 0.76, elev * 0.7 + mtns * 0.55);
            albedo = mix(albedo, rock, mtnMask);
            float snowMask = smoothstep(0.68, 0.88, elev * 0.65 + mtns * 0.52 + absLat * 0.25);
            albedo = mix(albedo, snow, snowMask);
            specMask = snowMask * 0.28;
            specPower = 26.0;

            // Nocturnal golden city light clusters on habitable coastal/lowland regions
            float nightFactor = smoothstep(0.04, -0.20, NdotLgeom);
            if (nightFactor > 0.01 && elev < 0.48 && absLat < 0.68) {
              float cityCluster = fbm3(p * 18.0 + sOff * 3.1);
              float citySparks = hash31(floor(p * 95.0 + sOff));
              float coastBoost = 1.0 - smoothstep(0.0, 0.28, elev);
              float lights = smoothstep(0.60, 0.82, cityCluster + coastBoost * 0.14) *
                             smoothstep(0.46, 0.94, citySparks);
              vec3 cityCol = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.90, 0.66), citySparks);
              emissive += cityCol * lights * nightFactor * 1.45;
            }
          }

          // Crisp polar ice caps + luminous polar aurora borealis over habitable worlds
          if (polarIce > 0.01) {
            vec3 iceCol = vec3(0.84, 0.90, 0.96);
            albedo = mix(albedo, iceCol, polarIce);
            specMask = mix(specMask, 0.36, polarIce);
            emissive *= (1.0 - polarIce);
          }
          float auroraBand = exp(-pow((absLat - 0.78) * 16.0, 2.0));
          float auroraWave = 0.5 + 0.5 * sin(p.x * 14.0 + p.z * 11.0 + uTime * 1.4);
          float auroraNight = smoothstep(0.15, -0.25, NdotLgeom);
          emissive += mix(vec3(0.12, 0.95, 0.65), vec3(0.32, 0.65, 1.0), auroraWave) *
                      auroraBand * auroraWave * auroraNight * 0.68;
          atmoStrength = 0.85;
        } else if (uBiome == 1 || uBiome == 5) {
          // ── BANDED GAS GIANT & AMETHYST SUPER-GIANT ──
          float tFlow = uTime * 0.012;
          vec3 flowP = vec3(p.x * 2.8, p.y * 5.2, p.z * 2.8) + sOff;
          float warp1 = fbm3(flowP + vec3(tFlow, 0.0, -tFlow));
          float warp2 = fbm3(flowP * 2.1 + vec3(warp1 * 1.9, -warp1 * 0.8, warp1 * 1.3));
          float lat = p.y + (warp1 - 0.5) * 0.24 + (warp2 - 0.5) * 0.11;

          // Swirling Great Anticyclonic Storm centered near mid-southern latitude
          vec3 stormCenter = normalize(vec3(0.55, -0.26, 0.79));
          vec3 dp = p - stormCenter;
          float stormDist = length(vec3(dp.x * 0.65, dp.y * 1.55, dp.z * 0.65));
          float stormMask = smoothstep(0.26, 0.02, stormDist);
          float stormAngle = atan(dp.y * 1.55, dp.x * 0.65) + (1.0 - stormDist * 3.0) * 3.8;
          float stormSpiral = sin(stormAngle * 3.0 + warp2 * 5.0) * 0.5 + 0.5;

          float band1 = sin(lat * 15.0 + warp2 * 2.4) * 0.5 + 0.5;
          float band2 = cos(lat * 28.0 - warp1 * 3.6) * 0.5 + 0.5;
          float polar = smoothstep(0.68, 0.96, abs(p.y));

          if (uBiome == 1) {
            vec3 cream = vec3(0.92, 0.82, 0.65);
            vec3 ochre = vec3(0.76, 0.52, 0.30);
            vec3 rust = vec3(0.56, 0.27, 0.17);
            vec3 slate = vec3(0.22, 0.30, 0.44);
            albedo = mix(ochre, cream, band1);
            albedo = mix(albedo, rust, smoothstep(0.42, 0.86, band2) * 0.55);
            albedo = mix(albedo, cream * 1.05, smoothstep(0.66, 0.92, warp2) * 0.38);
            albedo = mix(albedo, slate, polar * 0.82);

            vec3 stormCol = mix(vec3(0.76, 0.30, 0.18), vec3(0.97, 0.83, 0.60), stormSpiral * 0.7 + 0.2);
            albedo = mix(albedo, stormCol, stormMask * 0.9);
          } else {
            vec3 lilac = vec3(0.74, 0.52, 0.96);
            vec3 royal = vec3(0.36, 0.18, 0.62);
            vec3 deepIndigo = vec3(0.11, 0.08, 0.26);
            vec3 pearl = vec3(0.88, 0.78, 1.0);
            albedo = mix(royal, lilac, band1);
            albedo = mix(albedo, deepIndigo, smoothstep(0.45, 0.88, band2) * 0.62);
            albedo = mix(albedo, pearl, smoothstep(0.68, 0.92, warp2) * 0.42);
            albedo = mix(albedo, vec3(0.08, 0.12, 0.28), polar * 0.78);

            vec3 stormCol = mix(vec3(0.55, 0.22, 0.86), vec3(0.95, 0.86, 1.0), stormSpiral);
            albedo = mix(albedo, stormCol, stormMask * 0.88);
          }
          specMask = 0.12;
          specPower = 18.0;
          atmoStrength = 0.85;
        } else if (uBiome == 2) {
          // ── CRYO-ICE WORLD (EUROPA / ENCELADUS) ──
          float plates = fbm4(p * 3.4 + sOff);
          float fine = fbm3(p * 12.0 + sOff * 1.4);
          float riftsA = ridged3(p * 6.8 + sOff);
          float riftsB = ridged3(p * 13.5 + sOff * 2.2);
          float crack = smoothstep(0.72, 0.93, riftsA) + smoothstep(0.78, 0.96, riftsB) * 0.55;
          crack = clamp(crack, 0.0, 1.0);

          vec3 snowIce = vec3(0.84, 0.93, 0.99);
          vec3 glacierBlue = vec3(0.46, 0.72, 0.88);
          vec3 mineralStreak = vec3(0.42, 0.34, 0.36);
          vec3 deepCrevasse = vec3(0.06, 0.24, 0.42);

          albedo = mix(glacierBlue, snowIce, smoothstep(0.28, 0.76, plates * 0.75 + fine * 0.25));
          albedo = mix(albedo, mineralStreak, smoothstep(0.55, 0.74, riftsA) * 0.32);
          albedo = mix(albedo, deepCrevasse, crack);
          // Faint sub-surface cryo-ocean shimmer in deepest tectonic fissures
          emissive = vec3(0.08, 0.58, 0.85) * smoothstep(0.65, 1.0, crack) * 0.42;
          specMask = mix(0.65, 0.15, crack);
          specPower = 56.0;
          atmoStrength = 0.72;
        } else if (uBiome == 3) {
          // ── DESERT CANYON WORLD (MARS / ARRAKIS) ──
          float macro = fbm4(p * 2.8 + sOff);
          float detail = fbm3(p * 11.0 + sOff * 1.7);
          float canyon = smoothstep(0.70, 0.94, ridged3(p * 3.9 + sOff * 1.7));
          float polarFrost = smoothstep(0.85, 0.95, abs(p.y) + (detail - 0.5) * 0.08);

          vec3 darkBasalt = vec3(0.28, 0.16, 0.12);
          vec3 terracotta = vec3(0.68, 0.34, 0.18);
          vec3 ochreDust = vec3(0.84, 0.57, 0.32);
          vec3 canyonFloor = vec3(0.22, 0.11, 0.08);

          albedo = mix(darkBasalt, terracotta, smoothstep(0.28, 0.62, macro));
          albedo = mix(albedo, ochreDust, smoothstep(0.56, 0.84, macro * 0.65 + detail * 0.45));
          albedo = mix(albedo, canyonFloor, canyon * 0.82);
          albedo = mix(albedo, vec3(0.86, 0.82, 0.78), polarFrost * 0.85);
          specMask = polarFrost * 0.22;
          specPower = 20.0;
          atmoStrength = 0.64;
        } else {
          // ── VOLCANIC MAGMA WORLD ──
          float r1 = ridged3(p * 5.2 + sOff);
          float r2 = ridged3(p * 11.2 + sOff * 1.8);
          float crust = fbm4(p * 6.8 + sOff * 1.1);
          float lavaChannel = 1.0 - smoothstep(0.14, 0.46, r1);
          float hotCore = 1.0 - smoothstep(0.05, 0.24, r1);
          float microCrack = (1.0 - smoothstep(0.06, 0.22, r2)) * 0.55;
          float lava = clamp(lavaChannel + microCrack, 0.0, 1.0);
          float pulse = 0.88 + 0.12 * sin(uTime * 2.2 + crust * 9.0);

          vec3 obsidian = vec3(0.09, 0.075, 0.08);
          vec3 ashRock = vec3(0.22, 0.16, 0.14);
          albedo = mix(obsidian, ashRock, smoothstep(0.32, 0.75, crust));
          albedo = mix(albedo, vec3(0.14, 0.05, 0.02), lava * 0.7);

          vec3 lavaGlow = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.58, 0.08), lava);
          lavaGlow = mix(lavaGlow, vec3(1.0, 0.96, 0.72), hotCore);
          emissive = lavaGlow * lava * 1.95 * pulse;
          specMask = (1.0 - lava) * 0.22;
          specPower = 28.0;
          atmoStrength = 0.82;
        }

        // Physical high-contrast deep-space lighting
        float NdotL = dot(N, L);
        float dayMask = smoothstep(-0.08, 0.16, NdotLgeom);
        float diffuse = max(NdotL, 0.0) * smoothstep(-0.14, 0.08, NdotLgeom);

        // Warm Rayleigh twilight band hugging the day/night terminator
        float twilightBand = exp(-pow((NdotLgeom - 0.02) * 6.8, 2.0));
        vec3 sunsetCol = mix(vec3(1.0, 0.44, 0.16), uAtmoColor, 0.32);

        // Subtle starlight ambient bounce so night silhouettes remain readable yet dramatic
        vec3 ambient = albedo * vec3(0.022, 0.032, 0.056);
        vec3 lit = ambient + albedo * uSunColor * diffuse * 1.18;
        lit += albedo * sunsetCol * twilightBand * 0.24 * atmoStrength;

        // Crisp Blinn-Phong solar specular reflection on oceans & ice sheets
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), specPower) * specMask * dayMask;
        lit += uSunColor * spec * 0.85;

        // Physically directional Fresnel atmospheric limb scatter (bright on sunlit limb, dark on night limb)
        float fresnel = pow(clamp(1.0 - clamp(dot(Ngeom, V), 0.0, 1.0), 0.0, 1.0), 3.2);
        float sunLimb = smoothstep(-0.28, 0.45, NdotLgeom);
        vec3 rimCol = mix(uAtmoColor, sunsetCol, twilightBand * 0.6);
        lit += rimCol * fresnel * sunLimb * atmoStrength * 0.64;

        // Add self-illuminated night city lights / molten lava fissures / cryo-veins
        lit += emissive;

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

/**
 * Animated 3D volumetric swirled cloud deck with trade-wind eddies,
 * daylight shading, warm sunset terminator glow, and night-side darkening.
 */
function createCloudDeckMaterial(
  seed: number,
  sunDir: THREE.Vector3,
  sunColorHex: number,
  tintHex = 0xf4f8ff,
  density = 1.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(sunColorHex) },
      uTint: { value: new THREE.Color(tintHex) },
      uDensity: { value: density },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uTint;
      uniform float uDensity;

      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 sOff = vec3(uSeed * 0.37, -uSeed * 0.21, uSeed * 0.53);
        float drift = uTime * 0.015;

        // Domain-warped trade-wind cyclone bands
        vec3 q = vec3(p.x * 2.8 + drift, p.y * 4.4, p.z * 2.8 - drift * 0.6) + sOff;
        float curl = fbm3(q);
        float swirl = fbm4(q * 1.45 + vec3(curl * 1.9, -curl * 1.1, curl * 1.5));
        float wisps = fbm3(p * 9.5 + sOff + vec3(curl * 1.6));

        float cloud = smoothstep(0.44, 0.80, swirl * 0.76 + wisps * 0.30) * uDensity;
        if (cloud < 0.015) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        float NdotL = dot(N, L);

        float lit = smoothstep(-0.14, 0.22, NdotL);
        float sunset = exp(-pow((NdotL - 0.01) * 6.0, 2.0));

        vec3 dayCol = uTint * uSunColor * (0.28 + 0.98 * max(NdotL, 0.0));
        vec3 nightCol = uTint * vec3(0.028, 0.038, 0.065);
        vec3 col = mix(nightCol, dayCol, lit);
        col += vec3(1.0, 0.48, 0.20) * sunset * 0.42;

        gl_FragColor = vec4(col, clamp(cloud * 0.82, 0.0, 0.86));
      }
    `,
  });
}

/**
 * Physically oriented Rayleigh atmospheric scattering halo (BackSide shell).
 * Brightens the sunlit horizon limb while keeping the night side deep black.
 */
function createAtmosphereHaloMaterial(
  colorHex: number,
  sunDir: THREE.Vector3,
  intensity = 0.85,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSunDir: { value: sunDir.clone().normalize() },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uSunDir;
      uniform float uIntensity;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = vWorldNormal / max(length(vWorldNormal), 0.0001);
        vec3 viewVec = cameraPosition - vWorldPos;
        vec3 V = viewVec / max(length(viewVec), 0.0001);
        vec3 L = normalize(uSunDir);

        // Physically inspired Rayleigh + Henyey-Greenstein Mie atmospheric scattering
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float ndotl = dot(N, L);
        float halo = pow(smoothstep(0.0, 0.58, ndotv), 2.35);

        // True geometric umbra extinction on the night hemisphere
        float sunMask = smoothstep(-0.24, 0.42, ndotl);
        float twilight = exp(-pow((ndotl + 0.02) * 5.2, 2.0));

        // Henyey-Greenstein Mie forward-scattering glare around the sunlit limb
        float cosTheta = clamp(dot(-V, L), -1.0, 1.0);
        float g = 0.72;
        float denom = max(0.05, 1.0 + g * g - 2.0 * g * cosTheta);
        float mie = (1.0 - g * g) / (4.0 * 3.14159 * pow(denom, 1.5));
        float mieGlow = clamp(mie * 0.42, 0.0, 1.35) * smoothstep(-0.12, 0.55, ndotl);

        vec3 rayleighCol = mix(uColor, vec3(1.0, 0.48, 0.20), twilight * 0.48);
        vec3 finalCol = rayleighCol * (1.05 + mieGlow * 0.35) + vec3(1.0, 0.90, 0.72) * mieGlow * 0.48;

        float alpha = clamp(halo * (0.04 + 0.96 * sunMask) * uIntensity * 0.48, 0.0, 0.72);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

/**
 * Photorealistic planetary ring shader featuring multi-band icy/dusty ringlets,
 * Cassini & Encke divisions, solar backscatter shimmer, AND exact analytic
 * ray-sphere eclipse shadow cast by the parent planet onto its own rings!
 */
function createPhotorealRingMaterial(
  innerRadius: number,
  outerRadius: number,
  innerColorHex: number,
  outerColorHex: number,
  planetCenter: THREE.Vector3,
  planetRadius: number,
  sunDir: THREE.Vector3,
  sunColorHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uInnerRadius: { value: innerRadius },
      uOuterRadius: { value: outerRadius },
      uInnerColor: { value: new THREE.Color(innerColorHex) },
      uOuterColor: { value: new THREE.Color(outerColorHex) },
      uPlanetCenter: { value: planetCenter.clone() },
      uPlanetRadius: { value: planetRadius },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(sunColorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInnerRadius;
      uniform float uOuterRadius;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform vec3 uPlanetCenter;
      uniform float uPlanetRadius;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      void main() {
        float dist = length(vLocalPos.xy);
        float t = clamp((dist - uInnerRadius) / max(0.001, uOuterRadius - uInnerRadius), 0.0, 1.0);

        // Smooth inner & outer ring taper
        float edgeFade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.88, t);

        // Authentic Cassini Division + narrow Encke Gap
        float cassini = 1.0 - smoothstep(0.55, 0.575, t) * (1.0 - smoothstep(0.625, 0.65, t)) * 0.92;
        float encke = 1.0 - smoothstep(0.83, 0.84, t) * (1.0 - smoothstep(0.855, 0.865, t)) * 0.72;

        // Multi-frequency fine icy ringlets
        float fine1 = 0.62 + 0.38 * sin(t * 95.0);
        float fine2 = 0.72 + 0.28 * cos(t * 240.0 + 1.4);
        float macro = 0.74 + 0.26 * sin(t * 21.0 - 0.6);
        float density = edgeFade * cassini * encke * fine1 * fine2 * macro;

        // Analytic ray-sphere eclipse shadow cast by parent planet onto its rings
        vec3 L = normalize(uSunDir);
        vec3 rel = vWorldPos - uPlanetCenter;
        float proj = dot(rel, L);
        float shadow = 1.0;
        if (proj < 0.0) {
          // Point is behind planet relative to sun; compute perpendicular distance to shadow axis
          vec3 perp = rel - L * proj;
          float perpDist = length(perp);
          shadow = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.06, perpDist);
        }

        // Subtle forward/back scattering phase brightness
        vec3 V = normalize(cameraPosition - vWorldPos);
        float phase = 0.82 + 0.28 * pow(max(dot(-V, L), 0.0), 3.0);

        vec3 baseCol = mix(uInnerColor, uOuterColor, smoothstep(0.15, 0.88, t));
        baseCol *= (0.85 + 0.25 * fine2);
        vec3 litCol = baseCol * uSunColor * phase * mix(0.045, 1.18, shadow);

        float alpha = clamp(density * 0.88, 0.0, 0.90);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(litCol, alpha);
      }
    `,
  });
}

/**
 * Photorealistic airless cratered moon shader with cellular impact basins,
 * bright ejecta rims, basaltic maria plains, and stark lunar terminator relief.
 */
function createCrateredMoonMaterial(
  baseColorHex: number,
  seed: number,
  sunDir: THREE.Vector3,
  sunColorHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uSeed: { value: seed },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(sunColorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldRight;
      varying vec3 vWorldUp;
      varying vec3 vWorldFwd;
      void main() {
        vLocalPos = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vWorldRight = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWorldUp = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vWorldFwd = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform float uSeed;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;

      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldRight;
      varying vec3 vWorldUp;
      varying vec3 vWorldFwd;

      ${GLSL_NOISE_3D}

      // 3D Voronoi cellular impact crater height function
      float craterLayer(vec3 p, float scale) {
        vec3 sp = p * scale;
        vec3 ip = floor(sp);
        vec3 fp = fract(sp);
        float minD = 1.6;
        for (int z = -1; z <= 1; z++) {
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec3 neighbor = vec3(float(x), float(y), float(z));
              vec3 jitter = hash33(ip + neighbor);
              vec3 diff = neighbor + jitter - fp;
              float d = length(diff);
              minD = min(minD, d);
            }
          }
        }
        // Bowl depression + crisp raised ejecta rim
        float bowl = smoothstep(0.18, 0.42, minD) - 1.0;
        float rim = exp(-pow((minD - 0.42) * 11.0, 2.0)) * 0.36;
        return bowl * 0.55 + rim;
      }

      float moonHeight(vec3 p, vec3 sOff) {
        float maria = fbm3(p * 2.4 + sOff);
        float c1 = craterLayer(p + sOff * 0.1, 4.6);
        float c2 = craterLayer(p - sOff * 0.15, 9.8) * 0.48;
        float regolith = fbm3(p * 14.0 + sOff) * 0.16;
        return maria * 0.45 + c1 * 0.65 + c2 + regolith;
      }

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 sOff = vec3(uSeed * 0.41, -uSeed * 0.29, uSeed * 0.67);
        vec3 Ngeom = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);

        float eps = 0.018;
        float h0 = moonHeight(p, sOff);
        float hx = moonHeight(normalize(p + vec3(eps, 0.0, 0.0)), sOff);
        float hy = moonHeight(normalize(p + vec3(0.0, eps, 0.0)), sOff);
        float hz = moonHeight(normalize(p + vec3(0.0, 0.0, eps)), sOff);
        vec3 localGrad = vec3(hx - h0, hy - h0, hz - h0) / eps;
        vec3 grad =
          vWorldRight * localGrad.x +
          vWorldUp * localGrad.y +
          vWorldFwd * localGrad.z;
        vec3 tangentGrad = grad - Ngeom * dot(grad, Ngeom);
        vec3 N = normalize(Ngeom - tangentGrad * 0.28);

        float maria = smoothstep(0.32, 0.64, fbm3(p * 2.4 + sOff));
        vec3 darkMaria = uBaseColor * 0.52;
        vec3 highland = uBaseColor * 1.18;
        vec3 albedo = mix(darkMaria, highland, maria);
        albedo *= (0.85 + clamp(h0, -0.4, 0.6) * 0.38);

        float NdotL = max(dot(N, L), 0.0) * smoothstep(-0.10, 0.05, dot(Ngeom, L));
        vec3 col = albedo * vec3(0.032, 0.04, 0.06) + albedo * uSunColor * NdotL * 1.62;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Generates a high-resolution smooth radial solar corona & soft optical flare sprite
 * (zero blocky rectangles — pure soft trigonometric coronal streamers & halo rings).
 */
function createSunCoronaTexture(coreHex: number, outerHex: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const core = new THREE.Color(coreHex);
  const outer = new THREE.Color(outerHex);
  const cr = Math.round(core.r * 255);
  const cg = Math.round(core.g * 255);
  const cb = Math.round(core.b * 255);
  const or = Math.round(outer.r * 255);
  const og = Math.round(outer.g * 255);
  const ob = Math.round(outer.b * 255);

  // Soft exponential atmospheric corona glow
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.14, `rgba(${cr},${cg},${cb},0.92)`);
  grad.addColorStop(0.32, `rgba(${or},${og},${ob},0.46)`);
  grad.addColorStop(0.58, `rgba(${or},${og},${ob},0.14)`);
  grad.addColorStop(1.0, `rgba(${or},${og},${ob},0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate radial coronal plasma streamers (soft tapered wedges, no harsh rectangles)
  ctx.save();
  ctx.translate(half, half);
  ctx.globalCompositeOperation = 'lighter';
  const rayCount = 24;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 + Math.sin(i * 3.7) * 0.08;
    const len = half * (0.52 + (i % 3) * 0.14 + (i % 6 === 0 ? 0.12 : 0));
    const width = 0.04 + (i % 4) * 0.015;
    ctx.save();
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0.0, `rgba(${cr},${cg},${cb},0.22)`);
    rg.addColorStop(0.45, `rgba(${or},${og},${ob},0.08)`);
    rg.addColorStop(1.0, `rgba(${or},${og},${ob},0.0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, -len * width);
    ctx.lineTo(len, len * width);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Subtle horizontal anamorphic optical streak (soft gradient ellipse)
  ctx.scale(1.0, 0.045);
  const anamorphic = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.95);
  anamorphic.addColorStop(0.0, 'rgba(255,255,255,0.48)');
  anamorphic.addColorStop(0.35, `rgba(${cr},${cg},${cb},0.22)`);
  anamorphic.addColorStop(1.0, `rgba(${or},${og},${ob},0.0)`);
  ctx.fillStyle = anamorphic;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated boiling photosphere star with turbulent 3D plasma granulation,
 * dark magnetic sunspot umbrae, Eddington limb darkening, and radial corona.
 */
function createRadiantSun(
  radius: number,
  coreHex: number,
  coronaHex: number,
  textures: THREE.Texture[],
  disposables: Array<THREE.BufferGeometry | THREE.Material>,
  animItems: CelestialAnimItem[],
): THREE.Group {
  const group = new THREE.Group();
  const sphereGeo = new THREE.SphereGeometry(radius, 44, 32);
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uCorona: { value: new THREE.Color(coronaHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uCorona;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = normalize(vPos);
        float t = uTime * 0.16;
        // Domain-warped boiling photosphere convection cells
        vec3 q = vec3(
          fbm3(p * 3.8 + vec3(t, -t * 0.5, 0.0)),
          fbm3(p * 3.8 + vec3(-t * 0.4, t * 0.7, 2.3)),
          fbm3(p * 3.8 + vec3(1.7, 0.8, -t * 0.6))
        );
        float cells = fbm4(p * 7.2 + q * 1.45);
        float flare = ridged3(p * 5.2 + q * 1.1);
        float sunspots = smoothstep(0.24, 0.42, fbm3(p * 3.1 + vec3(2.4, -1.8, 0.7)));

        float mu = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
        // Physical solar limb darkening + bright hot chromosphere edge
        float limbDark = pow(mu, 0.42);
        float chromoRim = pow(1.0 - mu, 3.6);

        vec3 col = mix(uCorona * 0.78, uCore * 1.25, smoothstep(0.22, 0.82, cells));
        col += vec3(1.0, 0.98, 0.90) * smoothstep(0.68, 0.95, flare) * 0.62;
        col *= mix(0.45, 1.0, sunspots);
        col = mix(uCorona * 1.2, col, limbDark);
        col += uCorona * chromoRim * 1.35;

        gl_FragColor = vec4(col * 1.12, 1.0);
      }
    `,
  });
  const sunMesh = new THREE.Mesh(sphereGeo, sunMat);
  group.add(sunMesh);
  disposables.push(sphereGeo, sunMat);
  animItems.push({ shaderMat: sunMat });

  const coronaTex = createSunCoronaTexture(coreHex, coronaHex);
  textures.push(coronaTex);

  const glowMat = new THREE.SpriteMaterial({
    map: coronaTex,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(radius * 5.2, radius * 5.2, 1);
  group.add(glowSprite);
  disposables.push(glowMat);

  // Subtle horizontal anamorphic optical lens flare streak (NASA Eyes / SpaceEngine look)
  const flareCanvas = document.createElement('canvas');
  flareCanvas.width = 512;
  flareCanvas.height = 64;
  const fCtx = flareCanvas.getContext('2d');
  if (fCtx) {
    const grad = fCtx.createLinearGradient(0, 32, 512, 32);
    grad.addColorStop(0.0, 'rgba(120, 210, 255, 0)');
    grad.addColorStop(0.28, 'rgba(130, 215, 255, 0.14)');
    grad.addColorStop(0.46, 'rgba(255, 232, 185, 0.55)');
    grad.addColorStop(0.5, 'rgba(255, 252, 240, 0.92)');
    grad.addColorStop(0.54, 'rgba(255, 232, 185, 0.55)');
    grad.addColorStop(0.72, 'rgba(130, 215, 255, 0.14)');
    grad.addColorStop(1.0, 'rgba(120, 210, 255, 0)');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 22, 512, 20);
  }
  const flareTex = new THREE.CanvasTexture(flareCanvas);
  flareTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(flareTex);
  const flareMat = new THREE.SpriteMaterial({
    map: flareTex,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const flareSprite = new THREE.Sprite(flareMat);
  flareSprite.scale.set(radius * 10.2, radius * 0.85, 1);
  group.add(flareSprite);
  disposables.push(flareMat);

  return group;
}

interface MoonSpec {
  radius: number;
  dist: number;
  color: number;
  speed: number;
  tilt: number;
  seed: number;
  initialAngle?: number;
}

interface PlanetSpec {
  name: string;
  kind: PlanetKind;
  radius: number;
  position: [number, number, number];
  atmoColor: number;
  atmoIntensity?: number;
  spinSpeed: number;
  seed: number;
  axialTilt?: number;
  hasClouds?: boolean;
  cloudTint?: number;
  cloudDensity?: number;
  ring?: {
    inner: number;
    outer: number;
    innerColor: number;
    outerColor: number;
    tiltX: number;
    tiltY: number;
  };
  moons?: MoonSpec[];
}

function hexToCssColor(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function addPlanetToSystem(
  parent: THREE.Group,
  spec: PlanetSpec,
  sunPos: THREE.Vector3,
  sunColorHex: number,
  disposables: Array<THREE.BufferGeometry | THREE.Material>,
  animItems: CelestialAnimItem[],
  planetBodies: PlanetBodyInfo[],
): void {
  const planetGroup = new THREE.Group();
  const planetCenter = new THREE.Vector3(...spec.position);
  planetGroup.position.copy(planetCenter);

  // Subtle glowing 3D orbital entry boundary ring showing where orbit capture triggers
  const orbitEntryRadius = getPlanetOrbitCaptureRadius(spec.radius);
  const orbitRingGeo = new THREE.TorusGeometry(
    orbitEntryRadius,
    Math.max(1.3, spec.radius * 0.011),
    8,
    96,
  );
  const orbitRingMat = new THREE.MeshBasicMaterial({
    color: 0x38f2d4,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const orbitRingMesh = new THREE.Mesh(orbitRingGeo, orbitRingMat);
  orbitRingMesh.rotation.x = Math.PI * 0.48;
  orbitRingMesh.rotation.y = (spec.axialTilt ?? 0) * 0.65;
  planetGroup.add(orbitRingMesh);
  disposables.push(orbitRingGeo, orbitRingMat);

  const bodyInfo: PlanetBodyInfo = {
    name: spec.name,
    kind: spec.kind,
    position: planetCenter.clone(),
    radius: spec.radius,
    colorCss: hexToCssColor(spec.atmoColor),
    orbitRingMat,
  };
  planetBodies.push(bodyInfo);

  // Exact physical direction from this planet toward the realm's primary star!
  const localSunDir = new THREE.Vector3().subVectors(sunPos, planetCenter).normalize();

  // High-resolution smooth sphere for razor-sharp silhouettes
  const sphereGeo = new THREE.SphereGeometry(spec.radius, 64, 48);
  const planetMat = createPhotorealPlanetMaterial(
    spec.kind,
    spec.seed,
    spec.atmoColor,
    localSunDir,
    sunColorHex,
  );
  const sphere = new THREE.Mesh(sphereGeo, planetMat);
  if (spec.axialTilt) {
    sphere.rotation.z = spec.axialTilt;
  }
  planetGroup.add(sphere);
  disposables.push(sphereGeo, planetMat);
  animItems.push({ spinMesh: sphere, spinSpeed: spec.spinSpeed, shaderMat: planetMat });

  // Animated 3D volumetric swirled cloud deck
  if (spec.hasClouds) {
    const cloudGeo = new THREE.SphereGeometry(spec.radius * 1.017, 52, 36);
    const cloudMat = createCloudDeckMaterial(
      spec.seed + 71,
      localSunDir,
      sunColorHex,
      spec.cloudTint ?? 0xf4f8ff,
      spec.cloudDensity ?? 1.0,
    );
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    if (spec.axialTilt) {
      cloudMesh.rotation.z = spec.axialTilt;
    }
    planetGroup.add(cloudMesh);
    disposables.push(cloudGeo, cloudMat);
    animItems.push({
      cloudMesh,
      cloudSpeed: spec.spinSpeed * 1.38,
      shaderMat: cloudMat,
    });
  }

  // Physically directional outer Rayleigh atmospheric scattering halo
  const atmoGeo = new THREE.SphereGeometry(spec.radius * 1.11, 44, 32);
  const atmoMat = createAtmosphereHaloMaterial(
    spec.atmoColor,
    localSunDir,
    spec.atmoIntensity ?? 0.85,
  );
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  planetGroup.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // Planet-eclipse-shadowed multi-band planetary rings + 3D Instanced ice/rock ring belt
  let createdRingMat: THREE.ShaderMaterial | undefined;
  if (spec.ring) {
    const ringGeo = new THREE.RingGeometry(spec.ring.inner, spec.ring.outer, 128, 1);
    const ringMat = createPhotorealRingMaterial(
      spec.ring.inner,
      spec.ring.outer,
      spec.ring.innerColor,
      spec.ring.outerColor,
      planetCenter,
      spec.radius,
      localSunDir,
      sunColorHex,
    );
    createdRingMat = ringMat;
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = spec.ring.tiltX;
    ringMesh.rotation.y = spec.ring.tiltY;
    planetGroup.add(ringMesh);
    disposables.push(ringGeo, ringMat);

    // 3D Instanced planetary ring rock/ice particles inside the ring plane
    const rockCount = 180;
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: spec.ring.innerColor,
      roughness: 0.55,
      metalness: 0.25,
    });
    const instRocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    let rSeed = Math.floor(spec.seed * 97 + 13) >>> 0;
    const nextRand = () => {
      rSeed = (rSeed * 1664525 + 1013904223) >>> 0;
      return rSeed / 4294967296;
    };
    const span = spec.ring.outer - spec.ring.inner;
    for (let i = 0; i < rockCount; i++) {
      const a = nextRand() * Math.PI * 2;
      const dist = spec.ring.inner + nextRand() * span;
      const thick = (nextRand() - 0.5) * 8;
      dummy.position.set(Math.cos(a) * dist, Math.sin(a) * dist, thick);
      dummy.rotation.set(nextRand() * 6, nextRand() * 6, nextRand() * 6);
      const s = 1.6 + nextRand() * 3.8;
      dummy.scale.set(s, s * (0.6 + nextRand() * 0.6), s * (0.6 + nextRand() * 0.6));
      dummy.updateMatrix();
      instRocks.setMatrixAt(i, dummy.matrix);
    }
    instRocks.instanceMatrix.needsUpdate = true;
    const rockBeltPivot = new THREE.Group();
    rockBeltPivot.rotation.x = spec.ring.tiltX;
    rockBeltPivot.rotation.y = spec.ring.tiltY;
    rockBeltPivot.add(instRocks);
    planetGroup.add(rockBeltPivot);
    disposables.push(rockGeo, rockMat);
  }

  // Gentle Keplerian orbital motion (T^2 ~ a^3): inner worlds drift slightly faster
  const orbitR = Math.hypot(planetCenter.x, planetCenter.z);
  if (orbitR > 250) {
    const angularSpeed = 0.0038 / Math.pow(orbitR / 1000, 1.5);
    animItems.push({
      keplerOrbit: {
        group: planetGroup,
        bodyInfo,
        radius: orbitR,
        y: planetCenter.y,
        angle: Math.atan2(planetCenter.z, planetCenter.x),
        angularSpeed,
        ringMat: createdRingMat,
      },
    });
  }

  // Orbiting cratered photorealistic moons
  if (spec.moons) {
    for (const m of spec.moons) {
      const orbitPivot = new THREE.Group();
      orbitPivot.rotation.z = m.tilt;
      if (m.initialAngle !== undefined) {
        orbitPivot.rotation.y = m.initialAngle;
      }

      const moonGeo = new THREE.SphereGeometry(m.radius, 36, 28);
      const moonMat = createCrateredMoonMaterial(m.color, m.seed, localSunDir, sunColorHex);
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.position.set(m.dist, 0, 0);
      orbitPivot.add(moonMesh);
      planetGroup.add(orbitPivot);

      disposables.push(moonGeo, moonMat);
      animItems.push({ orbitPivot, orbitSpeed: m.speed });
    }
  }

  parent.add(planetGroup);
}

/**
 * Adds a monumental rotating O'Neill / Torus deep-space orbital station
 * with counter-rotating habitat rings, solar array wings, and docking beacons.
 */
function addOrbitalStationToSystem(
  parent: THREE.Group,
  realm: RealmId,
  accentHex: number,
  disposables: Array<THREE.BufferGeometry | THREE.Material>,
  animItems: CelestialAnimItem[],
): StationInfo {
  const stationDefs: Record<RealmId, { name: string; pos: [number, number, number] }> = {
    helios: { name: 'HELIOS İLERİ KARAKOLU', pos: [420, 95, -560] },
    crystal: { name: 'ZÜMRÜT GÖZLEMEVİ', pos: [-460, 110, -520] },
    forge: { name: 'DEMİRHANE TERSANESİ', pos: [480, -85, -490] },
    citadel: { name: 'ASTRAL KONSEY İSTASYONU', pos: [-440, 130, -540] },
    andromeda: { name: 'ANDROMEDA ÖNCÜ ÜSSÜ', pos: [460, 120, -520] },
  };
  const def = stationDefs[realm];
  const group = new THREE.Group();
  group.position.set(...def.pos);
  group.name = `OrbitalStation_${realm}`;

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xc2d0e4,
    roughness: 0.32,
    metalness: 0.78,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x26324a,
    roughness: 0.45,
    metalness: 0.65,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.3,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x16396b,
    emissive: 0x0a2248,
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.85,
  });
  disposables.push(hullMat, darkMat, glowMat, solarMat);

  // Central docking spire
  const spireGeo = new THREE.CylinderGeometry(5.5, 7.5, 62, 16);
  const spire = new THREE.Mesh(spireGeo, hullMat);
  group.add(spire);
  disposables.push(spireGeo);

  // Rotating outer habitat torus + spokes
  const ringPivotA = new THREE.Group();
  const outerTorusGeo = new THREE.TorusGeometry(32, 3.6, 12, 48);
  const outerTorus = new THREE.Mesh(outerTorusGeo, hullMat);
  outerTorus.rotation.x = Math.PI * 0.5;
  ringPivotA.add(outerTorus);

  const windowRingGeo = new THREE.TorusGeometry(32, 1.0, 8, 48);
  const windowRing = new THREE.Mesh(windowRingGeo, glowMat);
  windowRing.rotation.x = Math.PI * 0.5;
  windowRing.position.y = 3.2;
  ringPivotA.add(windowRing);

  const spokeGeo = new THREE.BoxGeometry(62, 2.2, 2.4);
  const spoke1 = new THREE.Mesh(spokeGeo, darkMat);
  const spoke2 = new THREE.Mesh(spokeGeo, darkMat);
  spoke2.rotation.y = Math.PI * 0.5;
  ringPivotA.add(spoke1, spoke2);
  group.add(ringPivotA);
  disposables.push(outerTorusGeo, windowRingGeo, spokeGeo);
  animItems.push({ spinMesh: ringPivotA, spinSpeed: 0.22 });

  // Counter-rotating lower industrial ring
  const ringPivotB = new THREE.Group();
  ringPivotB.position.y = -14;
  const innerTorusGeo = new THREE.TorusGeometry(19, 2.4, 10, 36);
  const innerTorus = new THREE.Mesh(innerTorusGeo, darkMat);
  innerTorus.rotation.x = Math.PI * 0.5;
  ringPivotB.add(innerTorus);
  group.add(ringPivotB);
  disposables.push(innerTorusGeo);
  animItems.push({ spinMesh: ringPivotB, spinSpeed: -0.34 });

  // Twin solar array wings
  const wingGeo = new THREE.BoxGeometry(44, 0.7, 11);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, solarMat);
    wing.position.set(side * 30, 18, 0);
    wing.rotation.x = 0.24;
    group.add(wing);
  }
  disposables.push(wingGeo);

  // Docking beacon core at top and bottom
  const beaconGeo = new THREE.SphereGeometry(2.6, 12, 10);
  const topBeacon = new THREE.Mesh(beaconGeo, glowMat);
  topBeacon.position.y = 33;
  const botBeacon = new THREE.Mesh(beaconGeo, glowMat);
  botBeacon.position.y = -33;
  group.add(topBeacon, botBeacon);
  disposables.push(beaconGeo);

  group.rotation.z = 0.14;
  parent.add(group);
  return {
    name: def.name,
    position: new THREE.Vector3(...def.pos),
    colorCss: hexToCssColor(accentHex),
  };
}

/**
 * Adds a Solar Comet gliding along a sweeping elliptical orbit with dual
 * blue ion-plasma & golden dust tails dynamically oriented away from the realm star.
 */
function addSolarCometToSystem(
  parent: THREE.Group,
  sunPos: THREE.Vector3,
  accentHex: number,
  disposables: Array<THREE.BufferGeometry | THREE.Material>,
  animItems: CelestialAnimItem[],
): void {
  const group = new THREE.Group();
  group.name = 'SolarComet';

  const nucleusGeo = new THREE.DodecahedronGeometry(4.2, 1);
  const nucleusMat = new THREE.MeshStandardMaterial({
    color: 0xd8f4ff,
    emissive: 0x55d8ff,
    emissiveIntensity: 0.9,
    roughness: 0.7,
    metalness: 0.1,
  });
  group.add(new THREE.Mesh(nucleusGeo, nucleusMat));

  const comaGeo = new THREE.SphereGeometry(10.5, 16, 12);
  const comaMat = new THREE.MeshBasicMaterial({
    color: 0x7ef2ff,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(comaGeo, comaMat));

  // Ion plasma tail pointing along +Z (oriented away from sun every frame)
  const ionGeo = new THREE.ConeGeometry(13, 185, 16, 1, true);
  ionGeo.rotateX(-Math.PI * 0.5);
  ionGeo.translate(0, 0, 96);
  const ionMat = new THREE.MeshBasicMaterial({
    color: 0x45d4ff,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(ionGeo, ionMat));

  // Broader warm dust tail slightly offset
  const dustGeo = new THREE.ConeGeometry(22, 135, 16, 1, true);
  dustGeo.rotateX(-Math.PI * 0.5);
  dustGeo.translate(6, 2, 72);
  const dustMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(dustGeo, dustMat));

  disposables.push(nucleusGeo, nucleusMat, comaGeo, comaMat, ionGeo, ionMat, dustGeo, dustMat);
  parent.add(group);

  animItems.push({
    cometOrbit: {
      group,
      rx: 1520,
      rz: 1120,
      yAmp: 220,
      angle: 0.85,
      speed: 0.045,
      sunPos: sunPos.clone(),
    },
  });
}

/**
 * Builds a complete, physically lit, multi-planet photorealistic solar system
 * tailored to each of the 4 realms in ASTRAEA: Kozmik Odise.
 */
export function createRealmSolarSystem(
  realmId: RealmId,
  _maxAnisotropy: number,
  hullBump: THREE.CanvasTexture,
): RealmSolarSystem {
  const group = new THREE.Group();
  group.name = `SolarSystem_${realmId}`;
  const animItems: CelestialAnimItem[] = [];
  const textures: THREE.Texture[] = [];
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];
  const planetBodies: PlanetBodyInfo[] = [];
  let sunPos = new THREE.Vector3(-30, 295, -780);

  if (realmId === 'helios') {
    // ── SAMANYOLU · ORİON KOLU (HELIOS EŞİĞİ) ──
    sunPos = new THREE.Vector3(-40, 360, -1240);
    const sunColor = 0xfff0d4;
    const sun = createRadiantSun(78, 0xfff8e2, 0xff9a38, textures, disposables, animItems);
    sun.position.copy(sunPos);
    group.add(sun);

    // Distant companion star shining from the far opposite Milky Way arm
    const farStar = createRadiantSun(56, 0xd8ecff, 0x4ca8ff, textures, disposables, animItems);
    farStar.position.set(-2150, 480, 1880);
    group.add(farStar);

    // 1. Aurelia Prime — Colossal Ringed Amber Gas Giant (grand upper-right Milky Way frontier)
    addPlanetToSystem(
      group,
      {
        name: 'AURELİA PRİME',
        kind: 'gasGiant',
        radius: 225,
        position: [610, 125, -1240],
        atmoColor: 0x74c6ff,
        atmoIntensity: 0.78,
        spinSpeed: 0.015,
        seed: 101,
        axialTilt: 0.22,
        ring: {
          inner: 288,
          outer: 510,
          innerColor: 0xf4cfa0,
          outerColor: 0x8cc0e8,
          tiltX: Math.PI * 0.43,
          tiltY: -0.24,
        },
        moons: [
          {
            radius: 34,
            dist: 555,
            color: 0xc2b8aa,
            speed: 0.11,
            tilt: 0.14,
            seed: 311,
            initialAngle: 2.35,
          },
          {
            radius: 22,
            dist: 385,
            color: 0xaac4d8,
            speed: 0.19,
            tilt: -0.18,
            seed: 319,
            initialAngle: 0.65,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 2. Yeni Gaia — Living Terran Exoplanet (sweeping upper-left horizon, clear of title UI)
    addPlanetToSystem(
      group,
      {
        name: 'YENİ GAİA',
        kind: 'terran',
        radius: 185,
        position: [-685, 165, -1320],
        atmoColor: 0x4cc4ff,
        atmoIntensity: 0.92,
        spinSpeed: 0.022,
        seed: 204,
        axialTilt: -0.18,
        hasClouds: true,
        cloudTint: 0xf6fbff,
        cloudDensity: 0.95,
        moons: [
          {
            radius: 34,
            dist: 320,
            color: 0xc8ccd6,
            speed: 0.17,
            tilt: 0.24,
            seed: 412,
            initialAngle: 0.72,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 3. Kızıl Vadi — Martian Canyon World (far starboard quadrant)
    addPlanetToSystem(
      group,
      {
        name: 'KIZIL VADİ',
        kind: 'desert',
        radius: 162,
        position: [1540, -110, -480],
        atmoColor: 0xffa65c,
        atmoIntensity: 0.68,
        spinSpeed: 0.02,
        seed: 309,
        hasClouds: true,
        cloudTint: 0xffd2a8,
        cloudDensity: 0.32,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 4. Buzul Ayna — Ringed Cryo-Ice Europa World (far port quadrant)
    addPlanetToSystem(
      group,
      {
        name: 'BUZUL AYNA',
        kind: 'ice',
        radius: 168,
        position: [-1560, -120, -420],
        atmoColor: 0x86e8ff,
        atmoIntensity: 0.82,
        spinSpeed: 0.021,
        seed: 418,
        ring: {
          inner: 212,
          outer: 318,
          innerColor: 0xb6f2ff,
          outerColor: 0x689ce8,
          tiltX: Math.PI * 0.46,
          tiltY: 0.32,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 5. Thalassa — Deep Frontier Ocean World in the aft-starboard spiral arm
    addPlanetToSystem(
      group,
      {
        name: 'THALASSA',
        kind: 'terran',
        radius: 192,
        position: [1340, 210, 1360],
        atmoColor: 0x38f0d4,
        atmoIntensity: 0.9,
        spinSpeed: 0.024,
        seed: 519,
        hasClouds: true,
        cloudTint: 0xebfffc,
        cloudDensity: 0.88,
        moons: [
          {
            radius: 28,
            dist: 280,
            color: 0xb8ccd8,
            speed: 0.16,
            tilt: -0.2,
            seed: 541,
            initialAngle: 1.5,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 6. Hyperion — Colossal Outer-Rim Amethyst Ringed Titan (behind-right galactic arm)
    addPlanetToSystem(
      group,
      {
        name: 'HYPERİON',
        kind: 'amethyst',
        radius: 235,
        position: [1520, 175, 960],
        atmoColor: 0xb47cff,
        atmoIntensity: 0.88,
        spinSpeed: 0.014,
        seed: 527,
        axialTilt: 0.3,
        ring: {
          inner: 295,
          outer: 495,
          innerColor: 0xe6c8ff,
          outerColor: 0x6ea8ff,
          tiltX: Math.PI * 0.42,
          tiltY: 0.35,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 7. Volkanis-IV — Outer Rim Molten Dwarf World (behind-left galactic arm)
    addPlanetToSystem(
      group,
      {
        name: 'VOLKANİS-IV',
        kind: 'magma',
        radius: 138,
        position: [-1440, -135, 1180],
        atmoColor: 0xff6230,
        atmoIntensity: 0.88,
        spinSpeed: 0.019,
        seed: 533,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );
  } else if (realmId === 'crystal') {
    // ── SAMANYOLU · PERSEUS KOLU (KRİSTAL NEBULA) ──
    sunPos = new THREE.Vector3(-56, 290, -790);
    const sunColor = 0xc6ffef;

    const starA = createRadiantSun(66, 0xd8fff6, 0x2ce6a8, textures, disposables, animItems);
    starA.position.copy(sunPos);
    group.add(starA);

    const starB = createRadiantSun(38, 0xfff5d4, 0xffb347, textures, disposables, animItems);
    starB.position.set(92, 224, -825);
    group.add(starB);

    // 1. Kristal Glacia — Hero Ringed Cryo-Ice Titan
    addPlanetToSystem(
      group,
      {
        name: 'KRİSTAL GLACİA',
        kind: 'ice',
        radius: 196,
        position: [468, 98, -935],
        atmoColor: 0x52ffd8,
        atmoIntensity: 0.92,
        spinSpeed: 0.02,
        seed: 611,
        axialTilt: 0.25,
        ring: {
          inner: 248,
          outer: 428,
          innerColor: 0x98ffe8,
          outerColor: 0x76b8ff,
          tiltX: Math.PI * 0.44,
          tiltY: 0.22,
        },
        moons: [
          {
            radius: 32,
            dist: 478,
            color: 0xaad8e6,
            speed: 0.14,
            tilt: 0.2,
            seed: 651,
            initialAngle: 2.1,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 2. Zümrüt Cennet — Emerald-Ocean Living World
    addPlanetToSystem(
      group,
      {
        name: 'ZÜMRÜT CENNET',
        kind: 'terran',
        radius: 168,
        position: [-510, 82, -910],
        atmoColor: 0x38f2b8,
        atmoIntensity: 0.94,
        spinSpeed: 0.024,
        seed: 622,
        hasClouds: true,
        cloudTint: 0xe6fff8,
        cloudDensity: 0.95,
        moons: [
          {
            radius: 28,
            dist: 278,
            color: 0xb6c8d2,
            speed: 0.19,
            tilt: -0.22,
            seed: 658,
            initialAngle: 0.5,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 3. Ametist Fırtına — Deep Horizon Storm Giant
    addPlanetToSystem(
      group,
      {
        name: 'AMETİST FIRTINA',
        kind: 'amethyst',
        radius: 174,
        position: [-65, -165, -1480],
        atmoColor: 0x9b7eff,
        atmoIntensity: 0.84,
        spinSpeed: 0.017,
        seed: 633,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 4. Borealis — Far Left Frozen Ringed Sentinel
    addPlanetToSystem(
      group,
      {
        name: 'BOREALİS',
        kind: 'ice',
        radius: 158,
        position: [-1420, 120, 740],
        atmoColor: 0x64f0ff,
        atmoIntensity: 0.86,
        spinSpeed: 0.02,
        seed: 644,
        ring: {
          inner: 204,
          outer: 320,
          innerColor: 0xa6fff4,
          outerColor: 0x5c9eff,
          tiltX: Math.PI * 0.45,
          tiltY: -0.25,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 5. Solis-IX — Far Right Banded Gas Giant
    addPlanetToSystem(
      group,
      {
        name: 'SOLİS-IX',
        kind: 'gasGiant',
        radius: 210,
        position: [1520, -110, 880],
        atmoColor: 0x72e8d4,
        atmoIntensity: 0.78,
        spinSpeed: 0.015,
        seed: 655,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 6. Nereid — Outer Ocean Rim World
    addPlanetToSystem(
      group,
      {
        name: 'NEREİD',
        kind: 'terran',
        radius: 148,
        position: [160, 210, -2250],
        atmoColor: 0x45e8ff,
        atmoIntensity: 0.9,
        spinSpeed: 0.025,
        seed: 666,
        hasClouds: true,
        cloudTint: 0xeaffff,
        cloudDensity: 0.86,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );
  } else if (realmId === 'forge') {
    // ── SAMANYOLU · YAY KOLU (KIZIL DEMİRHANE) ──
    sunPos = new THREE.Vector3(62, 300, -810);
    const sunColor = 0xffc694;
    const redSun = createRadiantSun(72, 0xffe4b8, 0xff451a, textures, disposables, animItems);
    redSun.position.copy(sunPos);
    group.add(redSun);

    // 1. Hephaestus — Colossal Fractured Volcanic Magma Titan
    addPlanetToSystem(
      group,
      {
        name: 'HEPHAESTUS',
        kind: 'magma',
        radius: 215,
        position: [-465, 114, -935],
        atmoColor: 0xff5a22,
        atmoIntensity: 0.94,
        spinSpeed: 0.017,
        seed: 711,
        axialTilt: -0.16,
        ring: {
          inner: 274,
          outer: 445,
          innerColor: 0xff7b3c,
          outerColor: 0x70342a,
          tiltX: Math.PI * 0.45,
          tiltY: -0.28,
        },
        moons: [
          {
            radius: 32,
            dist: 486,
            color: 0x7a564c,
            speed: 0.14,
            tilt: -0.15,
            seed: 751,
            initialAngle: 1.4,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 2. Arrakis Prime — Scorched Sandstone Canyon Super-Earth
    addPlanetToSystem(
      group,
      {
        name: 'ARRAKİS PRİME',
        kind: 'desert',
        radius: 168,
        position: [505, 118, -920],
        atmoColor: 0xff9f45,
        atmoIntensity: 0.78,
        spinSpeed: 0.022,
        seed: 722,
        hasClouds: true,
        cloudTint: 0xffcfa0,
        cloudDensity: 0.36,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 3. Kehribar Dev — Banded Amber Gas Giant
    addPlanetToSystem(
      group,
      {
        name: 'KEHRİBAR DEV',
        kind: 'gasGiant',
        radius: 184,
        position: [1080, -96, -420],
        atmoColor: 0xffb35c,
        atmoIntensity: 0.76,
        spinSpeed: 0.016,
        seed: 733,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 4. Kor Kalesi — Deep Frontier Volcanic World
    addPlanetToSystem(
      group,
      {
        name: 'KOR KALESİ',
        kind: 'magma',
        radius: 162,
        position: [-120, 195, -2140],
        atmoColor: 0xff4518,
        atmoIntensity: 0.92,
        spinSpeed: 0.02,
        seed: 744,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 5. Kızıl Çöl — Rear Galactic Desert Giant
    addPlanetToSystem(
      group,
      {
        name: 'KIZIL ÇÖL',
        kind: 'desert',
        radius: 175,
        position: [1480, 145, 980],
        atmoColor: 0xff8c42,
        atmoIntensity: 0.74,
        spinSpeed: 0.019,
        seed: 755,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 6. Obsidyen Ayna — Rear Galactic Ice-Basalt Contrast World
    addPlanetToSystem(
      group,
      {
        name: 'OBSİDYEN AYNA',
        kind: 'ice',
        radius: 146,
        position: [-1380, -120, 1080],
        atmoColor: 0xff9a6e,
        atmoIntensity: 0.72,
        spinSpeed: 0.022,
        seed: 766,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );
  } else if (realmId === 'citadel') {
    // ── SAMANYOLU · GALAKTİK MERKEZ (KADİM ÇEKİRDEK) ──
    sunPos = new THREE.Vector3(0, 245, -860);
    const sunColor = 0xf2dcff;

    const pulsarGroup = new THREE.Group();
    pulsarGroup.position.copy(sunPos);
    const pulsar = createRadiantSun(76, 0xf8ecff, 0xc86bff, textures, disposables, animItems);
    pulsarGroup.add(pulsar);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf0be5c,
      bumpMap: hullBump,
      bumpScale: 0.04,
      emissive: 0x452800,
      roughness: 0.22,
      metalness: 0.94,
    });
    disposables.push(goldMat);

    const r1Geo = new THREE.TorusGeometry(165, 6.8, 16, 96);
    const r2Geo = new THREE.TorusGeometry(212, 5.4, 16, 96);
    const r3Geo = new THREE.TorusGeometry(260, 4.4, 14, 96);
    disposables.push(r1Geo, r2Geo, r3Geo);

    const ringA = new THREE.Mesh(r1Geo, goldMat);
    ringA.rotation.x = Math.PI * 0.36;
    const ringB = new THREE.Mesh(r2Geo, goldMat);
    ringB.rotation.y = Math.PI * 0.3;
    ringB.rotation.x = -Math.PI * 0.22;
    const ringC = new THREE.Mesh(r3Geo, goldMat);
    ringC.rotation.x = Math.PI * 0.5;
    pulsarGroup.add(ringA, ringB, ringC);
    animItems.push(
      { spinMesh: ringA, spinSpeed: 0.12 },
      { spinMesh: ringB, spinSpeed: -0.09 },
      { spinMesh: ringC, spinSpeed: 0.07 },
    );
    group.add(pulsarGroup);

    // 1. Astralis — Sacred Ringed Amethyst Titan
    addPlanetToSystem(
      group,
      {
        name: 'ASTRALİS',
        kind: 'amethyst',
        radius: 182,
        position: [-545, 96, -960],
        atmoColor: 0xd96bff,
        atmoIntensity: 0.92,
        spinSpeed: 0.02,
        seed: 811,
        ring: {
          inner: 232,
          outer: 382,
          innerColor: 0xffd25a,
          outerColor: 0xc26bff,
          tiltX: Math.PI * 0.44,
          tiltY: 0.28,
        },
        moons: [
          {
            radius: 28,
            dist: 432,
            color: 0xc8b2dc,
            speed: 0.16,
            tilt: 0.2,
            seed: 851,
            initialAngle: 1.8,
          },
        ],
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 2. Ebediyet Dünyası — Sacred Living Terran World
    addPlanetToSystem(
      group,
      {
        name: 'EBEDİYET DÜNYASI',
        kind: 'terran',
        radius: 168,
        position: [555, 92, -950],
        atmoColor: 0x52d6ff,
        atmoIntensity: 0.94,
        spinSpeed: 0.024,
        seed: 822,
        hasClouds: true,
        cloudTint: 0xf4f8ff,
        cloudDensity: 0.95,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 3. Kutup Yıldızı-B — Cryo-Ice Outer World
    addPlanetToSystem(
      group,
      {
        name: 'KUTUP YILDIZI-B',
        kind: 'ice',
        radius: 146,
        position: [1140, -110, -390],
        atmoColor: 0x8ce8ff,
        atmoIntensity: 0.84,
        spinSpeed: 0.02,
        seed: 833,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 4. Çekirdek Ocağı — Volcanic Core World
    addPlanetToSystem(
      group,
      {
        name: 'ÇEKİRDEK OCAĞI',
        kind: 'magma',
        radius: 152,
        position: [-1120, -108, -375],
        atmoColor: 0xff6b3d,
        atmoIntensity: 0.9,
        spinSpeed: 0.019,
        seed: 844,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 5. Samanyolu Tacı — Deep Rear Gas Giant
    addPlanetToSystem(
      group,
      {
        name: 'SAMANYOLU TACI',
        kind: 'gasGiant',
        radius: 220,
        position: [1380, 165, 1180],
        atmoColor: 0xffd25a,
        atmoIntensity: 0.84,
        spinSpeed: 0.015,
        seed: 855,
        ring: {
          inner: 278,
          outer: 465,
          innerColor: 0xffe494,
          outerColor: 0xd088ff,
          tiltX: Math.PI * 0.43,
          tiltY: -0.22,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 6. Kanyon Kadim — Rear Left Desert World
    addPlanetToSystem(
      group,
      {
        name: 'KANYON KADİM',
        kind: 'desert',
        radius: 158,
        position: [-1360, -125, 1140],
        atmoColor: 0xe6a8ff,
        atmoIntensity: 0.78,
        spinSpeed: 0.02,
        seed: 866,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );
  } else {
    // ── REALM 5: ANDROMEDA YARIĞI (Unknown Galaxy · Gargantua Singularity) ──
    sunPos = new THREE.Vector3(950, 260, -1850);
    const sunColor = 0xb8f6ff;

    // Monumental Interstellar-style Gargantua Black Hole (Event Horizon + GLSL Accretion Disk + Lensing Halo)
    const bhGroup = new THREE.Group();
    bhGroup.position.copy(sunPos);

    const horizonGeo = new THREE.SphereGeometry(142, 56, 40);
    const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    bhGroup.add(new THREE.Mesh(horizonGeo, horizonMat));

    const accretionShader = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vPos;
        void main() {
          float r = length(vPos);
          float t = clamp((r - 152.0) / 420.0, 0.0, 1.0);
          float ang = atan(vPos.y, vPos.x);
          float swirl1 = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 1.45 + log(max(r, 1.0)) * 11.0);
          float swirl2 = 0.5 + 0.5 * sin(ang * 11.0 - uTime * 2.3 - r * 0.035);
          float bands = smoothstep(0.15, 0.92, swirl1 * 0.65 + swirl2 * 0.35);
          float doppler = 0.72 + 0.45 * cos(ang + 0.6);
          float innerEdge = smoothstep(0.0, 0.07, t);
          float outerFade = pow(max(0.0, 1.0 - t), 1.85);
          vec3 innerCol = vec3(1.0, 0.96, 0.86);
          vec3 midCol = vec3(1.0, 0.46, 0.14);
          vec3 outerCol = vec3(0.16, 0.78, 0.95);
          vec3 col = mix(innerCol, midCol, smoothstep(0.0, 0.42, t));
          col = mix(col, outerCol, smoothstep(0.48, 0.96, t));
          float alpha = innerEdge * outerFade * (0.38 + 0.62 * bands) * 0.82;
          gl_FragColor = vec4(col * doppler * (1.05 - t * 0.35), clamp(alpha, 0.0, 0.9));
        }
      `,
    });

    const diskGeo = new THREE.RingGeometry(152, 572, 128, 1);
    const diskMesh = new THREE.Mesh(diskGeo, accretionShader);
    diskMesh.rotation.x = Math.PI * 0.42;
    diskMesh.rotation.y = 0.2;
    bhGroup.add(diskMesh);

    // Gravitational lensing warped upper/lower light arch wrapping the event horizon
    const lensGeo = new THREE.RingGeometry(144, 245, 96, 1);
    const lensMesh = new THREE.Mesh(lensGeo, accretionShader);
    lensMesh.rotation.y = 0.2;
    bhGroup.add(lensMesh);

    const photonGeo = new THREE.TorusGeometry(146, 3.8, 16, 80);
    const photonMat = new THREE.MeshBasicMaterial({
      color: 0xffe4b0,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const photonRing = new THREE.Mesh(photonGeo, photonMat);
    bhGroup.add(photonRing);

    group.add(bhGroup);
    disposables.push(horizonGeo, horizonMat, diskGeo, lensGeo, accretionShader, photonGeo, photonMat);
    animItems.push({ shaderMat: accretionShader });

    // 1. EDEN-X CENNETİ — Lush Alien Habitable World with Aurora & Cities
    addPlanetToSystem(
      group,
      {
        name: 'EDEN-X CENNETİ',
        kind: 'terran',
        radius: 175,
        position: [-840, 70, -1080],
        atmoColor: 0x2ce6a8,
        atmoIntensity: 0.95,
        spinSpeed: 0.022,
        seed: 911,
        hasClouds: true,
        cloudTint: 0xe6fff8,
        cloudDensity: 1.05,
        axialTilt: 0.24,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 2. NYX-9 INFERNO — Extreme Molten Obsidian Hellworld
    addPlanetToSystem(
      group,
      {
        name: 'NYX-9 INFERNO',
        kind: 'magma',
        radius: 162,
        position: [820, -90, -960],
        atmoColor: 0xff4d2e,
        atmoIntensity: 0.92,
        spinSpeed: 0.028,
        seed: 922,
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 3. KRONOS-ZERO — Extreme Cryo Glacier World with Icy Rings
    addPlanetToSystem(
      group,
      {
        name: 'KRONOS-ZERO',
        kind: 'ice',
        radius: 184,
        position: [-1260, -110, 620],
        atmoColor: 0x5be8ff,
        atmoIntensity: 0.88,
        spinSpeed: 0.018,
        seed: 933,
        ring: {
          inner: 235,
          outer: 390,
          innerColor: 0xb8f4ff,
          outerColor: 0x3898ff,
          tiltX: Math.PI * 0.44,
          tiltY: 0.3,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );

    // 4. AETHERIA DEVİ — Massive Double-Ringed Amethyst Super-Giant
    addPlanetToSystem(
      group,
      {
        name: 'AETHERIA DEVİ',
        kind: 'amethyst',
        radius: 235,
        position: [1320, 145, 780],
        atmoColor: 0xd96bff,
        atmoIntensity: 0.9,
        spinSpeed: 0.014,
        seed: 944,
        ring: {
          inner: 295,
          outer: 510,
          innerColor: 0x00f5d4,
          outerColor: 0xd96bff,
          tiltX: Math.PI * 0.41,
          tiltY: -0.26,
        },
      },
      sunPos,
      sunColor,
      disposables,
      animItems,
      planetBodies,
    );
  }

  const realmAccentHex =
    realmId === 'helios'
      ? 0xf5a623
      : realmId === 'crystal'
        ? 0x2ce6a8
        : realmId === 'forge'
          ? 0xff6b3d
          : realmId === 'citadel'
            ? 0xd96bff
            : 0x00f5d4;
  const station = addOrbitalStationToSystem(group, realmId, realmAccentHex, disposables, animItems);
  addSolarCometToSystem(group, sunPos, realmAccentHex, disposables, animItems);

  return {
    group,
    animItems,
    textures,
    disposables,
    sunDirection: sunPos.clone().normalize(),
    planetBodies,
    station,
  };
}

const _cometTailTarget = new THREE.Vector3();

export function updateRealmSolarSystem(
  system: RealmSolarSystem,
  dt: number,
  elapsedTime: number,
): void {
  for (const item of system.animItems) {
    if (item.spinMesh && item.spinSpeed) {
      item.spinMesh.rotation.y += dt * item.spinSpeed;
    }
    if (item.cloudMesh && item.cloudSpeed) {
      item.cloudMesh.rotation.y += dt * item.cloudSpeed;
    }
    if (item.orbitPivot && item.orbitSpeed) {
      item.orbitPivot.rotation.y += dt * item.orbitSpeed;
    }
    if (item.shaderMat && item.shaderMat.uniforms.uTime) {
      item.shaderMat.uniforms.uTime.value = elapsedTime;
    }
    if (item.keplerOrbit) {
      const k = item.keplerOrbit;
      k.angle += dt * k.angularSpeed;
      const nx = Math.cos(k.angle) * k.radius;
      const nz = Math.sin(k.angle) * k.radius;
      k.group.position.set(nx, k.y, nz);
      k.bodyInfo.position.set(nx, k.y, nz);
      if (k.ringMat?.uniforms.uPlanetCenter) {
        (k.ringMat.uniforms.uPlanetCenter.value as THREE.Vector3).set(nx, k.y, nz);
      }
    }
    if (item.cometOrbit) {
      const c = item.cometOrbit;
      c.angle += dt * c.speed;
      const cx = Math.cos(c.angle) * c.rx;
      const cz = Math.sin(c.angle) * c.rz;
      const cy = Math.sin(c.angle * 1.3) * c.yAmp + 110;
      c.group.position.set(cx, cy, cz);
      // Orient comet tails (+Z) strictly away from the realm star
      _cometTailTarget.subVectors(c.group.position, c.sunPos).normalize().add(c.group.position);
      c.group.lookAt(_cometTailTarget);
    }
  }
}

export function disposeRealmSolarSystem(system: RealmSolarSystem): void {
  for (const tex of system.textures) tex.dispose();
  for (const item of system.disposables) item.dispose();
}
