import {
  ODYSSEY_BRANCHES,
  ODYSSEY_CHAPTERS,
  ODYSSEY_CHOICE_PROMPTS,
  type OdysseyBranchAffinity,
  type OdysseyChoiceId,
  resolveDominantBranch,
} from '../game/odysseyStory.ts';
import {
  REALM_CONFIGS,
  REALM_WONDERS,
  TOTAL_REALMS,
  TOTAL_RELICS_GOAL,
  TOTAL_WONDERS_GOAL,
  type RealmId,
} from '../game/spaceRules.ts';

const REALM_PLANETS: Readonly<Record<RealmId, readonly string[]>> = {
  helios: [
    'AURELİA PRİME',
    'YENİ GAİA',
    'KIZIL VADİ',
    'BUZUL AYNA',
    'THALASSA',
    'HYPERİON',
    'VOLKANİS-IV',
  ],
  crystal: [
    'KRİSTAL GLACİA',
    'ZÜMRÜT CENNET',
    'AMETİST FIRTINA',
    'BOREALİS',
    'SOLİS-IX',
    'NEREİD',
  ],
  forge: [
    'HEPHAESTUS',
    'ARRAKİS PRİME',
    'KEHRİBAR DEV',
    'KOR KALESİ',
    'KIZIL ÇÖL',
    'OBSİDYEN AYNA',
  ],
  citadel: [
    'ASTRALİS',
    'EBEDİYET DÜNYASI',
    'KUTUP YILDIZI-B',
    'ÇEKİRDEK OCAĞI',
    'SAMANYOLU TACI',
    'KANYON KADİM',
  ],
  andromeda: [
    'EDEN-X CENNETİ',
    'NYX-9 INFERNO',
    'KRONOS-ZERO',
    'AETHERIA DEVİ',
  ],
};

