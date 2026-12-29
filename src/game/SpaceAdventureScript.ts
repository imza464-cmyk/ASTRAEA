import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GameRuntime } from './gameRuntime';
import { HudController, type RadarBlip } from './hudController';
import { InputHub, type GamepadFrameState } from './inputHub';
import { ParticlePool } from './particlePool';
import {
  getBossPhase,
  getRealmBoss,
  type RealmBossDef,
} from './bossConfig';
import {
  awardCredits,
  computeShipBonuses,
  getShipSkinDef,
  purchaseOrEquipSkin,
  purchaseUpgrade,
  type ShipSkinId,
  type UpgradeId,
} from './hangarSystem';
import {
  createInitialCosmicEventState,
  getCosmicEventDef,
  tickCosmicEvents,
} from './cosmicEvents';
import { downloadMissionCardPng } from './missionCard';
import {
  clearSavedRun,
  createDefaultSettings,
  getAchievementDef,
  loadLocalBeacons,
  loadLocalLeaderboard,
  loadProfile,
  loadSavedRun,
  loadSettings,
  mergeRunIntoProfile,
  saveActiveRun,
  saveLocalBeacon,
  saveLocalLeaderboardEntry,
  saveProfile,
  saveSettings,
  type GalacticProfile,
  type GameSettings,
  type LocalBeaconItem,
  type SavedRunPayload,
} from './saveSystem';
import {
  createRealmSolarSystem,
  disposeRealmSolarSystem,
  getPlanetEnvironmentTelemetry,
  updateRealmSolarSystem,
  type PlanetBodyInfo,
  type RealmSolarSystem,
} from './celestialSystems';
import {
  applyShipSkin,
  createAlienEnemyMesh,
  createAsteroidBumpTexture,
  createAsteroidField,
  createAstralWispRig,
  createBossMesh,
  createCockpitInterior,
  createCombatLootMesh,
  createCosmicWonderMesh,
  createCrystalSpireField,
  createEnemyMesh,
  createHomingMissileMesh,
  createHullBumpTexture,
  createNebulaSkyDome,
  createPlayerStarship,
  createPortalSignSprite,
  createScannerPulseMesh,
  createShipWreckMesh,
  createShockwaveRingMesh,
  createSpaceDustField,
  createStarRelicMesh,
  createStarfieldPoints,
  createWarpGateMonument,
  createWarpSpeedLines,
  createVolumetricNebulaField,
  createWormholeJumpTunnel,
  disposeVolumetricNebulaField,
  updatePortalSignSprite,
  updateVolumetricNebulaField,
  type AsteroidCollider,
  type AstralWispRig,
  type CockpitInteriorRig,
  type CosmicWonderRig,
  type EnemyMeshRig,
  type PlayerShipRig,
  type PortalSignRig,
  type RelicMeshRig,
  type ScannerPulseRig,
  type ShipWreckRig,
  type VolumetricNebulaFieldRig,
  type WarpGateRig,
  type WarpSpeedLinesRig,
  type WormholeJumpTunnelRig,
} from './proceduralAssets';
import {
  applyWreckSalvage,
  createInitialSurvivalState,
  getSurvivalSpeedMultiplier,
  tickSurvivalState,
  triggerWormholeMalfunction,
  type SurvivalState,
} from './survivalSystem';
import {
  EMP_BLAST_RADIUS,
  EMP_DAMAGE,
  EMP_STUN_SECONDS,
  MISSILE_DAMAGE,
  MISSILE_SPLASH_RADIUS,
  applyCombatLoot,
  createCombatAbilitiesState,
  getEnemyArchetypeLabel,
  rollCombatLootDrop,
  tickCombatAbilities,
  tryFireMissile,
  tryTriggerBarrelRoll,
  tryTriggerEmp,
  type CombatAbilitiesState,
  type CombatLootKind,
} from './combatSystem';
import type { StarMapNode, StarMapSnapshot } from './starMapView';
import { SoundEngine } from './soundEngine';
import {
  AttackTokenPool,
  MAX_CONCURRENT_ATTACKERS,
  TOTAL_RELICS_GOAL,
  TOTAL_WONDERS_GOAL,
  applyPlayerDamage,
  computeFrontArcSpawnPosition,
  createInitialRunState,
  enterAscentCore,
  getRealmConfig,
  getRealmWonders,
  isInFrontArc,
  pickArchetypeForRealm,
  recordEnemyDestroyed,
  recordRelicCollected,
  recordWonderDiscovered,
  returnToTitle,
  setGameMode,
  spheresOverlap,
  startNewRun,
  tickRunTimers,
  togglePause,
  travelToRealm,
  type CosmicWonderDef,
  type EnemyArchetype,
  type GameMode,
  type GameRunState,
  type RealmId,
} from './spaceRules';
import {
  applyAiBranchInfluence,
  applyOdysseyChoice,
  createInitialOdysseyState,
  evaluateOrbitApproach,
  getAllVisitedPlanetNames,
  getOdysseyBranchDef,
  getOdysseyChapterDef,
  getOdysseyObjectiveText,
  recordAiSignalDecoded,
  recordPlanetOrbitVisit,
  setOdysseyAiWaypoint,
  syncOdysseyProgress,
  type OdysseyChoiceId,
  type OdysseyState,
  type OdysseyTransitionResult,
} from './odysseyStory';
import {
  fetchLeaderboard,
  fetchOdysseyStatus,
  fetchRealmBeacons,
  postRealmBeacon,
  requestOdysseyNarration,
  sendOdysseyComms,
  setApiBaseUrl,
  submitLeaderboardEntry,
  type AiCommsDirective,
  type CommsHistoryEntry,
  type OdysseyNarratePayload,
} from '../services/odysseyAiClient';
import {
  animateAiSignalBeacon,
  createAiSignalBeacon,
  disposeAiSignalBeacon,
  type AiSignalBeaconRig,
} from './aiSignalBeacon';

// Pre-allocated scratch math helpers (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camDesiredPos = new THREE.Vector3();
const _camDesiredLook = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const BEST_SCORE_STORAGE_KEY = 'astraea_best_score_v1';
const SECTOR_RADIUS = 3200;
const ASCENT_GATE_POS = new THREE.Vector3(0, 24, -460);

const REALM_ASTEROID_TINTS: Record<RealmId, readonly number[]> = {
  helios: [0x6e6873, 0x7c7166, 0x566075, 0x87776a, 0x5c5866],
  crystal: [0x3d6e6c, 0x4b7d85, 0x325763, 0x5f8f88, 0x2e4a59],
  forge: [0x593430, 0x6e3b2e, 0x3d2428, 0x7d4632, 0x452725],
  citadel: [0x554370, 0x695380, 0x78654a, 0x463963, 0x826c48],
  andromeda: [0x2c4b5c, 0x4f3568, 0x213b4d, 0x623b7a, 0x34525a],
};

const REALM_RELIC_COORDS: Record<RealmId, readonly [number, number, number][]> = {
  helios: [
    [96, 12, -148],
    [-195, -24, -320],
    [225, 36, -540],
  ],
  crystal: [
    [-112, 18, -162],
    [215, -28, -365],
    [-185, 42, -565],
  ],
  forge: [
    [118, -12, -158],
    [-225, 28, -385],
    [210, -34, -555],
  ],
  citadel: [
    [-128, 16, -172],
    [220, 26, -355],
    [0, -28, -525],
  ],
  andromeda: [
    [145, 22, -190],
    [-240, -18, -390],
    [210, 38, -560],
  ],
};

interface Projectile {
  mesh: THREE.Object3D;
  velocity: THREE.Vector3;
  life: number;
  fromPlayer: boolean;
  damage: number;
  radius: number;
  isMissile?: boolean;
  targetEnemyId?: number | null;
}

interface ShockwaveRingEntity {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  maxScale: number;
}

interface CombatLootEntity {
  kind: CombatLootKind;
  mesh: THREE.Group;
  life: number;
  bobPhase: number;
}

interface RelicEntity {
  key: string;
  rig: RelicMeshRig;
  collected: boolean;
  bobPhase: number;
}

interface RealmPortalEntity {
  targetRealm: RealmId | 'ascent';
  label: string;
  colorHex: number;
  colorCss: string;
  position: THREE.Vector3;
  rig: WarpGateRig;
  sign: PortalSignRig;
}

interface WonderEntity {
  def: CosmicWonderDef;
  position: THREE.Vector3;
  rig: CosmicWonderRig;
  sign: PortalSignRig;
  discovered: boolean;
}

interface WispEntity {
  rig: AstralWispRig;
  center: THREE.Vector3;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
}

