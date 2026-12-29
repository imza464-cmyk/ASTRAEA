import {
  MAX_HULL_HP,
  REALM_WONDERS,
  TOTAL_REALMS,
  TOTAL_RELICS_GOAL,
  TOTAL_WONDERS_GOAL,
  formatTimeMMSS,
  getRealmConfig,
  type GameMode,
  type GameRunState,
} from './spaceRules';
import {
  ACHIEVEMENTS,
  ALL_PLANET_CODEX,
  type AchievementDef,
  type GalacticProfile,
  type GameSettings,
  type GraphicsQuality,
  type LocalBeaconItem,
  type LocalLeaderboardItem,
  type SavedRunPayload,
} from './saveSystem';
import {
  SHIP_SKINS,
  SHIP_UPGRADES,
  getUpgradeCost,
  type HangarState,
  type ShipSkinId,
  type UpgradeId,
} from './hangarSystem';
import type { CombatAbilitiesState } from './combatSystem';
import {
  StarMapController,
  type StarMapNode,
  type StarMapSnapshot,
} from './starMapView';
import { formatAstronomicalDistance } from './floatingOrigin';
import type { SurvivalState } from './survivalSystem';

import {
  getOdysseyBranchDef,
  getOdysseyChapterDef,
  getOdysseyObjectiveText,
  getOdysseyProgressRatio,
  type OdysseyChoiceId,
  type OdysseyChoicePrompt,
  type OdysseyState,
} from './odysseyStory';
import { normalizeJoystickVector, type TouchActionName } from './inputHub';

export interface HudCallbacks {
  onStart: () => void;
  onSelectMode: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onTouchJoystick: (x: number, y: number) => void;
  onTouchAction: (action: TouchActionName, active: boolean) => void;
  onTouchQuickTurn: () => void;
  onSendCommsMessage: (message: string) => void;
  onSelectOdysseyChoice: (choiceId: OdysseyChoiceId) => void;
  onToggleComms?: (open: boolean) => void;
  onEnterXR?: () => void;
  onResumeSavedRun?: () => void;
  onSettingsChange?: (patch: Partial<GameSettings>) => void;
  onResetSettings?: () => void;
  onToggleFullscreen?: () => void;
  onOpenCodex?: () => void;
  onOpenSettings?: () => void;
  onOpenHangar?: () => void;
  onBuyUpgrade?: (id: UpgradeId) => void;
  onSelectSkin?: (id: ShipSkinId) => void;
  onTogglePhotoMode?: () => void;
  onCapturePhoto?: () => void;
  onPhotoFilterChange?: (filter: 'natural' | 'cinematic' | 'golden') => void;
  onPhotoZoom?: (delta: number) => void;
  onOpenNetwork?: () => void;
  onSubmitLeaderboard?: () => void;
  onPostBeacon?: (message: string) => void;
  onSkipTutorial?: () => void;
  onDownloadMissionCard?: () => void;
  onOpenStarMap?: () => void;
  onSelectMapWaypoint?: (node: StarMapNode | null) => void;
  onToggleCockpitCamera?: () => void;
}

export interface RadarBlip {
  dx: number;
  dy?: number;
  dz: number;
  kind: 'relic' | 'enemy' | 'gate' | 'wonder' | 'planet' | 'ai_signal' | 'waypoint' | 'boss';
  color?: string;
  radius?: number;
}

const HULL_SVG_FULL = `<svg class="hull-socket" viewBox="0 0 24 24" aria-hidden="true">
  <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#0d2334" stroke="#08111f" stroke-width="2"/>
  <polygon points="12,4 19,8 19,16 12,20 5,16 5,8" fill="#38d9f5" stroke="#b9f3ff" stroke-width="1"/>
  <polyline points="7,9 12,6 17,9" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.8"/>
</svg>`;

const HULL_SVG_CRITICAL = `<svg class="hull-socket" viewBox="0 0 24 24" aria-hidden="true">
  <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#2a1508" stroke="#08111f" stroke-width="2"/>
  <polygon points="12,4 19,8 19,16 12,20 5,16 5,8" fill="#f5a623" stroke="#ffe1a8" stroke-width="1"/>
  <polyline points="9,7 13,12 10,16 14,19" fill="none" stroke="#3a1200" stroke-width="1.6"/>
</svg>`;

const HULL_SVG_EMPTY = `<svg class="hull-socket" viewBox="0 0 24 24" aria-hidden="true">
  <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#0a101d" stroke="#2c3d59" stroke-width="1.6"/>
  <polygon points="12,6 17,9 17,15 12,18 7,15 7,9" fill="none" stroke="#1b2942" stroke-width="1"/>
</svg>`;

