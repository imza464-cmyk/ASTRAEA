/**
 * Pure helper that maps raw pointer displacement from a virtual joystick center
 * into a circularly clamped, deadzone-filtered 2D flight axis vector in [-1, 1].
 * Note: screen +dy is downward, while returned y is +1 for upward (forward thrust).
 */
export function normalizeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12,
): { x: number; y: number; knobX: number; knobY: number } {
  const safeRadius = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, safeRadius);
  const scale = dist > 0.0001 ? clampedDist / dist : 0;
  const knobX = dx * scale;
  const knobY = dy * scale;

  const normMag = clampedDist / safeRadius;
  if (normMag <= deadzone) {
    return { x: 0, y: 0, knobX, knobY };
  }

  const rescaled = (normMag - deadzone) / Math.max(0.001, 1 - deadzone);
  const dirX = dx / dist;
  const dirY = dy / dist;
  const x = Math.max(-1, Math.min(1, dirX * rescaled));
  const y = Math.max(-1, Math.min(1, -dirY * rescaled));
  return {
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
    knobX,
    knobY,
  };
}

export type TouchActionName = 'boost' | 'fire' | 'up' | 'down';

export interface GamepadFrameState {
  connected: boolean;
  yaw: number;
  thrust: number;
  pitch: number;
  boostHeld: boolean;
  fireHeld: boolean;
  fireJustPressed: boolean;
  quickTurnJustPressed: boolean;
  pauseJustPressed: boolean;
}

function applyAxisDeadzone(value: number, deadzone = 0.16): number {
  if (!Number.isFinite(value) || Math.abs(value) <= deadzone) return 0;
  const sign = Math.sign(value);
  return sign * Math.min(1, (Math.abs(value) - deadzone) / (1 - deadzone));
}

/**
 * Unified keyboard, mouse, & multi-touch input hub with continuous held vs edge-triggered
 * justPressed separation, right-click quick-turn, virtual touch cockpit controls,
 * and automatic clearing on focus loss.
 */
export class InputHub {
  private readonly heldKeys = new Set<string>();
  private readonly justPressedKeys = new Set<string>();
  private pointerDown = false;
  private pointerJustPressed = false;
  private rightClickJustPressed = false;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private pointerClientX = 0;
  private pointerClientY = 0;
  private pointerMoved = false;

  // Multi-touch virtual cockpit control state
  private touchJoyX = 0;
  private touchJoyY = 0;
  private touchBoostHeld = false;
  private touchFireHeld = false;
  private touchFireJustPressed = false;
  private touchUpHeld = false;
  private touchDownHeld = false;
  private touchQuickTurnJustPressed = false;
  private touchDetectedCb: (() => void) | null = null;

  // Gamepad previous-frame button state for edge detection
  private gpPrevFire = false;
  private gpPrevQuickTurn = false;
  private gpPrevPause = false;
  private gpConnected = false;

