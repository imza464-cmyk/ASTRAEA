export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface FloatingOriginState {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly offsetZ: number;
  readonly threshold: number;
  readonly recenterCount: number;
}

export function createFloatingOriginState(threshold = 1600): FloatingOriginState {
  return {
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    threshold: Math.max(200, threshold),
    recenterCount: 0,
  };
}

/**
 * Evaluates whether the local camera/ship position has drifted beyond the
 * floating-origin threshold. Returns the delta shift to apply to local scene
 * coordinates and the updated double-precision world origin offset.
 */
export function evaluateFloatingOriginShift(
  state: FloatingOriginState,
  localPos: Vec3Like,
): { shifted: boolean; shiftX: number; shiftY: number; shiftZ: number; state: FloatingOriginState } {
  const dist = Math.hypot(localPos.x, localPos.y, localPos.z);
  if (dist < state.threshold) {
    return { shifted: false, shiftX: 0, shiftY: 0, shiftZ: 0, state };
  }
  const shiftX = localPos.x;
  const shiftY = localPos.y;
  const shiftZ = localPos.z;
  return {
    shifted: true,
    shiftX,
    shiftY,
    shiftZ,
    state: {
      ...state,
      offsetX: state.offsetX + shiftX,
      offsetY: state.offsetY + shiftY,
      offsetZ: state.offsetZ + shiftZ,
      recenterCount: state.recenterCount + 1,
    },
  };
}

export function toAbsoluteGalacticCoords(
  state: FloatingOriginState,
  localPos: Vec3Like,
): { x: number; y: number; z: number } {
  return {
    x: state.offsetX + localPos.x,
    y: state.offsetY + localPos.y,
    z: state.offsetZ + localPos.z,
  };
}

/**
 * Formats an astronomical distance in meters into readable game units (m / km / AU).
 */
export function formatAstronomicalDistance(meters: number): string {
  const safe = Math.max(0, Number.isFinite(meters) ? meters : 0);
  if (safe >= 1200) {
    return `${(safe / 1200).toFixed(2)} AU`;
  }
  if (safe >= 1000) {
    return `${(safe / 1000).toFixed(2)} km`;
  }
  return `${Math.round(safe)} m`;
}
