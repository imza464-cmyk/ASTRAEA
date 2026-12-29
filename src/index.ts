import { createGameRuntime } from './game/gameRuntime';
import { SpaceAdventureScript } from './game/SpaceAdventureScript';
import { initTelegramMiniApp, resolveTelegramStartMode } from './game/telegramBridge';

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function dismissBootSplash(): void {
  const splash = document.getElementById('boot-splash');
  if (!splash) return;
  splash.classList.add('hidden');
  window.setTimeout(() => splash.remove(), 340);
}

function showWebglFallback(err: unknown): void {
  dismissBootSplash();
  const root = document.getElementById('hud-root') ?? document.body;
  const detail = err instanceof Error ? err.message : String(err);
  const isWebgl = /webgl|gl context/i.test(detail);
  const kicker = isWebgl ? '◈ WEBGL BAĞLAMI KULLANILAMIYOR' : '◈ SİSTEM BAŞLATMA HATASI';
  const heading = isWebgl ? '3D Motor Başlatılamadı' : 'Başlatma Hatası';
  const body = isWebgl
    ? 'Bu tarayıcı penceresinde donanım hızlandırma veya <strong>WebGL</strong> devre dışı görünüyor. ASTRAEA: Kozmik Odise’yi oynamak için lütfen bağlantıyı güncel bir <strong>Chrome, Edge, Firefox veya Safari</strong> penceresinde aç.'
    : 'Oyun başlatılırken beklenmeyen bir çalışma zamanı hatası oluştu. Sayfayı <strong>Ctrl+F5</strong> ile yenilemeyi dene.';
  root.innerHTML = `
    <section style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:#050814;color:#eef4fc;font-family:'Space Grotesk',system-ui,sans-serif;pointer-events:auto;">
      <div style="max-width:520px;width:100%;padding:28px 30px;background:rgba(11,18,36,0.94);border:1px solid rgba(245,166,35,0.55);border-left:4px solid #f5a623;box-shadow:0 24px 64px rgba(0,0,0,0.65);">
        <div style="font-family:'Chakra Petch',sans-serif;font-size:0.75rem;letter-spacing:0.16em;color:#f5a623;margin-bottom:8px;">${kicker}</div>
        <h1 style="font-family:'Chakra Petch',sans-serif;font-size:1.45rem;margin:0 0 12px;letter-spacing:0.06em;">${heading}</h1>
        <p style="margin:0 0 14px;color:#c2d2e8;font-size:0.95rem;line-height:1.55;">${body}</p>
        <p style="margin:0 0 20px;color:#7f96b8;font-family:ui-monospace,monospace;font-size:0.76rem;word-break:break-word;">${detail.replace(/</g, '&lt;')}</p>
        <a href="./index.html" style="display:inline-flex;align-items:center;gap:8px;padding:11px 20px;background:#f5a623;color:#070b14;font-family:'Chakra Petch',sans-serif;font-weight:700;font-size:0.86rem;letter-spacing:0.1em;text-transform:uppercase;text-decoration:none;">← ASTRAEA Ana Sayfaya Dön</a>
      </div>
    </section>
  `;
}

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

function bootstrap(): void {
  const disposeTelegram = initTelegramMiniApp();
  registerServiceWorker();
  const isSoftwareGl = detectSoftwareWebGL();
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';
  const initialMode = resolveTelegramStartMode(window.location.search);

  let adventure: SpaceAdventureScript | null = null;

  try {
    const runtime = createGameRuntime({
      antialias: !isSoftwareGl,
      isSoftwareGl,
      onSelectStart: () => adventure?.onSelectStart(),
      onSelectEnd: () => adventure?.onSelectEnd(),
      onContextLost: () => adventure?.handleContextLost(),
      onContextRestored: () => adventure?.handleContextRestored(),
      onUpdate: () => adventure?.update(),
    });

    adventure = new SpaceAdventureScript(runtime, isSoftwareGl, autostart, initialMode);
    runtime.scene.add(adventure);
    adventure.init();

    // Render first frame before dismissing splash so the title vista appears instantaneously
    runtime.stepFrame(16);
    dismissBootSplash();
    runtime.start();

    window.addEventListener('beforeunload', () => {
      disposeTelegram();
      adventure?.dispose();
      runtime.dispose();
    });
  } catch (err) {
    showWebglFallback(err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
