import * as THREE from 'three';
import * as xb from 'xrblocks';
import { SpaceAdventureScript } from './game/SpaceAdventureScript';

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

async function bootstrap(): Promise<void> {
  const isSoftwareGl = detectSoftwareWebGL();
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';
  const initialMode = params.get('mode') === 'combat' ? 'combat' : 'explore';

  const options = new xb.Options();
  options.enableVR();
  options.enableSimulator = false;
  options.xrButton.enabled = false;
  options.antialias = !isSoftwareGl;
  options.reticles.enabled = false;
  options.controllers.visualizeRays = false;
  options.camera.near = 0.15;
  options.camera.far = 1400;
  options.setAppTitle('ASTRAEA: Kozmik Odise');
  options.setAppDescription(
    'Derin uzayda antik yıldız kalıntılarını keşfet ve sıçrama kapılarından geç.',
  );

  const adventure = new SpaceAdventureScript(isSoftwareGl, autostart, initialMode);
  xb.add(adventure);
  await xb.init(options);

  // On software WebGL (SwiftShader / llvmpipe), replace the back-to-back rAF loop
  // with GPU-fence-paced afterDraw() stepping so CPU rasterization never starves
  // UI events or headless captures, while keeping the exact same scene and logic.
  if (isSoftwareGl && xb.core.renderer instanceof THREE.WebGLRenderer) {
    const renderer = xb.core.renderer;
    renderer.setAnimationLoop(null);

    let lastTime = performance.now();
    let timerId = 0;
    let rafId = 0;
    let scheduled = false;

    const scheduleNext = (delayMs: number) => {
      if (scheduled) return;
      scheduled = true;
      timerId = window.setTimeout(() => {
        rafId = window.requestAnimationFrame(() => {
          scheduled = false;
          tick();
        });
      }, delayMs);
    };

    const afterDraw = () => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            scheduleNext(45);
          }
        };
        timerId = window.setTimeout(poll, 5);
      } else {
        scheduleNext(45);
      }
    };

    const tick = () => {
      const now = performance.now();
      const dtMs = Math.min(50, Math.max(16, now - lastTime));
      lastTime = now;
      xb.core.stepFrame(dtMs);
      afterDraw();
    };

    const onResize = () => {
      window.requestAnimationFrame(() => {
        xb.core.stepFrame(16);
      });
    };
    window.addEventListener('resize', onResize);

    window.requestAnimationFrame(tick);

    window.addEventListener('beforeunload', () => {
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void bootstrap();
});
