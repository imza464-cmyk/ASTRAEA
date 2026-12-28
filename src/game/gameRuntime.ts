import * as THREE from 'three';

export interface GameRuntimeOptions {
  antialias: boolean;
  isSoftwareGl: boolean;
  onSelectStart?: () => void;
  onSelectEnd?: () => void;
  onUpdate: () => void;
}

export interface GameRuntime {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  getDeltaTime(): number;
  startXRSession(): Promise<void>;
  stepFrame(dtMs: number): void;
  start(): void;
  dispose(): void;
}

export function createGameRuntime(options: GameRuntimeOptions): GameRuntime {
  const renderer = new THREE.WebGLRenderer({
    antialias: options.antialias,
    powerPreference: 'high-performance',
  });
  renderer.xr.enabled = true;
  renderer.setPixelRatio(options.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const canvas = renderer.domElement;
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  document.body.insertBefore(canvas, document.body.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.2,
    11000,
  );

  // Wire WebXR controller select events to match xrblocks Script behavior
  const controller0 = renderer.xr.getController(0);
  const controller1 = renderer.xr.getController(1);
  const handleSelectStart = () => options.onSelectStart?.();
  const handleSelectEnd = () => options.onSelectEnd?.();
  if (options.onSelectStart) {
    controller0.addEventListener('selectstart', handleSelectStart);
    controller1.addEventListener('selectstart', handleSelectStart);
  }
  if (options.onSelectEnd) {
    controller0.addEventListener('selectend', handleSelectEnd);
    controller1.addEventListener('selectend', handleSelectEnd);
  }
  scene.add(controller0, controller1);

  let currentDt = 0.016;
  let lastNow = performance.now();
  let timerId = 0;
  let rafId = 0;
  let scheduled = false;
  let stopped = false;

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (options.isSoftwareGl && !stopped) {
      window.requestAnimationFrame(() => stepFrame(16));
    }
  };
  window.addEventListener('resize', onResize);

  const stepFrame = (dtMs: number) => {
    if (stopped) return;
    currentDt = Math.max(0.001, Math.min(0.05, dtMs / 1000));
    options.onUpdate();
    renderer.render(scene, camera);
  };

  const startXRSession = async (): Promise<void> => {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      return;
    }
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    session.addEventListener('end', () => {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    await renderer.xr.setSession(session);
  };

  const start = () => {
    stopped = false;
    lastNow = performance.now();

    if (!options.isSoftwareGl) {
      renderer.setAnimationLoop((now: number) => {
        if (stopped) return;
        const dtMs = Math.min(50, Math.max(1, now - lastNow));
        lastNow = now;
        currentDt = dtMs / 1000;
        options.onUpdate();
        renderer.render(scene, camera);
      });
      return;
    }

    // Software WebGL (SwiftShader / llvmpipe): GPU-fence-paced stepping
    // so CPU rasterization never starves UI events or captures.
    renderer.setAnimationLoop(null);

    const scheduleNext = (delayMs: number) => {
      if (scheduled || stopped) return;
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
          if (stopped) {
            if (sync) gl.deleteSync(sync);
            return;
          }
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
      if (stopped) return;
      const now = performance.now();
      const dtMs = Math.min(50, Math.max(16, now - lastNow));
      lastNow = now;
      stepFrame(dtMs);
      afterDraw();
    };

    rafId = window.requestAnimationFrame(tick);
  };

  const dispose = () => {
    stopped = true;
    renderer.setAnimationLoop(null);
    window.clearTimeout(timerId);
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    controller0.removeEventListener('selectstart', handleSelectStart);
    controller1.removeEventListener('selectstart', handleSelectStart);
    controller0.removeEventListener('selectend', handleSelectEnd);
    controller1.removeEventListener('selectend', handleSelectEnd);
    scene.remove(controller0, controller1);
    renderer.dispose();
    canvas.remove();
  };

  return {
    renderer,
    scene,
    camera,
    getDeltaTime: () => currentDt,
    startXRSession,
    stepFrame,
    start,
    dispose,
  };
}