function hexCss(colorHex: number): string {
  return `#${colorHex.toString(16).padStart(6, '0')}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ==========================================================================
   1. Interactive Starfield Canvas
   ========================================================================== */
function initStarfield(): void {
  const canvas = document.getElementById('cosmos-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let pointerX = 0;
  let pointerY = 0;
  let targetX = 0;
  let targetY = 0;
  let rafId = 0;

  interface Star {
    x: number;
    y: number;
    size: number;
    depth: number;
    alpha: number;
    hue: string;
    phase: number;
  }

  const palette = ['#eef4fc', '#b6ecff', '#ffdca3', '#d9c2ff', '#a8ffea'];
  const stars: Star[] = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(180, Math.max(85, Math.floor((width * height) / 9200)));
    stars.length = 0;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 0.7 + Math.random() * 1.9,
        depth: 0.2 + Math.random() * 0.9,
        alpha: 0.25 + Math.random() * 0.65,
        hue: palette[i % palette.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  };

  const render = (time: number) => {
    ctx.clearRect(0, 0, width, height);
    pointerX += (targetX - pointerX) * 0.04;
    pointerY += (targetY - pointerY) * 0.04;

    const t = time * 0.001;
    for (const s of stars) {
      const twinkle = prefersReduced ? 1 : 0.7 + 0.3 * Math.sin(t * (1.2 + s.depth) + s.phase);
      const sx = (s.x + pointerX * 26 * s.depth + width) % width;
      const sy = (s.y + pointerY * 18 * s.depth + height) % height;
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!prefersReduced && !document.hidden) {
      rafId = window.requestAnimationFrame(render);
    }
  };

  window.addEventListener('resize', () => {
    resize();
    if (prefersReduced) render(0);
  });

  if (!prefersReduced) {
    window.addEventListener('pointermove', (e) => {
      targetX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      targetY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(render);
      } else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    });
  }

  resize();
  render(0);
}

/* ==========================================================================
   2. Navbar, Mobile Drawer & Scroll Reveal
   ========================================================================== */
function initChrome(): void {
  const navbar = document.getElementById('navbar');
  const toggle = document.getElementById('nav-toggle');
  const links = document.getElementById('nav-links');

  const onScroll = () => {
    navbar?.classList.toggle('scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  toggle?.addEventListener('click', () => {
    const isOpen = links?.classList.toggle('open') ?? false;
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  links?.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      links.classList.remove('open');
      toggle?.setAttribute('aria-expanded', 'false');
    });
  });

  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('visible'));
  }
}

/* ==========================================================================
   3. Hydrate Stat Strip from SSOT
   ========================================================================== */
function initStats(): void {
  const totalPlanets = Object.values(REALM_PLANETS).reduce((sum, list) => sum + list.length, 0);
  const map: Record<string, number> = {
    realms: TOTAL_REALMS,
    planets: totalPlanets,
    chapters: ODYSSEY_CHAPTERS.length,
    wonders: TOTAL_WONDERS_GOAL,
    relics: TOTAL_RELICS_GOAL,
    branches: 3,
  };
  Object.entries(map).forEach(([key, val]) => {
    const el = document.querySelector(`[data-stat="${key}"]`);
    if (el) el.textContent = String(val);
  });
}

/* ==========================================================================
   4. Galactic Atlas (4 Realms)
   ========================================================================== */
function initRealms(): void {
  const tabsEl = document.getElementById('realm-tabs');
  const panelEl = document.getElementById('realm-panel');
  const radarLabel = document.getElementById('hero-radar-realm');
  if (!tabsEl || !panelEl) return;

  let activeId: RealmId = 'helios';

  const renderPanel = (realmId: RealmId) => {
    activeId = realmId;
    const cfg = REALM_CONFIGS.find((r) => r.id === realmId) ?? REALM_CONFIGS[0];
    const accent = hexCss(cfg.accentHex);
    const wonders = REALM_WONDERS[cfg.id];
    const planets = REALM_PLANETS[cfg.id];

    document.documentElement.style.setProperty('--realm-accent', accent);
    if (radarLabel) {
      radarLabel.textContent = `${cfg.name} · SEKTÖR ${cfg.index}`;
    }

    tabsEl.querySelectorAll<HTMLButtonElement>('.realm-tab').forEach((btn) => {
      const selected = btn.dataset.realm === realmId;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
    });

    const portalHtml = cfg.portals
      .map(
        (p) =>
          `<button type="button" class="portal-chip" data-jump="${p.targetRealm}" style="--portal-color:${hexCss(p.colorHex)}">⟿ ${escapeHtml(p.label)}</button>`,
      )
      .join('');

    const planetHtml = planets
      .map((name) => `<span class="planet-chip">${escapeHtml(name)}</span>`)
      .join('');

    const wondersHtml = wonders
      .map(
        (w) => `
          <div class="wonder-card" style="--wonder-color:${hexCss(w.colorHex)}">
            <div class="wonder-head">
              <strong>${escapeHtml(w.name)}</strong>
              <span class="wonder-style">${escapeHtml(w.style)}</span>
            </div>
            <p>${escapeHtml(w.lore)}</p>
          </div>`,
      )
      .join('');

    panelEl.innerHTML = `
      <div class="realm-panel-grid">
        <div>
          <div class="realm-badge-row">
            <span class="realm-pill">DİYAR ${cfg.index} / ${TOTAL_REALMS}</span>
            ${cfg.hasAscentGate ? '<span class="realm-pill">★ YÜKSELİŞ ÇEKİRDEĞİ</span>' : ''}
          </div>
          <h3 class="realm-title">${escapeHtml(cfg.name)}</h3>
          <p class="realm-subtitle">${escapeHtml(cfg.subtitle)}</p>

          <div class="realm-meta-grid">
            <div class="realm-meta-box">
              <small>Kalıntı</small>
              <strong>${cfg.relicCount} Adet</strong>
            </div>
            <div class="realm-meta-box">
              <small>Gezegen</small>
              <strong>${planets.length} Dünya</strong>
            </div>
            <div class="realm-meta-box">
              <small>Tehdit (Savaş)</small>
              <strong>Maks. ${cfg.maxEnemies} Filo</strong>
            </div>
          </div>

          <div class="sub-label">Yörünge Gezegenleri</div>
          <div class="chip-list">${planetHtml}</div>

          <div class="sub-label">Sıçrama Portalları</div>
          <div class="chip-list">${portalHtml}</div>
        </div>

        <div>
          <div class="sub-label" style="margin-top:0">Kadim Kozmik Anıtlar (${wonders.length})</div>
          <div class="wonders-stack">${wondersHtml}</div>
        </div>
      </div>
    `;

    panelEl.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.jump as RealmId | undefined;
        if (next) renderPanel(next);
      });
    });
  };

  tabsEl.innerHTML = REALM_CONFIGS.map(
    (r) => `
      <button
        type="button"
        role="tab"
        class="realm-tab${r.id === activeId ? ' active' : ''}"
        data-realm="${r.id}"
        aria-selected="${r.id === activeId}"
        style="--tab-color:${hexCss(r.accentHex)}"
      >
        <span class="realm-tab-idx">SEKTÖR ${r.index}</span>
        <span class="realm-tab-name">${escapeHtml(r.name)}</span>
      </button>`,
  ).join('');

  tabsEl.querySelectorAll<HTMLButtonElement>('.realm-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.realm as RealmId | undefined;
      if (target) renderPanel(target);
    });
  });

  renderPanel(activeId);
}

/* ==========================================================================
   5. 5-Chapter Odyssey Timeline & Protocol Simulator
   ========================================================================== */
function initOdyssey(): void {
  const timelineEl = document.getElementById('odyssey-timeline');
  const promptsEl = document.getElementById('protocol-prompts');
  const resultEl = document.getElementById('doctrine-result');
  const resetBtn = document.getElementById('protocol-reset');

  if (timelineEl) {
    timelineEl.innerHTML = ODYSSEY_CHAPTERS.map(
      (ch) => `
        <article class="chapter-card">
          <div class="chapter-roman">
            <span>BÖLÜM ${ch.roman}</span>
            <span>${escapeHtml(ch.realmHint.toUpperCase())}</span>
          </div>
          <h3>${escapeHtml(ch.title)}</h3>
          <p>${escapeHtml(ch.prologue)}</p>
          <div class="chapter-obj">${escapeHtml(ch.exploreObjective)}</div>
        </article>`,
    ).join('');
  }

  if (!promptsEl || !resultEl) return;

  const promptList = [
    ODYSSEY_CHOICE_PROMPTS.chapter1_protocol,
    ODYSSEY_CHOICE_PROMPTS.chapter3_resonance,
  ];
  const selected: Partial<Record<string, OdysseyChoiceId>> = {
    chapter1_protocol: 'science',
  };

  const renderSimulator = () => {
    promptsEl.innerHTML = promptList
      .map(
        (prompt) => `
          <div class="prompt-group">
            <span class="prompt-kicker">${escapeHtml(prompt.kicker)}</span>
            <h4>${escapeHtml(prompt.title)}</h4>
            <p>${escapeHtml(prompt.prompt)}</p>
            <div class="prompt-options">
              ${prompt.options
                .map((opt) => {
                  const isSelected = selected[prompt.id] === opt.id;
                  return `
                    <button
                      type="button"
                      class="proto-btn${isSelected ? ' selected' : ''}"
                      data-prompt-id="${prompt.id}"
                      data-choice-id="${opt.id}"
                      aria-pressed="${isSelected}"
                    >
                      <strong>[${opt.keyHint}] ${escapeHtml(opt.title)}</strong>
                      <span>${escapeHtml(opt.tagline)}</span>
                      <small>${escapeHtml(opt.effectLabel)}</small>
                    </button>`;
                })
                .join('')}
            </div>
          </div>`,
      )
      .join('');

    const points: Record<OdysseyBranchAffinity, number> = {
      explorer: 0,
      vanguard: 0,
      archivist: 0,
    };
    let scanBonus = 0;
    let speedBonus = 0;
    let bonusScore = 0;

    for (const prompt of promptList) {
      const choiceId = selected[prompt.id];
      const opt = prompt.options.find((o) => o.id === choiceId);
      if (opt) {
        points[opt.branchAffinity] += 2;
        scanBonus += opt.scannerRangeBonus;
        speedBonus += opt.speedBonus;
        bonusScore += opt.bonusScore;
      }
    }

    const dominant = resolveDominantBranch(points, 'undecided');
    const branchDef = ODYSSEY_BRANCHES[dominant];

    resultEl.style.setProperty('--doc-color', branchDef.colorCss);
    resultEl.innerHTML = `
      <div>
        <span class="doc-badge">${escapeHtml(branchDef.badge)}</span>
        <h4>${escapeHtml(branchDef.finaleTitle)}</h4>
        <p>${escapeHtml(branchDef.finaleEpilogue)}</p>
      </div>
      <div class="doc-stats">
        <div class="doc-stat-row"><span>Tarayıcı Menzili</span><strong>+${Math.round(scanBonus * 100)}%</strong></div>
        <div class="doc-stat-row"><span>Gemi Hızı</span><strong>+${Math.round(speedBonus * 100)}%</strong></div>
        <div class="doc-stat-row"><span>Odise Puan Bonusu</span><strong>+${bonusScore}</strong></div>
      </div>
    `;

    promptsEl.querySelectorAll<HTMLButtonElement>('.proto-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.promptId;
        const cid = btn.dataset.choiceId as OdysseyChoiceId | undefined;
        if (pid && cid) {
          selected[pid] = selected[pid] === cid ? undefined : cid;
          renderSimulator();
        }
      });
    });
  };

  resetBtn?.addEventListener('click', () => {
    delete selected.chapter1_protocol;
    delete selected.chapter3_resonance;
    renderSimulator();
  });

  renderSimulator();
}

/* ==========================================================================
   6. ASTRAEA-IX Radio Demo Console
   ========================================================================== */
interface DemoCommand {
  label: string;
  userText: string;
  reply: string;
  directive: string;
}

const DEMO_COMMANDS: readonly DemoCommand[] = [
  {
    label: 'Rota kilitle',
    userText: 'En yakın portala rota kilitle.',
    reply:
      'Kaptan, Perseus Kolu’na açılan Kristal Nebula sıçrama kapısı doğu sektöründe 315 birim ileride doğrulandı. İyon rehberliğini kilitledim, sıçrama penceresi açık.',
    directive: 'ACTION · set_waypoint → KRİSTAL NEBULA',
  },
  {
    label: 'Gizli sinyal aç',
    userText: 'Yakınımdaki derin uzay anomalisini tara.',
    reply:
      'Kaptan, Aurelia Prime halkalarının dış kenarında 1420 MHz hidrojen çizgisiyle senkronize zayıf bir yankı yakaladım. Koordinatı ön tarama alanına 3D sinyal feneri olarak işledim.',
    directive: 'ACTION · decode_anomaly → Sinyal Feneri Aktif',
  },
  {
    label: 'Sistemi güçlendir',
    userText: 'İtki motorlarını aşırı yükle.',
    reply:
      'Kaptan, reaktör rezervleri iyon nozullarına yönlendirildi. Hiper-itki kapasitesi %100 seviyesine ulaştı; ani yön değişimlerine hazır olun.',
    directive: 'ACTION · boost_overdrive → Hiper-İtki %100',
  },
  {
    label: 'Astronomi & Yol',
    userText: 'Orion Kolu’nun astrofiziğini anlat.',
    reply:
      'Kaptan, içinde bulunduğumuz Orion Kolu yaklaşık 3.500 ışık yılı genişliğinde bir yıldız oluşum kuşağıdır. Aurelia gibi genç halkalı devler burada yoğun gaz disklerinden doğar; bu rota Kaşif Doktriniyle örtüşüyor.',
    directive: 'ACTION · shift_branch → explorer (+1)',
  },
];

function initCommsDemo(): void {
  const logEl = document.getElementById('comms-log');
  const listEl = document.getElementById('comms-quick-list');
  if (!logEl || !listEl) return;

  const appendMsg = (role: 'user' | 'ai', text: string, directive?: string) => {
    const div = document.createElement('div');
    div.className = `msg ${role === 'user' ? 'msg-user' : 'msg-ai'}`;
    div.textContent = text;
    if (directive) {
      const badge = document.createElement('div');
      badge.className = 'msg-action';
      badge.textContent = directive;
      div.appendChild(badge);
    }
    logEl.appendChild(div);
    window.requestAnimationFrame(() => {
      logEl.scrollTop = logEl.scrollHeight;
    });
  };

  appendMsg(
    'ai',
    'ASTRAEA-IX çevrimiçi, Kaptan. Orion Kolu’ndaki telemetri verileri kararlı. Aşağıdaki taktik komutlardan birini seçerek gemi bilinci simülasyonunu deneyebilirsin.',
  );

  listEl.innerHTML = DEMO_COMMANDS.map(
    (cmd, idx) =>
      `<button type="button" class="comms-quick-btn" data-cmd-idx="${idx}">${escapeHtml(cmd.label)}</button>`,
  ).join('');

  listEl.querySelectorAll<HTMLButtonElement>('.comms-quick-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = DEMO_COMMANDS[Number(btn.dataset.cmdIdx)];
      if (!cmd) return;
      appendMsg('user', cmd.userText);
      window.setTimeout(() => {
        appendMsg('ai', cmd.reply, cmd.directive);
      }, 220);
    });
  });
}

/* ==========================================================================
   7. Controls Tabs & Copy Buttons
   ========================================================================== */
function initControlsAndCopy(): void {
  const tabs = document.querySelectorAll<HTMLButtonElement>('[data-ctrl-tab]');
  const panels = document.querySelectorAll<HTMLElement>('[data-ctrl-panel]');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.ctrlTab;
      tabs.forEach((t) => {
        const active = t.dataset.ctrlTab === target;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      panels.forEach((p) => {
        p.classList.toggle('active', p.dataset.ctrlPanel === target);
      });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy ?? '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Kopyalandı!';
        window.setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch {
        btn.textContent = 'Seçip kopyala';
      }
    });
  });
}

function initPlayPrefetch(): void {
  let prefetched = false;
  const trigger = () => {
    if (prefetched) return;
    prefetched = true;
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = './play.html';
    document.head.appendChild(link);
  };
  document.querySelectorAll<HTMLAnchorElement>('a[href^="./play.html"]').forEach((a) => {
    a.addEventListener('pointerenter', trigger, { once: true });
    a.addEventListener('focus', trigger, { once: true });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initStarfield();
  initChrome();
  initStats();
  initRealms();
  initOdyssey();
  initCommsDemo();
  initControlsAndCopy();
  initPlayPrefetch();
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
});