  private isEditableTarget(target: EventTarget | null): boolean {
    const el = target instanceof HTMLElement ? target : document.activeElement;
    if (!(el instanceof HTMLElement)) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  private readonly onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.isEditableTarget(e.target)) {
      // Let Escape pass through so user can still close the comms drawer if desired
      if (code === 'Escape') {
        this.justPressedKeys.add(code);
      }
      return;
    }
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (!this.heldKeys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.heldKeys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('[data-touch-control]') ||
        target.closest('[data-comms-drawer]') ||
        target.closest('[data-modal-choice]'))
    ) {
      return;
    }

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    this.pointerNdcX = (e.clientX / w) * 2 - 1;
    this.pointerNdcY = -((e.clientY / h) * 2 - 1);
    this.pointerMoved = true;
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.touchDetectedCb?.();
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('button') ||
        target.closest('input') ||
        target.closest('form') ||
        target.closest('[data-touch-control]') ||
        target.closest('[data-comms-drawer]') ||
        target.closest('[data-modal-choice]'))
    ) {
      return;
    }
    if (e.button === 0) {
      if (!this.pointerDown) this.pointerJustPressed = true;
      this.pointerDown = true;
    } else if (e.button === 2) {
      this.rightClickJustPressed = true;
    }
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) {
      this.pointerDown = false;
    }
  };

  private readonly onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.closest('button') || target.closest('[data-comms-drawer]'))) return;
    e.preventDefault();
  };

  private readonly onBlurOrHide = () => {
    this.clearAll();
  };

  setOnTouchDetected(cb: (() => void) | null): void {
    this.touchDetectedCb = cb;
  }

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlurOrHide);
    document.addEventListener('visibilitychange', this.onBlurOrHide);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlurOrHide);
    document.removeEventListener('visibilitychange', this.onBlurOrHide);
  }

  clearAll(): void {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.pointerDown = false;
    this.pointerJustPressed = false;
    this.rightClickJustPressed = false;
    this.touchJoyX = 0;
    this.touchJoyY = 0;
    this.touchBoostHeld = false;
    this.touchFireHeld = false;
    this.touchFireJustPressed = false;
    this.touchUpHeld = false;
    this.touchDownHeld = false;
    this.touchQuickTurnJustPressed = false;
  }

  setTouchJoystick(x: number, y: number): void {
    this.touchJoyX = Math.max(-1, Math.min(1, x));
    this.touchJoyY = Math.max(-1, Math.min(1, y));
    // Cancel mouse-steering drift when player actively uses the touch stick
    if (Math.abs(this.touchJoyX) > 0.01 || Math.abs(this.touchJoyY) > 0.01) {
      this.pointerMoved = false;
    }
  }

  setTouchAction(action: TouchActionName, active: boolean): void {
    switch (action) {
      case 'boost':
        this.touchBoostHeld = active;
        break;
      case 'fire':
        if (active && !this.touchFireHeld) {
          this.touchFireJustPressed = true;
        }
        this.touchFireHeld = active;
        break;
      case 'up':
        this.touchUpHeld = active;
        break;
      case 'down':
        this.touchDownHeld = active;
        break;
    }
  }

  triggerTouchQuickTurn(): void {
    this.touchQuickTurnJustPressed = true;
  }

  getTouchAxes(): { yaw: number; thrust: number; vertical: number } {
    return {
      yaw: this.touchJoyX,
      thrust: this.touchJoyY,
      vertical: (this.touchUpHeld ? 1 : 0) - (this.touchDownHeld ? 1 : 0),
    };
  }

  isBoostHeld(): boolean {
    return (
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      this.touchBoostHeld
    );
  }

  isHeld(code: string): boolean {
    return this.heldKeys.has(code);
  }

  consumeJustPressed(code: string): boolean {
    if (this.justPressedKeys.has(code)) {
      this.justPressedKeys.delete(code);
      return true;
    }
    return false;
  }

  isFiringHeld(): boolean {
    return (
      this.pointerDown ||
      this.touchFireHeld ||
      this.heldKeys.has('Space') ||
      this.heldKeys.has('KeyF') ||
      this.heldKeys.has('KeyJ')
    );
  }

  consumeFireJustPressed(): boolean {
    const fired =
      this.pointerJustPressed ||
      this.touchFireJustPressed ||
      this.consumeJustPressed('Space') ||
      this.consumeJustPressed('KeyF') ||
      this.consumeJustPressed('KeyJ');
    this.pointerJustPressed = false;
    this.touchFireJustPressed = false;
    return fired;
  }

  consumeQuickTurn(): boolean {
    const flipped =
      this.rightClickJustPressed ||
      this.touchQuickTurnJustPressed ||
      this.consumeJustPressed('KeyQ');
    this.rightClickJustPressed = false;
    this.touchQuickTurnJustPressed = false;
    return flipped;
  }

  getPointerNdc(): { x: number; y: number; clientX: number; clientY: number; active: boolean } {
    return {
      x: this.pointerNdcX,
      y: this.pointerNdcY,
      clientX: this.pointerClientX,
      clientY: this.pointerClientY,
      active: this.pointerMoved,
    };
  }

  pollGamepad(): GamepadFrameState {
    const empty: GamepadFrameState = {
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
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      this.gpConnected = false;
      return empty;
    }
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      this.gpConnected = false;
      this.gpPrevFire = false;
      this.gpPrevQuickTurn = false;
      this.gpPrevPause = false;
      return empty;
    }
    this.gpConnected = true;

    const btn = (idx: number) => Boolean(pad!.buttons[idx]?.pressed);
    const val = (idx: number) => pad!.buttons[idx]?.value ?? 0;

    const yaw = applyAxisDeadzone(pad.axes[0] ?? 0);
    const thrust = -applyAxisDeadzone(pad.axes[1] ?? 0);
    const pitch = -applyAxisDeadzone(pad.axes[3] ?? 0);

    const boostHeld = val(6) > 0.25 || btn(4);
    const fireHeld = val(7) > 0.25 || btn(0);
    const quickTurnHeld = btn(5) || btn(1);
    const pauseHeld = btn(9);

    const fireJustPressed = fireHeld && !this.gpPrevFire;
    const quickTurnJustPressed = quickTurnHeld && !this.gpPrevQuickTurn;
    const pauseJustPressed = pauseHeld && !this.gpPrevPause;

    this.gpPrevFire = fireHeld;
    this.gpPrevQuickTurn = quickTurnHeld;
    this.gpPrevPause = pauseHeld;

    return {
      connected: true,
      yaw,
      thrust,
      pitch,
      boostHeld,
      fireHeld,
      fireJustPressed,
      quickTurnJustPressed,
      pauseJustPressed,
    };
  }

  isGamepadConnected(): boolean {
    return this.gpConnected;
  }

  triggerHaptic(durationMs: number, strong = 0.45, weak = 0.25): void {
    if (!this.gpConnected || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    try {
      const pad = navigator.getGamepads().find((p) => p?.connected) as
        | (Gamepad & {
            vibrationActuator?: {
              playEffect?: (
                type: string,
                params: { duration: number; strongMagnitude: number; weakMagnitude: number },
              ) => Promise<unknown>;
            };
          })
        | undefined;
      void pad?.vibrationActuator
        ?.playEffect?.('dual-rumble', {
          duration: Math.max(15, Math.min(400, durationMs)),
          strongMagnitude: Math.max(0, Math.min(1, strong)),
          weakMagnitude: Math.max(0, Math.min(1, weak)),
        })
        ?.catch(() => {});
    } catch {
      // Ignore unsupported haptic APIs
    }
  }

  endFrame(): void {
    this.justPressedKeys.clear();
    this.pointerJustPressed = false;
    this.rightClickJustPressed = false;
    this.touchFireJustPressed = false;
    this.touchQuickTurnJustPressed = false;
  }
}