type EnemyAiPhase = 'patrol' | 'telegraph' | 'attack' | 'recover' | 'ko';

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  isBoss?: boolean;
  bossDef?: RealmBossDef;
  rig: EnemyMeshRig;
  hp: number;
  maxHp: number;
  radius: number;
  velocity: THREE.Vector3;
  phase: EnemyAiPhase;
  phaseTimer: number;
  cooldownTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  orbitSign: number;
  chargeDir: THREE.Vector3;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export class SpaceAdventureScript extends THREE.Object3D {
  private readonly runtime: GameRuntime;
  private readonly isSoftwareGl: boolean;
  private readonly autostart: boolean;

  private hud!: HudController;
  private readonly input = new InputHub();
  private readonly sound = new SoundEngine();
  private readonly particles = new ParticlePool();
  private readonly tokenPool = new AttackTokenPool(MAX_CONCURRENT_ATTACKERS);

  private state: GameRunState;
  private odyssey: OdysseyState = createInitialOdysseyState();
  private settings: GameSettings;
  private profile: GalacticProfile;
  private savedRun: SavedRunPayload | null;
  private gpState: GamepadFrameState = {
    connected: false,
    yaw: 0,
    thrust: 0,
    pitch: 0,
    boostHeld: false,
    fireHeld: false,
    fireJustPressed: false,
    quickTurnJustPressed: false,
    pauseJustPressed: false,
  };
  private lastAutoSaveAt = 0;
  private lastFpsUpdateAt = 0;
  private lastScoredCredits = 0;
  private cosmicEventState = createInitialCosmicEventState();
  private readonly eventMeteors: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    collected: boolean;
  }[] = [];
  private readonly communityBeacons3D: {
    beacon: LocalBeaconItem;
    mesh: THREE.Group;
    read: boolean;
  }[] = [];
  private tutMoved = false;
  private tutBoosted = false;
  private tutActed = false;
  private realmKills = 0;
  private activeBoss: EnemyEntity | null = null;
  private bossPhaseShown: 1 | 2 = 1;
  private readonly defeatedBossesThisRun = new Set<RealmId>();
  private photoModeActive = false;
  private photoOrbitYaw = 0.65;
  private photoOrbitPitch = 0.22;
  private photoOrbitDist = 11.5;
  private photoDragging = false;
  private photoLastX = 0;
  private photoLastY = 0;
  private photoFilter: 'natural' | 'cinematic' | 'golden' = 'natural';
  private readonly commsHistory: CommsHistoryEntry[] = [];
  private geminiConfigured = false;
  private narrationInFlight = false;
  private lastNarrationAt = 0;
  private runSessionId = 0;
  private aiSignalBeacon: AiSignalBeaconRig | null = null;
  private aiSignalSign: PortalSignRig | null = null;
  private aiWaypointPos: THREE.Vector3 | null = null;
  private aiWaypointKind: 'planet' | 'portal' | 'signal' | null = null;
  private aiWaypointLabel: string | null = null;
  private aiOverdriveTimer = 0;
  private shipRig!: PlayerShipRig;
  private nebulaDome!: THREE.Mesh;
  private stars!: THREE.Points;
  private spaceDust!: THREE.Points;
  private hemiLight!: THREE.HemisphereLight;
  private solarKeyLight!: THREE.DirectionalLight;

  // Cached multi-planet Milky Way star systems per realm (lazy-loaded on demand / idle)
  private readonly solarSystems: Partial<Record<RealmId, RealmSolarSystem>> = {};
  private maxAniso = 1;
  private warmTimerId: number | null = null;
  private disposed = false;
  private lastVisitedPlanetName = '';

  // Dynamic per-realm geometry & portals
  private asteroidMesh: THREE.InstancedMesh | null = null;
  private crystalMesh: THREE.InstancedMesh | null = null;
  private asteroidColliders: AsteroidCollider[] = [];
  private asteroidFieldCount = 0;
  private asteroidHp: number[] = [];
  private wormholeJumpTunnel!: WormholeJumpTunnelRig;
  private wormholeJumpTimer = 0;
  private wormholePhase: 'idle' | 'transit' | 'exit' = 'idle';
  private wormholeMalfunctionPlanned = false;
  private wormholeMalfunctionTriggered = false;
  private survivalState: SurvivalState = createInitialSurvivalState();
  private readonly shipWrecks: {
    id: string;
    name: string;
    position: THREE.Vector3;
    rig: ShipWreckRig;
    salvaged: boolean;
  }[] = [];
  private pendingWormholeJump: {
    targetRealm: RealmId;
    portalColorCss: string;
    portalColorHex: number;
    label: string;
    firstDiscovery: boolean;
    bonusPoints: number;
  } | null = null;
  private readonly realmPortals: RealmPortalEntity[] = [];

  private hullBumpTex!: THREE.CanvasTexture;
  private asteroidBumpTex!: THREE.CanvasTexture;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Shared projectile geometry & materials
  private playerBoltGeo!: THREE.CylinderGeometry;
  private playerBoltMat!: THREE.MeshBasicMaterial;
  private enemyBoltGeo!: THREE.SphereGeometry;
  private enemyBoltMat!: THREE.MeshBasicMaterial;
  private enemyHeavyBoltMat!: THREE.MeshBasicMaterial;

  // Active world entities
  private readonly relics: RelicEntity[] = [];
  private readonly wonders: WonderEntity[] = [];
  private readonly wisps: WispEntity[] = [];
  private readonly enemies: EnemyEntity[] = [];
  private readonly projectiles: Projectile[] = [];
  private readonly radarBlips: RadarBlip[] = [];
  private nextEnemyId = 1;

  // Exploration Mode Cosmic Scanner Pulse state
  private scannerPulse!: ScannerPulseRig;
  private warpSpeedLines!: WarpSpeedLinesRig;
  private cockpitRig!: CockpitInteriorRig;
  private cockpitMode = true;
  private volumetricNebula: VolumetricNebulaFieldRig | null = null;
  private combatAbilities: CombatAbilitiesState = createCombatAbilitiesState();
  private lockedEnemyId: number | null = null;
  private lockedMapNodeId: string | null = null;
  private readonly shockwaves: ShockwaveRingEntity[] = [];
  private readonly combatLoot: CombatLootEntity[] = [];
  private overdriveBoltMat!: THREE.MeshBasicMaterial;
  private scannerActive = false;
  private scannerRadius = 0;
  private scannerCooldown = 0;
  private readonly scannerOrigin = new THREE.Vector3();

  // Player kinematic & aiming state
  private readonly shipPos = new THREE.Vector3(0, 0, 0);
  private readonly shipVel = new THREE.Vector3(0, 0, 0);
  private shipYaw = 0;
  private shipPitch = 0;
  private shipVisualRoll = 0;
  private shipVisualPitch = 0;
  private shipSquash = 1;
  private quickTurnRemaining = 0;
  private warpCooldown = 0;
  private fireCooldown = 0;
  private muzzleToggle = false;
  private wasBoosting = false;
  private xrPinchFiring = false;
  private readonly aimRaycaster = new THREE.Raycaster();
  private readonly aimNdc = new THREE.Vector2();
  private readonly aimWorldTarget = new THREE.Vector3(0, 0, -90);

  // Juice, timing & camera state
  private elapsedClock = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private spawnTimer = 3.2;
  private shieldFlashTimer = 0;
  private defeatBeatTimer = 0;
  private pendingDefeat = false;
  private lastHudRadarTick = 0;
  private readonly camCurrentLook = new THREE.Vector3(0, 0, -10);

  constructor(
    runtime: GameRuntime,
    isSoftwareGl: boolean,
    autostart: boolean,
    initialMode: GameMode = 'explore',
  ) {
    super();
    this.runtime = runtime;
    this.isSoftwareGl = isSoftwareGl;
    this.autostart = autostart;

    this.settings = loadSettings();
    this.profile = loadProfile();
    this.savedRun = loadSavedRun();
    this.state = createInitialRunState(this.profile.bestScore, initialMode);
  }

  private ensureSolarSystem(realmId: RealmId): RealmSolarSystem {
    let sys = this.solarSystems[realmId];
    if (!sys) {
      sys = createRealmSolarSystem(realmId, this.maxAniso, this.hullBumpTex);
      sys.group.visible = realmId === this.state.realm;
      this.solarSystems[realmId] = sys;
      this.add(sys.group);
    }
    return sys;
  }

  private scheduleSolarSystemWarmup(): void {
    const queue: RealmId[] = ['crystal', 'forge', 'citadel'];
    const warmNext = () => {
      this.warmTimerId = null;
      if (this.disposed) return;
      const nextId = queue.shift();
      if (!nextId) return;
      if (!this.solarSystems[nextId]) {
        this.ensureSolarSystem(nextId);
      }
      if (queue.length > 0) {
        this.warmTimerId = window.setTimeout(warmNext, 1800);
      }
    };
    this.warmTimerId = window.setTimeout(warmNext, 2500);
  }

  init(): void {
    const renderer = this.runtime.renderer;
    const scene = this.runtime.scene;
    const camera = this.runtime.camera;

    // 1. Studio PBR color pipeline & software-WebGL cost guard
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Mandatory RoomEnvironment IBL for realistic metallic/glossy PBR reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // Ultra-sparse cosmic atmospheric depth so colossal Milky Way worlds stay crisp thousands of meters away
    scene.background = new THREE.Color(0x050916);
    scene.fog = new THREE.FogExp2(0x050916, 0.00014);

    // 2. High-Contrast Cinematic Deep-Space Lighting Rig (dynamically aligned to each realm's star)
    this.hemiLight = new THREE.HemisphereLight(0x7cb8ff, 0x161428, 0.58);
    this.add(this.hemiLight);

    this.solarKeyLight = new THREE.DirectionalLight(0xffdfb2, 3.05);
    this.solarKeyLight.position.set(65, 44, -52);
    if (!this.isSoftwareGl) {
      this.solarKeyLight.castShadow = true;
      this.solarKeyLight.shadow.mapSize.set(2048, 2048);
      this.solarKeyLight.shadow.camera.near = 5;
      this.solarKeyLight.shadow.camera.far = 200;
      this.solarKeyLight.shadow.camera.left = -55;
      this.solarKeyLight.shadow.camera.right = 55;
      this.solarKeyLight.shadow.camera.top = 55;
      this.solarKeyLight.shadow.camera.bottom = -55;
      this.solarKeyLight.shadow.bias = -0.0005;
      this.solarKeyLight.shadow.normalBias = 0.02;
    }
    this.add(this.solarKeyLight);

    const rimLight = new THREE.DirectionalLight(0x6b8cff, 0.62);
    rimLight.position.set(-48, -22, 42);
    this.add(rimLight);

    // 3. Procedural textures (zero external files)
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.hullBumpTex = createHullBumpTexture(this.maxAniso);
    this.asteroidBumpTex = createAsteroidBumpTexture(this.maxAniso);

    // 4. Infinite 7800m Milky Way panorama, 7200 spectral stars, GPU-wrapped space dust
    // Create only Helios synchronously for instant first frame; warm remaining realms during idle.
    this.nebulaDome = createNebulaSkyDome();
    this.add(this.nebulaDome);

    this.stars = createStarfieldPoints(7200);
    this.add(this.stars);

    this.spaceDust = createSpaceDustField(900);
    this.add(this.spaceDust);

    this.ensureSolarSystem('helios');
    this.scheduleSolarSystemWarmup();

    // 5. Hero composite starship, cosmic scanner pulse, & particle pool
    this.shipRig = createPlayerStarship(this.hullBumpTex);
    this.add(this.shipRig.group);
    this.add(this.particles.mesh);

    this.scannerPulse = createScannerPulseMesh();
    this.add(this.scannerPulse.mesh);

    this.warpSpeedLines = createWarpSpeedLines(this.isSoftwareGl ? 70 : 150);
    this.shipRig.group.add(this.warpSpeedLines.lines);

    this.cockpitRig = createCockpitInterior(this.hullBumpTex);
    this.runtime.camera.add(this.cockpitRig.group);
    this.wormholeJumpTunnel = createWormholeJumpTunnel();
    this.runtime.camera.add(this.wormholeJumpTunnel.mesh);
    if (!this.runtime.camera.parent) {
      scene.add(this.runtime.camera);
    }

    // Shared projectile resources
    this.playerBoltGeo = new THREE.CylinderGeometry(0.13, 0.13, 2.8, 8);
    this.playerBoltGeo.rotateX(Math.PI / 2);
    this.playerBoltMat = new THREE.MeshBasicMaterial({ color: 0x55f4ff });
    this.overdriveBoltMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });

    this.enemyBoltGeo = new THREE.SphereGeometry(0.38, 10, 8);
    this.enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
    this.enemyHeavyBoltMat = new THREE.MeshBasicMaterial({ color: 0xffc43d });

    // Build Realm 1 (Helios Eşiği) immediately for the live Title Screen vista
    this.buildRealmWorld('helios');

    // 6. Attach Input & HUD Game Shell
    this.input.attach();
    const hudRoot = document.getElementById('hud-root')!;
    this.hud = new HudController(hudRoot, {
      onStart: () => this.handleStartRun(),
      onSelectMode: (mode) => this.handleSelectMode(mode),
      onResume: () => this.handleTogglePause(),
      onRestart: () => this.handleStartRun(),
      onReturnToTitle: () => this.handleReturnToTitle(),
      onTogglePause: () => this.handleTogglePause(),
      onToggleMute: () => this.handleToggleMute(),
      onTouchJoystick: (x, y) => this.input.setTouchJoystick(x, y),
      onTouchAction: (action, active) => this.input.setTouchAction(action, active),
      onTouchQuickTurn: () => this.input.triggerTouchQuickTurn(),
      onSendCommsMessage: (msg) => {
        void this.handleSendCommsMessage(msg);
      },
      onSelectOdysseyChoice: (choiceId) => this.handleSelectOdysseyChoice(choiceId),
      onToggleComms: (open) => {
        if (open) this.input.clearAll();
      },
      onEnterXR: () => {
        void this.runtime.startXRSession();
      },
      onResumeSavedRun: () => this.handleResumeSavedRun(),
      onSettingsChange: (patch) => this.handleSettingsChange(patch),
      onResetSettings: () => this.handleResetSettings(),
      onToggleFullscreen: () => {
        void this.runtime.toggleFullscreen();
      },
      onOpenCodex: () => {
        this.input.clearAll();
        this.hud.renderCodex(this.profile);
      },
      onOpenSettings: () => {
        this.input.clearAll();
        this.hud.syncSettings(this.settings);
      },
      onOpenHangar: () => {
        this.input.clearAll();
        this.hud.renderHangar(this.profile.hangar);
      },
      onBuyUpgrade: (id) => this.handleBuyUpgrade(id),
      onSelectSkin: (id) => this.handleSelectSkin(id),
      onTogglePhotoMode: () => this.handleTogglePhotoMode(),
      onCapturePhoto: () => this.handleCapturePhoto(),
      onPhotoFilterChange: (filter) => {
        this.photoFilter = filter;
      },
      onPhotoZoom: (delta) => {
        this.photoOrbitDist = THREE.MathUtils.clamp(this.photoOrbitDist + delta, 5.5, 28);
      },
      onOpenNetwork: () => {
        this.input.clearAll();
        void this.refreshNetworkModal();
      },
      onSubmitLeaderboard: () => {
        void this.handleSubmitScore();
      },
      onPostBeacon: (msg) => {
        void this.handlePostBeacon(msg);
      },
      onSkipTutorial: () => this.completeTutorial(false),
      onDownloadMissionCard: () => this.handleDownloadMissionCard(),
      onOpenStarMap: () => this.handleToggleStarMap(true),
      onSelectMapWaypoint: (node) => this.handleSelectMapWaypoint(node),
      onToggleCockpitCamera: () => this.handleToggleCockpitCamera(),
    });
    setApiBaseUrl(this.settings.apiBaseUrl);
    this.applySettingsToSystems();
    this.applyEquippedShipSkin();
    this.hud.syncSettings(this.settings);
    this.hud.renderCodex(this.profile);
    this.hud.renderHangar(this.profile.hangar);
    this.hud.setSavedRunAvailable(this.savedRun);
    this.hud.syncOdyssey(this.odyssey, this.state.mode);
    this.bindPhotoModePointerListeners();
    void this.checkGeminiBackendStatus();
    this.input.setOnTouchDetected(() => {
      if (!this.hud.isTouchControlsVisible()) {
        this.hud.setTouchControlsVisible(true);
      }
    });

    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      void navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => this.hud.setXRSupported(supported))
        .catch(() => this.hud.setXRSupported(false));
    }

    // Wide cinematic FOV & colossal galactic draw distance (11 km)
    camera.fov = this.settings.fov;
    camera.near = 0.2;
    camera.far = 11000;
    camera.updateProjectionMatrix();

    if (this.autostart) {
      this.handleStartRun();
    } else {
      this.hud.syncState(this.state);
      this.positionTitleCamera(0);
    }
  }

  onSelectStart(): void {
    if (this.state.phase === 'playing') {
      if (this.state.mode === 'explore') {
        this.triggerScannerPulse();
      } else {
        this.xrPinchFiring = true;
        this.firePlayerPlasma();
      }
    }
  }

  onSelectEnd(): void {
    this.xrPinchFiring = false;
  }

  private handleSelectMode(mode: GameMode): void {
    if (this.state.mode === mode) return;
    this.state = setGameMode(this.state, mode);
    this.buildRealmWorld('helios');
    this.hud.syncState(this.state);
  }

  private applySettingsToSystems(): void {
    this.runtime.applyGraphicsSettings({
      quality: this.settings.quality,
      bloomEnabled: this.settings.bloomEnabled,
      fov: this.settings.fov,
    });
    this.sound.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
    );
    this.sound.setVoiceEnabled(this.settings.voiceEnabled);
  }

  private completeTutorial(awardBonus: boolean): void {
    if (this.profile.tutorialCompleted) return;
    this.profile = {
      ...this.profile,
      tutorialCompleted: true,
      hangar: awardBonus ? awardCredits(this.profile.hangar, 150) : this.profile.hangar,
    };
    saveProfile(this.profile);
    this.hud?.syncTutorial(null);
    this.hud?.renderHangar(this.profile.hangar);
    if (awardBonus) {
      this.sound.playAchievementChime();
      this.hud?.showBanner('★ PİLOT EĞİTİMİ TAMAMLANDI (+150 KREDİ)', 3200);
    }
  }

  private handleDownloadMissionCard(): void {
    const branchDef = getOdysseyBranchDef(this.odyssey.branch);
    const secs = Math.max(0, Math.floor(this.state.elapsedSeconds));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    downloadMissionCardPng({
      captain: this.settings.captainName || 'KAPTAN',
      outcome: this.state.outcome === 'victory' ? 'victory' : 'defeat',
      mode: this.state.mode,
      score: Math.max(this.state.score, this.state.bestScore),
      bestScore: this.profile.bestScore,
      doctrineTitle: branchDef.title,
      doctrineColor: branchDef.colorCss,
      realmsVisited: this.state.visitedRealms.length,
      planetsCount: this.profile.discoveredPlanets.length,
      wondersCount: this.profile.discoveredWonders.length,
      bossesDefeated: this.profile.defeatedBossRealms.length,
      elapsedText: `${mm}:${ss}`,
    });
  }

  private clearEventMeteorsAndBeacons(): void {
    for (const m of this.eventMeteors) {
      this.remove(m.mesh);
      m.mesh.geometry.dispose();
      (m.mesh.material as THREE.Material).dispose();
    }
    this.eventMeteors.length = 0;

    for (const cb of this.communityBeacons3D) {
      this.remove(cb.mesh);
      cb.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    this.communityBeacons3D.length = 0;
  }

  private spawnCommunityBeacon3D(beacon: LocalBeaconItem): void {
    if (this.communityBeacons3D.length >= 6) return;
    const grp = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshBasicMaterial({ color: 0x2ce6a8 }),
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x7effd4, transparent: true, opacity: 0.72 }),
    );
    halo.rotation.x = Math.PI / 2;
    grp.add(crystal, halo);
    grp.position.set(beacon.x, beacon.y, beacon.z);
    this.add(grp);
    this.communityBeacons3D.push({ beacon, mesh: grp, read: false });
  }

  private async loadRealmBeacons3D(realmId: RealmId): Promise<void> {
    let list: LocalBeaconItem[] = [];
    try {
      const res = await fetchRealmBeacons(realmId);
      list = Array.isArray(res?.beacons) ? res.beacons : loadLocalBeacons(realmId);
    } catch {
      list = loadLocalBeacons(realmId);
    }
    if (this.state.realm !== realmId) return;
    for (const b of list.slice(0, 6)) {
      if (!this.communityBeacons3D.some((c) => c.beacon.id === b.id)) {
        this.spawnCommunityBeacon3D(b);
      }
    }
  }

  private spawnGoldenMeteors(): void {
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.OctahedronGeometry(1.75, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffd866,
        emissive: 0xffa824,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.65,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const pt = computeFrontArcSpawnPosition(
        this.shipPos,
        this.shipYaw,
        46 + i * 24,
        0.2 + i * 0.2,
        0.4 + (i % 2) * 0.2,
      );
      mesh.position.set(pt.x, pt.y, pt.z);
      this.add(mesh);
      this.eventMeteors.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 4),
        life: 20,
        collected: false,
      });
    }
  }

  private async refreshNetworkModal(): Promise<void> {
    const realmCfg = getRealmConfig(this.state.realm);
    try {
      const [lb, bcn] = await Promise.all([
        fetchLeaderboard('all'),
        fetchRealmBeacons(this.state.realm),
      ]);
      if (!Array.isArray(lb.entries) || !Array.isArray(bcn.beacons)) {
        throw new Error('Invalid API payload');
      }
      this.hud.renderNetwork('server', lb.entries, bcn.beacons, realmCfg.name);
    } catch {
      this.hud.renderNetwork(
        'local',
        loadLocalLeaderboard(),
        loadLocalBeacons(this.state.realm),
        realmCfg.name,
      );
    }
  }

  private async handleSubmitScore(): Promise<void> {
    const score = Math.max(this.state.score, this.profile.bestScore);
    const payload = {
      captain: this.settings.captainName || 'KAPTAN',
      score,
      mode: this.state.mode,
      branch: this.odyssey.branch,
      bossesDefeated: this.profile.defeatedBossRealms.length,
    };
    saveLocalLeaderboardEntry({
      id: `local_${Date.now()}`,
      ...payload,
      createdAt: Date.now(),
    });
    try {
      await submitLeaderboardEntry(payload);
      this.hud.showBanner('SKOR CANLI LİDERLİK TABLOSUNA KAYDEDİLDİ', 2800);
    } catch {
      this.hud.showBanner('SKOR YEREL ŞEREF TABLOSUNA KAYDEDİLDİ', 2800);
    }
    void this.refreshNetworkModal();
  }

  private async handlePostBeacon(message: string): Promise<void> {
    const beacon = {
      captain: this.settings.captainName || 'KAPTAN',
      realm: this.state.realm,
      message,
      x: Math.round(this.shipPos.x),
      y: Math.round(this.shipPos.y),
      z: Math.round(this.shipPos.z),
    };
    saveLocalBeacon({ id: `local_${Date.now()}`, ...beacon, createdAt: Date.now() });
    this.spawnCommunityBeacon3D({
      id: `local_${Date.now()}`,
      ...beacon,
      x: beacon.x + 8,
      z: beacon.z - 14,
      createdAt: Date.now(),
    });
    try {
      await postRealmBeacon(beacon);
      this.hud.showBanner('YÖRÜNGE FENERİ GALAKSİ AĞINA BIRAKILDI', 2800);
    } catch {
      this.hud.showBanner('YÖRÜNGE FENERİ YEREL SEYİR DEFTERİNE KAYDEDİLDİ', 2800);
    }
    this.sound.playDiscoveryChime();
    void this.refreshNetworkModal();
  }

  private handleSettingsChange(patch: Partial<GameSettings>): void {
    const prevApi = this.settings.apiBaseUrl;
    this.settings = {
      ...this.settings,
      ...patch,
    };
    saveSettings(this.settings);
    setApiBaseUrl(this.settings.apiBaseUrl);
    this.applySettingsToSystems();
    this.hud.syncSettings(this.settings);
    if (patch.apiBaseUrl !== undefined && patch.apiBaseUrl !== prevApi) {
      void this.checkGeminiBackendStatus();
    }
  }

  private handleResetSettings(): void {
    this.settings = createDefaultSettings();
    saveSettings(this.settings);
    this.applySettingsToSystems();
    this.hud.syncSettings(this.settings);
  }

  handleContextLost(): void {
    if (this.state.phase === 'playing') {
      this.state = togglePause(this.state);
      this.hud.syncState(this.state);
    }
    this.hud.showBanner('WEBGL BAĞLAMI KESİLDİ · KURTARMA BEKLENİYOR', 4000);
  }

  handleContextRestored(): void {
    this.hud.showBanner('WEBGL BAĞLAMI GERİ YÜKLENDİ', 2400);
  }

  private applyEquippedShipSkin(): void {
    const skin = getShipSkinDef(this.profile.hangar.equippedSkin);
    applyShipSkin(this.shipRig, skin);
    this.playerBoltMat.color.setHex(skin.boltHex);
  }

  private handleBuyUpgrade(id: UpgradeId): void {
    const res = purchaseUpgrade(this.profile.hangar, id);
    if (!res.ok) return;
    this.profile = { ...this.profile, hangar: res.hangar };
    saveProfile(this.profile);
    this.hud.renderHangar(this.profile.hangar);
    this.sound.playAchievementChime();
    const bonuses = computeShipBonuses(this.profile.hangar);
    const nextMax = 5 + bonuses.bonusMaxHp;
    if (nextMax > this.state.maxHp) {
      this.state = {
        ...this.state,
        maxHp: nextMax,
        hp: this.state.hp + (nextMax - this.state.maxHp),
      };
      this.hud.syncState(this.state);
    }
  }

  private handleSelectSkin(id: ShipSkinId): void {
    const res = purchaseOrEquipSkin(this.profile.hangar, id);
    if (!res.ok) return;
    this.profile = { ...this.profile, hangar: res.hangar };
    saveProfile(this.profile);
    this.applyEquippedShipSkin();
    this.hud.renderHangar(this.profile.hangar);
    this.sound.playDiscoveryChime();
  }

  private bindPhotoModePointerListeners(): void {
    window.addEventListener('pointerdown', (e) => {
      if (!this.photoModeActive) return;
      if ((e.target as HTMLElement | null)?.closest('.photo-bar')) return;
      this.photoDragging = true;
      this.photoLastX = e.clientX;
      this.photoLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.photoModeActive || !this.photoDragging) return;
      const dx = e.clientX - this.photoLastX;
      const dy = e.clientY - this.photoLastY;
      this.photoLastX = e.clientX;
      this.photoLastY = e.clientY;
      this.photoOrbitYaw -= dx * 0.008;
      this.photoOrbitPitch = THREE.MathUtils.clamp(
        this.photoOrbitPitch + dy * 0.006,
        -0.55,
        1.05,
      );
    });
    window.addEventListener('pointerup', () => {
      this.photoDragging = false;
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.photoModeActive) return;
        this.photoOrbitDist = THREE.MathUtils.clamp(
          this.photoOrbitDist + Math.sign(e.deltaY) * 1.4,
          5.5,
          28,
        );
      },
      { passive: true },
    );
  }

  private handleTogglePhotoMode(): void {
    this.photoModeActive = !this.photoModeActive;
    this.photoDragging = false;
    this.input.clearAll();
    this.hud.setSettingsOpen(false);
    this.hud.setCodexOpen(false);
    this.hud.setHangarOpen(false);
    this.hud.setPhotoMode(this.photoModeActive);
    if (this.photoModeActive) {
      this.cockpitRig.group.visible = false;
      this.shipRig.group.visible = true;
      this.photoOrbitYaw = this.shipYaw + 0.65;
      this.photoOrbitPitch = 0.22;
      this.photoOrbitDist = 11.5;
    } else {
      const cam = this.runtime.camera;
      cam.fov = this.settings.fov;
      cam.updateProjectionMatrix();
    }
  }

  private handleCapturePhoto(): void {
    const exposure =
      this.photoFilter === 'cinematic' ? 1.18 : this.photoFilter === 'golden' ? 1.32 : 1.08;
    const cam = this.runtime.camera;
    const prevFov = cam.fov;
    if (this.photoFilter === 'cinematic') {
      cam.fov = Math.max(42, this.settings.fov - 10);
      cam.updateProjectionMatrix();
    }
    const dataUrl = this.runtime.captureScreenshot(exposure);
    if (this.photoFilter === 'cinematic') {
      cam.fov = prevFov;
      cam.updateProjectionMatrix();
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `astraea-photo-${Date.now()}.png`;
    link.click();
    this.sound.playDiscoveryChime();
  }

  private persistProfileAndRun(isRunEnd = false, defeatedBossRealm?: RealmId): void {
    const scoreDelta = Math.max(0, this.state.score - this.lastScoredCredits);
    let nextHangar = this.profile.hangar;
    if (scoreDelta > 0) {
      nextHangar = awardCredits(nextHangar, Math.round(scoreDelta * 0.2));
      this.lastScoredCredits = this.state.score;
    }
    const baseProfile: GalacticProfile = { ...this.profile, hangar: nextHangar };
    const merged = mergeRunIntoProfile(baseProfile, this.state, this.odyssey, {
      isRunEnd,
      defeatedBossRealm,
    });
    this.profile = merged.profile;
    saveProfile(this.profile);
    this.hud.renderCodex(this.profile);
    this.hud.renderHangar(this.profile.hangar);

    if (merged.newlyUnlocked.length > 0) {
      const def = getAchievementDef(merged.newlyUnlocked[0]);
      this.hud.showAchievementUnlock(def);
      this.sound.playAchievementChime();
    }

    if (this.state.phase === 'gameover' || isRunEnd) {
      clearSavedRun();
      this.savedRun = null;
      this.hud.setSavedRunAvailable(null);
      return;
    }

    if (this.state.phase === 'playing' || this.state.phase === 'paused') {
      const payload: SavedRunPayload = {
        version: 1,
        savedAt: Date.now(),
        state: this.state,
        odyssey: this.odyssey,
        shipPos: {
          x: Math.round(this.shipPos.x * 100) / 100,
          y: Math.round(this.shipPos.y * 100) / 100,
          z: Math.round(this.shipPos.z * 100) / 100,
        },
        shipYaw: this.shipYaw,
      };
      this.savedRun = payload;
      saveActiveRun(payload);
      this.hud.setSavedRunAvailable(payload);
    }
  }

  private handleResumeSavedRun(): void {
    const saved = this.savedRun ?? loadSavedRun();
    if (!saved) return;

    this.input.clearAll();
    this.hud.setSettingsOpen(false);
    this.hud.setCodexOpen(false);
    this.hud.hideOdysseyChoiceModal();
    this.pendingDefeat = false;
    this.runSessionId += 1;

    this.state = {
      ...saved.state,
      bestScore: Math.max(saved.state.bestScore, this.profile.bestScore),
      phase: 'playing',
    };
    this.odyssey = saved.odyssey;
    this.shipPos.set(saved.shipPos.x, saved.shipPos.y, saved.shipPos.z);
    this.shipVel.set(0, 0, 0);
    this.shipYaw = saved.shipYaw;
    this.shipPitch = 0;
    this.buildRealmWorld(this.state.realm);
    this.hud.syncState(this.state);
    this.hud.syncOdyssey(this.odyssey, this.state.mode);
    this.renderRadar();

    const cfg = getRealmConfig(this.state.realm);
    this.hud.showBanner(`KAYIT YÜKLENDİ · ${cfg.name}`, 3000);
  }

  private saveBestScore(_best: number): void {
    this.persistProfileAndRun(this.state.phase === 'gameover');
    void BEST_SCORE_STORAGE_KEY;
  }

  private handleStartRun(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.input.clearAll();
    this.xrPinchFiring = false;
    this.pendingDefeat = false;
    this.defeatBeatTimer = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.warpCooldown = 0.5;
    this.scannerActive = false;
    this.scannerCooldown = 0;
    this.scannerPulse.mesh.visible = false;
    this.wormholePhase = 'idle';
    this.wormholeJumpTimer = 0;
    this.pendingWormholeJump = null;
    this.wormholeJumpTunnel.mesh.visible = false;
    this.survivalState = createInitialSurvivalState();
    this.syncShipDamageVisuals();
    this.hud.syncSurvivalHud(this.survivalState);
    this.combatAbilities = createCombatAbilitiesState();
    this.lockedEnemyId = null;
    this.hud.syncTargetLock(null);
    this.hud.syncCombatAbilities(this.state.mode === 'combat', this.combatAbilities);

    this.runSessionId += 1;
    this.odyssey = createInitialOdysseyState();
    this.lastVisitedPlanetName = '';
    this.commsHistory.length = 0;
    this.narrationInFlight = false;
    this.lastNarrationAt = 0;
    this.aiOverdriveTimer = 0;
    this.clearAiWaypointAndBeacon();

    this.state = startNewRun(this.state);
    const bonuses = computeShipBonuses(this.profile.hangar);
    const upgradedMax = 5 + bonuses.bonusMaxHp;
    this.state = { ...this.state, maxHp: upgradedMax, hp: upgradedMax };
    this.lastScoredCredits = 0;
    this.realmKills = 0;
    this.activeBoss = null;
    this.defeatedBossesThisRun.clear();
    this.hud.syncBossHud(null);
    this.resetShipToSpawn(0);
    this.buildRealmWorld('helios');
    this.hud.hideOdysseyChoiceModal();
    this.hud.clearCommsLog();
    this.hud.syncState(this.state);
    this.hud.syncOdyssey(this.odyssey, this.state.mode);
    this.hud.updateAiWaypointHud(null, null);
    this.renderRadar();

    const ch1 = getOdysseyChapterDef(1);
    this.hud.appendCommsEntry({
      kind: 'narration',
      title: `BÖLÜM ${ch1.roman} · ${ch1.title}`,
      text: ch1.prologue,
    });
    void this.triggerGeminiNarration({ eventType: 'chapter_start', force: true });

    if (this.state.mode === 'explore') {
      this.hud.showBanner(
        'BÖLÜM I: ORİON’DAN UYANIŞ · GEZEGENLERİ KEŞFET · [G] GEMİNİ KAPTAN',
        4000,
      );
    } else {
      this.hud.showBanner(
        'BÖLÜM I: ORİON’DAN UYANIŞ · 10 KALINTI TOPLA · [G] GEMİNİ KAPTAN',
        3600,
      );
    }

    const camera = this.runtime.camera;
    if (!this.runtime.renderer.xr.isPresenting) {
      camera.position.set(0, 3.6, 10.4);
      this.camCurrentLook.set(0, 0.6, -24);
      camera.lookAt(this.camCurrentLook);
    }
  }

  private handleTogglePause(): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'paused') return;
    this.state = togglePause(this.state);
    this.input.clearAll();
    if (this.state.phase === 'paused') {
      document.exitPointerLock?.();
    }
    this.hud.syncState(this.state);
  }

  private handleReturnToTitle(): void {
    this.runSessionId += 1;
    document.exitPointerLock?.();
    this.input.clearAll();
    this.pendingDefeat = false;
    this.wormholePhase = 'idle';
    this.wormholeJumpTimer = 0;
    this.pendingWormholeJump = null;
    this.wormholeJumpTunnel.mesh.visible = false;
    this.survivalState = createInitialSurvivalState();
    this.syncShipDamageVisuals();
    this.hud.syncSurvivalHud(this.survivalState);
    this.cockpitRig.group.visible = false;
    this.shipRig.group.visible = true;
    this.hud.setCommsOpen(false);
    this.hud.hideOdysseyChoiceModal();
    this.state = returnToTitle(this.state);
    this.saveBestScore(this.state.bestScore);
    this.resetShipToSpawn(0);
    this.buildRealmWorld('helios');
    this.hud.syncState(this.state);
  }

  private handleToggleMute(): void {
    const muted = this.sound.toggleMute();
    this.hud.setMuted(muted);
  }

  private resetShipToSpawn(arrivalZ = 0, forwardBoostVel = 0): void {
    this.shipPos.set(0, 0, arrivalZ);
    this.shipVel.set(0, 0, -forwardBoostVel);
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.shipVisualRoll = 0;
    this.shipVisualPitch = 0;
    this.shipSquash = 1;
    this.quickTurnRemaining = 0;
    this.fireCooldown = 0;
    this.shieldFlashTimer = 0;
    this.shipRig.group.visible = true;
    this.shipRig.group.position.copy(this.shipPos);
    this.shipRig.group.rotation.set(0, 0, 0);
    this.shipRig.group.scale.set(1, 1, 1);
  }

  private clearDynamicEntities(): void {
    for (const r of this.relics) {
      this.remove(r.rig.group);
    }
    this.relics.length = 0;

    for (const w of this.wonders) {
      this.remove(w.rig.group);
      this.remove(w.sign.sprite);
      w.sign.texture.dispose();
      w.sign.sprite.material.dispose();
    }
    this.wonders.length = 0;

    for (const wisp of this.wisps) {
      this.remove(wisp.rig.group);
    }
    this.wisps.length = 0;

    for (const e of this.enemies) {
      this.remove(e.rig.group);
    }
    this.enemies.length = 0;

    for (const p of this.projectiles) {
      this.remove(p.mesh);
    }
    this.projectiles.length = 0;

    for (const portal of this.realmPortals) {
      this.remove(portal.rig.group);
      this.remove(portal.sign.sprite);
      portal.sign.texture.dispose();
      portal.sign.sprite.material.dispose();
    }
    this.realmPortals.length = 0;

    if (this.asteroidMesh) {
      this.remove(this.asteroidMesh);
      this.asteroidMesh.geometry.dispose();
      const astMat = this.asteroidMesh.material as THREE.MeshStandardMaterial;
      astMat.map?.dispose();
      astMat.dispose();
      this.asteroidMesh = null;
    }

    if (this.crystalMesh) {
      this.remove(this.crystalMesh);
      this.crystalMesh.geometry.dispose();
      (this.crystalMesh.material as THREE.Material).dispose();
      this.crystalMesh = null;
    }

    if (this.volumetricNebula) {
      this.remove(this.volumetricNebula.group);
      disposeVolumetricNebulaField(this.volumetricNebula);
      this.volumetricNebula = null;
    }
    this.clearAiWaypointAndBeacon();
    for (const sw of this.shockwaves) {
      this.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;
    for (const loot of this.combatLoot) {
      this.remove(loot.mesh);
    }
    this.combatLoot.length = 0;
    for (const wreck of this.shipWrecks) {
      this.remove(wreck.rig.group);
    }
    this.shipWrecks.length = 0;
    this.lockedEnemyId = null;
    this.asteroidColliders = [];
    this.tokenPool.clear();
    this.particles.clear();
  }

  private createPortalEntity(
    targetRealm: RealmId | 'ascent',
    label: string,
    colorHex: number,
    position: THREE.Vector3,
    scale: number,
    isWormhole = false,
  ): RealmPortalEntity {
    const colorCss = hexToCss(colorHex);
    const rig = createWarpGateMonument(this.hullBumpTex, colorHex, scale, isWormhole);
    rig.group.position.copy(position);
    rig.group.lookAt(0, position.y, 0);
    this.add(rig.group);

    const isAscent = targetRealm === 'ascent';
    const isOpen = !isAscent || this.state.ascentUnlocked;
    rig.portalMaterial.uniforms.uUnlocked.value = isOpen ? 1.0 : 0.0;
    rig.barrierMesh.visible = !isOpen;

    const statusStr = isAscent
      ? isOpen
        ? 'AÇIK · ZAFER GEÇİDİ'
        : `MÜHÜRLÜ · ${this.state.totalRelicsCollected}/${TOTAL_RELICS_GOAL} KALINTI`
      : isWormhole
        ? 'HİPER SOLUCAN DELİĞİ · BİLİNMEYEN GALAKSİ'
        : 'GİRİŞ AÇIK · DİYAR GEÇİDİ';
    const sign = createPortalSignSprite(label, statusStr, isOpen ? colorCss : '#f5a623');
    sign.sprite.position.set(position.x, position.y + 23 * (scale / 1.25), position.z);
    this.add(sign.sprite);

    return {
      targetRealm,
      label,
      colorHex,
      colorCss,
      position: position.clone(),
      rig,
      sign,
    };
  }

  private syncPortalCards(): void {
    for (const p of this.realmPortals) {
      if (p.targetRealm === 'ascent') {
        const open = this.state.ascentUnlocked;
        p.rig.barrierMesh.visible = !open;
        updatePortalSignSprite(
          p.sign,
          p.label,
          open
            ? 'AÇIK · ZAFER GEÇİDİ'
            : `MÜHÜRLÜ · ${this.state.totalRelicsCollected}/${TOTAL_RELICS_GOAL} KALINTI`,
          open ? '#ffd25a' : '#f5a623',
        );
      }
    }
  }

  private buildRealmWorld(realmId: RealmId): void {
    this.clearDynamicEntities();
    this.lastVisitedPlanetName = '';
    this.realmKills = 0;
    this.activeBoss = null;
    this.bossPhaseShown = 1;
    this.clearEventMeteorsAndBeacons();
    this.hud?.syncBossHud(null);
    this.hud?.syncCosmicEvent(null);
    void this.loadRealmBeacons3D(realmId);

    const cfg = getRealmConfig(realmId);
    const scene = this.runtime.scene;

    // 1. Transform sky dome, lighting, fog, and cosmic landmark to this realm's identity
    const nebulaMat = this.nebulaDome.material as THREE.ShaderMaterial;
    nebulaMat.uniforms.uAccent.value.setHex(cfg.accentHex);
    nebulaMat.uniforms.uSkyTop.value.setHex(cfg.skyTopHex);
    nebulaMat.uniforms.uSkyMid.value.setHex(cfg.skyMidHex);
    nebulaMat.uniforms.uSkyBottom.value.setHex(cfg.skyBottomHex);

    (scene.background as THREE.Color).setHex(cfg.fogHex);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(cfg.fogHex);
    }
    this.hemiLight.color.setHex(cfg.hemiSkyHex);
    this.solarKeyLight.color.setHex(cfg.keyLightHex);

    // Ensure target solar system is built, toggle visibility & align primary starlight direction
    const activeSolar = this.ensureSolarSystem(realmId);
    (Object.entries(this.solarSystems) as [RealmId, RealmSolarSystem | undefined][]).forEach(
      ([id, sys]) => {
        if (sys) sys.group.visible = id === realmId;
      },
    );
    this.solarKeyLight.position.copy(activeSolar.sunDirection).multiplyScalar(110);

    // Build fly-through 3D volumetric parallax nebula cloud field for this realm
    this.volumetricNebula = createVolumetricNebulaField(realmId, this.isSoftwareGl ? 18 : 42);
    this.add(this.volumetricNebula.group);

    // 2. Build all active Realm Warp Portals (+ Grand Ascent Core in Citadel)
    const avoidPositions: THREE.Vector3[] = [];
    for (const dest of cfg.portals) {
      const pos = new THREE.Vector3(dest.position.x, dest.position.y, dest.position.z);
      avoidPositions.push(pos);
      this.realmPortals.push(
        this.createPortalEntity(
          dest.targetRealm,
          dest.label,
          dest.colorHex,
          pos,
          dest.isWormhole ? 1.55 : 1.3,
          Boolean(dest.isWormhole),
        ),
      );
    }
    if (cfg.hasAscentGate) {
      avoidPositions.push(ASCENT_GATE_POS.clone());
      this.realmPortals.push(
        this.createPortalEntity(
          'ascent',
          'YÜKSELİŞ ÇEKİRDEĞİ',
          0xffd25a,
          ASCENT_GATE_POS,
          1.55,
        ),
      );
    }

    // 3. Place remaining uncollected Star Relics for this realm
    const coords = REALM_RELIC_COORDS[realmId];
    for (let i = 0; i < coords.length; i++) {
      const key = `${realmId}:${i}`;
      const [rx, ry, rz] = coords[i];
      avoidPositions.push(new THREE.Vector3(rx, ry, rz));
      if (this.state.collectedRelicKeys.includes(key)) continue;

      const rig = createStarRelicMesh();
      rig.group.position.set(rx, ry, rz);
      this.add(rig.group);
      this.relics.push({
        key,
        rig,
        collected: false,
        bobPhase: i * 1.4,
      });
    }

    // 3b. In Exploration Mode, populate the realm with discoverable Cosmic Wonders & peaceful Astral Wisps!
    if (this.state.mode === 'explore') {
      const wonderDefs = getRealmWonders(realmId);
      for (const def of wonderDefs) {
        const pos = new THREE.Vector3(def.position.x, def.position.y, def.position.z);
        avoidPositions.push(pos);
        const discovered = this.state.discoveredWonderKeys.includes(def.key);
        const rig = createCosmicWonderMesh(def.style, def.colorHex, this.hullBumpTex);
        rig.group.position.copy(pos);
        if (discovered) {
          rig.coreMat.emissiveIntensity = 1.65;
          rig.beaconMat.opacity = 0.42;
        }
        this.add(rig.group);

        const signColor = discovered ? '#ffd25a' : hexToCss(def.colorHex);
        const sign = createPortalSignSprite(
          discovered ? def.name : 'BİLİNMEYEN ANOMALİ',
          discovered ? 'KEŞFEDİLDİ ✓' : 'SPACE İLE TARA VEYA YAKLAŞ',
          signColor,
        );
        sign.sprite.scale.set(28, 7.6, 1);
        sign.sprite.position.set(pos.x, pos.y + 13.5, pos.z);
        this.add(sign.sprite);

        this.wonders.push({
          def,
          position: pos,
          rig,
          sign,
          discovered,
        });
      }

      // Spawn 8 peaceful luminous Astral Wisps gliding across the expansive Milky Way sector
      for (let i = 0; i < 8; i++) {
        const wispRig = createAstralWispRig(i % 2 === 0 ? cfg.accentHex : 0xffdf99);
        const cx = (i % 2 === 0 ? 1 : -1) * (42 + i * 38);
        const cy = ((i % 3) - 1) * 26;
        const cz = -85 - i * 52;
        wispRig.group.position.set(cx, cy, cz);
        this.add(wispRig.group);
        this.wisps.push({
          rig: wispRig,
          center: new THREE.Vector3(cx, cy, cz),
          radiusX: 34 + (i % 3) * 18,
          radiusZ: 28 + (i % 2) * 20,
          speed: 0.24 + i * 0.04,
          phase: i * 1.15,
          bobAmp: 5.5 + (i % 3) * 2.2,
        });
      }
    }

    // 4. Build expanded Milky Way asteroid belt with portal-, wonder-, and planet-safe corridors
    const planetAvoids = activeSolar?.planetBodies ?? [];
    const field = createAsteroidField(
      this.asteroidBumpTex,
      175,
      cfg.index * 7,
      REALM_ASTEROID_TINTS[realmId],
      avoidPositions,
      planetAvoids,
    );
    this.asteroidMesh = field.mesh;
    this.asteroidFieldCount = field.colliders.length;
    this.asteroidHp = field.colliders.map(() => 2);
    this.asteroidColliders = [...field.colliders];
    this.add(this.asteroidMesh);

    if (realmId === 'crystal' || realmId === 'citadel') {
      const spireColor = realmId === 'crystal' ? 0x2ce6a8 : 0xd96bff;
      const spireCount = realmId === 'crystal' ? 68 : 44;
      const spires = createCrystalSpireField(
        spireCount,
        spireColor,
        cfg.index * 11,
        avoidPositions,
        planetAvoids,
      );
      this.crystalMesh = spires.mesh;
      this.asteroidColliders.push(...spires.colliders);
      this.add(this.crystalMesh);
    }

    // 4b. Place explorable 3D derelict shipwrecks (SOS salvage & survival repair)
    const wreckDefs: Record<RealmId, readonly { name: string; pos: [number, number, number] }[]> = {
      helios: [
        { name: 'ORİON KEŞİF ENKAZI', pos: [-165, 22, -260] },
        { name: 'HELIOS KARGO HULK', pos: [240, -28, -420] },
      ],
      crystal: [
        { name: 'PERSEUS FIRKATEYN ENKAZI', pos: [190, 26, -310] },
        { name: 'ZÜMRÜT SONDA ENKAZI', pos: [-230, -18, -390] },
      ],
      forge: [
        { name: 'DEMİRHANE MADEN ENKAZI', pos: [-185, 32, -295] },
        { name: 'KIZIL ÖNCÜ ENKAZI', pos: [215, -24, -445] },
      ],
      citadel: [
        { name: 'KADİM MUHAFIZ ENKAZI', pos: [175, 28, -330] },
        { name: 'ASTRAL KONVOY ENKAZI', pos: [-215, -26, -420] },
      ],
      andromeda: [
        { name: 'ASTRAEA-IV KAYIP ENKAZI', pos: [-110, 14, -185] },
        { name: 'YABANCI KEŞİF GEMİSİ ENKAZI', pos: [145, -16, -240] },
        { name: 'ORİON KAYIP FIRKATEYNİ', pos: [-210, 24, -360] },
        { name: 'XENO KARGO HULK', pos: [255, 18, -415] },
        { name: 'BOŞLUK SONDA ENKAZI', pos: [35, -34, -320] },
      ],
    };
    const list = wreckDefs[realmId];
    for (let i = 0; i < list.length; i++) {
      const def = list[i];
      const rig = createShipWreckMesh(this.hullBumpTex, cfg.index * 13 + i);
      rig.group.position.set(...def.pos);
      this.add(rig.group);
      this.shipWrecks.push({
        id: `wreck:${realmId}:${i}`,
        name: def.name,
        position: new THREE.Vector3(...def.pos),
        rig,
        salvaged: false,
      });
    }

    // 5. Spawn enemies ONLY in Combat Mode! Exploration Mode is 100% peaceful.
    if (this.state.mode === 'combat') {
      this.spawnTimer = 3.8;
      this.spawnEnemy(realmId, -46, 8, -72, 'interceptor');
      this.spawnEnemy(
        realmId,
        52,
        -6,
        -84,
        cfg.index >= 3 ? 'dreadnought' : cfg.index === 2 ? 'orbiter' : 'interceptor',
      );
    }
  }

  private spawnEnemy(
    realm: RealmId,
    x: number,
    y: number,
    z: number,
    forcedArchetype?: EnemyArchetype,
  ): void {
    const archetype = forcedArchetype ?? pickArchetypeForRealm(realm, Math.random());
    const rig =
      realm === 'andromeda'
        ? createAlienEnemyMesh(archetype, this.hullBumpTex)
        : createEnemyMesh(archetype, this.hullBumpTex);
    rig.group.position.set(x, y, z);
    this.add(rig.group);

    const maxHp = archetype === 'dreadnought' ? 5 : archetype === 'orbiter' ? 3 : 2;
    const radius = archetype === 'dreadnought' ? 2.4 : archetype === 'orbiter' ? 1.85 : 1.55;

    this.enemies.push({
      id: this.nextEnemyId++,
      archetype,
      rig,
      hp: maxHp,
      maxHp,
      radius,
      velocity: new THREE.Vector3(),
      phase: 'patrol',
      phaseTimer: 0,
      cooldownTimer: 2.2 + Math.random() * 1.8,
      hitFlashTimer: 0,
      stunTimer: 0,
      orbitSign: Math.random() > 0.5 ? 1 : -1,
      chargeDir: new THREE.Vector3(0, 0, 1),
    });
  }

  update(): void {
    const rawDt = this.runtime.getDeltaTime();
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedClock += dt;

    // Keep infinite Milky Way dome & 7200 distant stars centered on the ship so deep space never clips
    const skyAnchor = this.state.phase === 'title' ? _v1.set(0, 0, 0) : this.shipPos;
    this.nebulaDome.position.copy(skyAnchor);
    this.stars.position.copy(skyAnchor);

    // Animate Milky Way nebula, twinkling stars, parallax space dust, solar system & portals
    const nebulaMat = this.nebulaDome.material as THREE.ShaderMaterial;
    nebulaMat.uniforms.uTime.value = this.elapsedClock;

    const starMat = this.stars.material as THREE.ShaderMaterial;
    if (starMat.uniforms?.uTime) {
      starMat.uniforms.uTime.value = this.elapsedClock;
    }

    const dustMat = this.spaceDust.material as THREE.ShaderMaterial;
    dustMat.uniforms.uShipPos.value.copy(skyAnchor);
    dustMat.uniforms.uBoost.value = this.wasBoosting ? 1.0 : 0.0;

    const activeSystem = this.solarSystems[this.state.realm];
    if (activeSystem) {
      updateRealmSolarSystem(activeSystem, dt, this.elapsedClock);
    }

    // Animate flagship quantum warp ring & volumetric ion plume shader
    this.shipRig.thrusterMat.uniforms.uTime.value = this.elapsedClock;
    this.shipRig.warpRing.rotation.z += dt * (this.wasBoosting ? 5.2 : 1.55);
    this.shipRig.reactorCore.rotation.y += dt * 2.2;
    this.shipRig.reactorCore.rotation.x += dt * 1.4;

    for (const p of this.realmPortals) {
      const isOpen = p.targetRealm !== 'ascent' || this.state.ascentUnlocked;
      const target = isOpen ? 1.0 : 0.0;
      const cur = p.rig.portalMaterial.uniforms.uUnlocked.value as number;
      p.rig.portalMaterial.uniforms.uUnlocked.value = THREE.MathUtils.damp(
        cur,
        target,
        4.5,
        dt,
      );
      p.rig.portalMaterial.uniforms.uTime.value = this.elapsedClock;
      p.rig.innerRing.rotation.z += dt * (isOpen ? 1.35 : 0.22);
    }

    this.handleGlobalShortcuts();

    if (this.settings.showFps && this.elapsedClock - this.lastFpsUpdateAt >= 0.4) {
      this.lastFpsUpdateAt = this.elapsedClock;
      this.hud.setFps(this.runtime.getFps());
    }

    const speedRatio = this.shipVel.length() / Math.max(1, 64 * this.odyssey.speedMult);
    this.sound.updateContinuousAudio({
      active: this.state.phase === 'playing' && !this.hud.isAnyOverlayOpen(),
      realm: this.state.realm,
      mode: this.state.mode,
      speedRatio,
      boostActive: this.wasBoosting,
    });

    if (this.photoModeActive) {
      const cam = this.runtime.camera;
      const ox = Math.sin(this.photoOrbitYaw) * Math.cos(this.photoOrbitPitch) * this.photoOrbitDist;
      const oy = Math.sin(this.photoOrbitPitch) * this.photoOrbitDist;
      const oz = Math.cos(this.photoOrbitYaw) * Math.cos(this.photoOrbitPitch) * this.photoOrbitDist;
      cam.position.set(this.shipPos.x + ox, this.shipPos.y + oy, this.shipPos.z + oz);
      cam.lookAt(this.shipPos);
      this.input.endFrame();
      return;
    }

    if (this.state.phase === 'title') {
      this.animateTitleBackdrop(dt);
      this.input.endFrame();
      return;
    }

    if (
      this.state.phase === 'paused' ||
      this.state.phase === 'gameover' ||
      this.hud.isAnyOverlayOpen()
    ) {
      this.particles.update(dt * 0.35);
      this.input.endFrame();
      return;
    }

    if (this.pendingDefeat) {
      this.defeatBeatTimer -= dt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.3);
      this.particles.update(dt);
      this.updateChaseCamera(dt, false);
      if (this.defeatBeatTimer <= 0) {
        this.pendingDefeat = false;
        this.hud.syncState(this.state);
      }
      this.input.endFrame();
      return;
    }

    this.particles.update(dt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.85);
    this.warpCooldown = Math.max(0, this.warpCooldown - dt);

    if (this.shieldFlashTimer > 0) {
      this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - dt);
      const sMat = this.shipRig.shieldShell.material as THREE.MeshBasicMaterial;
      sMat.opacity = (this.shieldFlashTimer / 0.35) * 0.52;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateChaseCamera(dt, false);
      this.input.endFrame();
      return;
    }

    if (this.aiOverdriveTimer > 0) {
      this.aiOverdriveTimer = Math.max(0, this.aiOverdriveTimer - dt);
    }
    const boostRequested =
      this.input.isBoostHeld() || this.gpState.boostHeld || this.aiOverdriveTimer > 0;
    const timerResult = tickRunTimers(this.state, dt, boostRequested);
    this.state = timerResult.state;
    const boostActive = timerResult.boostActive;

    if (this.elapsedClock - this.lastAutoSaveAt >= 12) {
      this.lastAutoSaveAt = this.elapsedClock;
      this.persistProfileAndRun(false);
    }

    if (boostActive && !this.wasBoosting) {
      this.sound.playBoostEngage();
      this.shipSquash = 1.18;
    }
    this.wasBoosting = boostActive;

    this.updatePlayerFlight(dt, boostActive);
    this.updateChaseCamera(dt, boostActive);
    this.updateRelics(dt);
    this.updateAiSignalAndWaypoint(dt);

    if (this.state.mode === 'explore') {
      this.updateExploreScanner(dt);
      this.updateWondersAndWisps(dt);
      this.hud.syncTargetLock(null);
      this.hud.syncCombatAbilities(false, this.combatAbilities);
    } else {
      this.combatAbilities = tickCombatAbilities(this.combatAbilities, dt);
      this.updateAimAndReticle();
      this.updatePlayerWeapons(dt);
      this.updateCombatAbilitiesInput();
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateCombatLoot(dt);
      this.hud.syncCombatAbilities(true, this.combatAbilities);
    }
    this.updateShockwaves(dt);
    this.updateWarpLinesVisual(dt, boostActive || this.wormholePhase !== 'idle');
    this.updateWormholeJumpTunnel(dt);
    this.updateShipWrecks(dt);
    this.updateProjectedNavMarker();
    updateVolumetricNebulaField(this.volumetricNebula, this.shipPos, dt);

    this.checkRealmPortals(dt);

    // Dynamic Cosmic Events
    const evStep = tickCosmicEvents(this.cosmicEventState, dt, this.state.realm);
    this.cosmicEventState = evStep.state;
    if (evStep.startedEvent) {
      const def = getCosmicEventDef(evStep.startedEvent);
      this.hud.showBanner(`◈ KOZMİK OLAY: ${def.title} · ${def.subtitle}`, 4200);
      this.sound.playDiscoveryChime();
      this.sound.speak(def.voiceLine);
      if (evStep.startedEvent === 'solar_surge') {
        this.state = { ...this.state, boost: 100, boostOverheated: false, score: this.state.score + 250 };
      } else if (evStep.startedEvent === 'meteor_shower') {
        this.spawnGoldenMeteors();
      } else if (evStep.startedEvent === 'ion_storm' && this.state.mode === 'combat') {
        this.state = { ...this.state, hp: Math.min(this.state.maxHp, this.state.hp + 1) };
      }
    }
    if (this.cosmicEventState.activeEvent) {
      const def = getCosmicEventDef(this.cosmicEventState.activeEvent);
      this.hud.syncCosmicEvent({
        title: def.title,
        subtitle: def.subtitle,
        remainingSec: this.cosmicEventState.remainingSec,
        accentCss: def.accentCss,
      });
    } else {
      this.hud.syncCosmicEvent(null);
    }

    // Update golden event meteors
    for (let i = this.eventMeteors.length - 1; i >= 0; i--) {
      const m = this.eventMeteors[i];
      m.life -= dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.rotation.y += dt * 1.8;
      m.mesh.rotation.x += dt * 0.9;
      if (!m.collected && this.shipPos.distanceTo(m.mesh.position) <= 9.5) {
        m.collected = true;
        this.state = { ...this.state, score: this.state.score + 200 };
        this.profile = { ...this.profile, hangar: awardCredits(this.profile.hangar, 80) };
        this.particles.emitBurst(m.mesh.position, 18, 0xffd866, 6, 20, 0.55, 0.45);
        this.sound.playRelicCollect();
        this.hud.showBanner('★ ALTIN METEOR TOPLANDI (+200 · +80 KREDİ)', 2400);
        this.persistProfileAndRun(false);
      }
      if (m.collected || m.life <= 0) {
        this.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.eventMeteors.splice(i, 1);
      }
    }

    // Animate & detect proximity to 3D community orbit beacons
    for (const cb of this.communityBeacons3D) {
      cb.mesh.rotation.y += dt * 1.2;
      if (!cb.read && this.shipPos.distanceTo(cb.mesh.position) <= 24) {
        cb.read = true;
        this.sound.playDiscoveryChime();
        this.hud.showDiscoveryLog(
          `◈ ${cb.beacon.captain} · YÖRÜNGE FENERİ`,
          cb.beacon.message,
          5200,
          'GALAKSİ AĞI MESAJI',
        );
      }
    }

    // Interactive pilot onboarding checklist
    if (!this.profile.tutorialCompleted && this.state.phase === 'playing') {
      if (this.shipVel.length() > 14) this.tutMoved = true;
      if (boostActive) this.tutBoosted = true;
      if (this.scannerActive || this.fireCooldown > 0) this.tutActed = true;
      if (this.tutMoved && this.tutBoosted && this.tutActed) {
        this.completeTutorial(true);
      } else {
        this.hud.syncTutorial({
          moved: this.tutMoved,
          boosted: this.tutBoosted,
          acted: this.tutActed,
        });
      }
    } else {
      this.hud.syncTutorial(null);
    }

    this.hud.syncState(this.state);
    this.lastHudRadarTick += dt;
    if (this.lastHudRadarTick >= 0.06) {
      this.lastHudRadarTick = 0;
      this.renderRadar();
      document.body.dataset.shipZ = this.shipPos.z.toFixed(1);
      document.body.dataset.shipY = this.shipPos.y.toFixed(1);
      document.body.dataset.shipYaw = this.shipYaw.toFixed(2);
    }

    this.input.endFrame();
  }

  private isTextInputFocused(): boolean {
    const active = document.activeElement as HTMLElement | null;
    if (!active) return false;
    const tag = active.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      active.isContentEditable
    );
  }

  private handleGlobalShortcuts(): void {
    this.gpState = this.input.pollGamepad();
    if (this.gpState.pauseJustPressed && (this.state.phase === 'playing' || this.state.phase === 'paused')) {
      this.handleTogglePause();
    }

    if (this.input.consumeJustPressed('Escape')) {
      if (this.photoModeActive) {
        this.handleTogglePhotoMode();
        return;
      }
      if (this.hud.closeActiveOverlay()) {
        return;
      }
      if (this.state.phase === 'playing' || this.state.phase === 'paused') {
        this.handleTogglePause();
      }
      return;
    }

    if (this.isTextInputFocused()) {
      return;
    }

    if (this.input.consumeJustPressed('KeyM')) {
      this.handleToggleMute();
    }

    if (this.state.phase === 'playing' && this.input.consumeJustPressed('Tab')) {
      this.handleToggleStarMap();
      return;
    }

    if (this.state.phase === 'playing' && this.input.consumeJustPressed('KeyK')) {
      this.handleToggleCockpitCamera();
      return;
    }

    if (this.state.phase === 'title') {
      if (this.hud.isAnyOverlayOpen()) {
        return;
      }
      if (
        this.input.consumeJustPressed('Enter') ||
        this.input.consumeJustPressed('Space')
      ) {
        this.handleStartRun();
      }
      return;
    }

    if (this.state.phase === 'gameover') {
      if (this.hud.isAnyOverlayOpen()) {
        return;
      }
      if (
        this.input.consumeJustPressed('Enter') ||
        this.input.consumeJustPressed('KeyR')
      ) {
        this.handleStartRun();
      }
      return;
    }

    if (this.hud.hasPendingChoiceModal()) {
      const pending = this.odyssey.pendingChoice;
      if (pending) {
        if (this.input.consumeJustPressed('Digit1')) {
          this.handleSelectOdysseyChoice(pending.options[0].id);
        } else if (this.input.consumeJustPressed('Digit2')) {
          this.handleSelectOdysseyChoice(pending.options[1].id);
        }
      }
      return;
    }

    if (this.hud.isAnyOverlayOpen()) {
      return;
    }

    if (this.input.consumeJustPressed('KeyG')) {
      this.hud.setCommsOpen(!this.hud.isCommsOpen());
      return;
    }

    if (this.input.consumeJustPressed('KeyV')) {
      this.handleTogglePhotoMode();
      return;
    }

    if (this.input.consumeJustPressed('KeyP')) {
      this.handleTogglePause();
      return;
    }

    if (this.input.consumeJustPressed('KeyR')) {
      this.handleStartRun();
    }
  }

  private animateTitleBackdrop(dt: number): void {
    this.shipRig.group.position.set(
      0.8,
      -0.25 + Math.sin(this.elapsedClock * 1.3) * 0.28,
      Math.cos(this.elapsedClock * 0.85) * 0.22,
    );
    this.shipRig.group.rotation.set(
      0.06 + Math.sin(this.elapsedClock * 0.8) * 0.035,
      0.32 + Math.sin(this.elapsedClock * 0.4) * 0.07,
      -0.06 + Math.sin(this.elapsedClock * 1.05) * 0.05,
    );
    this.shipRig.group.scale.setScalar(1.08);
    this.shipRig.thrusterMat.uniforms.uBoost.value = 0;
    const pulse = 0.92 + Math.sin(this.elapsedClock * 14) * 0.1;
    for (const cone of this.shipRig.thrusterCones) {
      cone.scale.set(1, 1, pulse);
    }

    for (const r of this.relics) {
      r.rig.core.rotation.y += dt * 1.2;
      r.rig.ringA.rotation.x += dt * 0.9;
      r.rig.ringB.rotation.z -= dt * 0.7;
    }

    if (this.state.mode === 'explore') {
      this.animateAmbientWondersAndWisps(dt);
    }

    this.positionTitleCamera(this.elapsedClock);
  }

  private positionTitleCamera(t: number): void {
    const camera = this.runtime.camera;
    if (this.runtime.renderer.xr.isPresenting) return;
    // Heroic 3/4 flagship framing: Vanguard Cruiser, Ringed Gas Giant, Ocean Exoplanet,
    // and Radiant Sun span the cosmic vista while keeping the left side crisp for ASTRAEA.
    camera.position.set(
      -4.6 + Math.sin(t * 0.25) * 0.5,
      2.65 + Math.cos(t * 0.3) * 0.22,
      8.8 + Math.cos(t * 0.2) * 0.4,
    );
    camera.lookAt(-0.4, 0.75, -16.0);
  }

  private updatePlayerFlight(dt: number, boostActive: boolean): void {
    if (
      (this.input.consumeQuickTurn() || this.gpState.quickTurnJustPressed) &&
      this.quickTurnRemaining <= 0.05
    ) {
      this.quickTurnRemaining = Math.PI;
      this.sound.playBoostEngage();
      this.input.triggerHaptic(75, 0.35, 0.25);
      this.shipSquash = 1.14;
    }

    let yawInput = 0;
    let pitchInput = 0;
    if (this.input.isHeld('KeyA') || this.input.isHeld('ArrowLeft')) yawInput += 1;
    if (this.input.isHeld('KeyD') || this.input.isHeld('ArrowRight')) yawInput -= 1;

    const touchAxes = this.input.getTouchAxes();
    yawInput = THREE.MathUtils.clamp(
      (yawInput - touchAxes.yaw - this.gpState.yaw) * this.settings.sensitivity,
      -1.4,
      1.4,
    );

    const pitchSign = this.settings.invertPitch ? -1 : 1;
    pitchInput += this.gpState.pitch * pitchSign * this.settings.sensitivity;

    const ptr = this.input.getPointerNdc();
    if (ptr.active && !this.hud.isTouchControlsVisible() && this.quickTurnRemaining <= 0.01) {
      const deadX = Math.abs(ptr.x) > 0.36 ? (ptr.x - Math.sign(ptr.x) * 0.36) / 0.64 : 0;
      const deadY = Math.abs(ptr.y) > 0.32 ? (ptr.y - Math.sign(ptr.y) * 0.32) / 0.68 : 0;
      yawInput -= deadX * 0.95 * this.settings.sensitivity;
      pitchInput += deadY * 0.68 * pitchSign * this.settings.sensitivity;
    }

    const keyVertical =
      (this.input.isHeld('KeyE') ? 1 : 0) - (this.input.isHeld('KeyC') ? 1 : 0);
    const vertical = THREE.MathUtils.clamp(keyVertical + touchAxes.vertical, -1, 1);
    if (vertical !== 0) {
      pitchInput += vertical * 0.55;
    }

    if (this.quickTurnRemaining > 0) {
      const step = Math.min(this.quickTurnRemaining, 9.6 * dt);
      this.shipYaw += step;
      this.quickTurnRemaining -= step;
    } else {
      this.shipYaw += yawInput * 2.55 * dt;
    }

    if (Math.abs(pitchInput) > 0.01) {
      this.shipPitch = THREE.MathUtils.clamp(
        this.shipPitch + pitchInput * 1.25 * dt,
        -0.55,
        0.55,
      );
    } else {
      this.shipPitch = THREE.MathUtils.damp(this.shipPitch, 0, 2.2, dt);
    }

    _euler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _forward.set(0, 0, -1).applyQuaternion(_quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(_quat).normalize();

    const keyThrustFwd =
      (this.input.isHeld('KeyW') || this.input.isHeld('ArrowUp') ? 1 : 0) -
      (this.input.isHeld('KeyS') || this.input.isHeld('ArrowDown') ? 0.85 : 0);
    const thrustFwd = THREE.MathUtils.clamp(
      keyThrustFwd + touchAxes.thrust + this.gpState.thrust,
      -0.85,
      1,
    );

    // Interstellar cruise & hyper-drive boost speeds scaled by Odyssey, Hangar & Survival hull integrity
    const bonuses = computeShipBonuses(this.profile.hangar);
    const survivalMult = getSurvivalSpeedMultiplier(this.survivalState);
    const baseSpeed =
      (boostActive ? 185 : 64) * this.odyssey.speedMult * bonuses.speedMult * survivalMult;
    const forwardInput = boostActive ? 1.0 : thrustFwd;

    _v1.set(0, 0, 0)
      .addScaledVector(_forward, forwardInput * baseSpeed)
      .addScaledVector(_up, vertical * 34);

    const dampFactor = 1 - Math.exp(-5.4 * dt);
    this.shipVel.lerp(_v1, dampFactor);
    this.shipPos.addScaledVector(this.shipVel, dt);

    // Colossal open-space galactic boundary (3,200m radius, +-680m vertical freedom)
    const distFromCenter = Math.hypot(this.shipPos.x, this.shipPos.z);
    if (distFromCenter > SECTOR_RADIUS) {
      const pull = (distFromCenter - SECTOR_RADIUS) * 0.25;
      this.shipPos.x -= (this.shipPos.x / distFromCenter) * pull;
      this.shipPos.z -= (this.shipPos.z / distFromCenter) * pull;
    }
    this.shipPos.y = THREE.MathUtils.clamp(this.shipPos.y, -680, 680);

    // Planetary atmosphere skimming cushion, 3D orbit ring feedback, live approach HUD & Odyssey orbit capture
    const activeSolar = this.solarSystems[this.state.realm];
    const visitedInRealm = this.odyssey.visitedPlanetsByRealm[this.state.realm] ?? [];
    let nearestOrbitGuide: {
      planetName: string;
      remainingMeters: number;
      inScanRange: boolean;
      progress: number;
    } | null = null;
    let nearestOrbitRemaining = Infinity;
    let activeEnvMode: 'none' | 'heat' | 'cryo' | 'biosphere' = 'none';

    if (activeSolar) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedClock * 3.1);
      for (const planet of activeSolar.planetBodies) {
        const dPlanet = this.shipPos.distanceTo(planet.position);
        if (dPlanet < planet.radius + 175) {
          if (planet.kind === 'magma') activeEnvMode = 'heat';
          else if (planet.kind === 'ice') activeEnvMode = 'cryo';
          else if (planet.kind === 'terran') {
            activeEnvMode = 'biosphere';
            this.state = { ...this.state, boost: Math.min(100, this.state.boost + dt * 16) };
          }
        }
        const skimRadius = planet.radius + 22;
        if (dPlanet < skimRadius) {
          _v2.subVectors(this.shipPos, planet.position);
          const len = Math.max(0.01, _v2.length());
          _v2.divideScalar(len);
          this.shipPos.copy(planet.position).addScaledVector(_v2, skimRadius);
          this.shipVel.addScaledVector(_v2, 26);
          this.shieldFlashTimer = Math.max(this.shieldFlashTimer, 0.22);
        }

        const alreadyVisited = visitedInRealm.includes(planet.name);
        const approach = evaluateOrbitApproach(dPlanet, planet.radius);

        if (planet.orbitRingMat) {
          if (alreadyVisited) {
            planet.orbitRingMat.color.setHex(0x2ce6a8);
            planet.orbitRingMat.opacity = 0.13;
          } else {
            planet.orbitRingMat.color.setHex(approach.inScanRange ? 0xffd166 : 0x38f2d4);
            planet.orbitRingMat.opacity = approach.inScanRange
              ? 0.36 + pulse * 0.22
              : 0.22 + pulse * 0.16;
          }
        }

        if (approach.inOrbit && (!alreadyVisited || this.lastVisitedPlanetName !== planet.name)) {
          this.enterPlanetOrbit(planet, false);
        } else if (!alreadyVisited && approach.withinGuideRange && approach.remainingToOrbit < nearestOrbitRemaining) {
          nearestOrbitRemaining = approach.remainingToOrbit;
          nearestOrbitGuide = {
            planetName: planet.name,
            remainingMeters: approach.remainingToOrbit,
            inScanRange: approach.inScanRange,
            progress: approach.progress,
          };
        }
      }
    }
    this.hud.syncEnvironmentVignette(activeEnvMode);
    this.hud.updateOrbitApproach(nearestOrbitGuide);

    // Asteroid & crystal spire collision (gentle shield bounce in Explore mode, damage in Combat mode)
    for (const ast of this.asteroidColliders) {
      if (spheresOverlap(this.shipPos, 1.85, ast.position, ast.radius)) {
        _v2.subVectors(this.shipPos, ast.position);
        const len = Math.max(0.01, _v2.length());
        _v2.divideScalar(len);
        this.shipPos.copy(ast.position).addScaledVector(_v2, ast.radius + 2.15);
        this.shipVel.addScaledVector(_v2, 22);
        if (this.state.mode === 'explore') {
          this.shieldFlashTimer = 0.25;
          this.particles.emitBurst(this.shipPos, 8, 0x38d9f5, 3, 10, 0.35, 0.28);
        } else {
          this.damagePlayer(1);
        }
        break;
      }
    }

    const flipRoll = this.quickTurnRemaining > 0 ? 1.05 : 0;
    const barrelRollAngle =
      this.combatAbilities.rollActiveTimer > 0
        ? (1 - this.combatAbilities.rollActiveTimer / this.combatAbilities.rollDuration) *
          Math.PI *
          2 *
          this.combatAbilities.rollDir
        : 0;
    const targetRoll = THREE.MathUtils.clamp(yawInput * 0.45 + flipRoll, -0.95, 0.95);
    this.shipVisualRoll = THREE.MathUtils.damp(this.shipVisualRoll, targetRoll, 8.5, dt);
    this.shipVisualPitch = THREE.MathUtils.damp(this.shipVisualPitch, vertical * 0.16, 7.5, dt);
    this.shipSquash = THREE.MathUtils.damp(this.shipSquash, 1.0, 9.0, dt);

    this.shipRig.group.position.copy(this.shipPos);
    _euler.set(
      this.shipPitch + this.shipVisualPitch,
      this.shipYaw,
      this.shipVisualRoll + barrelRollAngle,
      'YXZ',
    );
    this.shipRig.group.quaternion.setFromEuler(_euler);
    const baseShipScale = 1.14;
    const invSquash = baseShipScale / Math.sqrt(this.shipSquash);
    this.shipRig.group.scale.set(invSquash, invSquash, baseShipScale * this.shipSquash);

    const speedRatio = Math.min(1.6, this.shipVel.length() / 32);
    const flameZ =
      (boostActive ? 1.85 : 0.78 + speedRatio * 0.55) + Math.sin(this.elapsedClock * 36) * 0.08;
    const flameXY = boostActive ? 1.22 : 1.0;
    for (const cone of this.shipRig.thrusterCones) {
      cone.scale.set(flameXY, flameXY, flameZ);
    }
    const targetBoostBlend = boostActive ? 1.0 : 0.0;
    const curBoostBlend = this.shipRig.thrusterMat.uniforms.uBoost.value as number;
    this.shipRig.thrusterMat.uniforms.uBoost.value = THREE.MathUtils.damp(
      curBoostBlend,
      targetBoostBlend,
      9,
      dt,
    );
    this.shipRig.engineLight.color.setHex(boostActive ? 0xffb84d : 0x38d9f5);
    this.shipRig.engineLight.intensity = boostActive ? 3.6 : 1.8 + speedRatio * 0.75;

    if (boostActive || (speedRatio > 0.25 && Math.random() < 0.45)) {
      _v2.set(0, 0, 2.2).applyQuaternion(this.shipRig.group.quaternion).add(this.shipPos);
      _v3.copy(_forward).multiplyScalar(-16);
      this.particles.emitDirectional(
        _v2,
        _v3,
        boostActive ? 0xffc43d : 0x38d9f5,
        boostActive ? 0.68 : 0.36,
        0.26,
      );
    }

    if (this.state.invulnTimer > 0) {
      const blink = Math.floor(this.elapsedClock * 16) % 2 === 0;
      this.shipRig.group.visible = !this.isFirstPersonCockpitActive() && blink;
    } else {
      this.shipRig.group.visible = !this.isFirstPersonCockpitActive();
    }
  }

  private updateAimAndReticle(): void {
    const camera = this.runtime.camera;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const ptr = this.input.getPointerNdc();

    if (ptr.active) {
      this.aimNdc.set(ptr.x, ptr.y);
    } else {
      this.aimNdc.set(0, 0);
    }

    this.aimRaycaster.setFromCamera(this.aimNdc, camera);
    const ray = this.aimRaycaster.ray;
    this.aimWorldTarget.copy(ray.origin).addScaledVector(ray.direction, 110);

    let bestEnemy: EnemyEntity | null = null;
    let bestScore = Infinity;

    for (const enemy of this.enemies) {
      if (enemy.phase === 'ko') continue;
      _v1.subVectors(enemy.rig.group.position, ray.origin);
      const along = _v1.dot(ray.direction);
      if (along < 3 || along > 145) continue;

      _v2.copy(ray.origin).addScaledVector(ray.direction, along);
      const perpDist = _v2.distanceTo(enemy.rig.group.position);
      const lockRadius = Math.max(5.5, along * 0.17);
      if (perpDist <= lockRadius) {
        const score = perpDist / lockRadius;
        if (score < bestScore) {
          bestScore = score;
          bestEnemy = enemy;
        }
      }
    }

    if (bestEnemy) {
      this.lockedEnemyId = bestEnemy.id;
      const dist = this.shipPos.distanceTo(bestEnemy.rig.group.position);
      const leadTime = Math.min(0.32, dist / 165);
      this.aimWorldTarget
        .copy(bestEnemy.rig.group.position)
        .addScaledVector(bestEnemy.velocity, leadTime);

      _v3.copy(bestEnemy.rig.group.position).project(camera);
      const sx = (_v3.x * 0.5 + 0.5) * w;
      const sy = (-_v3.y * 0.5 + 0.5) * h;
      this.hud.setReticleState(sx, sy, true);
      this.hud.syncTargetLock({
        name: bestEnemy.bossDef ? bestEnemy.bossDef.name : getEnemyArchetypeLabel(bestEnemy.archetype),
        hp: bestEnemy.hp,
        maxHp: bestEnemy.maxHp,
        distance: dist,
        stunned: bestEnemy.stunTimer > 0,
      });
    } else {
      this.lockedEnemyId = null;
      const sx = ptr.active ? ptr.clientX : w * 0.5;
      const sy = ptr.active ? ptr.clientY : h * 0.5;
      this.hud.setReticleState(sx, sy, false);
      this.hud.syncTargetLock(null);
    }
  }

  private updatePlayerWeapons(dt: number): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const wantsFire =
      this.input.consumeFireJustPressed() ||
      this.input.isFiringHeld() ||
      this.gpState.fireHeld ||
      this.xrPinchFiring;

    if (wantsFire && this.fireCooldown <= 0) {
      this.firePlayerPlasma();
    }
  }

  private firePlayerPlasma(): void {
    const bonuses = computeShipBonuses(this.profile.hangar);
    const overdrive = this.combatAbilities.overdriveTimer > 0;
    this.fireCooldown = 0.13 * bonuses.fireCooldownMult * (overdrive ? 0.58 : 1.0);
    this.muzzleToggle = !this.muzzleToggle;
    this.shipSquash = 0.94;
    this.sound.playPlasmaShot();
    this.input.triggerHaptic(32, 0.18, 0.12);
    this.hud.flashReticle(false);

    const muzzles =
      bonuses.twinPlasma || overdrive
        ? [this.shipRig.muzzleLeft, this.shipRig.muzzleRight]
        : [this.muzzleToggle ? this.shipRig.muzzleLeft : this.shipRig.muzzleRight];
    const boltMat = overdrive ? this.overdriveBoltMat : this.playerBoltMat;

    for (const localMuzzle of muzzles) {
      const origin = _v1.copy(localMuzzle).applyQuaternion(this.shipRig.group.quaternion).add(this.shipPos);
      const bestDir = _v2.subVectors(this.aimWorldTarget, origin).normalize();

      const bolt = new THREE.Mesh(this.playerBoltGeo, boltMat);
      bolt.position.copy(origin);
      bolt.quaternion.setFromUnitVectors(_v3.set(0, 0, -1), bestDir);
      this.add(bolt);

      this.projectiles.push({
        mesh: bolt,
        velocity: bestDir.clone().multiplyScalar(overdrive ? 195 : 170),
        life: 1.25,
        fromPlayer: true,
        damage: bonuses.boltDamage + (overdrive ? 1 : 0),
        radius: overdrive ? 1.65 : 1.4,
      });

      this.particles.emitBurst(origin, 4, boltMat.color.getHex(), 2, 7, 0.32, 0.16);
    }
  }

  private updateCombatAbilitiesInput(): void {
    if (this.input.consumeJustPressed('KeyZ')) {
      const res = tryFireMissile(this.combatAbilities);
      if (res.fired) {
        this.combatAbilities = res.state;
        this.launchHomingMissile();
      }
    }
    if (this.input.consumeJustPressed('KeyT')) {
      const res = tryTriggerEmp(this.combatAbilities);
      if (res.triggered) {
        this.combatAbilities = res.state;
        this.triggerEmpNova();
      }
    }
    if (this.input.consumeJustPressed('KeyX')) {
      const prefDir: -1 | 1 = this.input.isHeld('KeyA') || this.input.isHeld('ArrowLeft') ? 1 : -1;
      const res = tryTriggerBarrelRoll(this.combatAbilities, prefDir);
      if (res.triggered) {
        this.combatAbilities = res.state;
        this.sound.playBarrelRoll();
        this.shieldFlashTimer = Math.max(this.shieldFlashTimer, 0.35);
        _euler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
        _quat.setFromEuler(_euler);
        _right.set(1, 0, 0).applyQuaternion(_quat).normalize();
        this.shipVel.addScaledVector(_right, -prefDir * 32);
        this.particles.emitBurst(this.shipPos, 14, 0x7aeaff, 4, 15, 0.4, 0.3);
      }
    }
  }

  private launchHomingMissile(): void {
    const missileMesh = createHomingMissileMesh();
    const origin = _v1.set(0, -0.5, -2.0).applyQuaternion(this.shipRig.group.quaternion).add(this.shipPos);
    const dir = _v2.subVectors(this.aimWorldTarget, origin).normalize();
    missileMesh.position.copy(origin);
    missileMesh.quaternion.setFromUnitVectors(_v3.set(0, 0, -1), dir);
    this.add(missileMesh);

    this.projectiles.push({
      mesh: missileMesh,
      velocity: dir.clone().multiplyScalar(92),
      life: 3.4,
      fromPlayer: true,
      damage: MISSILE_DAMAGE,
      radius: 1.9,
      isMissile: true,
      targetEnemyId: this.lockedEnemyId,
    });
    this.sound.playMissileLaunch();
    this.input.triggerHaptic(80, 0.45, 0.25);
    this.particles.emitBurst(origin, 10, 0xffaa44, 3, 12, 0.4, 0.28);
  }

  private triggerEmpNova(): void {
    this.sound.playEmpNova();
    this.spawnShockwave(this.shipPos, 0x38e4ff, EMP_BLAST_RADIUS * 0.9, 0.65);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
    this.input.triggerHaptic(160, 0.7, 0.4);
    this.particles.emitBurst(this.shipPos, 32, 0x38e4ff, 10, 32, 0.65, 0.5);

    let clearedBolts = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.fromPlayer && this.shipPos.distanceTo(p.mesh.position) <= EMP_BLAST_RADIUS) {
        this.particles.emitBurst(p.mesh.position, 4, 0x6ef7ff, 2, 8, 0.24, 0.18);
        this.remove(p.mesh);
        this.projectiles.splice(i, 1);
        clearedBolts += 1;
      }
    }

    let stunnedCount = 0;
    for (const enemy of this.enemies) {
      if (enemy.phase === 'ko') continue;
      if (this.shipPos.distanceTo(enemy.rig.group.position) <= EMP_BLAST_RADIUS) {
        enemy.stunTimer = Math.max(enemy.stunTimer, enemy.isBoss ? EMP_STUN_SECONDS * 0.55 : EMP_STUN_SECONDS);
        this.tokenPool.release(enemy.id);
        if (enemy.phase === 'telegraph') {
          enemy.phase = 'patrol';
          (enemy.rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        }
        this.applyEnemyHit(enemy, EMP_DAMAGE, _v1.set(0, 0, 0), enemy.rig.group.position);
        stunnedCount += 1;
      }
    }
    this.hud.showBanner(
      `⚡ EMP ŞOK DALGASI · ${stunnedCount} HEDEF SERSEMLEDİ${clearedBolts > 0 ? ` · ${clearedBolts} MERMİ İMHA` : ''}`,
      2600,
    );
  }

  private spawnShockwave(pos: THREE.Vector3, colorHex: number, maxScale: number, duration = 0.5): void {
    const mesh = createShockwaveRingMesh(colorHex);
    mesh.position.copy(pos);
    mesh.lookAt(this.runtime.camera.position);
    this.add(mesh);
    this.shockwaves.push({ mesh, age: 0, duration, maxScale });
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(1.2 + eased * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (sw.age >= sw.duration) {
        this.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private syncShipDamageVisuals(): void {
    const parts = this.shipRig.detachableParts;
    for (let i = 0; i < parts.length; i++) {
      parts[i].visible = !this.survivalState.hullDamaged || i >= this.survivalState.damageStage;
    }
  }

  private updateShipWrecks(dt: number): void {
    if (this.survivalState.hullDamaged) {
      const step = tickSurvivalState(this.survivalState, dt);
      this.survivalState = step.state;
      this.hud.syncSurvivalHud(this.survivalState);
      if (Math.random() < 0.22) {
        _v1.set(1.8, -0.1, 0.2).applyQuaternion(this.shipRig.group.quaternion).add(this.shipPos);
        this.particles.emitBurst(_v1, 2, 0xff7b38, 2, 9, 0.35, 0.25);
      }
      if (step.criticalTick) {
        this.hud.showBanner('⚠ YEDEK OKSİJEN TÜKENDİ · ACİL ENKAZ VEYA İSTASYON BUL!', 3600);
        this.sound.playPlayerDamage();
        this.hud.triggerDamageVignette();
      }
      const activeSolar = this.solarSystems[this.state.realm];
      if (activeSolar && this.shipPos.distanceTo(activeSolar.station.position) < 95) {
        this.survivalState = {
          ...this.survivalState,
          hullDamaged: false,
          damageStage: 0,
          salvageCollected: 0,
          oxygenTimerSec: this.survivalState.maxOxygenSec,
          malfunctionsSurvived: this.survivalState.malfunctionsSurvived + 1,
        };
        this.syncShipDamageVisuals();
        this.hud.syncSurvivalHud(this.survivalState);
        this.sound.playDiscoveryChime();
        this.hud.showBanner(
          `✓ ${activeSolar.station.name} ACİL ONARIM TAMAMLANDI · GÖVDE %100`,
          3600,
        );
      }
    }

    const blink = 0.5 + 0.5 * Math.sin(this.elapsedClock * 5.2);
    for (const wreck of this.shipWrecks) {
      wreck.rig.group.rotation.y += dt * 0.08;
      for (let i = 0; i < wreck.rig.debrisPieces.length; i++) {
        wreck.rig.debrisPieces[i].rotation.x += dt * (0.28 + i * 0.07);
        wreck.rig.debrisPieces[i].rotation.y += dt * 0.35;
      }
      if (!wreck.salvaged) {
        wreck.rig.beaconMat.color.setHex(blink > 0.45 ? 0xff6b38 : 0x551a0a);
        const dist = this.shipPos.distanceTo(wreck.position);
        const scanned =
          this.scannerActive && this.scannerOrigin.distanceTo(wreck.position) <= this.scannerRadius;
        if (dist <= 26 || scanned) {
          wreck.salvaged = true;
          wreck.rig.beaconMat.color.setHex(0x2ce6a8);
          this.particles.emitBurst(wreck.position, 24, 0xffaa44, 6, 20, 0.6, 0.48);
          this.spawnShockwave(wreck.position, 0xff9f40, 16, 0.48);
          this.sound.playRelicCollect();

          if (this.survivalState.hullDamaged) {
            const res = applyWreckSalvage(this.survivalState);
            this.survivalState = res.state;
            this.syncShipDamageVisuals();
            this.hud.syncSurvivalHud(this.survivalState);
            if (res.repairedNow) {
              this.state = {
                ...this.state,
                hp: this.state.maxHp,
                score: this.state.score + 500,
                bestScore: Math.max(this.state.bestScore, this.state.score + 500),
              };
              this.profile = { ...this.profile, hangar: awardCredits(this.profile.hangar, 200) };
              this.hud.showBanner(
                `✓ ${wreck.name} KURTARILDI · GEMİ GÖVDESİ TAMİR EDİLDİ (+500 SKOR · +200 KREDİ)`,
                4200,
              );
              this.sound.speak('Gövde onarımı tamamlandı Kaptan. Tüm sistemler yeniden çevrimiçi.');
            } else {
              this.hud.showBanner(
                `🔧 ${wreck.name} ONARIM PARÇASI (${this.survivalState.salvageCollected}/${this.survivalState.salvageRequired}) · +35s O₂`,
                3200,
              );
            }
          } else {
            this.state = {
              ...this.state,
              score: this.state.score + 250,
              bestScore: Math.max(this.state.bestScore, this.state.score + 250),
            };
            this.profile = { ...this.profile, hangar: awardCredits(this.profile.hangar, 120) };
            this.hud.showBanner(
              `☄ ${wreck.name} KARA KUTUSU KURTARILDI (+250 SKOR · +120 KREDİ)`,
              3200,
            );
          }
          this.persistProfileAndRun(false);
        }
      }
    }
  }

  private updateWormholeJumpTunnel(dt: number): void {
    if (this.wormholePhase === 'idle') {
      if (this.wormholeJumpTunnel.mesh.visible) {
        this.wormholeJumpTunnel.mesh.visible = false;
      }
      return;
    }

    this.wormholeJumpTimer = Math.max(0, this.wormholeJumpTimer - dt);
    this.wormholeJumpTunnel.mesh.visible = true;
    this.wormholeJumpTunnel.material.uniforms.uTime.value = this.elapsedClock;
    this.wormholeJumpTunnel.capMaterial.uniforms.uTime.value = this.elapsedClock;

    for (const item of this.wormholeJumpTunnel.passingObjects) {
      item.obj.position.z += item.speed * dt;
      if (item.obj instanceof THREE.Sprite) {
        item.obj.material.rotation += item.rotSpeed * dt;
      } else {
        item.obj.rotation.x += item.rotSpeed * dt;
        item.obj.rotation.y += item.rotSpeed * 0.7 * dt;
      }
      if (item.obj.position.z > 4) {
        item.obj.position.z = -114;
      }
    }

    if (this.wormholePhase === 'transit') {
      this.wormholeJumpTunnel.material.uniforms.uOpacity.value = 1.0;
      this.wormholeJumpTunnel.capMaterial.uniforms.uOpacity.value = 1.0;

      if (
        this.wormholeMalfunctionPlanned &&
        !this.wormholeMalfunctionTriggered &&
        this.wormholeJumpTimer <= 1.25
      ) {
        this.wormholeMalfunctionTriggered = true;
        this.wormholeJumpTunnel.setMalfunctionIntensity(1.0);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.78);
        this.sound.playPlayerDamage();
        this.hud.triggerDamageVignette();
        this.hud.showBanner(
          '⚠ SOLUCAN DELİĞİ ARIZASI! ÇEKİM TÜRBÜLANSI — GÖVDE PARÇALANIYOR!',
          2600,
        );
        this.sound.speak(
          'Kritik uyarı Kaptan! Solucan deliği dengesizleşti. Sağ kanat parçalandı, acil hayatta kalma protokolü devrede!',
        );
      }

      if (this.wormholeJumpTimer <= 0 && this.pendingWormholeJump) {
        const jump = this.pendingWormholeJump;
        this.pendingWormholeJump = null;
        this.wormholePhase = 'exit';
        this.wormholeJumpTimer = 0.75;
        this.wormholeJumpTunnel.setMalfunctionIntensity(0);

        this.hud.triggerWarpFlash(
          this.wormholeMalfunctionTriggered ? '#ff6b38' : jump.portalColorCss,
        );
        this.sound.playWarpUnlock();
        this.resetShipToSpawn(22, 34);
        this.buildRealmWorld(jump.targetRealm);
        this.particles.emitBurst(this.shipPos, 36, jump.portalColorHex, 10, 36, 0.78, 0.72);
        this.spawnShockwave(this.shipPos, jump.portalColorHex, 52, 0.85);

        if (this.wormholeMalfunctionTriggered) {
          this.survivalState = triggerWormholeMalfunction(this.survivalState);
          this.syncShipDamageVisuals();
          this.hud.syncSurvivalHud(this.survivalState);
          this.particles.emitBurst(this.shipPos, 32, 0xff7b38, 8, 28, 0.85, 0.65);
          this.hud.showBanner(
            '⚠ ACİL DURUM: GÖVDE HASARLI · HAYATTA KALMAK İÇİN 3 SOS ENKAZ PARÇASI TOPLA!',
            5200,
          );
        } else {
          const destCfg = getRealmConfig(jump.targetRealm);
          if (jump.targetRealm === 'andromeda') {
            this.hud.showBanner(
              `◈ SOLUCAN DELİĞİ AŞILDI · BİLİNMEYEN GALAKSİ: ${destCfg.name} (GARGANTUA TEKİLLİĞİ)`,
              4800,
            );
          } else {
            this.hud.showBanner(
              `◈ SOLUCAN DELİĞİNDEN SAMANYOLU'NA DÖNÜLDÜ: ${destCfg.name}`,
              3400,
            );
          }
        }

        this.hud.syncState(this.state);
        this.renderRadar();

        if (!this.runtime.renderer.xr.isPresenting && !this.isFirstPersonCockpitActive()) {
          this.runtime.camera.position.set(0, 3.6, 32.5);
          this.camCurrentLook.set(0, 0.6, -12);
          this.runtime.camera.lookAt(this.camCurrentLook);
        }
      }
      return;
    }

    const fade = Math.max(0, Math.min(1, this.wormholeJumpTimer / 0.75));
    this.wormholeJumpTunnel.material.uniforms.uOpacity.value = fade;
    this.wormholeJumpTunnel.capMaterial.uniforms.uOpacity.value = fade * fade;
    if (this.wormholeJumpTimer <= 0) {
      this.wormholePhase = 'idle';
      this.wormholeJumpTunnel.mesh.visible = false;
    }
  }

  private updateWarpLinesVisual(dt: number, boostActive: boolean): void {
    const overdrive = this.combatAbilities.overdriveTimer > 0;
    const speed = this.shipVel.length();
    const targetOpacity = boostActive ? 0.52 : overdrive ? 0.28 : speed > 28 ? 0.14 : 0;
    this.warpSpeedLines.material.opacity = THREE.MathUtils.damp(
      this.warpSpeedLines.material.opacity,
      targetOpacity,
      7.5,
      dt,
    );
    this.warpSpeedLines.material.color.setHex(overdrive ? 0xffd24a : boostActive ? 0x8beeff : 0x5cc8ff);
    if (this.warpSpeedLines.material.opacity > 0.01) {
      const posAttr = this.warpSpeedLines.lines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const step = (boostActive ? 135 : 65) * dt;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 2] += step;
        arr[i + 5] += step;
        if (arr[i + 2] > 6) {
          const shift = -64;
          arr[i + 2] += shift;
          arr[i + 5] += shift;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  private spawnCombatLoot(pos: THREE.Vector3, kind: CombatLootKind): void {
    const mesh = createCombatLootMesh(kind);
    mesh.position.copy(pos);
    this.add(mesh);
    this.combatLoot.push({ kind, mesh, life: 16, bobPhase: Math.random() * Math.PI * 2 });
  }

  private updateCombatLoot(dt: number): void {
    for (let i = this.combatLoot.length - 1; i >= 0; i--) {
      const item = this.combatLoot[i];
      item.life -= dt;
      item.bobPhase += dt * 3.2;
      item.mesh.rotation.y += dt * 2.2;
      item.mesh.rotation.x = Math.sin(item.bobPhase) * 0.25;

      const dist = this.shipPos.distanceTo(item.mesh.position);
      if (dist < 24) {
        _v1.subVectors(this.shipPos, item.mesh.position).normalize();
        item.mesh.position.addScaledVector(_v1, 34 * dt);
      }

      if (dist < 4.8) {
        this.sound.playLootPickup(item.kind);
        this.combatAbilities = applyCombatLoot(this.combatAbilities, item.kind);
        if (item.kind === 'repair') {
          if (this.state.hp < this.state.maxHp) {
            this.state = { ...this.state, hp: Math.min(this.state.maxHp, this.state.hp + 1) };
            this.hud.showBanner('✚ ONARIM HÜCRESİ · +1 GÖVDE', 2000);
          } else {
            this.profile = { ...this.profile, hangar: awardCredits(this.profile.hangar, 80) };
            this.hud.showBanner('✚ TAM GÖVDE BONUSU · +80 KREDİ', 2000);
          }
          this.particles.emitBurst(item.mesh.position, 14, 0x3bf09c, 4, 14, 0.45, 0.35);
        } else if (item.kind === 'overdrive') {
          this.hud.showBanner('⚡ AŞIRI YÜK AKTİF · 2× HIZLI ALTIN PLAZMA (8s)', 2600);
          this.particles.emitBurst(item.mesh.position, 18, 0xffcf40, 5, 16, 0.5, 0.4);
        } else {
          this.hud.showBanner('🚀 FÜZE PAKETİ · +2 GÜDÜMLÜ FÜZE', 2000);
          this.particles.emitBurst(item.mesh.position, 14, 0xff7b36, 4, 14, 0.45, 0.35);
        }
        this.remove(item.mesh);
        this.combatLoot.splice(i, 1);
        continue;
      }

      if (item.life <= 0) {
        this.remove(item.mesh);
        this.combatLoot.splice(i, 1);
      }
    }
  }

  private triggerScannerPulse(): void {
    if (this.scannerCooldown > 0) return;
    const bonuses = computeShipBonuses(this.profile.hangar);
    this.scannerCooldown = 1.25 * bonuses.scannerCooldownMult;
    this.scannerActive = true;
    this.scannerRadius = 3;
    this.scannerOrigin.copy(this.shipPos);
    this.scannerPulse.mesh.position.copy(this.shipPos);
    this.scannerPulse.mesh.scale.setScalar(3);
    this.scannerPulse.mesh.visible = true;
    this.scannerPulse.material.uniforms.uOpacity.value = 0.65;
    this.sound.playScannerPulse();
    this.particles.emitBurst(this.shipPos, 14, 0x38d9f5, 6, 18, 0.45, 0.42);
  }

  private updateExploreScanner(dt: number): void {
    this.scannerCooldown = Math.max(0, this.scannerCooldown - dt);
    if (this.input.consumeFireJustPressed() || this.gpState.fireJustPressed) {
      this.triggerScannerPulse();
    }

    if (!this.scannerActive) return;

    const bonuses = computeShipBonuses(this.profile.hangar);
    const stormMult = this.cosmicEventState.activeEvent === 'ion_storm' ? 1.35 : 1.0;
    const maxRange = 380 * this.odyssey.scannerRangeMult * bonuses.scannerRangeMult * stormMult;
    this.scannerRadius += 260 * this.odyssey.scannerRangeMult * bonuses.scannerRangeMult * stormMult * dt;
    this.scannerPulse.mesh.scale.setScalar(this.scannerRadius);
    const frac = Math.max(0, 1 - this.scannerRadius / maxRange);
    this.scannerPulse.material.uniforms.uOpacity.value = frac * 0.65;

    for (const wonder of this.wonders) {
      if (wonder.discovered) continue;
      if (this.scannerOrigin.distanceTo(wonder.position) <= this.scannerRadius) {
        this.discoverWonder(wonder);
      }
    }

    if (
      this.aiSignalBeacon &&
      !this.aiSignalBeacon.captured &&
      this.scannerOrigin.distanceTo(this.aiSignalBeacon.position) <= this.scannerRadius
    ) {
      this.captureAiSignalBeacon();
    }

    // Cosmic Scanner wave can also lock planetary orbital telemetry when flying near a planet
    const activeSolar = this.solarSystems[this.state.realm];
    if (activeSolar) {
      const visitedInRealm = this.odyssey.visitedPlanetsByRealm[this.state.realm] ?? [];
      for (const planet of activeSolar.planetBodies) {
        if (visitedInRealm.includes(planet.name)) continue;
        const distToCenter = this.scannerOrigin.distanceTo(planet.position);
        const approach = evaluateOrbitApproach(distToCenter, planet.radius);
        const distToAtmosphere = Math.max(0, distToCenter - planet.radius * 1.15);
        if (approach.inScanRange && this.scannerRadius >= distToAtmosphere) {
          this.enterPlanetOrbit(planet, true);
        }
      }
    }

    if (this.scannerRadius >= maxRange) {
      this.scannerActive = false;
      this.scannerPulse.mesh.visible = false;
    }
  }

  private enterPlanetOrbit(planet: PlanetBodyInfo, viaScanner: boolean): void {
    this.lastVisitedPlanetName = planet.name;
    this.sound.playDiscoveryChime();
    const orbitRes = recordPlanetOrbitVisit(
      this.odyssey,
      this.state.realm,
      planet.name,
      this.state.mode,
    );
    const totalOrbits = orbitRes.state.visitedPlanetTotal;
    const envTelemetry = getPlanetEnvironmentTelemetry(planet.kind);
    this.hud.showBanner(
      viaScanner
        ? `${planet.name} TARANDI (${totalOrbits}) · ${envTelemetry}`
        : `${planet.name} YÖRÜNGESİ · ${envTelemetry}`,
      4200,
    );
    if (orbitRes.firstTimeForPlanet) {
      this.applyOdysseyTransition(orbitRes);
      void this.triggerGeminiNarration({
        eventType: 'planet_orbit',
        targetName: planet.name,
        targetKind: planet.kind,
      });
    }
  }

  private animateAmbientWondersAndWisps(dt: number): void {
    for (const wonder of this.wonders) {
      for (let i = 0; i < wonder.rig.spinParts.length; i++) {
        const part = wonder.rig.spinParts[i];
        part.rotation.y += dt * (0.45 + i * 0.18);
        part.rotation.x += dt * (i % 2 === 0 ? 0.25 : -0.2);
      }
    }

    for (const wisp of this.wisps) {
      wisp.phase += dt * wisp.speed;
      const nx = wisp.center.x + Math.cos(wisp.phase) * wisp.radiusX;
      const ny = wisp.center.y + Math.sin(wisp.phase * 1.7) * wisp.bobAmp;
      const nz = wisp.center.z + Math.sin(wisp.phase) * wisp.radiusZ;
      _v1.set(nx, ny, nz);
      wisp.rig.group.lookAt(_v1);
      wisp.rig.group.position.copy(_v1);
      const flap = Math.sin(this.elapsedClock * 4.5 + wisp.phase * 3) * 0.34;
      wisp.rig.leftWing.rotation.z = flap;
      wisp.rig.rightWing.rotation.z = -flap;
    }
  }

  private updateWondersAndWisps(dt: number): void {
    this.animateAmbientWondersAndWisps(dt);

    for (const wonder of this.wonders) {
      if (wonder.discovered) continue;
      if (this.shipPos.distanceTo(wonder.position) <= 28) {
        this.discoverWonder(wonder);
      }
    }
  }

  private discoverWonder(wonder: WonderEntity): void {
    if (wonder.discovered) return;
    const res = recordWonderDiscovered(this.state, wonder.def.key);
    if (!res.discovered) return;

    this.state = res.state;
    this.saveBestScore(this.state.bestScore);
    wonder.discovered = true;
    wonder.rig.coreMat.emissiveIntensity = 1.65;
    wonder.rig.beaconMat.opacity = 0.44;
    updatePortalSignSprite(wonder.sign, wonder.def.name, 'KEŞFEDİLDİ ✓', '#ffd25a');

    this.sound.playDiscoveryChime();
    this.particles.emitBurst(wonder.position, 28, 0xffd25a, 7, 24, 0.72, 0.8);
    this.hud.showDiscoveryLog(wonder.def.name, wonder.def.lore, 5200);

    const wonderOdyssey = syncOdysseyProgress(this.odyssey, {
      realm: this.state.realm,
      mode: this.state.mode,
      totalRelicsCollected: this.state.totalRelicsCollected,
      totalWondersDiscovered: this.state.totalWondersDiscovered,
    });
    this.applyOdysseyTransition(wonderOdyssey);
    void this.triggerGeminiNarration({
      eventType: 'wonder_discovered',
      targetName: wonder.def.name,
      targetKind: 'Kozmik Anıt',
    });

    if (this.state.totalWondersDiscovered >= TOTAL_WONDERS_GOAL) {
      this.sound.playVictoryFanfare();
      this.hud.showBanner('TÜM KOZMİK ANITLAR KEŞFEDİLDİ! (12/12)', 4200);
    }
  }

  private updateRelics(dt: number): void {
    for (const relic of this.relics) {
      if (relic.collected) continue;
      relic.bobPhase += dt * 1.9;
      relic.rig.core.rotation.y += dt * 1.5;
      relic.rig.ringA.rotation.x += dt * 1.1;
      relic.rig.ringB.rotation.z -= dt * 0.85;
      relic.rig.core.position.y = Math.sin(relic.bobPhase) * 0.35;

      const dist = this.shipPos.distanceTo(relic.rig.group.position);
      if (dist < 13.5 && dist > 3.6) {
        _v1.subVectors(this.shipPos, relic.rig.group.position).normalize();
        relic.rig.group.position.addScaledVector(_v1, 20 * dt);
      }

      if (dist <= 4.6) {
        relic.collected = true;
        relic.rig.group.visible = false;

        const res = recordRelicCollected(this.state, relic.key);
        this.state = res.state;
        this.saveBestScore(this.state.bestScore);
        this.sound.playRelicCollect();
        this.particles.emitBurst(relic.rig.group.position, 22, 0xffd25a, 6, 19, 0.58, 0.65);
        this.syncPortalCards();

        if (res.unlockedAscentNow) {
          this.sound.playWarpUnlock();
          this.hud.showBanner(
            'YÜKSELİŞ ÇEKİRDEĞİ AÇILDI! KADİM ÇEKİRDEK DİYARINA GİT!',
            4000,
          );
        } else {
          this.hud.showBanner(
            `GALAKSİ KALINTISI (${this.state.totalRelicsCollected}/${TOTAL_RELICS_GOAL}) +${res.pointsAwarded}`,
            2000,
          );
        }

        const relicOdyssey = syncOdysseyProgress(this.odyssey, {
          realm: this.state.realm,
          mode: this.state.mode,
          totalRelicsCollected: this.state.totalRelicsCollected,
          totalWondersDiscovered: this.state.totalWondersDiscovered,
        });
        this.applyOdysseyTransition(relicOdyssey);
      }
    }
  }

  private spawnRealmBoss(realmId: RealmId): void {
    const bossDef = getRealmBoss(realmId);
    const rig = createBossMesh(realmId, bossDef.accentHex, bossDef.coreHex, this.hullBumpTex);
    const pt = computeFrontArcSpawnPosition(this.shipPos, this.shipYaw, 68, 0.5, 0.55);
    rig.group.position.set(pt.x, pt.y, pt.z);
    this.add(rig.group);

    const entity: EnemyEntity = {
      id: this.nextEnemyId++,
      archetype: 'dreadnought',
      isBoss: true,
      bossDef,
      rig,
      hp: bossDef.maxHp,
      maxHp: bossDef.maxHp,
      radius: 7.4,
      velocity: new THREE.Vector3(),
      phase: 'patrol',
      phaseTimer: 0,
      cooldownTimer: 2.2,
      hitFlashTimer: 0,
      stunTimer: 0,
      orbitSign: 1,
      chargeDir: new THREE.Vector3(0, 0, 1),
    };
    this.enemies.push(entity);
    this.activeBoss = entity;
    this.bossPhaseShown = 1;
    this.sound.playWarpUnlock();
    this.hud.showBanner(`⚠ DİYAR MUHAFIZI: ${bossDef.name}`, 4200);
    this.sound.speak(`Dikkat Kaptan. ${bossDef.name} tespit edildi.`);
    this.hud.syncBossHud({
      name: bossDef.name,
      hp: entity.hp,
      maxHp: entity.maxHp,
      phase: 1,
      accentCss: hexToCss(bossDef.accentHex),
    });
  }

  private updateEnemies(dt: number): void {
    const cfg = getRealmConfig(this.state.realm);
    const bossDef = getRealmBoss(this.state.realm);
    if (
      this.state.mode === 'combat' &&
      !this.activeBoss &&
      !this.defeatedBossesThisRun.has(this.state.realm) &&
      this.realmKills >= bossDef.spawnAfterKills
    ) {
      this.spawnRealmBoss(this.state.realm);
    }

    _euler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _forward.set(0, 0, -1).applyQuaternion(_quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(_quat).normalize();

    const activeCount = this.enemies.filter((e) => e.phase !== 'ko').length;
    if (activeCount < cfg.maxEnemies) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = cfg.spawnInterval;
        const dist = 54 + Math.random() * 28;
        const pt = computeFrontArcSpawnPosition(
          this.shipPos,
          this.shipYaw,
          dist,
          Math.random(),
          Math.random(),
        );
        this.spawnEnemy(this.state.realm, pt.x, pt.y, pt.z);
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
        const flashOn = e.hitFlashTimer > 0;
        for (let m = 0; m < e.rig.hitFlashMaterials.length; m++) {
          e.rig.hitFlashMaterials[m].emissive.setHex(
            flashOn ? 0xffffff : e.rig.baseEmissiveColors[m],
          );
        }
      }

      if (e.phase === 'ko') {
        e.phaseTimer -= dt;
        e.rig.group.position.addScaledVector(e.velocity, dt);
        e.rig.group.rotation.x += dt * 7.5;
        e.rig.group.rotation.z += dt * 9.0;
        const s = Math.max(0.01, e.phaseTimer / 0.38);
        e.rig.group.scale.setScalar(s);
        if (e.phaseTimer <= 0) {
          this.remove(e.rig.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.rig.group.rotation.z += dt * 3.8;
        if (Math.random() < 0.25) {
          this.particles.emitBurst(e.rig.group.position, 2, 0x45f0ff, 2, 7, 0.25, 0.22);
        }
        continue;
      }

      for (const part of e.rig.spinParts) {
        part.rotation.z += dt * 2.2;
        part.rotation.y += dt * 1.4;
      }

      const toPlayer = _v1.subVectors(this.shipPos, e.rig.group.position);
      const dist = Math.max(0.01, toPlayer.length());
      const dirToPlayer = _v2.copy(toPlayer).divideScalar(dist);
      const teleMat = e.rig.telegraphMesh.material as THREE.MeshBasicMaterial;
      const inFront = isInFrontArc(this.shipPos, _forward, e.rig.group.position, 0.15);

      if (e.phase !== 'attack' || e.archetype !== 'dreadnought') {
        e.rig.group.lookAt(this.shipPos);
      }

      // Never allow blind-spot tailgaters: smoothly swing flanking enemies back into front view
      if (!inFront && e.phase !== 'attack') {
        if (e.phase === 'telegraph') {
          this.tokenPool.release(e.id);
          e.phase = 'patrol';
          teleMat.opacity = 0;
        }
        _v3
          .copy(this.shipPos)
          .addScaledVector(_forward, 32)
          .addScaledVector(_right, e.orbitSign * 18);
        _v3.y = THREE.MathUtils.clamp(this.shipPos.y + Math.sin(e.id * 1.7) * 6, -42, 46);
        _v3.sub(e.rig.group.position).normalize().multiplyScalar(32 * cfg.enemySpeedScale);
        e.velocity.lerp(_v3, 1 - Math.exp(-4.0 * dt));
        e.rig.group.position.addScaledVector(e.velocity, dt);
        continue;
      }

      if (e.archetype === 'interceptor') {
        const lateralTarget = Math.sin(this.elapsedClock * 1.55 + e.id * 1.9) * 16;
        _v3
          .copy(this.shipPos)
          .addScaledVector(_forward, 28)
          .addScaledVector(_right, lateralTarget);
        _v3.y = THREE.MathUtils.clamp(
          this.shipPos.y + Math.cos(this.elapsedClock * 1.2 + e.id) * 6,
          -42,
          46,
        );
        _v3.sub(e.rig.group.position);
        const targetDist = _v3.length();
        const speed = Math.min(22, targetDist * 1.1) * cfg.enemySpeedScale;
        if (targetDist > 0.1) _v3.divideScalar(targetDist).multiplyScalar(speed);
        e.velocity.lerp(_v3, 1 - Math.exp(-3.4 * dt));
        e.rig.group.position.addScaledVector(e.velocity, dt);

        if (e.phase === 'patrol') {
          teleMat.opacity = 0;
          e.cooldownTimer -= dt * cfg.enemyFireRateScale;
          if (inFront && e.cooldownTimer <= 0 && dist < 56 && this.tokenPool.acquire(e.id)) {
            e.phase = 'telegraph';
            e.phaseTimer = 0.45;
            this.sound.playTelegraphCharge();
          }
        } else if (e.phase === 'telegraph') {
          e.phaseTimer -= dt;
          const p = 1 - Math.max(0, e.phaseTimer / 0.45);
          teleMat.opacity = 0.4 + p * 0.55;
          e.rig.telegraphMesh.scale.setScalar(1.35 - p * 0.55);
          if (e.phaseTimer <= 0) {
            teleMat.opacity = 0;
            this.fireEnemyBolt(e.rig.group.position, dirToPlayer, 44, false);
            this.tokenPool.release(e.id);
            e.phase = 'patrol';
            e.cooldownTimer = 2.6 + Math.random() * 1.1;
          }
        }
      } else if (e.archetype === 'orbiter') {
        const sweep = Math.sin(this.elapsedClock * 0.95 * e.orbitSign + e.id) * 24;
        _v3
          .copy(this.shipPos)
          .addScaledVector(_forward, 34)
          .addScaledVector(_right, sweep);
        _v3.y = THREE.MathUtils.clamp(
          this.shipPos.y + Math.sin(this.elapsedClock * 1.4 + e.id) * 7,
          -42,
          46,
        );
        _v3.sub(e.rig.group.position);
        const targetDist = _v3.length();
        const speed = Math.min(20, targetDist * 0.95) * cfg.enemySpeedScale;
        if (targetDist > 0.1) _v3.divideScalar(targetDist).multiplyScalar(speed);
        e.velocity.lerp(_v3, 1 - Math.exp(-3.0 * dt));
        e.rig.group.position.addScaledVector(e.velocity, dt);

        if (e.phase === 'patrol') {
          teleMat.opacity = 0;
          e.cooldownTimer -= dt * cfg.enemyFireRateScale;
          if (inFront && e.cooldownTimer <= 0 && dist < 64 && this.tokenPool.acquire(e.id)) {
            e.phase = 'telegraph';
            e.phaseTimer = 0.6;
            this.sound.playTelegraphCharge();
          }
        } else if (e.phase === 'telegraph') {
          e.phaseTimer -= dt;
          const p = 1 - Math.max(0, e.phaseTimer / 0.6);
          teleMat.opacity = 0.35 + p * 0.6;
          e.rig.telegraphMesh.scale.setScalar(1.5 - p * 0.65);
          if (e.phaseTimer <= 0) {
            teleMat.opacity = 0;
            _v3
              .copy(this.shipPos)
              .addScaledVector(this.shipVel, 0.25)
              .sub(e.rig.group.position)
              .normalize();
            this.fireEnemyBolt(e.rig.group.position, _v3, 50, true);
            this.tokenPool.release(e.id);
            e.phase = 'patrol';
            e.cooldownTimer = 3.2 + Math.random() * 1.2;
          }
        }
      } else {
        if (e.phase === 'patrol') {
          teleMat.opacity = 0;
          e.velocity.lerp(
            _v3.copy(dirToPlayer).multiplyScalar(10.0 * cfg.enemySpeedScale),
            1 - Math.exp(-2.2 * dt),
          );
          e.rig.group.position.addScaledVector(e.velocity, dt);
          e.cooldownTimer -= dt * cfg.enemyFireRateScale;
          if (inFront && e.cooldownTimer <= 0 && dist < 58 && this.tokenPool.acquire(e.id)) {
            e.phase = 'telegraph';
            e.phaseTimer = 0.75;
            e.chargeDir.copy(dirToPlayer);
            this.sound.playTelegraphCharge();
          }
        } else if (e.phase === 'telegraph') {
          e.phaseTimer -= dt;
          e.velocity.multiplyScalar(0.88);
          e.rig.group.position.addScaledVector(e.velocity, dt);
          if (e.phaseTimer > 0.28) {
            e.chargeDir.copy(dirToPlayer);
          }
          const p = 1 - Math.max(0, e.phaseTimer / 0.75);
          teleMat.opacity = 0.25 + p * 0.65;
          if (e.phaseTimer <= 0) {
            teleMat.opacity = 0;
            if (e.isBoss) {
              const phase = getBossPhase(e.hp, e.maxHp);
              const spreadCount = phase === 2 ? 5 : 3;
              const spreadStep = phase === 2 ? 0.14 : 0.18;
              const half = (spreadCount - 1) / 2;
              for (let s = 0; s < spreadCount; s++) {
                const angle = (s - half) * spreadStep;
                const vDir = e.chargeDir.clone().applyAxisAngle(_up, angle).normalize();
                this.fireEnemyBolt(e.rig.group.position, vDir, phase === 2 ? 56 : 48, true);
              }
              this.tokenPool.release(e.id);
              e.phase = 'recover';
              e.phaseTimer = phase === 2 ? 1.1 : 1.7;
            } else {
              e.phase = 'attack';
              e.phaseTimer = 0.75;
              e.velocity.copy(e.chargeDir).multiplyScalar(42 * cfg.enemySpeedScale);
            }
          }
        } else if (e.phase === 'attack') {
          e.phaseTimer -= dt;
          e.rig.group.position.addScaledVector(e.velocity, dt);
          if (Math.random() < 0.7) {
            this.particles.emitDirectional(
              e.rig.group.position,
              _v3.copy(e.chargeDir).multiplyScalar(-8),
              0xe66bff,
              0.55,
              0.24,
            );
          }
          if (e.phaseTimer <= 0) {
            this.tokenPool.release(e.id);
            e.phase = 'recover';
            e.phaseTimer = 1.4;
          }
        } else if (e.phase === 'recover') {
          e.phaseTimer -= dt;
          e.velocity.multiplyScalar(0.92);
          e.rig.group.position.addScaledVector(e.velocity, dt);
          if (e.phaseTimer <= 0) {
            e.phase = 'patrol';
            e.cooldownTimer = 2.8 + Math.random() * 1.2;
          }
        }
      }

      if (spheresOverlap(this.shipPos, 1.85, e.rig.group.position, e.radius)) {
        _v3.subVectors(this.shipPos, e.rig.group.position).normalize();
        this.shipVel.addScaledVector(_v3, 20);
        e.velocity.addScaledVector(_v3, -14);
        this.damagePlayer(1);
      }
    }
  }

  private fireEnemyBolt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    heavy: boolean,
  ): void {
    const bolt = new THREE.Mesh(
      this.enemyBoltGeo,
      heavy ? this.enemyHeavyBoltMat : this.enemyBoltMat,
    );
    bolt.position.copy(origin).addScaledVector(dir, 1.8);
    bolt.scale.setScalar(heavy ? 1.25 : 0.95);
    this.add(bolt);

    this.projectiles.push({
      mesh: bolt,
      velocity: dir.clone().multiplyScalar(speed),
      life: 2.5,
      fromPlayer: false,
      damage: 1,
      radius: heavy ? 0.65 : 0.5,
    });
  }

  private applyEnemyHit(
    enemy: EnemyEntity,
    damage: number,
    impulseVel: THREE.Vector3,
    hitPos: THREE.Vector3,
  ): void {
    if (enemy.phase === 'ko') return;
    enemy.hp -= damage;
    enemy.hitFlashTimer = 0.055;
    enemy.velocity.addScaledVector(impulseVel, 0.06);
    this.hud.flashReticle(true);

    if (enemy.isBoss && enemy.bossDef) {
      const phase = getBossPhase(enemy.hp, enemy.maxHp);
      if (phase === 2 && this.bossPhaseShown === 1) {
        this.bossPhaseShown = 2;
        this.hud.showBanner(`⚠ ${enemy.bossDef.name} · FAZ II ÖFKE`, 3200);
        this.sound.playTelegraphCharge();
        this.spawnShockwave(enemy.rig.group.position, enemy.bossDef.accentHex, 26, 0.55);
      }
      this.hud.syncBossHud({
        name: enemy.bossDef.name,
        hp: Math.max(0, enemy.hp),
        maxHp: enemy.maxHp,
        phase,
        accentCss: hexToCss(enemy.bossDef.accentHex),
      });
    }

    if (enemy.hp <= 0) {
      this.tokenPool.release(enemy.id);
      enemy.phase = 'ko';
      enemy.phaseTimer = enemy.isBoss ? 0.85 : 0.38;
      (enemy.rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0;

      const heavy = enemy.archetype === 'dreadnought' || Boolean(enemy.isBoss);
      const res = recordEnemyDestroyed(this.state, enemy.archetype);
      this.state = res.state;
      this.realmKills += 1;

      this.spawnShockwave(
        enemy.rig.group.position,
        enemy.isBoss && enemy.bossDef ? enemy.bossDef.accentHex : heavy ? 0xe66bff : 0xff8c42,
        enemy.isBoss ? 34 : heavy ? 16 : 9.5,
        enemy.isBoss ? 0.72 : 0.45,
      );

      const lootKind = rollCombatLootDrop(
        enemy.archetype,
        Boolean(enemy.isBoss),
        this.state.hp / Math.max(1, this.state.maxHp),
        Math.random(),
        Math.random(),
      );
      if (lootKind) {
        this.spawnCombatLoot(enemy.rig.group.position, lootKind);
      }

      if (enemy.isBoss && enemy.bossDef) {
        const bDef = enemy.bossDef;
        this.defeatedBossesThisRun.add(bDef.realm);
        this.activeBoss = null;
        this.hud.syncBossHud(null);
        this.state = {
          ...this.state,
          score: this.state.score + bDef.scoreReward,
          bestScore: Math.max(this.state.bestScore, this.state.score + bDef.scoreReward),
        };
        this.profile = {
          ...this.profile,
          hangar: awardCredits(this.profile.hangar, bDef.creditReward),
        };
        this.hud.showBanner(
          `★ ${bDef.name} YOK EDİLDİ (+${bDef.scoreReward} · +${bDef.creditReward} KREDİ)`,
          4200,
        );
        this.input.triggerHaptic(220, 0.9, 0.65);
        this.persistProfileAndRun(false, bDef.realm);
      } else {
        this.saveBestScore(this.state.bestScore);
      }

      this.sound.playEnemyExplosion(heavy);
      this.hitstopTimer = heavy ? 0.055 : 0.035;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + (heavy ? 0.55 : 0.32));
      this.particles.emitBurst(
        enemy.rig.group.position,
        heavy ? 30 : 18,
        heavy ? 0xe66bff : 0xff7b4d,
        6,
        26,
        heavy ? 0.76 : 0.54,
        0.62,
      );
    } else {
      this.sound.playEnemyHit();
      this.particles.emitBurst(hitPos, 6, 0x45f0ff, 4, 12, 0.35, 0.24);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Homing missile tracking + fiery contrail
      if (p.isMissile) {
        let target: EnemyEntity | undefined =
          p.targetEnemyId != null
            ? this.enemies.find((e) => e.id === p.targetEnemyId && e.phase !== 'ko')
            : undefined;
        if (!target) {
          let nearestDist = 140;
          for (const e of this.enemies) {
            if (e.phase === 'ko') continue;
            const d = p.mesh.position.distanceTo(e.rig.group.position);
            if (d < nearestDist) {
              nearestDist = d;
              target = e;
            }
          }
          p.targetEnemyId = target?.id ?? null;
        }
        if (target) {
          _v1.subVectors(target.rig.group.position, p.mesh.position).normalize().multiplyScalar(118);
          p.velocity.lerp(_v1, 1 - Math.exp(-7.5 * dt));
          _v2.copy(p.velocity).normalize();
          p.mesh.quaternion.setFromUnitVectors(_v3.set(0, 0, -1), _v2);
        }
        if (Math.random() < 0.8) {
          this.particles.emitBurst(p.mesh.position, 1, 0xffaa44, 1, 3, 0.24, 0.22);
        }
      }

      p.mesh.position.addScaledVector(p.velocity, dt);

      let expired = p.life <= 0;

      if (!expired) {
        for (let aIdx = 0; aIdx < this.asteroidColliders.length; aIdx++) {
          const ast = this.asteroidColliders[aIdx];
          if (ast.radius <= 0) continue;
          if (spheresOverlap(p.mesh.position, p.radius, ast.position, ast.radius)) {
            expired = true;
            if (p.fromPlayer && aIdx < this.asteroidFieldCount && this.asteroidMesh) {
              this.asteroidHp[aIdx] = (this.asteroidHp[aIdx] ?? 2) - p.damage;
              if (this.asteroidHp[aIdx] <= 0) {
                ast.radius = 0;
                const hideMat = new THREE.Matrix4().makeScale(0, 0, 0);
                this.asteroidMesh.setMatrixAt(aIdx, hideMat);
                this.asteroidMesh.instanceMatrix.needsUpdate = true;
                this.spawnShockwave(ast.position, 0xffaa44, 10, 0.38);
                this.particles.emitBurst(ast.position, 22, 0xffb85c, 5, 22, 0.58, 0.48);
                this.sound.playEnemyExplosion(false);
                this.state = {
                  ...this.state,
                  score: this.state.score + 150,
                  bestScore: Math.max(this.state.bestScore, this.state.score + 150),
                };
                this.profile = {
                  ...this.profile,
                  hangar: awardCredits(this.profile.hangar, 45),
                };
                this.hud.showBanner('☄ METEOR PARÇALANDI · +150 SKOR · +45 KREDİ', 1800);
              } else {
                this.particles.emitBurst(p.mesh.position, 8, 0xffc470, 3, 10, 0.3, 0.25);
                this.sound.playEnemyHit();
              }
            } else {
              this.particles.emitBurst(p.mesh.position, 5, 0x99aabb, 2, 8, 0.25, 0.25);
            }
            break;
          }
        }
      }

      if (!expired && p.fromPlayer) {
        for (const enemy of this.enemies) {
          if (enemy.phase === 'ko') continue;
          if (spheresOverlap(p.mesh.position, p.radius, enemy.rig.group.position, enemy.radius + 0.55)) {
            expired = true;
            this.applyEnemyHit(enemy, p.damage, p.velocity, p.mesh.position);
            if (p.isMissile) {
              this.spawnShockwave(p.mesh.position, 0xff9a3c, MISSILE_SPLASH_RADIUS * 1.1, 0.42);
              this.particles.emitBurst(p.mesh.position, 22, 0xffae42, 6, 22, 0.55, 0.5);
              for (const other of this.enemies) {
                if (other.id === enemy.id || other.phase === 'ko') continue;
                if (p.mesh.position.distanceTo(other.rig.group.position) <= MISSILE_SPLASH_RADIUS) {
                  this.applyEnemyHit(other, Math.ceil(p.damage * 0.5), p.velocity, other.rig.group.position);
                }
              }
            }
            break;
          }
        }
      }

      if (!expired && !p.fromPlayer) {
        if (spheresOverlap(p.mesh.position, p.radius, this.shipPos, 1.75)) {
          expired = true;
          this.damagePlayer(p.damage);
        }
      }

      if (expired) {
        this.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.combatAbilities.rollActiveTimer > 0) {
      this.particles.emitBurst(this.shipPos, 8, 0x7aeaff, 3, 12, 0.3, 0.25);
      return;
    }
    const res = applyPlayerDamage(this.state, amount);
    if (!res.applied) return;

    this.state = res.state;
    this.saveBestScore(this.state.bestScore);
    this.sound.playPlayerDamage();
    this.hud.triggerDamageVignette();
    this.shieldFlashTimer = 0.35;
    this.hitstopTimer = 0.048;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.62);
    this.particles.emitBurst(this.shipPos, 18, 0xff4d6d, 5, 18, 0.48, 0.45);

    if (res.defeated) {
      this.shipRig.group.visible = false;
      this.sound.playDefeatSting();
      this.particles.emitBurst(this.shipPos, 32, 0xffa630, 8, 28, 0.8, 0.75);
      this.pendingDefeat = true;
      this.defeatBeatTimer = 0.55;
      document.exitPointerLock?.();
    }
  }

  private checkRealmPortals(dt: number): void {
    if (this.warpCooldown > 0) return;

    for (const portal of this.realmPortals) {
      const dist = this.shipPos.distanceTo(portal.position);
      const isOpen = portal.targetRealm !== 'ascent' || this.state.ascentUnlocked;

      // Gentle magnetic vortex capture funnel so approaching an open portal glides smoothly into it
      if (isOpen && dist < 36 && dist > 21) {
        _v1.subVectors(portal.position, this.shipPos).normalize();
        this.shipPos.addScaledVector(_v1, 20 * dt);
      }

      const triggerRadius = portal.targetRealm === 'ascent' ? 22.0 : 21.5;
      if (dist > triggerRadius) continue;

      if (portal.targetRealm === 'ascent') {
        if (!this.state.ascentUnlocked) {
          // Physical barrier deflection: NEVER clip silently through a sealed portal
          _v1.subVectors(this.shipPos, portal.position);
          if (_v1.lengthSq() < 0.01) _v1.set(0, 0, 1);
          _v1.normalize();
          this.shipPos.copy(portal.position).addScaledVector(_v1, 24.5);
          this.shipVel.copy(_v1).multiplyScalar(34);
          this.shieldFlashTimer = 0.35;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.38);
          this.warpCooldown = 0.65;
          this.sound.playTelegraphCharge();
          this.particles.emitBurst(this.shipPos, 20, 0xffa630, 6, 22, 0.5, 0.45);
          const remaining = Math.max(
            0,
            this.state.totalRelicsGoal - this.state.totalRelicsCollected,
          );
          this.hud.showBanner(
            `YÜKSELİŞ ÇEKİRDEĞİ MÜHÜRLÜ · ${remaining} KALINTI DAHA TOPLA`,
            2800,
          );
          return;
        }

        const ascent = enterAscentCore(this.state);
        if (!ascent.victory) return;
        this.state = ascent.state;
        this.saveBestScore(this.state.bestScore);
        const finaleRes = syncOdysseyProgress(this.odyssey, {
          realm: this.state.realm,
          mode: this.state.mode,
          totalRelicsCollected: this.state.totalRelicsCollected,
          totalWondersDiscovered: this.state.totalWondersDiscovered,
          ascentCompleted: true,
        });
        this.applyOdysseyTransition(finaleRes);
        void this.triggerGeminiNarration({ eventType: 'odyssey_finale', force: true });
        this.hud.triggerWarpFlash('#ffd25a');
        this.sound.playVictoryFanfare();
        document.exitPointerLock?.();
        this.hud.syncState(this.state);
        return;
      }

      // Active Realm Warp Portal -> Wormhole 2-phase opaque transit vs instant intra-galaxy warp
      const warp = travelToRealm(this.state, portal.targetRealm);
      if (!warp.traveled) return;

      this.state = warp.state;
      this.saveBestScore(this.state.bestScore);

      const isWormholeJump =
        portal.targetRealm === 'andromeda' || portal.label.includes('SOLUCAN');

      if (isWormholeJump) {
        this.warpCooldown = 4.6;
        this.cameraTrauma = 0.22;
        this.wormholePhase = 'transit';
        this.wormholeJumpTimer = 3.1;
        this.wormholeMalfunctionTriggered = false;
        this.wormholeMalfunctionPlanned =
          portal.targetRealm === 'andromeda' &&
          (this.survivalState.malfunctionsSurvived === 0 || Math.random() < 0.45);
        this.wormholeJumpTunnel.setMalfunctionIntensity(0);
        this.pendingWormholeJump = {
          targetRealm: portal.targetRealm,
          portalColorCss: portal.colorCss,
          portalColorHex: portal.colorHex,
          label: portal.label,
          firstDiscovery: warp.firstDiscovery,
          bonusPoints: warp.bonusPoints,
        };
        this.wormholeJumpTunnel.mesh.visible = true;
        this.wormholeJumpTunnel.material.uniforms.uOpacity.value = 1.0;
        this.wormholeJumpTunnel.capMaterial.uniforms.uOpacity.value = 1.0;
        this.sound.playWarpUnlock();
        this.hud.showBanner(
          portal.targetRealm === 'andromeda'
            ? '◈ GALAKSİLER ARASI KORİDOR · BİLİNMEYEN UZAYA GEÇİLİYOR...'
            : '◈ GALAKSİLER ARASI KORİDOR · SAMANYOLU ROTASI HESAPLANIYOR...',
          2400,
        );
        return;
      }

      this.warpCooldown = 1.1;
      this.cameraTrauma = 0.35;
      this.hud.triggerWarpFlash(portal.colorCss);
      this.sound.playWarpUnlock();

      this.resetShipToSpawn(22, 30);
      this.buildRealmWorld(portal.targetRealm);
      this.particles.emitBurst(this.shipPos, 30, portal.colorHex, 10, 34, 0.72, 0.68);
      this.hud.syncState(this.state);
      this.renderRadar();

      if (!this.runtime.renderer.xr.isPresenting && !this.isFirstPersonCockpitActive()) {
        this.runtime.camera.position.set(0, 3.6, 32.5);
        this.camCurrentLook.set(0, 0.6, -12);
        this.runtime.camera.lookAt(this.camCurrentLook);
      }

      const destCfg = getRealmConfig(portal.targetRealm);
      if (warp.firstDiscovery) {
        this.hud.showBanner(
          `YENİ DİYAR KEŞFEDİLDİ: ${destCfg.name} (+${warp.bonusPoints} · +1 KALKAN)`,
          3400,
        );
      } else {
        this.hud.showBanner(`${destCfg.name} DİYARINA GEÇİLDİ`, 2400);
      }

      const jumpOdyssey = syncOdysseyProgress(this.odyssey, {
        realm: this.state.realm,
        mode: this.state.mode,
        totalRelicsCollected: this.state.totalRelicsCollected,
        totalWondersDiscovered: this.state.totalWondersDiscovered,
      });
      this.applyOdysseyTransition(jumpOdyssey);
      void this.triggerGeminiNarration({
        eventType: 'realm_jump',
        targetName: destCfg.name,
        targetKind: destCfg.subtitle,
      });
      return;
    }
  }

  private isFirstPersonCockpitActive(): boolean {
    return (
      this.cockpitMode &&
      this.state.phase === 'playing' &&
      !this.photoModeActive &&
      !this.pendingDefeat &&
      !this.runtime.renderer.xr.isPresenting
    );
  }

  private handleToggleCockpitCamera(): void {
    this.cockpitMode = !this.cockpitMode;
    this.hud.syncCockpitCameraLabel(this.cockpitMode);
    this.hud.showBanner(
      this.cockpitMode
        ? '◈ KOKPİT KAMERASI (1. ŞAHIS) · [K] Dış Kamera'
        : '◈ DIŞ KAMERA (3. ŞAHIS) · [K] Kokpit İçi',
      2200,
    );
  }

  private updateChaseCamera(dt: number, boostActive: boolean): void {
    const camera = this.runtime.camera;
    if (this.runtime.renderer.xr.isPresenting) {
      this.cockpitRig.group.visible = false;
      return;
    }

    const firstPerson = this.isFirstPersonCockpitActive();
    this.cockpitRig.group.visible = firstPerson;

    const targetFov = boostActive
      ? Math.min(92, this.settings.fov + (firstPerson ? 14 : 18))
      : this.settings.fov + (firstPerson ? 4 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6.2, dt);
      camera.updateProjectionMatrix();
    }

    if (firstPerson) {
      const barrelRollAngle =
        this.combatAbilities.rollActiveTimer > 0
          ? (1 - this.combatAbilities.rollActiveTimer / this.combatAbilities.rollDuration) *
            Math.PI *
            2 *
            this.combatAbilities.rollDir
          : 0;
      _euler.set(
        this.shipPitch + this.shipVisualPitch * 0.65,
        this.shipYaw,
        this.shipVisualRoll * 0.52 + barrelRollAngle,
        'YXZ',
      );
      _quat.setFromEuler(_euler);

      // Position camera directly inside pilot cockpit seat
      _camDesiredPos.set(0, 0.42, -0.45).applyQuaternion(_quat).add(this.shipPos);
      camera.position.copy(_camDesiredPos);
      camera.quaternion.copy(_quat);

      // Animate 3D cockpit gauges, HOTAS stick, throttle & subtle G-force inertia
      const speedRatio = Math.min(1.4, this.shipVel.length() / 32);
      this.cockpitRig.flightStickPivot.rotation.z = THREE.MathUtils.damp(
        this.cockpitRig.flightStickPivot.rotation.z,
        this.shipVisualRoll * 0.55,
        12,
        dt,
      );
      this.cockpitRig.flightStickPivot.rotation.x = THREE.MathUtils.damp(
        this.cockpitRig.flightStickPivot.rotation.x,
        -this.shipVisualPitch * 1.15,
        12,
        dt,
      );
      this.cockpitRig.throttlePivot.rotation.x = THREE.MathUtils.damp(
        this.cockpitRig.throttlePivot.rotation.x,
        -(boostActive ? 0.55 : speedRatio * 0.34),
        9,
        dt,
      );
      this.cockpitRig.horizonBar.rotation.z = -this.shipVisualRoll * 0.85;
      this.cockpitRig.boostBarFill.scale.x = Math.max(0.02, this.state.boost / 100);
      const hpRatio = Math.max(0.02, this.state.hp / Math.max(1, this.state.maxHp));
      this.cockpitRig.hullBarFill.scale.x = hpRatio;
      this.cockpitRig.hullBarMat.color.setHex(
        hpRatio <= 0.35 ? 0xff4d6d : hpRatio <= 0.65 ? 0xf5a623 : 0x38f2d4,
      );
      const isAlert = this.shieldFlashTimer > 0 || hpRatio <= 0.35;
      this.cockpitRig.alertLedMat.color.setHex(
        isAlert
          ? 0xff3b5c
          : this.combatAbilities.overdriveTimer > 0
            ? 0xffcf40
            : 0x2ce6a8,
      );
      // Gentle G-force cockpit recoil during boost / trauma
      this.cockpitRig.group.position.z = THREE.MathUtils.damp(
        this.cockpitRig.group.position.z,
        boostActive ? 0.045 : 0,
        8,
        dt,
      );
      this.cockpitRig.group.position.y = Math.sin(this.elapsedClock * 3.2) * 0.004;

      if (this.cameraTrauma > 0.005) {
        const shake = this.cameraTrauma * this.cameraTrauma;
        camera.position.x += (Math.random() - 0.5) * shake * 0.45;
        camera.position.y += (Math.random() - 0.5) * shake * 0.45;
        camera.rotation.z += (Math.random() - 0.5) * shake * 0.04;
      }
      return;
    }

    _euler.set(this.shipPitch * 0.75, this.shipYaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const portraitPad = aspect < 1 ? 1 - aspect : 0;
    const camBack = (boostActive ? 11.2 : 9.1) + portraitPad * 9.5;
    const camUp = 3.2 + portraitPad * 2.1;

    _camDesiredPos
      .set(0, camUp, camBack)
      .applyQuaternion(_quat)
      .add(this.shipPos);
    _camDesiredLook
      .set(0, 0.85, -34)
      .applyQuaternion(_quat)
      .add(this.shipPos);

    const camDamp = 1 - Math.exp(-8.5 * dt);
    camera.position.lerp(_camDesiredPos, camDamp);
    this.camCurrentLook.lerp(_camDesiredLook, camDamp);
    camera.lookAt(this.camCurrentLook);

    if (this.cameraTrauma > 0.005) {
      const shake = this.cameraTrauma * this.cameraTrauma;
      camera.position.x += (Math.random() - 0.5) * shake * 0.9;
      camera.position.y += (Math.random() - 0.5) * shake * 0.9;
      camera.rotation.z += (Math.random() - 0.5) * shake * 0.06;
    }
  }

  private renderRadar(): void {
    this.radarBlips.length = 0;

    // Plot all monumental planets in the current Milky Way star system first (rendered beneath markers)
    const activeSolar = this.solarSystems[this.state.realm];
    if (activeSolar) {
      for (const planet of activeSolar.planetBodies) {
        this.radarBlips.push({
          dx: planet.position.x - this.shipPos.x,
          dy: planet.position.y - this.shipPos.y,
          dz: planet.position.z - this.shipPos.z,
          kind: 'planet',
          color: planet.colorCss,
          radius: planet.radius,
        });
      }
      this.radarBlips.push({
        dx: activeSolar.station.position.x - this.shipPos.x,
        dy: activeSolar.station.position.y - this.shipPos.y,
        dz: activeSolar.station.position.z - this.shipPos.z,
        kind: 'gate',
        color: '#9ee8ff',
      });
    }

    for (const portal of this.realmPortals) {
      this.radarBlips.push({
        dx: portal.position.x - this.shipPos.x,
        dy: portal.position.y - this.shipPos.y,
        dz: portal.position.z - this.shipPos.z,
        kind: 'gate',
        color:
          portal.targetRealm === 'ascent' && !this.state.ascentUnlocked
            ? '#f5a623'
            : portal.colorCss,
      });
    }

    for (const w of this.wonders) {
      if (w.discovered) continue;
      this.radarBlips.push({
        dx: w.position.x - this.shipPos.x,
        dy: w.position.y - this.shipPos.y,
        dz: w.position.z - this.shipPos.z,
        kind: 'wonder',
        color: hexToCss(w.def.colorHex),
      });
    }

    for (const wreck of this.shipWrecks) {
      if (wreck.salvaged) continue;
      this.radarBlips.push({
        dx: wreck.position.x - this.shipPos.x,
        dy: wreck.position.y - this.shipPos.y,
        dz: wreck.position.z - this.shipPos.z,
        kind: 'wonder',
        color: '#ff6b38',
      });
    }

    for (const r of this.relics) {
      if (r.collected) continue;
      this.radarBlips.push({
        dx: r.rig.group.position.x - this.shipPos.x,
        dy: r.rig.group.position.y - this.shipPos.y,
        dz: r.rig.group.position.z - this.shipPos.z,
        kind: 'relic',
      });
    }

    for (const e of this.enemies) {
      if (e.phase === 'ko') continue;
      this.radarBlips.push({
        dx: e.rig.group.position.x - this.shipPos.x,
        dy: e.rig.group.position.y - this.shipPos.y,
        dz: e.rig.group.position.z - this.shipPos.z,
        kind: e.isBoss ? 'boss' : 'enemy',
        color: e.isBoss && e.bossDef ? hexToCss(e.bossDef.accentHex) : undefined,
      });
    }

    if (this.aiSignalBeacon && !this.aiSignalBeacon.captured) {
      this.radarBlips.push({
        dx: this.aiSignalBeacon.position.x - this.shipPos.x,
        dy: this.aiSignalBeacon.position.y - this.shipPos.y,
        dz: this.aiSignalBeacon.position.z - this.shipPos.z,
        kind: 'ai_signal',
        color: '#38f2d4',
      });
    } else if (this.aiWaypointPos) {
      this.radarBlips.push({
        dx: this.aiWaypointPos.x - this.shipPos.x,
        dy: this.aiWaypointPos.y - this.shipPos.y,
        dz: this.aiWaypointPos.z - this.shipPos.z,
        kind: 'waypoint',
        color: '#f5a623',
      });
    }

    this.hud.drawRadar(this.radarBlips, this.shipYaw);
  }

  private handleToggleStarMap(forceOpen?: boolean): void {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !this.hud.isStarMapOpen();
    this.input.clearAll();
    if (next) {
      this.hud.updateStarMap(this.buildStarMapSnapshot());
    }
    this.hud.setStarMapOpen(next);
  }

  private handleSelectMapWaypoint(node: StarMapNode | null): void {
    if (!node) {
      this.lockedMapNodeId = null;
      this.aiWaypointPos = null;
      this.aiWaypointLabel = '';
      this.hud.updateAiWaypointHud(null, null);
      this.hud.updateStarMap(this.buildStarMapSnapshot());
      return;
    }
    this.lockedMapNodeId = node.id;
    this.aiWaypointPos = new THREE.Vector3(node.x, node.y, node.z);
    this.aiWaypointLabel = `ROTA: ${node.name}`;
    const dist = Math.round(this.shipPos.distanceTo(this.aiWaypointPos));
    const wpKind = node.kind === 'planet' ? 'planet' : node.kind === 'gate' ? 'portal' : 'signal';
    this.hud.updateAiWaypointHud(this.aiWaypointLabel, wpKind, dist);
    this.hud.showBanner(`◈ ROTA KİLİTLENDİ: ${node.name} (${dist}m)`, 2400);
    this.sound.playDiscoveryChime();
    this.hud.updateStarMap(this.buildStarMapSnapshot());
  }

  private buildStarMapSnapshot(): StarMapSnapshot {
    const cfg = getRealmConfig(this.state.realm);
    const activeSolar = this.solarSystems[this.state.realm];
    const visitedInRealm = this.odyssey.visitedPlanetsByRealm[this.state.realm] ?? [];
    const nodes: StarMapNode[] = [];

    if (activeSolar) {
      for (const planet of activeSolar.planetBodies) {
        nodes.push({
          id: `planet:${planet.name}`,
          name: planet.name,
          kind: 'planet',
          x: planet.position.x,
          y: planet.position.y,
          z: planet.position.z,
          radius: planet.radius,
          colorCss: planet.colorCss,
          visited: visitedInRealm.includes(planet.name),
          subtitle: visitedInRealm.includes(planet.name) ? 'Yörünge Keşfedildi' : 'Keşfedilmemiş Gezegen',
        });
      }
      nodes.push({
        id: `station:${activeSolar.station.name}`,
        name: activeSolar.station.name,
        kind: 'gate',
        x: activeSolar.station.position.x,
        y: activeSolar.station.position.y,
        z: activeSolar.station.position.z,
        radius: 55,
        colorCss: '#9ee8ff',
        visited: false,
        subtitle: 'Dönen Yörünge Uzay İstasyonu',
      });
    }

    for (const portal of this.realmPortals) {
      nodes.push({
        id: `gate:${portal.targetRealm}`,
        name: portal.label,
        kind: 'gate',
        x: portal.position.x,
        y: portal.position.y,
        z: portal.position.z,
        radius: 60,
        colorCss: portal.colorCss,
        visited: false,
        subtitle: portal.targetRealm === 'ascent' ? 'Zafer Geçidi' : 'Diyar Yıldız Geçidi',
      });
    }

    for (const w of this.wonders) {
      if (w.discovered) continue;
      nodes.push({
        id: `wonder:${w.def.key}`,
        name: w.def.name,
        kind: 'wonder',
        x: w.position.x,
        y: w.position.y,
        z: w.position.z,
        radius: 40,
        colorCss: hexToCss(w.def.colorHex),
        visited: false,
        subtitle: 'Kozmik Anıt',
      });
    }

    for (const wreck of this.shipWrecks) {
      if (wreck.salvaged) continue;
      nodes.push({
        id: wreck.id,
        name: wreck.name,
        kind: 'wonder',
        x: wreck.position.x,
        y: wreck.position.y,
        z: wreck.position.z,
        radius: 42,
        colorCss: '#ff6b38',
        visited: false,
        subtitle: this.survivalState.hullDamaged ? 'SOS Enkaz · Onarım Parçası' : 'SOS Gemi Enkazı · Ganimet',
      });
    }

    const sunDir = activeSolar?.sunDirection ?? new THREE.Vector3(0.5, 0.2, -0.8);
    return {
      realm: this.state.realm,
      realmTitle: cfg.name,
      realmAccent: hexToCss(cfg.accentHex),
      shipX: this.shipPos.x,
      shipY: this.shipPos.y,
      shipZ: this.shipPos.z,
      shipYaw: this.shipYaw,
      sunX: sunDir.x * 2400,
      sunY: sunDir.y * 2400,
      sunZ: sunDir.z * 2400,
      nodes,
      lockedNodeId: this.lockedMapNodeId,
    };
  }

  private updateProjectedNavMarker(): void {
    if (!this.aiWaypointPos || this.hud.isAnyOverlayOpen()) {
      this.hud.syncNavMarker(null);
      return;
    }

    // Track moving Kepler-orbit planets live when locked from the Star Map
    if (this.lockedMapNodeId?.startsWith('planet:')) {
      const planetName = this.lockedMapNodeId.slice('planet:'.length);
      const activeSolar = this.solarSystems[this.state.realm];
      const movingPlanet = activeSolar?.planetBodies.find((p) => p.name === planetName);
      if (movingPlanet) {
        this.aiWaypointPos.copy(movingPlanet.position);
      }
    }

    const dist = this.shipPos.distanceTo(this.aiWaypointPos);
    const camera = this.runtime.camera;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    _v1.copy(this.aiWaypointPos).project(camera);
    const behind = _v1.z > 1;
    let ndcX = behind ? -_v1.x : _v1.x;
    let ndcY = behind ? -_v1.y : _v1.y;
    const offscreen = behind || Math.abs(ndcX) > 0.92 || Math.abs(ndcY) > 0.88;

    let sx = (ndcX * 0.5 + 0.5) * w;
    let sy = (-ndcY * 0.5 + 0.5) * h;
    let angleDeg = 0;

    if (offscreen) {
      const dx = sx - w * 0.5;
      const dy = sy - h * 0.5;
      const angle = Math.atan2(dy, dx);
      angleDeg = (angle * 180) / Math.PI + 90;
      const pad = 54;
      const maxX = w * 0.5 - pad;
      const maxY = h * 0.5 - pad;
      const scale = Math.min(
        maxX / Math.max(0.001, Math.abs(Math.cos(angle))),
        maxY / Math.max(0.001, Math.abs(Math.sin(angle))),
      );
      sx = w * 0.5 + Math.cos(angle) * scale;
      sy = h * 0.5 + Math.sin(angle) * scale;
    }

    this.hud.syncNavMarker({
      x: sx,
      y: sy,
      label: (this.aiWaypointLabel ?? 'ROTA').replace(/^ROTA:\s*/i, ''),
      distMeters: dist,
      offscreen,
      angleDeg,
    });
  }

  private async checkGeminiBackendStatus(): Promise<void> {
    try {
      const status = await fetchOdysseyStatus();
      this.geminiConfigured = status.geminiConfigured;
      this.hud.setCommsStatus(
        status.geminiConfigured ? 'GEMİNİ ÇEVRİMİÇİ' : 'GEMİNİ ANAHTARI BEKLİYOR',
        status.geminiConfigured,
      );
    } catch {
      this.geminiConfigured = false;
      this.hud.setCommsStatus('BAĞLANTI BEKLENİYOR', false);
    }
  }

  private applyOdysseyTransition(res: OdysseyTransitionResult): void {
    this.odyssey = res.state;
    this.hud.syncOdyssey(this.odyssey, this.state.mode);

    if (res.advancedChapter) {
      this.sound.playWarpUnlock();
      const nextDef = getOdysseyChapterDef(this.odyssey.chapter);
      this.hud.appendCommsEntry({
        kind: 'narration',
        title: `BÖLÜM ${res.advancedChapter.roman} TAMAMLANDI`,
        text: `${res.advancedChapter.completionNote} Sıradaki hedef: Bölüm ${nextDef.roman} — ${nextDef.title}.`,
      });
      this.hud.showBanner(
        res.odysseyCompletedNow
          ? 'SAMANYOLU ODİSESİ TAMAMLANDI!'
          : `YENİ BÖLÜM: BÖLÜM ${nextDef.roman} · ${nextDef.title}`,
        4200,
      );
    }

    if (res.unlockedChoice) {
      this.input.clearAll();
      this.hud.showOdysseyChoiceModal(res.unlockedChoice);
    }
  }

  private handleSelectOdysseyChoice(choiceId: OdysseyChoiceId): void {
    const applied = applyOdysseyChoice(this.odyssey, choiceId);
    if (!applied.chosen) return;

    this.odyssey = applied.state;
    this.hud.hideOdysseyChoiceModal();
    this.hud.syncOdyssey(this.odyssey, this.state.mode);

    const nextScore = this.state.score + applied.chosen.bonusScore;
    this.state = {
      ...this.state,
      score: nextScore,
      bestScore: Math.max(this.state.bestScore, nextScore),
    };
    this.saveBestScore(this.state.bestScore);
    this.hud.syncState(this.state);

    this.sound.playDiscoveryChime();
    this.hud.showBanner(
      `${applied.chosen.title} AKTİF · ${applied.chosen.effectLabel}`,
      4200,
    );
    void this.triggerGeminiNarration({
      eventType: 'chapter_complete',
      choiceTaken: applied.chosen.narrativeSummary,
      force: true,
    });
  }

  private getNearestPlanetInfo(): { name?: string; dist?: number } {
    const activeSolar = this.solarSystems?.[this.state.realm];
    if (!activeSolar || activeSolar.planetBodies.length === 0) return {};
    let nearestName: string | undefined;
    let nearestDist = Infinity;
    for (const p of activeSolar.planetBodies) {
      const d = this.shipPos.distanceTo(p.position);
      if (d < nearestDist) {
        nearestDist = d;
        nearestName = p.name;
      }
    }
    return { name: nearestName, dist: Number.isFinite(nearestDist) ? Math.round(nearestDist) : undefined };
  }

  private async triggerGeminiNarration(opts: {
    eventType: OdysseyNarratePayload['eventType'];
    targetName?: string;
    targetKind?: string;
    choiceTaken?: string;
    force?: boolean;
  }): Promise<void> {
    if (!this.geminiConfigured && !opts.force) return;
    const now = performance.now();
    if (!opts.force && (this.narrationInFlight || now - this.lastNarrationAt < 6500)) {
      return;
    }

    const sessionId = this.runSessionId;
    this.narrationInFlight = true;
    this.lastNarrationAt = now;

    const realmCfg = getRealmConfig(this.state.realm);
    const chapterDef = getOdysseyChapterDef(this.odyssey.chapter);
    const payload: OdysseyNarratePayload = {
      eventType: opts.eventType,
      chapterNumber: chapterDef.number,
      chapterTitle: chapterDef.title,
      realmName: realmCfg.name,
      realmSubtitle: realmCfg.subtitle,
      targetName: opts.targetName,
      targetKind: opts.targetKind,
      choiceTaken: opts.choiceTaken,
      branch: this.odyssey.branch,
      stats: {
        relics: this.state.totalRelicsCollected,
        relicsGoal: this.state.totalRelicsGoal,
        wonders: this.state.totalWondersDiscovered,
        wondersGoal: this.state.totalWondersGoal,
        planetsVisited: this.odyssey.visitedPlanetTotal,
        mode: this.state.mode,
      },
    };

    try {
      const narration = await requestOdysseyNarration(payload);
      if (sessionId !== this.runSessionId) return;
      this.geminiConfigured = true;
      this.hud.setCommsStatus('GEMİNİ ÇEVRİMİÇİ', true);
      if (narration.transmission) {
        this.hud.showGeminiTransmission(
          narration.title || chapterDef.title,
          narration.transmission,
          narration.scienceNote,
          6800,
        );
      }
    } catch {
      // Automatic background transmissions fail silently into status indicator;
      // interactive Captain chat surfaces explicit error messages.
    } finally {
      this.narrationInFlight = false;
    }
  }

  private clearAiWaypointAndBeacon(): void {
    if (this.aiSignalBeacon) {
      this.remove(this.aiSignalBeacon.group);
      disposeAiSignalBeacon(this.aiSignalBeacon);
      this.aiSignalBeacon = null;
    }
    if (this.aiSignalSign) {
      this.remove(this.aiSignalSign.sprite);
      this.aiSignalSign.texture.dispose();
      this.aiSignalSign.sprite.material.dispose();
      this.aiSignalSign = null;
    }
    this.aiWaypointPos = null;
    this.aiWaypointKind = null;
    this.aiWaypointLabel = null;
    this.hud?.updateAiWaypointHud(null, null);
  }

  private getCurrentRealmTargetList(): string[] {
    const targets: string[] = [];
    const activeSolar = this.solarSystems?.[this.state.realm];
    if (activeSolar) {
      for (const planet of activeSolar.planetBodies) {
        targets.push(planet.name);
      }
    }
    for (const portal of this.realmPortals) {
      targets.push(portal.label);
    }
    return targets;
  }

  private resolveTargetPosition(
    targetName: string,
  ): { position: THREE.Vector3; label: string; kind: 'planet' | 'portal' } | null {
    const needle = targetName.trim().toLowerCase();
    const activeSolar = this.solarSystems?.[this.state.realm];
    if (activeSolar) {
      const planet = activeSolar.planetBodies.find(
        (p) => p.name.toLowerCase() === needle || p.name.toLowerCase().includes(needle),
      );
      if (planet) {
        return { position: planet.position, label: planet.name, kind: 'planet' };
      }
    }
    const portal = this.realmPortals.find(
      (p) => p.label.toLowerCase() === needle || p.label.toLowerCase().includes(needle),
    );
    if (portal) {
      return { position: portal.position, label: portal.label, kind: 'portal' };
    }
    return null;
  }

  private spawnAiSignalAhead(title: string, lore: string): void {
    this.clearAiWaypointAndBeacon();

    _euler.set(this.shipPitch * 0.4, this.shipYaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _forward.set(0, 0, -1).applyQuaternion(_quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(_quat).normalize();

    const spawnPos = this.shipPos
      .clone()
      .addScaledVector(_forward, 195)
      .addScaledVector(_right, (Math.random() - 0.5) * 44);
    spawnPos.y = THREE.MathUtils.clamp(spawnPos.y + 8, -32, 68);

    const beacon = createAiSignalBeacon(title, lore, spawnPos, 0x38f2d4);
    this.add(beacon.group);
    this.aiSignalBeacon = beacon;

    const sign = createPortalSignSprite(title, 'ASTRAEA-IX GİZLİ SİNYAL · YAKLAŞ VEYA TARA', '#38f2d4');
    sign.sprite.scale.set(30, 7.8, 1);
    sign.sprite.position.set(spawnPos.x, spawnPos.y + 15, spawnPos.z);
    this.add(sign.sprite);
    this.aiSignalSign = sign;

    this.aiWaypointPos = beacon.position;
    this.aiWaypointKind = 'signal';
    this.aiWaypointLabel = title;
    this.odyssey = setOdysseyAiWaypoint(this.odyssey, { label: title, kind: 'signal' });
    this.hud.syncOdyssey(this.odyssey, this.state.mode);
    this.hud.updateAiWaypointHud(title, 'signal', this.shipPos.distanceTo(spawnPos));
  }

  private captureAiSignalBeacon(): void {
    if (!this.aiSignalBeacon || this.aiSignalBeacon.captured) return;
    const beacon = this.aiSignalBeacon;
    beacon.captured = true;

    const nextScore = this.state.score + 350;
    this.state = {
      ...this.state,
      score: nextScore,
      bestScore: Math.max(this.state.bestScore, nextScore),
    };
    this.saveBestScore(this.state.bestScore);
    this.odyssey = recordAiSignalDecoded(this.odyssey);

    this.sound.playDiscoveryChime();
    this.particles.emitBurst(beacon.position, 32, 0x38f2d4, 8, 28, 0.78, 0.85);
    this.hud.showDiscoveryLog(
      beacon.title,
      beacon.lore,
      6200,
      'ASTRAEA-IX · GİZLİ SİNYAL ÇÖZÜLDÜ (+350)',
    );
    this.hud.appendCommsEntry({
      kind: 'narration',
      title: `✦ SİNYAL ÇÖZÜLDÜ: ${beacon.title}`,
      text: beacon.lore,
      actionTag: '+350 ODİSE PUANI · GİZLİ ARŞİVE İŞLENDİ',
    });

    this.clearAiWaypointAndBeacon();
    this.hud.syncState(this.state);
    this.hud.syncOdyssey(this.odyssey, this.state.mode);
  }

  private updateAiSignalAndWaypoint(dt: number): void {
    if (this.aiSignalBeacon && !this.aiSignalBeacon.captured) {
      animateAiSignalBeacon(this.aiSignalBeacon, dt, this.elapsedClock);
      const dist = this.shipPos.distanceTo(this.aiSignalBeacon.position);
      this.hud.updateAiWaypointHud(this.aiSignalBeacon.title, 'signal', dist);
      if (dist <= 30) {
        this.captureAiSignalBeacon();
      }
      return;
    }

    if (this.aiWaypointPos && this.aiWaypointLabel && this.aiWaypointKind) {
      const dist = this.shipPos.distanceTo(this.aiWaypointPos);
      this.hud.updateAiWaypointHud(this.aiWaypointLabel, this.aiWaypointKind, dist);
      if (dist <= 95 && this.aiWaypointKind === 'planet') {
        this.hud.showBanner(`ASTRAEA-IX ROTASINA ULAŞILDI: ${this.aiWaypointLabel}`, 2800);
        this.aiWaypointPos = null;
        this.aiWaypointKind = null;
        this.aiWaypointLabel = null;
        this.odyssey = setOdysseyAiWaypoint(this.odyssey, null);
        this.hud.updateAiWaypointHud(null, null);
      }
    }
  }

  private executeAiCommsDirective(directive?: AiCommsDirective): string | undefined {
    if (!directive) return undefined;

    let branchTag = '';
    if (directive.branch) {
      const branchRes = applyAiBranchInfluence(this.odyssey, directive.branch, 1);
      this.odyssey = branchRes.state;
      if (branchRes.branchChanged) {
        const def = getOdysseyBranchDef(this.odyssey.branch);
        branchTag = `◆ YOL DEĞİŞTİ: ${def.badge}`;
      }
    }

    if (directive.action === 'decode_anomaly') {
      const title = directive.signalTitle || 'KUANTUM YANKI SİNYALİ';
      const lore =
        directive.signalLore ||
        'ASTRAEA-IX tarafından çözümlenen kadim yıldız sinyali ön rotada belirdi.';
      this.spawnAiSignalAhead(title, lore);
      this.sound.playDiscoveryChime();
      this.hud.showBanner(`✦ ASTRAEA-IX GİZLİ SİNYAL AÇTI: ${title}`, 3800);
      return `✦ 3D GİZLİ SİNYAL AÇILDI: ${title}`;
    }

    if (directive.action === 'set_waypoint' && directive.targetName) {
      const resolved = this.resolveTargetPosition(directive.targetName);
      if (resolved) {
        this.clearAiWaypointAndBeacon();
        this.aiWaypointPos = resolved.position;
        this.aiWaypointKind = resolved.kind;
        this.aiWaypointLabel = resolved.label;
        this.odyssey = setOdysseyAiWaypoint(this.odyssey, {
          label: resolved.label,
          kind: resolved.kind,
        });
        this.hud.syncOdyssey(this.odyssey, this.state.mode);
        const dist = this.shipPos.distanceTo(resolved.position);
        this.hud.updateAiWaypointHud(resolved.label, resolved.kind, dist);
        this.sound.playBoostEngage();
        this.hud.showBanner(`◈ ROTA KİLİTLENDİ: ${resolved.label} (${Math.round(dist)} m)`, 3400);
        return `◈ ROTA KİLİTLENDİ: ${resolved.label}`;
      }
    }

    if (directive.action === 'boost_overdrive') {
      this.aiOverdriveTimer = 3.5;
      this.state = {
        ...this.state,
        boost: 100,
        boostOverheated: false,
        hp:
          this.state.mode === 'combat' && this.state.hp < this.state.maxHp
            ? Math.min(this.state.maxHp, this.state.hp + 1)
            : this.state.hp,
      };
      this.sound.playBoostEngage();
      this.hud.syncState(this.state);
      this.hud.syncOdyssey(this.odyssey, this.state.mode);
      this.hud.showBanner('⚡ ASTRAEA-IX AŞIRI YÜKLEME AKTİF · İTKİ %100', 3200);
      return this.state.mode === 'combat'
        ? '⚡ AŞIRI YÜKLEME: İTKİ %100 · +1 KALKAN'
        : '⚡ AŞIRI YÜKLEME: İTKİ %100 · 3.5 SN HİPER-İTİŞ';
    }

    if (directive.action === 'shift_branch' && directive.branch) {
      const shiftRes = applyAiBranchInfluence(this.odyssey, directive.branch, 2);
      this.odyssey = shiftRes.state;
      const def = getOdysseyBranchDef(this.odyssey.branch);
      this.hud.syncOdyssey(this.odyssey, this.state.mode);
      this.hud.showBanner(`◆ ODİSE YÖNELİMİ: ${def.badge} (${def.title})`, 3400);
      return `◆ ODİSE YOLU GÜNCELLENDİ: ${def.badge}`;
    }

    if (branchTag) {
      this.hud.syncOdyssey(this.odyssey, this.state.mode);
      return branchTag;
    }

    return undefined;
  }

  private async handleSendCommsMessage(message: string): Promise<void> {
    const clean = message.trim();
    if (!clean) return;

    const sessionId = this.runSessionId;
    this.hud.appendCommsEntry({ kind: 'user', text: clean });
    this.hud.setCommsLoading(true);

    const realmCfg = getRealmConfig(this.state.realm);
    const chapterDef = getOdysseyChapterDef(this.odyssey.chapter);
    const nearest = this.getNearestPlanetInfo();
    const availableTargets = this.getCurrentRealmTargetList();

    try {
      const response = await sendOdysseyComms({
        message: clean,
        history: this.commsHistory.slice(-6),
        context: {
          realmName: realmCfg.name,
          realmSubtitle: realmCfg.subtitle,
          chapterNumber: chapterDef.number,
          chapterTitle: chapterDef.title,
          chapterObjective: getOdysseyObjectiveText(this.odyssey, this.state.mode),
          branch: this.odyssey.branch,
          decodedAiSignals: this.odyssey.decodedAiSignals,
          availableTargets,
          nearestPlanet: nearest.name,
          nearestPlanetDist: nearest.dist,
          relics: this.state.totalRelicsCollected,
          relicsGoal: this.state.totalRelicsGoal,
          wonders: this.state.totalWondersDiscovered,
          wondersGoal: this.state.totalWondersGoal,
          visitedPlanets: getAllVisitedPlanetNames(this.odyssey),
          choicesSummary: [...this.odyssey.choiceSummaries],
          mode: this.state.mode,
        },
      });
      if (sessionId !== this.runSessionId) return;

      this.geminiConfigured = true;
      this.hud.setCommsStatus('GEMİNİ ÇEVRİMİÇİ', true);
      this.commsHistory.push({ role: 'user', text: clean });
      this.commsHistory.push({ role: 'assistant', text: response.reply });
      if (this.commsHistory.length > 12) {
        this.commsHistory.splice(0, this.commsHistory.length - 12);
      }

      const actionTag = this.executeAiCommsDirective(response.directive);
      this.hud.appendCommsEntry({
        kind: 'assistant',
        title: 'ASTRAEA-IX',
        text: response.reply,
        actionTag,
      });
    } catch (err) {
      if (sessionId !== this.runSessionId) return;
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'ASTRAEA-IX iletişim hattı şu anda yanıt veremiyor.';
      this.hud.appendCommsEntry({
        kind: 'error',
        title: 'İLETİŞİM HATASI',
        text: errMsg,
      });
    } finally {
      if (sessionId === this.runSessionId) {
        this.hud.setCommsLoading(false);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.warmTimerId !== null) {
      window.clearTimeout(this.warmTimerId);
      this.warmTimerId = null;
    }
    this.input.detach();
    this.sound.dispose();
    this.hud?.dispose();
    this.particles.dispose();
    this.clearEventMeteorsAndBeacons();
    this.clearDynamicEntities();
    if (this.scannerPulse) {
      this.remove(this.scannerPulse.mesh);
      this.scannerPulse.mesh.geometry.dispose();
      this.scannerPulse.material.dispose();
    }
    for (const sys of Object.values(this.solarSystems)) {
      if (sys) {
        this.remove(sys.group);
        disposeRealmSolarSystem(sys);
      }
    }
    if (this.spaceDust) {
      this.remove(this.spaceDust);
      this.spaceDust.geometry.dispose();
      (this.spaceDust.material as THREE.Material).dispose();
    }
    if (this.stars) {
      this.remove(this.stars);
      this.stars.geometry.dispose();
      (this.stars.material as THREE.Material).dispose();
    }
    if (this.nebulaDome) {
      this.remove(this.nebulaDome);
      this.nebulaDome.geometry.dispose();
      (this.nebulaDome.material as THREE.Material).dispose();
    }
    this.hullBumpTex?.dispose();
    this.asteroidBumpTex?.dispose();
    this.envRenderTarget?.dispose();
    this.playerBoltGeo?.dispose();
    this.playerBoltMat?.dispose();
    this.enemyBoltGeo?.dispose();
    this.enemyBoltMat?.dispose();
    this.enemyHeavyBoltMat?.dispose();
  }
}
