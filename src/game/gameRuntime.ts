import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createSpaceEnvironmentMap } from './proceduralAssets';
import type { GraphicsQuality } from './saveSystem';
import {
  isTelegramFullscreen,
  isTelegramMiniApp,
  toggleTelegramFullscreen,
} from './telegramBridge';

export interface GameRuntimeOptions {
  antialias: boolean;
  isSoftwareGl: boolean;
  onSelectStart?: () => void;
  onSelectEnd?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onUpdate: () => void;
}

export interface RuntimeGraphicsConfig {
  quality: GraphicsQuality;
  bloomEnabled: boolean;
  fov: number;
}

export interface GameRuntime {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  getDeltaTime(): number;
  getFps(): number;
  isFullscreen(): boolean;
  toggleFullscreen(): Promise<boolean>;
  captureScreenshot(exposureOverride?: number): string;
  applyGraphicsSettings(config: RuntimeGraphicsConfig): void;
  startXRSession(): Promise<void>;
  stepFrame(dtMs: number): void;
  start(): void;
  dispose(): void;
}

export function createGameRuntime(options: GameRuntimeOptions): GameRuntime {
  const renderer = new THREE.WebGLRenderer({
    antialias: options.antialias,
    powerPreference: 'high-performance',
    logarithmicDepthBuffer: !options.isSoftwareGl,
  });
  renderer.xr.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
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
  let envMapTex: THREE.Texture | null = null;
  if (!options.isSoftwareGl) {
    try {
      envMapTex = createSpaceEnvironmentMap(renderer);
      scene.environment = envMapTex;
      scene.environmentIntensity = 0.78;
    } catch {
      envMapTex = null;
    }
  }
  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.2,
    24000,
  );

  // Lazy selective-bloom EffectComposer (only allocated on hardware WebGL when bloom is enabled)
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let useBloom = false;
  let currentQuality: GraphicsQuality = 'high';
  let contextLost = false;

  const ensureComposer = (strength: number) => {
    if (!composer) {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        strength,
        0.24,
        0.98,
      );
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
    } else if (bloomPass) {
      bloomPass.strength = strength;
    }
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
  };

  const renderScene = () => {
    if (contextLost) return;
    if (useBloom && composer && !renderer.xr.isPresenting) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  const applyGraphicsSettings = (config: RuntimeGraphicsConfig) => {
    currentQuality = config.quality;
    const baseDpr = options.isSoftwareGl ? 1 : window.devicePixelRatio || 1;
    const targetDpr =
      config.quality === 'low'
        ? 1
        : config.quality === 'medium'
          ? Math.min(baseDpr, 1.5)
          : Math.min(baseDpr, 2);

    renderer.setPixelRatio(targetDpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !options.isSoftwareGl && config.quality !== 'low';

    if (Math.abs(camera.fov - config.fov) > 0.1) {
      camera.fov = config.fov;
      camera.updateProjectionMatrix();
    }

    const shouldBloom = !options.isSoftwareGl && config.bloomEnabled && config.quality !== 'low';
    useBloom = shouldBloom;
    if (shouldBloom) {
      const strength = config.quality === 'medium' ? 0.13 : 0.19;
      ensureComposer(strength);
    }
  };

  // WebGL context loss recovery
  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    options.onContextLost?.();
  };
  const handleContextRestored = () => {
    contextLost = false;
    if (useBloom && composer) {
      composer.setSize(window.innerWidth, window.innerHeight);
    }
    options.onContextRestored?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  // Wire WebXR controller select events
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
  let smoothedFps = 60;
  let lastNow = performance.now();
  let timerId = 0;
  let rafId = 0;
  let scheduled = false;
  let stopped = false;

  const updateFps = (dtMs: number) => {
    if (dtMs > 0.1) {
      const inst = 1000 / dtMs;
      smoothedFps = smoothedFps * 0.9 + Math.min(240, inst) * 0.1;
    }
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) {
      composer.setSize(w, h);
      composer.setPixelRatio(renderer.getPixelRatio());
    }
    if (options.isSoftwareGl && !stopped) {
      window.requestAnimationFrame(() => stepFrame(16));
    }
  };
  window.addEventListener('resize', onResize);

  const stepFrame = (dtMs: number) => {
    if (stopped) return;
    currentDt = Math.max(0.001, Math.min(0.05, dtMs / 1000));
    updateFps(dtMs);
    options.onUpdate();
    renderScene();
  };

  const isFullscreen = (): boolean => {
    if (isTelegramMiniApp()) {
      return isTelegramFullscreen();
    }
    return Boolean(document.fullscreenElement);
  };

  const toggleFullscreen = async (): Promise<boolean> => {
    if (isTelegramMiniApp()) {
      return toggleTelegramFullscreen();
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return false;
      }
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        return true;
      }
    } catch {
      // Ignore fullscreen rejection on restricted platforms
    }
    return isFullscreen();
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
      if (composer) composer.setSize(window.innerWidth, window.innerHeight);
      void currentQuality;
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
        updateFps(dtMs);
        options.onUpdate();
        renderScene();
      });
      return;
    }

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
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    controller0.removeEventListener('selectstart', handleSelectStart);
    controller1.removeEventListener('selectstart', handleSelectStart);
    controller0.removeEventListener('selectend', handleSelectEnd);
    controller1.removeEventListener('selectend', handleSelectEnd);
    scene.remove(controller0, controller1);
    envMapTex?.dispose();
    composer?.dispose();
    renderer.dispose();
    canvas.remove();
  };

  const captureScreenshot = (exposureOverride?: number): string => {
    const prevExp = renderer.toneMappingExposure;
    if (typeof exposureOverride === 'number' && Number.isFinite(exposureOverride)) {
      renderer.toneMappingExposure = exposureOverride;
    }
    renderScene();
    const dataUrl = canvas.toDataURL('image/png');
    renderer.toneMappingExposure = prevExp;
    return dataUrl;
  };

  return {
    renderer,
    scene,
    camera,
    getDeltaTime: () => currentDt,
    getFps: () => Math.round(smoothedFps),
    isFullscreen,
    toggleFullscreen,
    captureScreenshot,
    applyGraphicsSettings,
    startXRSession,
    stepFrame,
    start,
    dispose,
  };
}
