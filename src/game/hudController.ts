import {
  MAX_HULL_HP,
  TOTAL_REALMS,
  TOTAL_RELICS_GOAL,
  TOTAL_WONDERS_GOAL,
  formatTimeMMSS,
  getRealmConfig,
  type GameMode,
  type GameRunState,
} from './spaceRules';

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
}

export interface RadarBlip {
  dx: number;
  dz: number;
  kind: 'relic' | 'enemy' | 'gate' | 'wonder' | 'planet' | 'ai_signal' | 'waypoint';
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
            <button type="button" class="btn-secondary" data-xr-launch="true" style="display:none">XR MODUNA GEÇ</button>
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

        <div class="hud-top-right">
          <button type="button" class="hud-icon-btn hud-ai-btn" data-btn-ai="true" aria-label="ASTRAEA-IX Gemini Kaptanı Aç veya Kapat" title="ASTRAEA-IX Gemini Kaptanı [G]" aria-pressed="false" tabindex="-1">${ICON_GEMINI_AI}<span class="hud-ai-tag">AI</span></button>
          <button type="button" class="hud-icon-btn" data-btn-touch="true" aria-label="Dokunmatik Kontrolleri Aç veya Kapat" title="Dokunmatik Kontroller" aria-pressed="false" tabindex="-1">${ICON_TOUCH_PAD}</button>
          <button type="button" class="hud-icon-btn" data-btn-mute="true" aria-label="Sesi Aç veya Kapat" title="Ses [M]" tabindex="-1">${ICON_SOUND_ON}</button>
          <button type="button" class="hud-icon-btn" data-btn-pause="true" aria-label="Duraklat" title="Duraklat [P]" tabindex="-1">${ICON_PAUSE}</button>
          <button type="button" class="hud-icon-btn" data-btn-restart="true" aria-label="Yeniden Başlat" title="Yeniden Başlat [R]" tabindex="-1">${ICON_RESTART}</button>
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
          <span class="hud-radar-caption">GALAKSİ RADARI</span>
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
            <button type="button" class="btn-secondary" data-action="restart">YENİDEN BAŞLAT</button>
            <button type="button" class="btn-secondary" data-action="title">ANA MENÜ</button>
          </div>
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
      this.setCommsOpen(!this.commsOpen);
    });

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
      this.callbacks.onTogglePause();
    });

    this.root.querySelector<HTMLButtonElement>('[data-btn-restart]')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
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
        : 'WASD / Oklar Uçuş · Fare Nişan · Space Ateş · Shift İtki · G ASTRAEA-IX Gemini Kaptan';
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
    const cy = size / 2;
    const radius = 50;
    const range = 1350;

    ctx.clearRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(56, 217, 245, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.34, 0, Math.PI * 2);
    ctx.arc(cx, cy, radius * 0.67, 0, Math.PI * 2);
    ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    const cos = Math.cos(yawRad);
    const sin = Math.sin(yawRad);

    for (const blip of blips) {
      const localX = blip.dx * cos - blip.dz * sin;
      const localZ = blip.dx * sin + blip.dz * cos;

      let rx = (localX / range) * radius;
      let ry = (localZ / range) * radius;
      const dist = Math.hypot(rx, ry);
      const clampR = blip.kind === 'planet' ? radius - 6.5 : radius - 5;
      if (dist > clampR) {
        const s = clampR / dist;
        rx *= s;
        ry *= s;
      }

      const px = cx + rx;
      const py = cy + ry;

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

  dispose(): void {
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    if (this.discoveryTimer !== null) window.clearTimeout(this.discoveryTimer);
    if (this.reticleTimer !== null) window.clearTimeout(this.reticleTimer);
    if (this.warpTimer !== null) window.clearTimeout(this.warpTimer);
  }
}