const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
const ICON_RESTART = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
const ICON_TOUCH_PAD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="17.5" cy="13" r="1" fill="currentColor"/></svg>`;
const ICON_GEMINI_AI = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z"/><circle cx="19" cy="5" r="1.4" fill="currentColor" stroke="none"/></svg>`;
const ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
const ICON_SETTINGS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`;
const ICON_CODEX = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
const ICON_FULLSCREEN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
const ICON_HANGAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L4 7v10l8 5 8-5V7l-8-5z"/><path d="M12 22V12"/><path d="M20 7l-8 5-8-5"/></svg>`;
const ICON_CAMERA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
const ICON_GLOBE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
const ICON_MENU = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;

  private titleEl!: HTMLElement;
  private titleControlsHintEl!: HTMLElement;
  private exploreModeBtn!: HTMLButtonElement;
  private combatModeBtn!: HTMLButtonElement;
  private playingHudEl!: HTMLElement;
  private vignetteEl!: HTMLElement;
  private warpFlashEl!: HTMLElement;

  private combatHullBlockEl!: HTMLElement;
  private exploreScannerBlockEl!: HTMLElement;
  private scannerKeyHintEl!: HTMLElement;
  private boostKeyHintEl!: HTMLElement;
  private hullSocketsEl!: HTMLElement;
  private boostFillEl!: HTMLElement;

  private sectorValueEl!: HTMLElement;
  private sectorNameEl!: HTMLElement;
  private relicValueEl!: HTMLElement;
  private thirdMetricKickerEl!: HTMLElement;
  private thirdMetricValEl!: HTMLElement;

  private bannerEl!: HTMLElement;
  private discoveryToastEl!: HTMLElement;
  private discoveryKickerEl!: HTMLElement;
  private discoveryTitleEl!: HTMLElement;
  private discoveryLoreEl!: HTMLElement;
  private discoveryNoteEl!: HTMLElement;
  private reticleEl!: HTMLElement;
  private aiBtnEl!: HTMLButtonElement;
  private muteBtnEl!: HTMLButtonElement;
  private touchToggleBtnEl!: HTMLButtonElement;
  private xrBtnEl!: HTMLButtonElement;
  private radarCanvas!: HTMLCanvasElement;
  private radarCtx!: CanvasRenderingContext2D;

  // Odyssey chapter tracker strip
  private odysseyChapterBadgeEl!: HTMLElement;
  private odysseyChapterTitleEl!: HTMLElement;
  private odysseyBranchEl!: HTMLElement;
  private odysseyObjectiveEl!: HTMLElement;
  private odysseyProgressFillEl!: HTMLElement;
  private aiWaypointEl!: HTMLElement;
  private aiWaypointLabelEl!: HTMLElement;
  private aiWaypointDistEl!: HTMLElement;
  private orbitGuideEl!: HTMLElement;
  private orbitGuideLabelEl!: HTMLElement;
  private orbitGuideDistEl!: HTMLElement;
  private orbitGuideFillEl!: HTMLElement;
  private lastOrbitGuideKey = '';
  private lastOdysseyState: OdysseyState | null = null;

  // ASTRAEA-IX Gemini Co-Pilot slide-out comms drawer
  private commsDrawerEl!: HTMLElement;
  private commsStatusTextEl!: HTMLElement;
  private commsChapterSummaryEl!: HTMLElement;
  private commsLogEl!: HTMLElement;
  private commsFormEl!: HTMLFormElement;
  private commsInputEl!: HTMLInputElement;
  private commsSendBtnEl!: HTMLButtonElement;
  private commsTypingEl!: HTMLElement;
  private commsOpen = false;
  private commsLoading = false;

  // Odyssey Captain Choice modal
  private choiceModalEl!: HTMLElement;
  private choiceKickerEl!: HTMLElement;
  private choiceTitleEl!: HTMLElement;
  private choicePromptEl!: HTMLElement;
  private choiceOptionsEl!: HTMLElement;
  private activeChoicePrompt: OdysseyChoicePrompt | null = null;

  // Multi-touch virtual cockpit controls
  private touchControlsEl!: HTMLElement;
  private joyBaseEl!: HTMLElement;
  private joyKnobEl!: HTMLElement;
  private touchFireBtnEl!: HTMLButtonElement;
  private touchFireLabelEl!: HTMLElement;
  private touchBoostBtnEl!: HTMLButtonElement;
  private touchUpBtnEl!: HTMLButtonElement;
  private touchDownBtnEl!: HTMLButtonElement;
  private touchTurnBtnEl!: HTMLButtonElement;
  private touchControlsVisible = false;
  private activeJoyPointerId: number | null = null;
  private readonly heldButtonPointers = new Map<TouchActionName, Set<number>>();

  private pauseModalEl!: HTMLElement;
  private settingsModalEl!: HTMLElement;
  private codexModalEl!: HTMLElement;
  private hangarModalEl!: HTMLElement;
  private hangarCreditsEl!: HTMLElement;
  private hangarUpgradesEl!: HTMLElement;
  private hangarSkinsEl!: HTMLElement;
  private bossHudEl!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private bossPhaseEl!: HTMLElement;
  private damageVignetteEl!: HTMLElement;
  private damageVignetteTimer: number | null = null;
  private envVignetteEl!: HTMLElement;
  private canopyCrackEl!: HTMLElement;
  private survivalHudEl!: HTMLElement;
  private survivalTextEl!: HTMLElement;
  private survivalSubEl!: HTMLElement;
  private targetLockEl!: HTMLElement;
  private targetLockNameEl!: HTMLElement;
  private targetLockDistEl!: HTMLElement;
  private targetLockFillEl!: HTMLElement;
  private combatAbilitiesEl!: HTMLElement;
  private abilityMissileEl!: HTMLElement;
  private abilityEmpEl!: HTMLElement;
  private abilityRollEl!: HTMLElement;
  private abilityOverdriveEl!: HTMLElement;
  private starMapModalEl!: HTMLElement;
  private starMapController!: StarMapController;
  private starMapOpen = false;
  private navMarkerEl!: HTMLElement;
  private navMarkerArrowEl!: HTMLElement;
  private navMarkerLabelEl!: HTMLElement;
  private navMarkerDistEl!: HTMLElement;
  private bossFillEl!: HTMLElement;
  private bossHpTextEl!: HTMLElement;
  private photoBarEl!: HTMLElement;
  private photoFlashEl!: HTMLElement;
  private codexBodyEl!: HTMLElement;
  private codexStatsEl!: HTMLElement;
  private codexTab: 'planets' | 'wonders' | 'achievements' = 'planets';
  private lastProfile: GalacticProfile | null = null;
  private resumeSaveBtnEl!: HTMLButtonElement;
  private fpsBadgeEl!: HTMLElement;
  private achievementToastEl!: HTMLElement;
  private achievementToastTimer: number | null = null;
  private hudMenuBtnEl!: HTMLButtonElement;
  private hudMenuPopoverEl!: HTMLElement;
  private hudMenuOpen = false;
  private settingsOpen = false;
  private codexOpen = false;
  private hangarOpen = false;
  private networkOpen = false;
  private photoModeOpen = false;
  private readonly onDocumentPointerDown = (e: PointerEvent) => {
    if (!this.hudMenuOpen) return;
    const target = e.target as Node | null;
    if (
      target &&
      (this.hudMenuPopoverEl.contains(target) || this.hudMenuBtnEl.contains(target))
    ) {
      return;
    }
    this.setHudMenuOpen(false);
  };
  private networkModalEl!: HTMLElement;
  private networkSourceEl!: HTMLElement;
  private networkListEl!: HTMLElement;
  private beaconListEl!: HTMLElement;
  private networkLbPaneEl!: HTMLElement;
  private networkBcnPaneEl!: HTMLElement;
  private beaconInputEl!: HTMLInputElement;
  private cosmicEventEl!: HTMLElement;
  private tutorialCardEl!: HTMLElement;
  private gameoverModalEl!: HTMLElement;
  private gameoverCardEl!: HTMLElement;
  private gameoverKickerEl!: HTMLElement;
  private gameoverTitleEl!: HTMLElement;
  private gameoverEpilogueEl!: HTMLElement;
  private gameoverStatsEl!: HTMLElement;
  private gameoverPrimaryBtn!: HTMLButtonElement;

  private lastPhase = '';
  private lastMode: GameMode | '' = '';
  private lastHp = -1;
  private lastScore = -1;
  private lastCombo = -1;
  private lastRelics = -1;
  private lastWonders = -1;
  private lastRealm = '';
  private lastAscentUnlocked = false;
  private bannerTimer: number | null = null;
  private discoveryTimer: number | null = null;
  private reticleTimer: number | null = null;
  private warpTimer: number | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.mountDOM();
    this.initTouchVisibility();
  }

  private mountDOM(): void {
    this.root.innerHTML = `
      <div class="low-hp-vignette" data-testid="low-hp-vignette"></div>
      <div class="warp-flash" data-warp-flash="true"></div>

      <!-- TITLE SCREEN -->
      <section class="title-screen" aria-label="Başlangıç Ekranı">
        <div class="title-top-bar">
          <a class="site-return-link" href="./index.html">← ASTRAEA Ana Sayfa</a>
        </div>
        <div class="title-lockup-col">
          <svg class="title-emblem" viewBox="0 0 420 144" role="img" aria-label="ASTRAEA Kozmik Odise">
            <g transform="translate(38, 66)">
              <polygon points="0,-36 9,-9 36,0 9,9 0,36 -9,9 -36,0 -9,-9" fill="#f5a623" stroke="#ffe5ad" stroke-width="1.4"/>
              <circle cx="0" cy="0" r="22" fill="none" stroke="#38d9f5" stroke-width="1.6" stroke-dasharray="6 5"/>
              <circle cx="0" cy="0" r="6" fill="#080d18" stroke="#ffe5ad" stroke-width="1.8"/>
            </g>
            <text x="92" y="74" font-family="'Chakra Petch', sans-serif" font-size="60" font-weight="700" letter-spacing="8" fill="#eef4fc" stroke="#080d18" stroke-width="6" paint-order="stroke fill">ASTRAEA</text>
            <line x1="94" y1="88" x2="394" y2="88" stroke="#38d9f5" stroke-width="2" opacity="0.72"/>
            <text x="96" y="114" font-family="'Chakra Petch', sans-serif" font-size="20" font-weight="600" letter-spacing="10" fill="#f5a623">KOZMİK ODİSE</text>
          </svg>

          <div class="title-mode-switcher" role="group" aria-label="Oyun Modu">
            <button type="button" class="mode-tab active" data-mode-btn="explore" aria-pressed="true">KEŞİF MODU</button>
            <button type="button" class="mode-tab" data-mode-btn="combat" aria-pressed="false">SAVAŞ MODU</button>
          </div>

          <div class="title-actions">
            <button type="button" class="btn-primary" data-start="true">YOLCULUĞA BAŞLA</button>
            <button type="button" class="btn-emerald-action hidden" data-resume-save="true">DEVAM ET</button>
            <button type="button" class="btn-secondary" data-xr-launch="true" style="display:none">XR MODUNA GEÇ</button>
          </div>

          <div class="title-utility-row">
            <button type="button" class="btn-utility" data-title-hangar="true">${ICON_HANGAR}<span>HANGAR</span></button>
            <button type="button" class="btn-utility" data-title-network="true">${ICON_GLOBE}<span>AĞ &amp; SKOR</span></button>
            <button type="button" class="btn-utility" data-title-codex="true">${ICON_CODEX}<span>KODEKS</span></button>
            <button type="button" class="btn-utility" data-title-settings="true">${ICON_SETTINGS}<span>AYARLAR</span></button>
            <button type="button" class="btn-utility" data-title-fullscreen="true">${ICON_FULLSCREEN}<span>TAM EKRAN</span></button>
          </div>
        </div>

        <div class="title-controls-hint" data-controls-hint="true">
          WASD / Oklar Uçuş · Space / Tık Kozmik Tarama · Shift Hiper-İtki · Düşmansız Huzurlu Evren Keşfi
        </div>
      </section>

      <!-- ACTIVE PLAYING HUD -->
      <div class="playing-hud hidden" aria-label="Oyun Göstergeleri">
        <div class="hud-top-left">
          <div data-combat-hull="true" style="display:none">
            <div class="hud-row-label">
              <span>GÖVDE KALKANI</span>
              <span data-hp-text="true">5/5</span>
            </div>
            <div class="hull-sockets" data-hull-sockets="true" style="margin-top:6px"></div>
          </div>

          <div data-explore-scanner="true">
            <div class="hud-row-label">
              <span>KOZMİK TARAYICI</span>
              <span data-scanner-key="true">SPACE / TIK</span>
            </div>
            <div class="scanner-status-pill" style="margin-top:5px">
              <span class="scanner-dot"></span>
              <span>HUZURLU KEŞİF</span>
            </div>
          </div>

          <div class="hud-row-label" style="margin-top:4px">
            <span>HİPER-İTKİ</span>
            <span data-boost-key="true">SHIFT</span>
          </div>
          <div class="boost-track">
            <div class="boost-fill" data-boost-fill="true"></div>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="hud-metric">
            <span class="hud-kicker" data-sector-name="true">HELIOS EŞİĞİ</span>
            <span class="hud-hero-num" data-sector-val="true">1/${TOTAL_REALMS}</span>
          </div>
          <div class="hud-divider"></div>
          <div class="hud-metric">
            <span class="hud-kicker">GALAKSİ KALINTISI</span>
            <span class="hud-hero-num gold" data-relic-val="true">0/${TOTAL_RELICS_GOAL}</span>
          </div>
          <div class="hud-divider"></div>
          <div class="hud-metric">
            <span class="hud-kicker" data-third-kicker="true">KOZMİK KEŞİF</span>
            <span class="hud-hero-num emerald" data-third-val="true">0/${TOTAL_WONDERS_GOAL}</span>
          </div>
        </div>

        <div class="hud-odyssey-strip" data-odyssey-strip="true" aria-label="Aktif Odise Bölümü">
          <div class="hud-odyssey-head">
            <span class="hud-odyssey-badge" data-odyssey-badge="true">BÖLÜM I/V</span>
            <span class="hud-odyssey-title" data-odyssey-title="true">ORİON’DAN UYANIŞ</span>
          </div>
          <div class="hud-odyssey-branch" data-odyssey-branch="true">ROTA BELİRLENİYOR</div>
          <p class="hud-odyssey-objective" data-odyssey-objective="true">
            Helios Eşiği’nde 1 gezegen yörüngesi keşfet ve 1 Kozmik Anıt tara
          </p>
          <div class="hud-odyssey-track">
            <div class="hud-odyssey-fill" data-odyssey-progress-fill="true"></div>
          </div>
          <div class="hud-ai-waypoint hidden" data-ai-waypoint="true" role="status" aria-live="polite">
            <span class="hud-ai-waypoint-label" data-ai-waypoint-label="true">◈ ROTA KİLİDİ</span>
            <span class="hud-ai-waypoint-dist" data-ai-waypoint-dist="true">—</span>
          </div>
          <div class="hud-orbit-guide hidden" data-orbit-guide="true" role="status" aria-live="polite">
            <div class="hud-orbit-guide-row">
              <span class="hud-orbit-guide-label" data-orbit-guide-label="true">◎ YÖRÜNGE</span>
              <span class="hud-orbit-guide-dist" data-orbit-guide-dist="true">—</span>
            </div>
            <div class="hud-orbit-guide-track">
              <div class="hud-orbit-guide-fill" data-orbit-guide-fill="true"></div>
            </div>
          </div>
        </div>

        <div class="hud-banner" data-hud-banner="true" role="status" aria-live="polite"></div>

        <div class="discovery-toast" data-discovery-toast="true" role="status" aria-live="polite">
          <span class="discovery-toast-kicker" data-discovery-kicker="true">KOZMİK KEŞİF KAYDI</span>
          <span class="discovery-toast-title" data-discovery-title="true"></span>
          <p class="discovery-toast-lore" data-discovery-lore="true"></p>
          <p class="discovery-toast-note" data-discovery-note="true"></p>
        </div>

        <div class="boss-hud hidden" data-boss-hud="true" aria-label="Diyar Muhafızı">
          <div class="boss-hud-head">
            <span class="boss-hud-name" data-boss-name="true">MUHAFIZ</span>
            <span class="boss-hud-phase" data-boss-phase="true">FAZ I</span>
            <span class="boss-hud-hp" data-boss-hp-text="true">22/22</span>
          </div>
          <div class="boss-hud-track">
            <div class="boss-hud-fill" data-boss-fill="true"></div>
          </div>
        </div>

        <div class="cosmic-event-pill hidden" data-cosmic-event="true" role="status" aria-live="polite"></div>

        <div class="tutorial-card hidden" data-tutorial-card="true" aria-label="Pilot Eğitimi">
          <div class="tutorial-head">
            <span>◈ HIZLI PİLOT EĞİTİMİ</span>
            <button type="button" class="tut-skip-btn" data-tutorial-skip="true">Atla</button>
          </div>
          <ul class="tutorial-list">
            <li data-tut-step="moved">○ WASD / Joystick ile uçuşa geç</li>
            <li data-tut-step="boosted">○ Shift ile Hiper-İtki ateşle</li>
            <li data-tut-step="acted">○ Space / Tık ile Tarama veya Ateş</li>
          </ul>
        </div>

        <div class="hud-top-right">
          <span class="fps-badge hidden" data-fps-badge="true" aria-label="Kare Hızı">60 FPS</span>
          <button type="button" class="hud-icon-btn hud-ai-btn" data-btn-ai="true" aria-label="ASTRAEA-IX Gemini Kaptanı Aç veya Kapat" title="ASTRAEA-IX Gemini Kaptanı [G]" aria-pressed="false" tabindex="-1">${ICON_GEMINI_AI}<span class="hud-ai-tag">AI</span></button>
          <button type="button" class="hud-icon-btn" data-btn-hud-menu="true" aria-label="Sistem Menüsü" title="Hangar, Ağ, Kodeks &amp; Ayarlar" aria-expanded="false" aria-haspopup="menu" tabindex="-1">${ICON_MENU}</button>
          <button type="button" class="hud-icon-btn" data-btn-touch="true" aria-label="Dokunmatik Kontrolleri Aç veya Kapat" title="Dokunmatik Kontroller" aria-pressed="false" tabindex="-1">${ICON_TOUCH_PAD}</button>
          <button type="button" class="hud-icon-btn" data-btn-mute="true" aria-label="Sesi Aç veya Kapat" title="Ses [M]" tabindex="-1">${ICON_SOUND_ON}</button>
          <button type="button" class="hud-icon-btn" data-btn-pause="true" aria-label="Duraklat" title="Duraklat [P]" tabindex="-1">${ICON_PAUSE}</button>

          <div class="hud-menu-popover hidden" data-hud-menu-popover="true" role="menu" aria-label="Gemi Sistemleri Menüsü">
            <button type="button" class="hud-menu-item" data-btn-starmap="true" role="menuitem" tabindex="-1">${ICON_GLOBE}<span>3B Yıldız Haritası</span><em>Tab</em></button>
            <button type="button" class="hud-menu-item" data-btn-cockpit="true" role="menuitem" tabindex="-1">${ICON_CAMERA}<span data-cockpit-label="true">Kamera: Kokpit İçi</span><em>K</em></button>
            <button type="button" class="hud-menu-item" data-btn-hangar="true" role="menuitem" tabindex="-1">${ICON_HANGAR}<span>ASTRAEA Hangarı</span></button>
            <button type="button" class="hud-menu-item" data-btn-network="true" role="menuitem" tabindex="-1">${ICON_GLOBE}<span>Galaktik Ağ &amp; Skor</span></button>
            <button type="button" class="hud-menu-item" data-btn-codex="true" role="menuitem" tabindex="-1">${ICON_CODEX}<span>Galaktik Kodeks</span></button>
            <button type="button" class="hud-menu-item" data-btn-photo="true" role="menuitem" tabindex="-1">${ICON_CAMERA}<span>Fotoğraf Modu</span><em>V</em></button>
            <button type="button" class="hud-menu-item" data-btn-settings="true" role="menuitem" tabindex="-1">${ICON_SETTINGS}<span>Ayarlar</span></button>
            <button type="button" class="hud-menu-item" data-btn-fullscreen="true" role="menuitem" tabindex="-1">${ICON_FULLSCREEN}<span>Tam Ekran</span></button>
            <div class="hud-menu-divider" role="separator"></div>
            <button type="button" class="hud-menu-item hud-menu-item-danger" data-btn-restart="true" role="menuitem" tabindex="-1">${ICON_RESTART}<span>Yeniden Başlat</span><em>R</em></button>
          </div>
        </div>

        <div class="achievement-toast" data-achievement-toast="true" role="status" aria-live="polite">
          <span class="ach-toast-glyph" data-ach-glyph="true">★</span>
          <div>
            <span class="ach-toast-kicker">BAŞARIM KAZANILDI</span>
            <strong class="ach-toast-title" data-ach-title="true"></strong>
          </div>
        </div>

        <!-- ASTRAEA-IX GEMINI CO-PILOT COMMS CONSOLE -->
        <aside class="ai-comms-drawer" data-comms-drawer="true" aria-label="ASTRAEA-IX Gemini Kaptan Telsizi" aria-hidden="true">
          <div class="ai-comms-header">
            <div class="ai-comms-id">
              <span class="ai-status-dot" aria-hidden="true"></span>
              <div class="ai-comms-id-text">
                <span class="ai-comms-name">ASTRAEA-IX · GEMİNİ</span>
                <span class="ai-comms-status" data-comms-status="true">GEMİ BİLİNCİ HAZIR</span>
              </div>
            </div>
            <button type="button" class="ai-comms-close" data-comms-close="true" aria-label="Telsizi Kapat">${ICON_CLOSE}</button>
          </div>

          <div class="ai-comms-chapter-bar" data-comms-chapter-summary="true">
            BÖLÜM I · ORİON’DAN UYANIŞ
          </div>

          <div class="ai-comms-log" data-comms-log="true" role="log" aria-live="polite"></div>

          <div class="ai-comms-typing hidden" data-comms-typing="true">
            ASTRAEA-IX kuantum verileri yorumluyor…
          </div>

          <div class="ai-quick-prompts" role="group" aria-label="Taktik Telsiz Komutları">
            <button type="button" class="ai-quick-btn" data-quick-prompt="Yakınımdaki gizli bir kuantum sinyalini tara ve 3D uzayda koordinatını aç.">Gizli sinyal aç</button>
            <button type="button" class="ai-quick-btn" data-quick-prompt="Sıradaki Odise hedefim için bu diyardaki en iyi gezegene veya portala rota kilitle.">Rota kilitle</button>
            <button type="button" class="ai-quick-btn" data-quick-prompt="İyon motorlarına acil güç aktar ve hiper-itkiyi tam doldur.">Sistemi güçlendir</button>
            <button type="button" class="ai-quick-btn" data-quick-prompt="Samanyolu’nun bu kolundaki astronomi gizemini ve Odise yolumuzu yorumla.">Astronomi &amp; Yol</button>
          </div>

          <form class="ai-comms-form" data-comms-form="true">
            <input
              type="text"
              class="ai-comms-input"
              data-comms-input="true"
              placeholder="ASTRAEA-IX’e soru sor… (örn. Aurelia Prime)"
              maxlength="360"
              autocomplete="off"
              aria-label="ASTRAEA-IX mesaj kutusu"
            />
            <button type="submit" class="ai-comms-send" data-comms-send="true">GÖNDER</button>
          </form>
        </aside>

        <div class="hud-radar-wrap">
          <canvas class="hud-radar-canvas" width="112" height="112" data-radar="true" aria-label="Galaksi Radarı"></canvas>
          <button type="button" class="hud-radar-caption hud-radar-btn" data-open-starmap-radar="true" tabindex="-1">HARİTA [TAB]</button>
        </div>

        <div class="nav-waypoint-marker hidden" data-nav-marker="true" aria-hidden="true">
          <span class="nav-marker-arrow" data-nav-marker-arrow="true">▲</span>
          <div class="nav-marker-diamond"></div>
          <span class="nav-marker-label" data-nav-marker-label="true">HEDEF</span>
          <span class="nav-marker-dist" data-nav-marker-dist="true">0m</span>
        </div>

        <div class="damage-vignette" data-damage-vignette="true" aria-hidden="true"></div>
        <div class="env-vignette" data-env-vignette="true" aria-hidden="true"></div>
        <div class="canopy-crack-overlay hidden" data-canopy-crack="true" aria-hidden="true">
          <svg viewBox="0 0 1200 700" preserveAspectRatio="none">
            <g stroke="rgba(195,235,255,0.52)" stroke-width="1.6" fill="none">
              <path d="M1200 0 L1085 92 L1010 135 L965 198 M1085 92 L1132 184 L1080 250 M1010 135 L920 112" />
              <path d="M0 700 L118 612 L195 574 L240 505 M118 612 L74 520 L132 455" />
            </g>
          </svg>
        </div>
        <div class="survival-crisis-hud hidden" data-survival-hud="true" role="alert">
          <strong data-survival-text="true">⚠ GÖVDE PARÇALANDI · HAYATTA KALMA</strong>
          <span data-survival-sub="true">SOS Gemi Enkazlarından Onarım Parçası Topla (0/3)</span>
        </div>

        <div class="target-lock-hud hidden" data-target-lock-hud="true" aria-hidden="true">
          <div class="target-lock-head">
            <span class="target-lock-name" data-target-lock-name="true">HEDEF</span>
            <span class="target-lock-dist" data-target-lock-dist="true">42m</span>
          </div>
          <div class="target-lock-track">
            <div class="target-lock-fill" data-target-lock-fill="true"></div>
          </div>
        </div>

        <div class="combat-abilities-bar hidden" data-combat-abilities="true" aria-label="Savaş Sistemleri">
          <div class="ability-chip ready" data-ability-missile="true">
            <kbd>Z</kbd><span>FÜZE</span><strong>3/3</strong>
          </div>
          <div class="ability-chip ready" data-ability-emp="true">
            <kbd>T</kbd><span>EMP</span><strong>HAZIR</strong>
          </div>
          <div class="ability-chip ready" data-ability-roll="true">
            <kbd>X</kbd><span>TAKLA</span><strong>HAZIR</strong>
          </div>
          <div class="ability-chip overdrive hidden" data-ability-overdrive="true">
            <span>⚡ AŞIRI YÜK</span><strong>8s</strong>
          </div>
        </div>

        <div class="hud-reticle" data-reticle="true" aria-hidden="true">
          <svg viewBox="0 0 44 44" width="44" height="44" fill="none" stroke="#8de8ff" stroke-width="1.8">
            <path d="M13 6H6v7M31 6h7v7M13 38H6v-7M31 38h7v-7" opacity="0.88"/>
            <circle cx="22" cy="22" r="2.2" fill="#f5a623" stroke="none"/>
          </svg>
        </div>

        <!-- MULTI-TOUCH VIRTUAL FLIGHT COCKPIT -->
        <div class="touch-controls" data-touch-controls="true" aria-label="Dokunmatik Uçuş Kontrolleri">
          <div class="touch-joystick-wrap" data-touch-control="joystick">
            <div class="touch-joystick-base" data-touch-joy-base="true" role="application" aria-label="Uçuş Joystick">
              <span class="joy-tick joy-tick-n" aria-hidden="true">▲</span>
              <span class="joy-tick joy-tick-s" aria-hidden="true">▼</span>
              <span class="joy-tick joy-tick-w" aria-hidden="true">◀</span>
              <span class="joy-tick joy-tick-e" aria-hidden="true">▶</span>
              <div class="touch-joystick-ring" aria-hidden="true"></div>
              <div class="touch-joystick-knob" data-touch-knob="true" aria-hidden="true"></div>
            </div>
            <span class="touch-pad-caption">UÇUŞ &amp; YÖN</span>
          </div>

          <div class="touch-actions-wrap" data-touch-control="actions">
            <div class="touch-altitude-col">
              <button type="button" class="touch-btn touch-btn-alt" data-touch-btn="up" aria-label="Yüksel" tabindex="-1">
                <span class="touch-btn-glyph" aria-hidden="true">▲</span>
                <span class="touch-btn-sub">YÜKSEL</span>
              </button>
              <button type="button" class="touch-btn touch-btn-alt" data-touch-btn="down" aria-label="Alçal" tabindex="-1">
                <span class="touch-btn-glyph" aria-hidden="true">▼</span>
                <span class="touch-btn-sub">ALÇAL</span>
              </button>
            </div>

            <div class="touch-primary-col">
              <div class="touch-secondary-row">
                <button type="button" class="touch-btn touch-btn-turn" data-touch-btn="turn" aria-label="180 Derece Dönüş" tabindex="-1">180°</button>
                <button type="button" class="touch-btn touch-btn-boost" data-touch-btn="boost" aria-label="Hiper-İtki" tabindex="-1">İTKİ</button>
              </div>
              <button type="button" class="touch-btn touch-btn-fire mode-explore" data-touch-btn="fire" aria-label="Kozmik Tarama" tabindex="-1">
                <span class="touch-fire-label" data-touch-fire-label="true">TARA</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div class="modal-backdrop hidden" data-modal-pause="true" role="dialog" aria-modal="true" aria-label="Oyun Duraklatıldı">
        <div class="modal-card">
          <div class="modal-header">
            <span class="modal-kicker">SİSTEM BEKLEMEDE</span>
            <h2 class="modal-title">DURAKLATILDI</h2>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="resume">DEVAM ET</button>
            <button type="button" class="btn-secondary" data-action="pause-hangar">HANGAR</button>
            <button type="button" class="btn-secondary" data-action="pause-network">AĞ &amp; LİDERLİK</button>
            <button type="button" class="btn-secondary" data-action="pause-photo">FOTOĞRAF MODU [V]</button>
            <button type="button" class="btn-secondary" data-action="pause-codex">KODEKS &amp; BAŞARIMLAR</button>
            <button type="button" class="btn-secondary" data-action="pause-settings">AYARLAR</button>
            <button type="button" class="btn-secondary" data-action="restart">YENİDEN BAŞLAT</button>
            <button type="button" class="btn-secondary" data-action="title">ANA MENÜ</button>
          </div>
        </div>
      </div>

      <!-- HANGAR MODAL -->
      <div class="modal-backdrop hidden" data-modal-hangar="true" role="dialog" aria-modal="true" aria-label="ASTRAEA Hangarı">
        <div class="modal-card panel-modal-card codex-modal-card">
          <div class="panel-modal-head">
            <div>
              <span class="modal-kicker">GEMİ DONANIM &amp; KAPLAMA</span>
              <h2 class="modal-title">ASTRAEA HANGARI</h2>
            </div>
            <div class="hangar-head-right">
              <span class="hangar-credit-pill" data-hangar-credits="true">✦ 300 KREDİ</span>
              <button type="button" class="ai-comms-close" data-close-hangar="true" aria-label="Hangarı Kapat">${ICON_CLOSE}</button>
            </div>
          </div>

          <div class="settings-group-label">KALICI YÜKSELTMELER</div>
          <div class="hangar-grid" data-hangar-upgrades="true"></div>

          <div class="settings-group-label" style="margin-top:6px">GEMİ KAPLAMALARI</div>
          <div class="hangar-grid" data-hangar-skins="true"></div>
        </div>
      </div>

      <!-- GALACTIC NETWORK MODAL (LEADERBOARD + COMMUNITY BEACONS) -->
      <div class="modal-backdrop hidden" data-modal-network="true" role="dialog" aria-modal="true" aria-label="Galaktik Ağ">
        <div class="modal-card panel-modal-card codex-modal-card">
          <div class="panel-modal-head">
            <div>
              <span class="modal-kicker" data-network-source="true">YEREL KAYIT MODU</span>
              <h2 class="modal-title">GALAKTİK AĞ</h2>
            </div>
            <button type="button" class="ai-comms-close" data-close-network="true" aria-label="Kapat">${ICON_CLOSE}</button>
          </div>

          <div class="codex-tabs" role="tablist">
            <button type="button" class="seg-btn active" data-network-tab="lb" role="tab">LİDERLİK TABLOSU</button>
            <button type="button" class="seg-btn" data-network-tab="beacons" role="tab">YÖRÜNGE FENERLERİ</button>
          </div>

          <div data-network-pane="lb">
            <div class="network-list" data-network-list="true"></div>
            <div class="panel-modal-footer" style="margin-top:12px">
              <button type="button" class="btn-primary" data-submit-score="true">EN İYİ SKORUMU GÖNDER</button>
            </div>
          </div>

          <div class="hidden" data-network-pane="beacons">
            <form class="beacon-form" data-beacon-form="true">
              <input type="text" class="ai-comms-input" data-beacon-input="true" maxlength="120" placeholder="Bu diyara kısa bir kâşif notu bırak..." />
              <button type="submit" class="btn-primary photo-capture-btn">FENER BIRAK</button>
            </form>
            <div class="network-list" data-beacon-list="true" style="margin-top:10px"></div>
          </div>
        </div>
      </div>

      <!-- PHOTO MODE OVERLAY -->
      <div class="photo-flash" data-photo-flash="true" aria-hidden="true"></div>
      <div class="photo-bar hidden" data-photo-bar="true" role="toolbar" aria-label="Fotoğraf Modu">
        <span class="photo-hint">Sürükle: Döndür · Kaydır: Yakınlaştır</span>
        <div class="seg-group">
          <button type="button" class="seg-btn active" data-photo-filter="natural">DOĞAL</button>
          <button type="button" class="seg-btn" data-photo-filter="cinematic">SİNEMATİK</button>
          <button type="button" class="seg-btn" data-photo-filter="golden">ALTIN SAAT</button>
        </div>
        <div class="seg-group">
          <button type="button" class="seg-btn" data-photo-zoom="-2.5" aria-label="Yakınlaştır">+</button>
          <button type="button" class="seg-btn" data-photo-zoom="2.5" aria-label="Uzaklaştır">-</button>
        </div>
        <button type="button" class="btn-primary photo-capture-btn" data-photo-capture="true">PNG İNDİR</button>
        <button type="button" class="btn-secondary photo-exit-btn" data-photo-exit="true">ÇIK [V]</button>
      </div>

      <!-- SETTINGS MODAL -->
      <div class="modal-backdrop hidden" data-modal-settings="true" role="dialog" aria-modal="true" aria-label="Oyun Ayarları">
        <div class="modal-card panel-modal-card">
          <div class="panel-modal-head">
            <div>
              <span class="modal-kicker">SİSTEM KALİBRASYONU</span>
              <h2 class="modal-title">AYARLAR</h2>
            </div>
            <button type="button" class="ai-comms-close" data-close-settings="true" aria-label="Ayarları Kapat">${ICON_CLOSE}</button>
          </div>

          <div class="settings-section">
            <div class="settings-group-label">GRAFİK</div>
            <div class="settings-row">
              <span>Kalite Seviyesi</span>
              <div class="seg-group" role="group" aria-label="Grafik Kalitesi">
                <button type="button" class="seg-btn" data-quality-btn="low">DÜŞÜK</button>
                <button type="button" class="seg-btn" data-quality-btn="medium">ORTA</button>
                <button type="button" class="seg-btn" data-quality-btn="high">YÜKSEK</button>
              </div>
            </div>
            <label class="settings-row settings-check">
              <span>Seçici Bloom Parlaması</span>
              <input type="checkbox" data-setting="bloomEnabled" />
            </label>
            <label class="settings-row settings-check">
              <span>FPS Sayacını Göster</span>
              <input type="checkbox" data-setting="showFps" />
            </label>
          </div>

          <div class="settings-section">
            <div class="settings-group-label">SES MİKSERİ</div>
            <label class="settings-row">
              <span>Ana Ses <em data-val-master="true">85%</em></span>
              <input type="range" min="0" max="1" step="0.05" data-setting="masterVolume" />
            </label>
            <label class="settings-row">
              <span>Uzay Müziği <em data-val-music="true">45%</em></span>
              <input type="range" min="0" max="1" step="0.05" data-setting="musicVolume" />
            </label>
            <label class="settings-row">
              <span>Efekt &amp; Motor <em data-val-sfx="true">85%</em></span>
              <input type="range" min="0" max="1" step="0.05" data-setting="sfxVolume" />
            </label>
          </div>

          <div class="settings-section">
            <div class="settings-group-label">UÇUŞ &amp; KONTROL</div>
            <label class="settings-row">
              <span>Hassasiyet <em data-val-sens="true">1.00×</em></span>
              <input type="range" min="0.5" max="1.8" step="0.05" data-setting="sensitivity" />
            </label>
            <label class="settings-row">
              <span>Görüş Açısı (FOV) <em data-val-fov="true">62°</em></span>
              <input type="range" min="54" max="78" step="1" data-setting="fov" />
            </label>
            <label class="settings-row settings-check">
              <span>Y-Eksenini Ters Çevir</span>
              <input type="checkbox" data-setting="invertPitch" />
            </label>
            <label class="settings-row settings-check">
              <span>ASTRAEA-IX Sesli Telsiz (TR)</span>
              <input type="checkbox" data-setting="voiceEnabled" />
            </label>
          </div>

          <div class="settings-section">
            <div class="settings-group-label">KAPTAN &amp; CANLI SUNUCU (İSTEĞE BAĞLI)</div>
            <label class="settings-row">
              <span>Kaptan Adı</span>
              <input type="text" class="settings-text-input" maxlength="24" data-setting-text="captainName" placeholder="KAPTAN" />
            </label>
            <label class="settings-row">
              <span>API Sunucu Adresi</span>
              <input type="url" class="settings-text-input" maxlength="180" data-setting-text="apiBaseUrl" placeholder="https://api.ornek.com" />
            </label>
          </div>

          <div class="panel-modal-footer">
            <button type="button" class="btn-secondary" data-action="settings-reset">VARSAYILAN</button>
            <button type="button" class="btn-primary" data-close-settings="true">TAMAM</button>
          </div>
        </div>
      </div>

      <!-- INTERACTIVE 3D STAR & GALAXY MAP MODAL -->
      <div class="modal-backdrop hidden" data-modal-starmap="true" role="dialog" aria-modal="true" aria-label="3B Yıldız ve Galaksi Haritası">
        <div class="modal-card panel-modal-card starmap-modal-card">
          <div class="panel-modal-head">
            <div>
              <span class="modal-kicker">GERÇEK ZAMANLI SEYİR HARİTASI · HIPPARCOS &amp; SAMANYOLU</span>
              <h2 class="modal-title">3B YILDIZ HARİTASI</h2>
            </div>
            <button type="button" class="ai-comms-close" data-close-starmap="true" aria-label="Haritayı Kapat">${ICON_CLOSE}</button>
          </div>
          <div class="codex-tabs" role="tablist">
            <button type="button" class="seg-btn active" data-starmap-tab="system" role="tab">SİSTEM HARİTASI (3B)</button>
            <button type="button" class="seg-btn" data-starmap-tab="galaxy" role="tab">SAMANYOLU GALAKSİ</button>
          </div>
          <div class="starmap-canvas-wrap">
            <canvas class="starmap-canvas" width="720" height="400" data-starmap-canvas="true"></canvas>
          </div>
          <div class="starmap-info-bar" data-starmap-info="true">Sürükle: 3B Döndür · Tekerlek: Yakınlaştır · Gezegene Tıkla: Rota Kilitle</div>
          <div class="panel-modal-footer">
            <button type="button" class="btn-secondary" data-starmap-clear="true">ROTAYI TEMİZLE</button>
            <button type="button" class="btn-primary" data-close-starmap="true">KAPAT [TAB]</button>
          </div>
        </div>
      </div>

      <!-- GALACTIC CODEX & ACHIEVEMENTS MODAL -->
      <div class="modal-backdrop hidden" data-modal-codex="true" role="dialog" aria-modal="true" aria-label="Galaktik Kodeks ve Başarımlar">
        <div class="modal-card panel-modal-card codex-modal-card">
          <div class="panel-modal-head">
            <div>
              <span class="modal-kicker">KALICI SEYİR DEFTERİ</span>
              <h2 class="modal-title">GALAKTİK KODEKS</h2>
            </div>
            <button type="button" class="ai-comms-close" data-close-codex="true" aria-label="Kodeksi Kapat">${ICON_CLOSE}</button>
          </div>

          <div class="codex-stats-bar" data-codex-stats="true"></div>

          <div class="codex-tabs" role="tablist">
            <button type="button" class="seg-btn active" data-codex-tab="planets" role="tab">GEZEGENLER</button>
            <button type="button" class="seg-btn" data-codex-tab="wonders" role="tab">KADİM ANITLAR</button>
            <button type="button" class="seg-btn" data-codex-tab="achievements" role="tab">BAŞARIMLAR</button>
          </div>

          <div class="codex-grid" data-codex-body="true"></div>
        </div>
      </div>

      <!-- ODYSSEY CAPTAIN CHOICE MODAL -->
      <div class="modal-backdrop hidden" data-modal-choice="true" role="dialog" aria-modal="true" aria-label="Kaptan Protokolü Seçimi">
        <div class="modal-card choice-modal-card">
          <div class="modal-header">
            <span class="modal-kicker" data-choice-kicker="true">KAPTAN PROTOKOLÜ</span>
            <h2 class="modal-title choice-modal-title" data-choice-title="true">ÇEKİRDEK YÖNELİMİ</h2>
          </div>
          <p class="choice-modal-prompt" data-choice-prompt="true"></p>
          <div class="choice-options-grid" data-choice-options="true"></div>
        </div>
      </div>

      <!-- VICTORY / GAME OVER MODAL -->
      <div class="modal-backdrop hidden" data-modal-gameover="true" role="dialog" aria-modal="true" aria-label="Görev Sonucu">
        <div class="modal-card" data-gameover-card="true">
          <div class="modal-header">
            <span class="modal-kicker" data-gameover-kicker="true">GÖREV SONU</span>
            <h2 class="modal-title" data-gameover-title="true">GÖREV TAMAMLANDI</h2>
          </div>
          <p class="modal-epilogue hidden" data-gameover-epilogue="true"></p>
          <div class="modal-stats" data-gameover-stats="true"></div>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-start="true" data-gameover-primary="true">TEKRAR OYNA</button>
            <button type="button" class="btn-emerald-action" data-action="mission-card">GÖREV KARTI (.PNG)</button>
            <button type="button" class="btn-secondary" data-action="gameover-title">ANA MENÜ</button>
          </div>
        </div>
      </div>
    `;

    this.titleEl = this.root.querySelector('.title-screen')!;
    this.titleControlsHintEl = this.root.querySelector('[data-controls-hint]')!;
    this.exploreModeBtn = this.root.querySelector('[data-mode-btn="explore"]')!;
    this.combatModeBtn = this.root.querySelector('[data-mode-btn="combat"]')!;
    this.playingHudEl = this.root.querySelector('.playing-hud')!;
    this.vignetteEl = this.root.querySelector('.low-hp-vignette')!;
    this.warpFlashEl = this.root.querySelector('[data-warp-flash]')!;

    this.combatHullBlockEl = this.root.querySelector('[data-combat-hull]')!;
    this.exploreScannerBlockEl = this.root.querySelector('[data-explore-scanner]')!;
    this.scannerKeyHintEl = this.root.querySelector('[data-scanner-key]')!;
    this.boostKeyHintEl = this.root.querySelector('[data-boost-key]')!;
    this.hullSocketsEl = this.root.querySelector('[data-hull-sockets]')!;
    this.boostFillEl = this.root.querySelector('[data-boost-fill]')!;

    this.sectorValueEl = this.root.querySelector('[data-sector-val]')!;
    this.sectorNameEl = this.root.querySelector('[data-sector-name]')!;
    this.relicValueEl = this.root.querySelector('[data-relic-val]')!;
    this.thirdMetricKickerEl = this.root.querySelector('[data-third-kicker]')!;
    this.thirdMetricValEl = this.root.querySelector('[data-third-val]')!;

    this.bannerEl = this.root.querySelector('[data-hud-banner]')!;
    this.discoveryToastEl = this.root.querySelector('[data-discovery-toast]')!;
    this.discoveryKickerEl = this.root.querySelector('[data-discovery-kicker]')!;
    this.discoveryTitleEl = this.root.querySelector('[data-discovery-title]')!;
    this.discoveryLoreEl = this.root.querySelector('[data-discovery-lore]')!;
    this.discoveryNoteEl = this.root.querySelector('[data-discovery-note]')!;
    this.reticleEl = this.root.querySelector('[data-reticle]')!;
    this.aiBtnEl = this.root.querySelector('[data-btn-ai]')!;
    this.hudMenuBtnEl = this.root.querySelector('[data-btn-hud-menu]')!;
    this.hudMenuPopoverEl = this.root.querySelector('[data-hud-menu-popover]')!;
    this.muteBtnEl = this.root.querySelector('[data-btn-mute]')!;
    this.touchToggleBtnEl = this.root.querySelector('[data-btn-touch]')!;
    this.xrBtnEl = this.root.querySelector('[data-xr-launch]')!;
    this.radarCanvas = this.root.querySelector('[data-radar]')!;
    this.radarCtx = this.radarCanvas.getContext('2d')!;

    this.odysseyChapterBadgeEl = this.root.querySelector('[data-odyssey-badge]')!;
    this.odysseyChapterTitleEl = this.root.querySelector('[data-odyssey-title]')!;
    this.odysseyBranchEl = this.root.querySelector('[data-odyssey-branch]')!;
    this.odysseyObjectiveEl = this.root.querySelector('[data-odyssey-objective]')!;
    this.odysseyProgressFillEl = this.root.querySelector('[data-odyssey-progress-fill]')!;
    this.aiWaypointEl = this.root.querySelector('[data-ai-waypoint]')!;
    this.aiWaypointLabelEl = this.root.querySelector('[data-ai-waypoint-label]')!;
    this.aiWaypointDistEl = this.root.querySelector('[data-ai-waypoint-dist]')!;
    this.orbitGuideEl = this.root.querySelector('[data-orbit-guide]')!;
    this.orbitGuideLabelEl = this.root.querySelector('[data-orbit-guide-label]')!;
    this.orbitGuideDistEl = this.root.querySelector('[data-orbit-guide-dist]')!;
    this.orbitGuideFillEl = this.root.querySelector('[data-orbit-guide-fill]')!;

    this.commsDrawerEl = this.root.querySelector('[data-comms-drawer]')!;
    this.commsStatusTextEl = this.root.querySelector('[data-comms-status]')!;
    this.commsChapterSummaryEl = this.root.querySelector('[data-comms-chapter-summary]')!;
    this.commsLogEl = this.root.querySelector('[data-comms-log]')!;
    this.commsFormEl = this.root.querySelector('[data-comms-form]')!;
    this.commsInputEl = this.root.querySelector('[data-comms-input]')!;
    this.commsSendBtnEl = this.root.querySelector('[data-comms-send]')!;
    this.commsTypingEl = this.root.querySelector('[data-comms-typing]')!;

    this.choiceModalEl = this.root.querySelector('[data-modal-choice]')!;
    this.choiceKickerEl = this.root.querySelector('[data-choice-kicker]')!;
    this.choiceTitleEl = this.root.querySelector('[data-choice-title]')!;
    this.choicePromptEl = this.root.querySelector('[data-choice-prompt]')!;
    this.choiceOptionsEl = this.root.querySelector('[data-choice-options]')!;

    this.touchControlsEl = this.root.querySelector('[data-touch-controls]')!;
    this.joyBaseEl = this.root.querySelector('[data-touch-joy-base]')!;
    this.joyKnobEl = this.root.querySelector('[data-touch-knob]')!;
    this.touchFireBtnEl = this.root.querySelector('[data-touch-btn="fire"]')!;
    this.touchFireLabelEl = this.root.querySelector('[data-touch-fire-label]')!;
    this.touchBoostBtnEl = this.root.querySelector('[data-touch-btn="boost"]')!;
    this.touchUpBtnEl = this.root.querySelector('[data-touch-btn="up"]')!;
    this.touchDownBtnEl = this.root.querySelector('[data-touch-btn="down"]')!;
    this.touchTurnBtnEl = this.root.querySelector('[data-touch-btn="turn"]')!;

    this.pauseModalEl = this.root.querySelector('[data-modal-pause]')!;
    this.settingsModalEl = this.root.querySelector('[data-modal-settings]')!;
    this.codexModalEl = this.root.querySelector('[data-modal-codex]')!;
    this.hangarModalEl = this.root.querySelector('[data-modal-hangar]')!;
    this.networkModalEl = this.root.querySelector('[data-modal-network]')!;
    this.networkSourceEl = this.root.querySelector('[data-network-source]')!;
    this.networkListEl = this.root.querySelector('[data-network-list]')!;
    this.beaconListEl = this.root.querySelector('[data-beacon-list]')!;
    this.networkLbPaneEl = this.root.querySelector('[data-network-pane="lb"]')!;
    this.networkBcnPaneEl = this.root.querySelector('[data-network-pane="beacons"]')!;
    this.beaconInputEl = this.root.querySelector('[data-beacon-input]')!;
    this.cosmicEventEl = this.root.querySelector('[data-cosmic-event]')!;
    this.tutorialCardEl = this.root.querySelector('[data-tutorial-card]')!;
    this.hangarCreditsEl = this.root.querySelector('[data-hangar-credits]')!;
    this.hangarUpgradesEl = this.root.querySelector('[data-hangar-upgrades]')!;
    this.hangarSkinsEl = this.root.querySelector('[data-hangar-skins]')!;
    this.bossHudEl = this.root.querySelector('[data-boss-hud]')!;
    this.bossNameEl = this.root.querySelector('[data-boss-name]')!;
    this.bossPhaseEl = this.root.querySelector('[data-boss-phase]')!;
    this.damageVignetteEl = this.root.querySelector('[data-damage-vignette]')!;
    this.envVignetteEl = this.root.querySelector('[data-env-vignette]')!;
    this.canopyCrackEl = this.root.querySelector('[data-canopy-crack]')!;
    this.survivalHudEl = this.root.querySelector('[data-survival-hud]')!;
    this.survivalTextEl = this.root.querySelector('[data-survival-text]')!;
    this.survivalSubEl = this.root.querySelector('[data-survival-sub]')!;
    this.targetLockEl = this.root.querySelector('[data-target-lock-hud]')!;
    this.targetLockNameEl = this.root.querySelector('[data-target-lock-name]')!;
    this.targetLockDistEl = this.root.querySelector('[data-target-lock-dist]')!;
    this.targetLockFillEl = this.root.querySelector('[data-target-lock-fill]')!;
    this.combatAbilitiesEl = this.root.querySelector('[data-combat-abilities]')!;
    this.abilityMissileEl = this.root.querySelector('[data-ability-missile]')!;
    this.abilityEmpEl = this.root.querySelector('[data-ability-emp]')!;
    this.abilityRollEl = this.root.querySelector('[data-ability-roll]')!;
    this.abilityOverdriveEl = this.root.querySelector('[data-ability-overdrive]')!;
    this.starMapModalEl = this.root.querySelector('[data-modal-starmap]')!;
    this.navMarkerEl = this.root.querySelector('[data-nav-marker]')!;
    this.navMarkerArrowEl = this.root.querySelector('[data-nav-marker-arrow]')!;
    this.navMarkerLabelEl = this.root.querySelector('[data-nav-marker-label]')!;
    this.navMarkerDistEl = this.root.querySelector('[data-nav-marker-dist]')!;
    this.root.querySelector('[data-open-starmap-radar]')?.addEventListener('click', () => {
      this.callbacks.onOpenStarMap?.();
    });
    const starMapCanvas = this.root.querySelector<HTMLCanvasElement>('[data-starmap-canvas]')!;
    const starMapInfo = this.root.querySelector<HTMLElement>('[data-starmap-info]')!;
    this.starMapController = new StarMapController(starMapCanvas, starMapInfo, (node) => {
      this.callbacks.onSelectMapWaypoint?.(node);
    });
    this.root.querySelector('[data-btn-starmap]')?.addEventListener('click', () => {
      this.setHudMenuOpen(false);
      this.callbacks.onOpenStarMap?.();
    });
    this.root.querySelector('[data-btn-cockpit]')?.addEventListener('click', () => {
      this.setHudMenuOpen(false);
      this.callbacks.onToggleCockpitCamera?.();
    });
    this.root.querySelectorAll('[data-close-starmap]').forEach((el) => {
      el.addEventListener('click', () => this.setStarMapOpen(false));
    });
    this.root.querySelector('[data-starmap-clear]')?.addEventListener('click', () => {
      this.callbacks.onSelectMapWaypoint?.(null);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-starmap-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.starmapTab === 'galaxy' ? 'galaxy' : 'system';
        this.starMapController.setMode(mode);
        this.root.querySelectorAll<HTMLButtonElement>('[data-starmap-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });
    });
    this.bossFillEl = this.root.querySelector('[data-boss-fill]')!;
    this.bossHpTextEl = this.root.querySelector('[data-boss-hp-text]')!;
    this.photoBarEl = this.root.querySelector('[data-photo-bar]')!;
    this.photoFlashEl = this.root.querySelector('[data-photo-flash]')!;
    this.codexBodyEl = this.root.querySelector('[data-codex-body]')!;
    this.codexStatsEl = this.root.querySelector('[data-codex-stats]')!;
    this.resumeSaveBtnEl = this.root.querySelector('[data-resume-save]')!;
    this.fpsBadgeEl = this.root.querySelector('[data-fps-badge]')!;
    this.achievementToastEl = this.root.querySelector('[data-achievement-toast]')!;
    this.gameoverModalEl = this.root.querySelector('[data-modal-gameover]')!;
    this.gameoverCardEl = this.root.querySelector('[data-gameover-card]')!;
    this.gameoverKickerEl = this.root.querySelector('[data-gameover-kicker]')!;
    this.gameoverTitleEl = this.root.querySelector('[data-gameover-title]')!;
    this.gameoverEpilogueEl = this.root.querySelector('[data-gameover-epilogue]')!;
    this.gameoverStatsEl = this.root.querySelector('[data-gameover-stats]')!;
    this.gameoverPrimaryBtn = this.root.querySelector('[data-gameover-primary]')!;

    // Mode toggle listeners
    this.exploreModeBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onSelectMode('explore');
    });

    this.combatModeBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onSelectMode('combat');
    });

    const titleStartBtn = this.titleEl.querySelector<HTMLButtonElement>('[data-start="true"]')!;
    titleStartBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onStart();
    });

    this.xrBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onEnterXR?.();
    });

    this.aiBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setHudMenuOpen(false);
      this.setCommsOpen(!this.commsOpen);
    });

    this.hudMenuBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setHudMenuOpen(!this.hudMenuOpen);
    });
    document.addEventListener('pointerdown', this.onDocumentPointerDown);

    this.root.querySelector<HTMLButtonElement>('[data-comms-close]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setCommsOpen(false);
    });

    this.commsFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.commsLoading) return;
      const text = this.commsInputEl.value.trim();
      if (!text) return;
      this.commsInputEl.value = '';
      this.callbacks.onSendCommsMessage(text);
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-quick-prompt]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        (e.currentTarget as HTMLButtonElement).blur();
        if (this.commsLoading) return;
        const prompt = btn.dataset.quickPrompt?.trim();
        if (prompt) this.callbacks.onSendCommsMessage(prompt);
      });
    });

    this.touchToggleBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setTouchControlsVisible(!this.touchControlsVisible);
    });

    this.muteBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onToggleMute();
    });

    this.root.querySelector<HTMLButtonElement>('[data-btn-pause]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setHudMenuOpen(false);
      this.callbacks.onTogglePause();
    });

    this.root.querySelector<HTMLButtonElement>('[data-btn-restart]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.setHudMenuOpen(false);
      this.callbacks.onRestart();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="resume"]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onResume();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="restart"]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onRestart();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="title"]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onReturnToTitle();
    });

    this.gameoverPrimaryBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onRestart();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="gameover-title"]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onReturnToTitle();
    });
    this.root.querySelector('[data-tutorial-skip]')!.addEventListener('click', () => {
      this.callbacks.onSkipTutorial?.();
    });
    this.root.querySelector('[data-action="mission-card"]')!.addEventListener('click', () => {
      this.callbacks.onDownloadMissionCard?.();
    });

    this.resumeSaveBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.callbacks.onResumeSavedRun?.();
    });

    const openSettings = () => {
      this.setHudMenuOpen(false);
      this.setCodexOpen(false);
      this.setHangarOpen(false);
      this.setNetworkOpen(false);
      this.setSettingsOpen(true);
      this.callbacks.onOpenSettings?.();
    };
    const openCodex = () => {
      this.setHudMenuOpen(false);
      this.setSettingsOpen(false);
      this.setHangarOpen(false);
      this.setNetworkOpen(false);
      this.setCodexOpen(true);
      this.callbacks.onOpenCodex?.();
    };
    const openHangar = () => {
      this.setHudMenuOpen(false);
      this.setSettingsOpen(false);
      this.setCodexOpen(false);
      this.setNetworkOpen(false);
      this.setHangarOpen(true);
      this.callbacks.onOpenHangar?.();
    };
    const openNetwork = () => {
      this.setHudMenuOpen(false);
      this.setSettingsOpen(false);
      this.setCodexOpen(false);
      this.setHangarOpen(false);
      this.setNetworkOpen(true);
      this.callbacks.onOpenNetwork?.();
    };

    const bindBackdropClose = (backdrop: HTMLElement, onClose: () => void) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) onClose();
      });
    };
    bindBackdropClose(this.settingsModalEl, () => this.setSettingsOpen(false));
    bindBackdropClose(this.codexModalEl, () => this.setCodexOpen(false));
    bindBackdropClose(this.hangarModalEl, () => this.setHangarOpen(false));
    bindBackdropClose(this.networkModalEl, () => this.setNetworkOpen(false));

    this.root.querySelector('[data-title-network]')!.addEventListener('click', openNetwork);
    this.root.querySelector('[data-btn-network]')!.addEventListener('click', openNetwork);
    this.root.querySelector('[data-action="pause-network"]')!.addEventListener('click', openNetwork);
    this.root.querySelectorAll('[data-close-network]').forEach((btn) => {
      btn.addEventListener('click', () => this.setNetworkOpen(false));
    });
    this.networkModalEl.querySelectorAll<HTMLButtonElement>('[data-network-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.networkTab;
        this.networkModalEl.querySelectorAll('[data-network-tab]').forEach((b) => {
          b.classList.toggle('active', (b as HTMLElement).dataset.networkTab === tab);
        });
        this.networkLbPaneEl.classList.toggle('hidden', tab !== 'lb');
        this.networkBcnPaneEl.classList.toggle('hidden', tab !== 'beacons');
      });
    });
    this.root.querySelector('[data-submit-score]')!.addEventListener('click', () => {
      this.callbacks.onSubmitLeaderboard?.();
    });
    this.root.querySelector('[data-beacon-form]')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = this.beaconInputEl.value.trim();
      if (msg.length < 4) return;
      this.beaconInputEl.value = '';
      this.callbacks.onPostBeacon?.(msg);
    });

    this.root.querySelector('[data-title-hangar]')!.addEventListener('click', openHangar);
    this.root.querySelector('[data-btn-hangar]')!.addEventListener('click', openHangar);
    this.root.querySelector('[data-action="pause-hangar"]')!.addEventListener('click', openHangar);
    this.root.querySelectorAll('[data-close-hangar]').forEach((btn) => {
      btn.addEventListener('click', () => this.setHangarOpen(false));
    });

    const togglePhoto = () => {
      this.setHudMenuOpen(false);
      this.callbacks.onTogglePhotoMode?.();
    };
    this.root.querySelector('[data-btn-photo]')!.addEventListener('click', togglePhoto);
    this.root.querySelector('[data-action="pause-photo"]')!.addEventListener('click', togglePhoto);
    this.root.querySelector('[data-photo-exit]')!.addEventListener('click', togglePhoto);
    this.root.querySelector('[data-photo-capture]')!.addEventListener('click', () => {
      this.photoFlashEl.classList.add('active');
      window.setTimeout(() => this.photoFlashEl.classList.remove('active'), 160);
      this.callbacks.onCapturePhoto?.();
    });
    this.photoBarEl.querySelectorAll<HTMLButtonElement>('[data-photo-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.photoFilter as 'natural' | 'cinematic' | 'golden' | undefined;
        if (!filter) return;
        this.photoBarEl.querySelectorAll('[data-photo-filter]').forEach((b) => {
          b.classList.toggle('active', (b as HTMLElement).dataset.photoFilter === filter);
        });
        this.callbacks.onPhotoFilterChange?.(filter);
      });
    });
    this.photoBarEl.querySelectorAll<HTMLButtonElement>('[data-photo-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.photoZoom ?? 0);
        if (Number.isFinite(delta)) this.callbacks.onPhotoZoom?.(delta);
      });
    });

    this.root.querySelector('[data-title-settings]')!.addEventListener('click', openSettings);
    this.root.querySelector('[data-btn-settings]')!.addEventListener('click', openSettings);
    this.root.querySelector('[data-action="pause-settings"]')!.addEventListener('click', openSettings);

    this.root.querySelector('[data-title-codex]')!.addEventListener('click', openCodex);
    this.root.querySelector('[data-btn-codex]')!.addEventListener('click', openCodex);
    this.root.querySelector('[data-action="pause-codex"]')!.addEventListener('click', openCodex);

    const handleFullscreen = () => {
      this.setHudMenuOpen(false);
      this.callbacks.onToggleFullscreen?.();
    };
    this.root.querySelector('[data-title-fullscreen]')!.addEventListener('click', handleFullscreen);
    this.root.querySelector('[data-btn-fullscreen]')!.addEventListener('click', handleFullscreen);

    this.root.querySelectorAll('[data-close-settings]').forEach((btn) => {
      btn.addEventListener('click', () => this.setSettingsOpen(false));
    });
    this.root.querySelectorAll('[data-close-codex]').forEach((btn) => {
      btn.addEventListener('click', () => this.setCodexOpen(false));
    });
    this.root.querySelector('[data-action="settings-reset"]')!.addEventListener('click', () => {
      this.callbacks.onResetSettings?.();
    });

    this.settingsModalEl.querySelectorAll<HTMLButtonElement>('[data-quality-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const quality = btn.dataset.qualityBtn as GraphicsQuality | undefined;
        if (quality) this.callbacks.onSettingsChange?.({ quality });
      });
    });

    this.settingsModalEl.querySelectorAll<HTMLInputElement>('[data-setting]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.setting as keyof GameSettings | undefined;
        if (!key) return;
        const val = input.type === 'checkbox' ? input.checked : Number(input.value);
        this.callbacks.onSettingsChange?.({ [key]: val } as Partial<GameSettings>);
      });
    });

    this.settingsModalEl.querySelectorAll<HTMLInputElement>('[data-setting-text]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.settingText as 'captainName' | 'apiBaseUrl' | undefined;
        if (!key) return;
        this.callbacks.onSettingsChange?.({ [key]: input.value.trim() } as Partial<GameSettings>);
      });
    });

    this.codexModalEl.querySelectorAll<HTMLButtonElement>('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.codexTab as 'planets' | 'wonders' | 'achievements' | undefined;
        if (!tab) return;
        this.codexTab = tab;
        this.codexModalEl.querySelectorAll('[data-codex-tab]').forEach((b) => {
          b.classList.toggle('active', (b as HTMLElement).dataset.codexTab === tab);
        });
        if (this.lastProfile) this.renderCodex(this.lastProfile);
      });
    });

    this.bindTouchJoystick();
    this.bindHoldTouchButton(this.touchFireBtnEl, 'fire');
    this.bindHoldTouchButton(this.touchBoostBtnEl, 'boost');
    this.bindHoldTouchButton(this.touchUpBtnEl, 'up');
    this.bindHoldTouchButton(this.touchDownBtnEl, 'down');
    this.bindQuickTurnTouchButton(this.touchTurnBtnEl);
  }

  private initTouchVisibility(): void {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get('touch');
    if (forced === '1') {
      this.setTouchControlsVisible(true);
      return;
    }
    if (forced === '0') {
      this.setTouchControlsVisible(false);
      return;
    }
    const isTouchDevice =
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      window.innerWidth <= 900;
    this.setTouchControlsVisible(isTouchDevice);
  }

  setTouchControlsVisible(visible: boolean): void {
    this.touchControlsVisible = visible;
    this.playingHudEl.classList.toggle('touch-active', visible);
    this.touchControlsEl.setAttribute('aria-hidden', String(!visible));
    this.touchToggleBtnEl.classList.toggle('active', visible);
    this.touchToggleBtnEl.setAttribute('aria-pressed', String(visible));
    document.body.dataset.touchControls = visible ? 'on' : 'off';
    this.scannerKeyHintEl.textContent = visible ? 'TARA' : 'SPACE / TIK';
    this.boostKeyHintEl.textContent = visible ? 'İTKİ' : 'SHIFT';
    if (!visible) {
      this.resetTouchControlsVisuals();
    }
    this.updateTitleControlsHint();
  }

  isTouchControlsVisible(): boolean {
    return this.touchControlsVisible;
  }

  resetTouchControlsVisuals(): void {
    this.activeJoyPointerId = null;
    this.joyBaseEl.classList.remove('active');
    this.joyKnobEl.style.transform = 'translate3d(0px, 0px, 0px)';
    this.callbacks.onTouchJoystick(0, 0);

    for (const [action, ptrs] of this.heldButtonPointers.entries()) {
      ptrs.clear();
      this.callbacks.onTouchAction(action, false);
    }
    this.touchFireBtnEl.classList.remove('pressed');
    this.touchBoostBtnEl.classList.remove('pressed');
    this.touchUpBtnEl.classList.remove('pressed');
    this.touchDownBtnEl.classList.remove('pressed');
    this.touchTurnBtnEl.classList.remove('pressed');
  }

  private bindTouchJoystick(): void {
    const updateFromPointer = (clientX: number, clientY: number) => {
      const rect = this.joyBaseEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxRadius = Math.max(24, rect.width * 0.36);
      const vec = normalizeJoystickVector(clientX - cx, clientY - cy, maxRadius, 0.12);
      this.joyKnobEl.style.transform = `translate3d(${vec.knobX.toFixed(1)}px, ${vec.knobY.toFixed(1)}px, 0px)`;
      this.callbacks.onTouchJoystick(vec.x, vec.y);
    };

    const releaseJoystick = (pointerId: number) => {
      if (this.activeJoyPointerId !== pointerId) return;
      this.activeJoyPointerId = null;
      this.joyBaseEl.classList.remove('active');
      this.joyKnobEl.style.transform = 'translate3d(0px, 0px, 0px)';
      this.callbacks.onTouchJoystick(0, 0);
    };

    this.joyBaseEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.activeJoyPointerId !== null) return;
      this.activeJoyPointerId = e.pointerId;
      this.joyBaseEl.classList.add('active');
      try {
        this.joyBaseEl.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events may not support capture
      }
      updateFromPointer(e.clientX, e.clientY);
    });

    this.joyBaseEl.addEventListener('pointermove', (e) => {
      if (this.activeJoyPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateFromPointer(e.clientX, e.clientY);
    });

    this.joyBaseEl.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      releaseJoystick(e.pointerId);
    });

    this.joyBaseEl.addEventListener('pointercancel', (e) => {
      e.stopPropagation();
      releaseJoystick(e.pointerId);
    });

    this.joyBaseEl.addEventListener('lostpointercapture', (e) => {
      releaseJoystick(e.pointerId);
    });
  }

  private bindHoldTouchButton(button: HTMLButtonElement, action: TouchActionName): void {
    const activePtrs = new Set<number>();
    this.heldButtonPointers.set(action, activePtrs);

    const release = (pointerId: number) => {
      if (!activePtrs.delete(pointerId)) return;
      if (activePtrs.size === 0) {
        button.classList.remove('pressed');
        this.callbacks.onTouchAction(action, false);
      }
    };

    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePtrs.add(e.pointerId);
      button.classList.add('pressed');
      try {
        button.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events may not support capture
      }
      this.callbacks.onTouchAction(action, true);
    });

    button.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      release(e.pointerId);
    });

    button.addEventListener('pointercancel', (e) => {
      e.stopPropagation();
      release(e.pointerId);
    });

    button.addEventListener('lostpointercapture', (e) => {
      release(e.pointerId);
    });
  }

  private bindQuickTurnTouchButton(button: HTMLButtonElement): void {
    const clearVisual = () => button.classList.remove('pressed');
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      button.classList.add('pressed');
      this.callbacks.onTouchQuickTurn();
    });
    button.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      clearVisual();
    });
    button.addEventListener('pointercancel', clearVisual);
    button.addEventListener('pointerleave', clearVisual);
  }

  private updateTitleControlsHint(): void {
    const isExplore = this.lastMode !== 'combat';
    if (this.touchControlsVisible) {
      this.titleControlsHintEl.textContent = isExplore
        ? 'Dokunmatik Joystick Uçuş · TARA Kozmik Tarayıcı · İTKİ Hiper-İtki · ▲▼ Yükseklik'
        : 'Dokunmatik Joystick Uçuş · ATEŞ Plazma · İTKİ Hiper-İtki · 180° Hızlı Dönüş';
    } else {
      this.titleControlsHintEl.textContent = isExplore
        ? 'WASD / Oklar Uçuş · Space Kozmik Tarama · Shift Hiper-İtki · G ASTRAEA-IX Gemini Kaptan'
        : 'WASD Uçuş · Space Plazma · Z Füze · T EMP · X Takla · Shift İtki';
    }
  }

  isCommsOpen(): boolean {
    return this.commsOpen;
  }

  hasPendingChoiceModal(): boolean {
    return this.activeChoicePrompt !== null;
  }

  setCommsOpen(open: boolean): void {
    this.commsOpen = open;
    if (open) {
      this.setHudMenuOpen(false);
    }
    this.playingHudEl.classList.toggle('comms-open', open);
    this.commsDrawerEl.classList.toggle('open', open);
    this.commsDrawerEl.setAttribute('aria-hidden', String(!open));
    this.aiBtnEl.classList.toggle('active', open);
    this.aiBtnEl.setAttribute('aria-pressed', String(open));
    document.body.dataset.commsOpen = open ? 'true' : 'false';
    if (!open && document.activeElement === this.commsInputEl) {
      this.commsInputEl.blur();
    }
    this.callbacks.onToggleComms?.(open);
  }

  setCommsStatus(statusLabel: string, online: boolean): void {
    this.commsStatusTextEl.textContent = statusLabel;
    this.commsDrawerEl.classList.toggle('ai-offline', !online);
  }

  setCommsLoading(loading: boolean): void {
    this.commsLoading = loading;
    this.commsTypingEl.classList.toggle('hidden', !loading);
    this.commsSendBtnEl.disabled = loading;
    this.commsInputEl.disabled = loading;
    if (loading) {
      this.commsLogEl.scrollTop = this.commsLogEl.scrollHeight;
    }
  }

  clearCommsLog(): void {
    this.commsLogEl.replaceChildren();
  }

  appendCommsEntry(entry: {
    kind: 'narration' | 'assistant' | 'user' | 'error';
    title?: string;
    text: string;
    scienceNote?: string;
    actionTag?: string;
  }): void {
    const item = document.createElement('div');
    item.className = `ai-msg ai-msg-${entry.kind}`;

    if (entry.title) {
      const head = document.createElement('div');
      head.className = 'ai-msg-title';
      head.textContent = entry.title;
      item.appendChild(head);
    }

    const body = document.createElement('p');
    body.className = 'ai-msg-body';
    body.textContent = entry.text;
    item.appendChild(body);

    if (entry.actionTag) {
      const tag = document.createElement('div');
      tag.className = 'ai-msg-action';
      tag.textContent = entry.actionTag;
      item.appendChild(tag);
    }

    if (entry.scienceNote) {
      const note = document.createElement('p');
      note.className = 'ai-msg-science';
      note.textContent = entry.scienceNote;
      item.appendChild(note);
    }

    this.commsLogEl.appendChild(item);
    // Keep log bounded to 28 entries for smooth scrolling
    while (this.commsLogEl.children.length > 28) {
      this.commsLogEl.firstElementChild?.remove();
    }
    this.commsLogEl.scrollTop = this.commsLogEl.scrollHeight;
  }

  syncOdyssey(odyssey: OdysseyState, mode: GameMode): void {
    this.lastOdysseyState = odyssey;
    const def = getOdysseyChapterDef(odyssey.chapter);
    const branchDef = getOdysseyBranchDef(odyssey.branch);
    const objective = getOdysseyObjectiveText(odyssey, mode);
    const ratio = getOdysseyProgressRatio(odyssey, mode);

    document.body.dataset.chapter = String(odyssey.chapter);
    document.body.dataset.odysseyDone = odyssey.odysseyCompleted ? 'true' : 'false';
    document.body.dataset.odysseyBranch = odyssey.branch;
    document.body.dataset.aiSignals = String(odyssey.decodedAiSignals);
    document.body.dataset.planetsVisited = String(odyssey.visitedPlanetTotal);

    this.odysseyChapterBadgeEl.textContent = odyssey.odysseyCompleted
      ? 'ODİSE TAMAMLANDI'
      : `BÖLÜM ${def.roman}/V`;
    this.odysseyChapterTitleEl.textContent = def.title;
    this.odysseyBranchEl.textContent =
      odyssey.decodedAiSignals > 0
        ? `${branchDef.badge} · ${odyssey.visitedPlanetTotal} YÖRÜNGE · ${odyssey.decodedAiSignals} AI`
        : `${branchDef.badge} · ${odyssey.visitedPlanetTotal} YÖRÜNGE`;
    this.odysseyBranchEl.style.color = branchDef.colorCss;
    this.odysseyObjectiveEl.textContent = objective;
    this.odysseyProgressFillEl.style.transform = `scaleX(${ratio.toFixed(3)})`;
    this.commsChapterSummaryEl.textContent = odyssey.odysseyCompleted
      ? `${branchDef.finaleTitle} · ${odyssey.visitedPlanetTotal} YÖRÜNGE`
      : `BÖLÜM ${def.roman}/V · ${branchDef.badge} (${odyssey.visitedPlanetTotal} yörünge)`;
  }

  updateAiWaypointHud(
    label: string | null,
    kind: 'planet' | 'portal' | 'signal' | null,
    distanceMeters?: number,
  ): void {
    if (!label || !kind) {
      this.aiWaypointEl.classList.add('hidden');
      document.body.dataset.aiWaypoint = '';
      return;
    }
    const prefix = kind === 'signal' ? '✦ SİNYAL:' : '◈ ROTA:';
    this.aiWaypointEl.classList.remove('hidden');
    this.aiWaypointEl.classList.toggle('is-signal', kind === 'signal');
    this.aiWaypointLabelEl.textContent = `${prefix} ${label}`;
    this.aiWaypointDistEl.textContent =
      distanceMeters !== undefined && Number.isFinite(distanceMeters)
        ? `${Math.max(0, Math.round(distanceMeters))} m`
        : 'KİLİTLİ';
    document.body.dataset.aiWaypoint = label;
  }

  updateOrbitApproach(
    info: {
      planetName: string;
      remainingMeters: number;
      inScanRange: boolean;
      progress: number;
    } | null,
  ): void {
    if (!info) {
      if (this.lastOrbitGuideKey !== '') {
        this.lastOrbitGuideKey = '';
        this.orbitGuideEl.classList.add('hidden');
        document.body.dataset.orbitTarget = '';
      }
      return;
    }

    const meters = Math.max(0, Math.round(info.remainingMeters));
    const pct = Math.round(Math.max(0, Math.min(1, info.progress)) * 100);
    const key = `${info.planetName}|${meters}|${info.inScanRange ? 1 : 0}|${pct}`;
    if (key === this.lastOrbitGuideKey) return;
    this.lastOrbitGuideKey = key;

    this.orbitGuideEl.classList.remove('hidden');
    this.orbitGuideEl.classList.toggle('scan-ready', info.inScanRange);
    this.orbitGuideLabelEl.textContent = `◎ ${info.planetName} YÖRÜNGESİ`;
    this.orbitGuideDistEl.textContent = info.inScanRange
      ? `${meters} m · TARA`
      : `${meters} m KALDI`;
    this.orbitGuideFillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    document.body.dataset.orbitTarget = `${info.planetName}:${meters}`;
  }

  showOdysseyChoiceModal(choice: OdysseyChoicePrompt): void {
    this.activeChoicePrompt = choice;
    this.choiceKickerEl.textContent = choice.kicker;
    this.choiceTitleEl.textContent = choice.title;
    this.choicePromptEl.textContent = choice.prompt;

    this.choiceOptionsEl.replaceChildren();
    for (const opt of choice.options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-option-card';
      btn.dataset.choiceId = opt.id;

      const topRow = document.createElement('div');
      topRow.className = 'choice-option-top';

      const keyTag = document.createElement('span');
      keyTag.className = 'choice-key-tag';
      keyTag.textContent = `[${opt.keyHint}]`;

      const title = document.createElement('span');
      title.className = 'choice-option-title';
      title.textContent = opt.title;

      topRow.append(keyTag, title);

      const tagline = document.createElement('p');
      tagline.className = 'choice-option-tagline';
      tagline.textContent = opt.tagline;

      const effect = document.createElement('span');
      effect.className = 'choice-option-effect';
      effect.textContent = opt.effectLabel;

      btn.append(topRow, tagline, effect);
      btn.addEventListener('click', () => {
        btn.blur();
        this.callbacks.onSelectOdysseyChoice(opt.id);
      });
      this.choiceOptionsEl.appendChild(btn);
    }

    this.choiceModalEl.classList.remove('hidden');
  }

  hideOdysseyChoiceModal(): void {
    this.activeChoicePrompt = null;
    this.choiceModalEl.classList.add('hidden');
  }

  setXRSupported(supported: boolean): void {
    this.xrBtnEl.style.display = supported ? 'inline-block' : 'none';
  }

  setMuted(muted: boolean): void {
    this.muteBtnEl.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    this.muteBtnEl.setAttribute('aria-pressed', String(muted));
  }

  setReticleState(screenX: number, screenY: number, locked: boolean): void {
    this.reticleEl.style.left = `${screenX.toFixed(1)}px`;
    this.reticleEl.style.top = `${screenY.toFixed(1)}px`;
    this.reticleEl.classList.toggle('locked', locked);
  }

  flashReticle(isHit: boolean): void {
    this.reticleEl.classList.add('recoil');
    if (isHit) this.reticleEl.classList.add('hit');
    if (this.reticleTimer !== null) window.clearTimeout(this.reticleTimer);
    this.reticleTimer = window.setTimeout(() => {
      this.reticleEl.classList.remove('recoil', 'hit');
    }, 105);
  }

  showBanner(message: string, durationMs = 2600): void {
    this.bannerEl.textContent = message;
    this.bannerEl.classList.add('visible');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('visible');
    }, durationMs);
  }

  showDiscoveryLog(
    title: string,
    lore: string,
    durationMs = 5000,
    kicker = 'KOZMİK KEŞİF KAYDI',
    scienceNote = '',
  ): void {
    this.discoveryKickerEl.textContent = kicker;
    this.discoveryTitleEl.textContent = title;
    this.discoveryLoreEl.textContent = lore;
    this.discoveryNoteEl.textContent = scienceNote;
    this.discoveryNoteEl.style.display = scienceNote ? 'block' : 'none';
    this.discoveryToastEl.classList.toggle('is-gemini', kicker.includes('ASTRAEA-IX'));
    this.discoveryToastEl.classList.add('visible');
    if (this.discoveryTimer !== null) window.clearTimeout(this.discoveryTimer);
    this.discoveryTimer = window.setTimeout(() => {
      this.discoveryToastEl.classList.remove('visible');
    }, durationMs);
  }

  showGeminiTransmission(
    title: string,
    transmission: string,
    scienceNote = '',
    durationMs = 6800,
  ): void {
    this.appendCommsEntry({
      kind: 'narration',
      title,
      text: transmission,
      scienceNote: scienceNote || undefined,
    });
    this.showDiscoveryLog(title, transmission, durationMs, 'ASTRAEA-IX · GEMİNİ YAYINI', scienceNote);
  }

  triggerWarpFlash(colorCss: string): void {
    this.warpFlashEl.style.background = `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.95) 0%, ${colorCss} 42%, rgba(6,9,20,0.92) 100%)`;
    this.warpFlashEl.classList.add('active');
    if (this.warpTimer !== null) window.clearTimeout(this.warpTimer);
    this.warpTimer = window.setTimeout(() => {
      this.warpFlashEl.classList.remove('active');
    }, 360);
  }

  syncState(state: GameRunState): void {
    const realmCfg = getRealmConfig(state.realm);
    const isExplore = state.mode === 'explore';

    if (document.body.dataset.state !== state.phase) {
      document.body.dataset.state = state.phase;
    }
    document.body.dataset.mode = state.mode;
    document.body.dataset.realm = state.realm;
    document.body.dataset.sector = String(realmCfg.index);
    document.body.dataset.score = String(Math.round(state.score));
    document.body.dataset.hp = String(state.hp);
    document.body.dataset.relics = String(state.totalRelicsCollected);
    document.body.dataset.wonders = String(state.totalWondersDiscovered);
    document.body.dataset.outcome = state.outcome;

    // Mode visual adaptation (Title tabs + HUD left/center blocks)
    if (this.lastMode !== state.mode) {
      this.lastMode = state.mode;
      this.exploreModeBtn.classList.toggle('active', isExplore);
      this.exploreModeBtn.setAttribute('aria-pressed', String(isExplore));
      this.combatModeBtn.classList.toggle('active', !isExplore);
      this.combatModeBtn.setAttribute('aria-pressed', String(!isExplore));

      this.updateTitleControlsHint();

      this.combatHullBlockEl.style.display = isExplore ? 'none' : 'block';
      this.exploreScannerBlockEl.style.display = isExplore ? 'block' : 'none';
      this.reticleEl.style.display = isExplore ? 'none' : 'block';

      this.touchFireBtnEl.classList.toggle('mode-explore', isExplore);
      this.touchFireBtnEl.classList.toggle('mode-combat', !isExplore);
      this.touchFireLabelEl.textContent = isExplore ? 'TARA' : 'ATEŞ';
      this.touchFireBtnEl.setAttribute(
        'aria-label',
        isExplore ? 'Kozmik Tarama' : 'Plazma Ateşi',
      );

      if (isExplore) {
        this.thirdMetricKickerEl.textContent = 'KOZMİK KEŞİF';
        this.thirdMetricValEl.classList.add('emerald');
        this.thirdMetricValEl.textContent = `${state.totalWondersDiscovered}/${state.totalWondersGoal}`;
      } else {
        this.thirdMetricKickerEl.textContent = state.combo > 1 ? `SKOR ×${state.combo}` : 'SKOR';
        this.thirdMetricValEl.classList.remove('emerald');
        this.thirdMetricValEl.textContent = String(Math.round(state.score));
      }
      this.lastScore = -1;
      this.lastWonders = -1;
      this.lastCombo = -1;
    }

    // Phase screen visibility transitions
    if (this.lastPhase !== state.phase) {
      this.lastPhase = state.phase;
      if (state.phase !== 'playing') {
        this.resetTouchControlsVisuals();
      }
      this.titleEl.classList.toggle('hidden', state.phase !== 'title');
      this.playingHudEl.classList.toggle(
        'hidden',
        state.phase !== 'playing' && state.phase !== 'paused',
      );
      this.pauseModalEl.classList.toggle('hidden', state.phase !== 'paused');
      this.gameoverModalEl.classList.toggle('hidden', state.phase !== 'gameover');

      if (state.phase === 'gameover' && state.snapshot) {
        this.renderGameOverSnapshot(state);
      }
    }

    const boostFrac = Math.max(0, Math.min(1, state.boost / 100));
    this.boostFillEl.style.transform = `scaleX(${boostFrac.toFixed(3)})`;
    this.boostFillEl.classList.toggle('overheated', !isExplore && state.boostOverheated);

    this.vignetteEl.classList.toggle(
      'active',
      !isExplore && state.phase === 'playing' && state.hp > 0 && state.hp <= 2,
    );

    if (!isExplore && this.lastHp !== state.hp) {
      this.lastHp = state.hp;
      const critical = state.hp <= 2;
      let html = '';
      for (let i = 0; i < MAX_HULL_HP; i++) {
        if (i < state.hp) {
          html += critical ? HULL_SVG_CRITICAL : HULL_SVG_FULL;
        } else {
          html += HULL_SVG_EMPTY;
        }
      }
      this.hullSocketsEl.innerHTML = html;
      const hpText = this.root.querySelector('[data-hp-text]');
      if (hpText) hpText.textContent = `${state.hp}/${state.maxHp}`;
    }

    if (this.lastRealm !== state.realm) {
      this.lastRealm = state.realm;
      this.sectorValueEl.textContent = `${realmCfg.index}/${TOTAL_REALMS}`;
      this.sectorNameEl.textContent = realmCfg.name;
    }

    if (
      this.lastRelics !== state.totalRelicsCollected ||
      this.lastAscentUnlocked !== state.ascentUnlocked
    ) {
      this.lastRelics = state.totalRelicsCollected;
      this.lastAscentUnlocked = state.ascentUnlocked;
      this.relicValueEl.textContent = state.ascentUnlocked
        ? 'ÇEKİRDEK AÇIK'
        : `${state.totalRelicsCollected}/${state.totalRelicsGoal}`;
      this.relicValueEl.classList.toggle('emerald', state.ascentUnlocked);
      this.relicValueEl.classList.toggle('gold', !state.ascentUnlocked);
    }

    if (isExplore) {
      if (this.lastWonders !== state.totalWondersDiscovered) {
        this.lastWonders = state.totalWondersDiscovered;
        this.thirdMetricValEl.textContent = `${state.totalWondersDiscovered}/${state.totalWondersGoal}`;
      }
    } else {
      const intScore = Math.round(state.score);
      if (this.lastScore !== intScore) {
        this.lastScore = intScore;
        this.thirdMetricValEl.textContent = String(intScore);
      }
      if (this.lastCombo !== state.combo) {
        this.lastCombo = state.combo;
        this.thirdMetricKickerEl.textContent = state.combo > 1 ? `SKOR ×${state.combo}` : 'SKOR';
      }
    }
  }

  private renderGameOverSnapshot(state: GameRunState): void {
    const snap = state.snapshot;
    if (!snap) return;
    const isVictory = snap.outcome === 'victory';

    const branchDef = getOdysseyBranchDef(this.lastOdysseyState?.branch ?? 'undecided');
    this.gameoverCardEl.classList.toggle('victory', isVictory);
    this.gameoverCardEl.classList.toggle('defeat', !isVictory);
    this.gameoverKickerEl.textContent = isVictory
      ? branchDef.finaleTitle
      : `${snap.realmsVisited}/${TOTAL_REALMS} DİYAR KEŞFEDİLDİ · GÖVDE KAYBI`;
    this.gameoverTitleEl.textContent = isVictory ? 'ZAFER' : 'GÖREV BAŞARISIZ';
    if (isVictory) {
      this.gameoverEpilogueEl.textContent = branchDef.finaleEpilogue;
      this.gameoverEpilogueEl.classList.remove('hidden');
    } else {
      this.gameoverEpilogueEl.textContent = '';
      this.gameoverEpilogueEl.classList.add('hidden');
    }
    this.gameoverPrimaryBtn.textContent = isVictory ? 'TEKRAR OYNA' : 'TEKRAR DENE';

    if (snap.mode === 'explore') {
      this.gameoverStatsEl.innerHTML = `
        <div class="stat-tile">
          <span class="stat-label">KEŞİF</span>
          <span class="stat-value">${snap.totalWondersDiscovered}/${snap.totalWondersGoal}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">KALINTI</span>
          <span class="stat-value">${snap.totalRelicsCollected}/${snap.totalRelicsGoal}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">SÜRE</span>
          <span class="stat-value">${formatTimeMMSS(snap.elapsedSeconds)}</span>
        </div>
      `;
    } else if (isVictory) {
      this.gameoverStatsEl.innerHTML = `
        <div class="stat-tile">
          <span class="stat-label">SKOR</span>
          <span class="stat-value">${snap.score}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">SÜRE</span>
          <span class="stat-value">${formatTimeMMSS(snap.elapsedSeconds)}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">KALINTI</span>
          <span class="stat-value">${snap.totalRelicsCollected}/${snap.totalRelicsGoal}</span>
        </div>
      `;
    } else {
      this.gameoverStatsEl.innerHTML = `
        <div class="stat-tile">
          <span class="stat-label">SKOR</span>
          <span class="stat-value">${snap.score}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">DİYAR</span>
          <span class="stat-value">${snap.realmsVisited}/${TOTAL_REALMS}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">KALINTI</span>
          <span class="stat-value">${snap.totalRelicsCollected}/${snap.totalRelicsGoal}</span>
        </div>
      `;
    }
  }

  drawRadar(blips: readonly RadarBlip[], yawRad: number): void {
    const ctx = this.radarCtx;
    const size = 112;
    const cx = size / 2;
    const cy = size / 2 + 4;
    const radius = 48;
    const tiltY = 0.56;
    const range = 1350;

    ctx.clearRect(0, 0, size, size);

    // 3D perspective tilted holographic radar disc (Elite Dangerous style)
    ctx.strokeStyle = 'rgba(56, 217, 245, 0.24)';
    ctx.lineWidth = 1;
    for (const frac of [0.34, 0.67, 0.98]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius * frac, radius * frac * tiltY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Forward sensor FOV cone
    ctx.fillStyle = 'rgba(56, 217, 245, 0.08)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - radius * 0.52, cy - radius * 0.85 * tiltY);
    ctx.lineTo(cx + radius * 0.52, cy - radius * 0.85 * tiltY);
    ctx.closePath();
    ctx.fill();

    // Crosshair axes on tilted plane
    ctx.strokeStyle = 'rgba(56, 217, 245, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius * tiltY);
    ctx.lineTo(cx, cy + radius * tiltY);
    ctx.stroke();

    const cos = Math.cos(yawRad);
    const sin = Math.sin(yawRad);

    for (const blip of blips) {
      const localX = blip.dx * cos - blip.dz * sin;
      const localZ = blip.dx * sin + blip.dz * cos;

      let rx = (localX / range) * radius;
      let rz = (localZ / range) * radius;
      const dist = Math.hypot(rx, rz);
      const clampR = blip.kind === 'planet' ? radius - 6.5 : radius - 5;
      if (dist > clampR) {
        const s = clampR / dist;
        rx *= s;
        rz *= s;
      }

      const baseX = cx + rx;
      const baseY = cy + rz * tiltY;
      const elevOffset = Math.max(-18, Math.min(18, ((blip.dy ?? 0) / 360) * 16));
      const px = baseX;
      const py = baseY - elevOffset;

      // Vertical elevation stalk connecting blip to the 3D radar plane
      if (Math.abs(elevOffset) > 1.5 && blip.kind !== 'planet') {
        ctx.strokeStyle =
          blip.kind === 'enemy' || blip.kind === 'boss'
            ? 'rgba(255, 92, 118, 0.55)'
            : 'rgba(110, 224, 255, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      if (blip.kind === 'planet') {
        const pr = Math.max(
          3.4,
          Math.min(8.5, ((blip.radius ?? 160) / range) * radius * 1.05),
        );
        ctx.save();
        ctx.globalAlpha = 0.26;
        ctx.fillStyle = blip.color ?? '#5cc8ff';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = blip.color ?? '#5cc8ff';
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.restore();
      } else if (blip.kind === 'gate') {
        ctx.strokeStyle = blip.color ?? '#2ce6a8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'wonder') {
        // 4-point star for Cosmic Wonders
        ctx.fillStyle = blip.color ?? '#38d9f5';
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + 1.8, py - 1.8);
        ctx.lineTo(px + 5, py);
        ctx.lineTo(px + 1.8, py + 1.8);
        ctx.lineTo(px, py + 5);
        ctx.lineTo(px - 1.8, py + 1.8);
        ctx.lineTo(px - 5, py);
        ctx.lineTo(px - 1.8, py - 1.8);
        ctx.closePath();
        ctx.fill();
      } else if (blip.kind === 'relic') {
        ctx.fillStyle = '#ffcf56';
        ctx.beginPath();
        ctx.moveTo(px, py - 4);
        ctx.lineTo(px + 3.5, py);
        ctx.lineTo(px, py + 4);
        ctx.lineTo(px - 3.5, py);
        ctx.closePath();
        ctx.fill();
      } else if (blip.kind === 'ai_signal') {
        ctx.strokeStyle = blip.color ?? '#38f2d4';
        ctx.fillStyle = '#aef6ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'waypoint') {
        ctx.strokeStyle = blip.color ?? '#f5a623';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py - 6.5);
        ctx.lineTo(px + 6.5, py);
        ctx.lineTo(px, py + 6.5);
        ctx.lineTo(px - 6.5, py);
        ctx.closePath();
        ctx.stroke();
      } else if (blip.kind === 'boss') {
        ctx.strokeStyle = blip.color ?? '#ff4d6d';
        ctx.fillStyle = blip.color ?? '#ff4d6d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py - 7);
        ctx.lineTo(px + 7, py);
        ctx.lineTo(px, py + 7);
        ctx.lineTo(px - 7, py);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player forward triangle in center
    ctx.fillStyle = '#eef4fc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  setSavedRunAvailable(saved: SavedRunPayload | null): void {
    if (!saved) {
      this.resumeSaveBtnEl.classList.add('hidden');
      return;
    }
    const realmName = getRealmConfig(saved.state.realm).name;
    const chRoman = getOdysseyChapterDef(saved.odyssey.chapter).roman;
    this.resumeSaveBtnEl.textContent = `DEVAM ET · BÖLÜM ${chRoman} · ${realmName}`;
    this.resumeSaveBtnEl.classList.remove('hidden');
  }

  syncSettings(settings: GameSettings): void {
    this.settingsModalEl.querySelectorAll<HTMLButtonElement>('[data-quality-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.qualityBtn === settings.quality);
    });
    const setCheck = (name: string, val: boolean) => {
      const el = this.settingsModalEl.querySelector<HTMLInputElement>(`[data-setting="${name}"]`);
      if (el) el.checked = val;
    };
    const setRange = (name: string, val: number) => {
      const el = this.settingsModalEl.querySelector<HTMLInputElement>(`[data-setting="${name}"]`);
      if (el) el.value = String(val);
    };
    setCheck('bloomEnabled', settings.bloomEnabled);
    setCheck('showFps', settings.showFps);
    setCheck('invertPitch', settings.invertPitch);
    setCheck('voiceEnabled', settings.voiceEnabled);
    setRange('masterVolume', settings.masterVolume);
    setRange('musicVolume', settings.musicVolume);
    setRange('sfxVolume', settings.sfxVolume);
    setRange('sensitivity', settings.sensitivity);
    setRange('fov', settings.fov);
    const capEl = this.settingsModalEl.querySelector<HTMLInputElement>('[data-setting-text="captainName"]');
    if (capEl && document.activeElement !== capEl) capEl.value = settings.captainName;
    const apiEl = this.settingsModalEl.querySelector<HTMLInputElement>('[data-setting-text="apiBaseUrl"]');
    if (apiEl && document.activeElement !== apiEl) apiEl.value = settings.apiBaseUrl;

    const setText = (sel: string, txt: string) => {
      const el = this.settingsModalEl.querySelector(sel);
      if (el) el.textContent = txt;
    };
    setText('[data-val-master]', `${Math.round(settings.masterVolume * 100)}%`);
    setText('[data-val-music]', `${Math.round(settings.musicVolume * 100)}%`);
    setText('[data-val-sfx]', `${Math.round(settings.sfxVolume * 100)}%`);
    setText('[data-val-sens]', `${settings.sensitivity.toFixed(2)}×`);
    setText('[data-val-fov]', `${settings.fov}°`);

    this.fpsBadgeEl.classList.toggle('hidden', !settings.showFps);
  }

  setFps(fps: number): void {
    this.fpsBadgeEl.textContent = `${Math.max(0, Math.round(fps))} FPS`;
  }

  setHudMenuOpen(open: boolean): void {
    this.hudMenuOpen = open;
    this.hudMenuPopoverEl.classList.toggle('hidden', !open);
    this.hudMenuBtnEl.classList.toggle('active', open);
    this.hudMenuBtnEl.setAttribute('aria-expanded', String(open));
  }

  isHudMenuOpen(): boolean {
    return this.hudMenuOpen;
  }

  setSettingsOpen(open: boolean): void {
    this.settingsOpen = open;
    this.settingsModalEl.classList.toggle('hidden', !open);
  }

  setCodexOpen(open: boolean): void {
    this.codexOpen = open;
    this.codexModalEl.classList.toggle('hidden', !open);
  }

  setHangarOpen(open: boolean): void {
    this.hangarOpen = open;
    this.hangarModalEl.classList.toggle('hidden', !open);
  }

  setNetworkOpen(open: boolean): void {
    this.networkOpen = open;
    this.networkModalEl.classList.toggle('hidden', !open);
  }

  isStarMapOpen(): boolean {
    return this.starMapOpen;
  }

  setStarMapOpen(open: boolean): void {
    this.starMapOpen = open;
    this.starMapModalEl.classList.toggle('hidden', !open);
    if (open) {
      this.setHudMenuOpen(false);
    }
  }

  updateStarMap(snapshot: StarMapSnapshot): void {
    this.starMapController.updateSnapshot(snapshot);
  }

  syncCockpitCameraLabel(cockpitActive: boolean): void {
    const el = this.root.querySelector('[data-cockpit-label]');
    if (el) {
      el.textContent = cockpitActive ? 'Kamera: Kokpit İçi' : 'Kamera: Dış Kamera';
    }
  }

  syncNavMarker(
    marker: {
      x: number;
      y: number;
      label: string;
      distMeters: number;
      offscreen: boolean;
      angleDeg: number;
    } | null,
  ): void {
    if (!marker) {
      this.navMarkerEl.classList.add('hidden');
      return;
    }
    this.navMarkerEl.classList.remove('hidden');
    this.navMarkerEl.classList.toggle('offscreen', marker.offscreen);
    this.navMarkerEl.style.transform = `translate3d(${marker.x.toFixed(1)}px, ${marker.y.toFixed(1)}px, 0)`;
    this.navMarkerArrowEl.style.transform = `rotate(${marker.angleDeg.toFixed(1)}deg)`;
    this.navMarkerLabelEl.textContent = marker.label;
    this.navMarkerDistEl.textContent = formatAstronomicalDistance(marker.distMeters);
  }

  closeActiveOverlay(): boolean {
    if (this.hudMenuOpen) {
      this.setHudMenuOpen(false);
      return true;
    }
    if (this.starMapOpen) {
      this.setStarMapOpen(false);
      return true;
    }
    if (this.settingsOpen || this.codexOpen || this.hangarOpen || this.networkOpen) {
      this.setSettingsOpen(false);
      this.setCodexOpen(false);
      this.setHangarOpen(false);
      this.setNetworkOpen(false);
      return true;
    }
    if (this.commsOpen) {
      this.setCommsOpen(false);
      return true;
    }
    return false;
  }

  renderNetwork(
    source: 'server' | 'local',
    entries: readonly LocalLeaderboardItem[],
    beacons: readonly LocalBeaconItem[],
    activeRealmName: string,
  ): void {
    this.networkSourceEl.textContent =
      source === 'server'
        ? '● CANLI SUNUCU BAĞLI'
        : '○ YEREL KAYIT MODU (CANLI SUNUCU İÇİN AYARLAR → API)';

    if (entries.length === 0) {
      this.networkListEl.innerHTML = `<p class="network-empty">Henüz skor kaydı yok. İlk kaydı gönder!</p>`;
    } else {
      this.networkListEl.innerHTML = entries
        .map(
          (e, i) => `
          <div class="network-row">
            <span class="net-rank">#${i + 1}</span>
            <strong class="net-name">${escapeHtml(e.captain)}</strong>
            <span class="net-meta">${e.mode === 'combat' ? 'SAVAŞ' : 'KEŞİF'} · ${e.bossesDefeated} Boss</span>
            <span class="net-score">${Math.round(e.score).toLocaleString('tr-TR')}</span>
          </div>`,
        )
        .join('');
    }

    if (beacons.length === 0) {
      this.beaconListEl.innerHTML = `<p class="network-empty">${escapeHtml(activeRealmName)} diyarında henüz fener bırakılmamış.</p>`;
    } else {
      this.beaconListEl.innerHTML = beacons
        .map(
          (b) => `
          <div class="network-beacon">
            <div class="network-beacon-head">
              <strong>◈ ${escapeHtml(b.captain)}</strong>
              <span>(${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)})</span>
            </div>
            <p>${escapeHtml(b.message)}</p>
          </div>`,
        )
        .join('');
    }
  }

  setPhotoMode(active: boolean): void {
    this.photoModeOpen = active;
    document.body.dataset.photo = active ? 'on' : 'off';
    this.photoBarEl.classList.toggle('hidden', !active);
  }

  isPhotoModeOpen(): boolean {
    return this.photoModeOpen;
  }

  syncBossHud(
    boss: { name: string; hp: number; maxHp: number; phase: 1 | 2; accentCss: string } | null,
  ): void {
    if (!boss) {
      this.bossHudEl.classList.add('hidden');
      return;
    }
    this.bossHudEl.classList.remove('hidden');
    this.bossHudEl.style.setProperty('--boss-accent', boss.accentCss);
    this.bossNameEl.textContent = boss.name;
    this.bossPhaseEl.textContent = boss.phase === 2 ? 'FAZ II · ÖFKE' : 'FAZ I';
    this.bossPhaseEl.classList.toggle('phase2', boss.phase === 2);
    const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    this.bossFillEl.style.width = `${pct.toFixed(1)}%`;
    this.bossHpTextEl.textContent = `${Math.max(0, Math.ceil(boss.hp))}/${boss.maxHp}`;
  }

  triggerDamageVignette(): void {
    this.damageVignetteEl.classList.remove('active');
    void this.damageVignetteEl.offsetWidth;
    this.damageVignetteEl.classList.add('active');
    if (this.damageVignetteTimer !== null) window.clearTimeout(this.damageVignetteTimer);
    this.damageVignetteTimer = window.setTimeout(() => {
      this.damageVignetteEl.classList.remove('active');
    }, 340);
  }

  syncEnvironmentVignette(mode: 'none' | 'heat' | 'cryo' | 'biosphere'): void {
    this.envVignetteEl.dataset.envMode = mode;
  }

  syncSurvivalHud(st: SurvivalState): void {
    this.canopyCrackEl.classList.toggle('hidden', !st.hullDamaged);
    this.survivalHudEl.classList.toggle('hidden', !st.hullDamaged);
    if (!st.hullDamaged) return;
    const mins = Math.floor(st.oxygenTimerSec / 60);
    const secs = Math.floor(st.oxygenTimerSec % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.survivalTextEl.textContent = `⚠ GÖVDE HASARLI (SEVİYE ${st.damageStage}) · YEDEK O₂ ${timeStr}`;
    this.survivalSubEl.textContent = `Turuncu SOS Gemi Enkazlarına uç: Onarım Parçası ${st.salvageCollected}/${st.salvageRequired} (veya İstasyon)`;
  }

  syncTargetLock(
    target: { name: string; hp: number; maxHp: number; distance: number; stunned: boolean } | null,
  ): void {
    if (!target) {
      this.targetLockEl.classList.add('hidden');
      return;
    }
    this.targetLockEl.classList.remove('hidden');
    this.targetLockNameEl.textContent = target.stunned ? `⚡ ${target.name}` : target.name;
    this.targetLockDistEl.textContent = `${Math.round(target.distance)}m`;
    const pct = Math.max(0, Math.min(100, (target.hp / Math.max(1, target.maxHp)) * 100));
    this.targetLockFillEl.style.width = `${pct.toFixed(1)}%`;
  }

  syncCombatAbilities(visible: boolean, st: CombatAbilitiesState): void {
    if (!visible) {
      this.combatAbilitiesEl.classList.add('hidden');
      return;
    }
    this.combatAbilitiesEl.classList.remove('hidden');

    const mReady = st.missileCharges > 0;
    this.abilityMissileEl.classList.toggle('ready', mReady);
    this.abilityMissileEl.classList.toggle('cooling', !mReady);
    const mVal = this.abilityMissileEl.querySelector('strong');
    if (mVal) {
      mVal.textContent = mReady
        ? `${st.missileCharges}/${st.maxMissileCharges}`
        : `${Math.ceil(st.missileRechargeDuration - st.missileRechargeTimer)}s`;
    }

    const eReady = st.empCooldown <= 0.05;
    this.abilityEmpEl.classList.toggle('ready', eReady);
    this.abilityEmpEl.classList.toggle('cooling', !eReady);
    const eVal = this.abilityEmpEl.querySelector('strong');
    if (eVal) eVal.textContent = eReady ? 'HAZIR' : `${Math.ceil(st.empCooldown)}s`;

    const rReady = st.rollCooldown <= 0.05;
    this.abilityRollEl.classList.toggle('ready', rReady);
    this.abilityRollEl.classList.toggle('cooling', !rReady);
    const rVal = this.abilityRollEl.querySelector('strong');
    if (rVal) rVal.textContent = rReady ? 'HAZIR' : `${st.rollCooldown.toFixed(1)}s`;

    const ovActive = st.overdriveTimer > 0.05;
    this.abilityOverdriveEl.classList.toggle('hidden', !ovActive);
    if (ovActive) {
      const ovVal = this.abilityOverdriveEl.querySelector('strong');
      if (ovVal) ovVal.textContent = `${Math.ceil(st.overdriveTimer)}s`;
    }
  }

  syncCosmicEvent(
    ev: { title: string; subtitle: string; remainingSec: number; accentCss: string } | null,
  ): void {
    if (!ev) {
      this.cosmicEventEl.classList.add('hidden');
      return;
    }
    this.cosmicEventEl.classList.remove('hidden');
    this.cosmicEventEl.style.setProperty('--ev-accent', ev.accentCss);
    this.cosmicEventEl.innerHTML = `<strong>◈ ${ev.title}</strong><span>${ev.subtitle}</span><em>${Math.ceil(ev.remainingSec)}s</em>`;
  }

  syncTutorial(steps: { moved: boolean; boosted: boolean; acted: boolean } | null): void {
    if (!steps) {
      this.tutorialCardEl.classList.add('hidden');
      return;
    }
    this.tutorialCardEl.classList.remove('hidden');
    const setLi = (key: string, done: boolean, label: string) => {
      const li = this.tutorialCardEl.querySelector(`[data-tut-step="${key}"]`);
      if (!li) return;
      li.classList.toggle('done', done);
      li.textContent = `${done ? '●' : '○'} ${label}`;
    };
    setLi('moved', steps.moved, 'WASD / Joystick ile uçuşa geç');
    setLi('boosted', steps.boosted, 'Shift ile Hiper-İtki ateşle');
    setLi('acted', steps.acted, 'Space / Tık ile Tarama veya Ateş');
  }

  renderHangar(hangar: HangarState): void {
    this.hangarCreditsEl.textContent = `✦ ${hangar.credits.toLocaleString('tr-TR')} KREDİ`;

    this.hangarUpgradesEl.innerHTML = SHIP_UPGRADES.map((u) => {
      const lvl = hangar.upgrades[u.id] ?? 0;
      const cost = getUpgradeCost(u.id, lvl);
      const canBuy = cost !== null && hangar.credits >= cost;
      const pips = Array.from({ length: u.maxLevel }, (_, i) =>
        `<span class="upg-pip ${i < lvl ? 'filled' : ''}"></span>`,
      ).join('');
      return `
        <div class="hangar-card">
          <div class="hangar-card-head">
            <strong>${u.name}</strong>
            <div class="upg-pips">${pips}</div>
          </div>
          <p>${u.description}</p>
          <div class="hangar-card-effect">${u.effectLabel(lvl)}</div>
          <button type="button" class="hangar-btn" data-buy-upgrade="${u.id}" ${canBuy ? '' : 'disabled'}>
            ${cost === null ? 'MAKSİMUM' : `GELİŞTİR · ✦ ${cost}`}
          </button>
        </div>`;
    }).join('');

    this.hangarSkinsEl.innerHTML = SHIP_SKINS.map((s) => {
      const owned = hangar.ownedSkins.includes(s.id);
      const equipped = hangar.equippedSkin === s.id;
      const canBuy = owned || hangar.credits >= s.cost;
      const label = equipped ? 'DONATILDI' : owned ? 'DONAT' : `SATIN AL · ✦ ${s.cost}`;
      return `
        <div class="hangar-card ${equipped ? 'equipped' : ''}">
          <div class="skin-swatch" style="background:${s.swatchCss}"></div>
          <div class="hangar-card-head">
            <strong>${s.name}</strong>
          </div>
          <p>${s.description}</p>
          <button type="button" class="hangar-btn ${equipped ? 'active' : ''}" data-select-skin="${s.id}" ${equipped || !canBuy ? 'disabled' : ''}>
            ${label}
          </button>
        </div>`;
    }).join('');

    this.hangarUpgradesEl.querySelectorAll<HTMLButtonElement>('[data-buy-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyUpgrade as UpgradeId | undefined;
        if (id) this.callbacks.onBuyUpgrade?.(id);
      });
    });
    this.hangarSkinsEl.querySelectorAll<HTMLButtonElement>('[data-select-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.selectSkin as ShipSkinId | undefined;
        if (id) this.callbacks.onSelectSkin?.(id);
      });
    });
  }

  isAnyOverlayOpen(): boolean {
    return (
      this.hudMenuOpen ||
      this.starMapOpen ||
      this.settingsOpen ||
      this.codexOpen ||
      this.hangarOpen ||
      this.networkOpen ||
      this.photoModeOpen ||
      Boolean(this.activeChoicePrompt)
    );
  }

  renderCodex(profile: GalacticProfile): void {
    this.lastProfile = profile;
    const allWonders = Object.values(REALM_WONDERS).flat();
    this.codexStatsEl.innerHTML = `
      <div><small>EN İYİ SKOR</small><strong>${Math.round(profile.bestScore).toLocaleString('tr-TR')}</strong></div>
      <div><small>GEZEGEN</small><strong>${profile.discoveredPlanets.length}/${ALL_PLANET_CODEX.length}</strong></div>
      <div><small>ANIT</small><strong>${profile.discoveredWonders.length}/${allWonders.length}</strong></div>
      <div><small>BAŞARIM</small><strong>${profile.unlockedAchievements.length}/${ACHIEVEMENTS.length}</strong></div>
      <div><small>ZAFER</small><strong>${profile.victories}/${profile.totalRuns}</strong></div>
    `;

    if (this.codexTab === 'planets') {
      const owned = new Set(profile.discoveredPlanets);
      this.codexBodyEl.innerHTML = ALL_PLANET_CODEX.map((p) => {
        const found = owned.has(p.name);
        const realm = getRealmConfig(p.realm);
        const accent = `#${realm.accentHex.toString(16).padStart(6, '0')}`;
        return `
          <div class="codex-item ${found ? 'unlocked' : 'locked'}" style="--item-accent:${accent}">
            <div class="codex-item-top">
              <strong>${found ? p.name : '???'}</strong>
              <span>${realm.name}</span>
            </div>
            <p>${found ? p.kindLabel : 'Yörüngeye girerek keşfet.'}</p>
          </div>`;
      }).join('');
      return;
    }

    if (this.codexTab === 'wonders') {
      const owned = new Set(profile.discoveredWonders);
      this.codexBodyEl.innerHTML = allWonders
        .map((w) => {
          const found = owned.has(w.key);
          const accent = `#${w.colorHex.toString(16).padStart(6, '0')}`;
          return `
            <div class="codex-item ${found ? 'unlocked' : 'locked'}" style="--item-accent:${accent}">
              <div class="codex-item-top">
                <strong>${found ? w.name : 'KADİM ANIT ???'}</strong>
                <span>${w.realm.toUpperCase()}</span>
              </div>
              <p>${found ? w.lore : 'Kozmik Tarayıcı ile tara.'}</p>
            </div>`;
        })
        .join('');
      return;
    }

    const ownedAch = new Set(profile.unlockedAchievements);
    this.codexBodyEl.innerHTML = ACHIEVEMENTS.map((a) => {
      const found = ownedAch.has(a.id);
      return `
        <div class="codex-item ${found ? 'unlocked' : 'locked'}" style="--item-accent:#f5a623">
          <div class="codex-item-top">
            <strong>${a.glyph} ${a.title}</strong>
            <span>${found ? 'AÇILDI' : 'KİLİTLİ'}</span>
          </div>
          <p>${a.description}</p>
        </div>`;
    }).join('');
  }

  showAchievementUnlock(def: AchievementDef): void {
    const glyphEl = this.achievementToastEl.querySelector('[data-ach-glyph]');
    const titleEl = this.achievementToastEl.querySelector('[data-ach-title]');
    if (glyphEl) glyphEl.textContent = def.glyph;
    if (titleEl) titleEl.textContent = def.title;
    this.achievementToastEl.classList.add('visible');
    if (this.achievementToastTimer !== null) window.clearTimeout(this.achievementToastTimer);
    this.achievementToastTimer = window.setTimeout(() => {
      this.achievementToastEl.classList.remove('visible');
      this.achievementToastTimer = null;
    }, 4200);
  }

  dispose(): void {
    document.removeEventListener('pointerdown', this.onDocumentPointerDown);
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    if (this.discoveryTimer !== null) window.clearTimeout(this.discoveryTimer);
    if (this.reticleTimer !== null) window.clearTimeout(this.reticleTimer);
    if (this.warpTimer !== null) window.clearTimeout(this.warpTimer);
    if (this.achievementToastTimer !== null) window.clearTimeout(this.achievementToastTimer);
  }
}
