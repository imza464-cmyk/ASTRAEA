export interface SurvivalState {
  readonly hullDamaged: boolean;
  /** 0 = intact, 1 = light damage, 2 = wing detached, 3 = critical breach */
  readonly damageStage: 0 | 1 | 2 | 3;
  readonly salvageCollected: number;
  readonly salvageRequired: number;
  readonly oxygenTimerSec: number;
  readonly maxOxygenSec: number;
  readonly malfunctionsSurvived: number;
}

export function createInitialSurvivalState(): SurvivalState {
  return {
    hullDamaged: false,
    damageStage: 0,
    salvageCollected: 0,
    salvageRequired: 3,
    oxygenTimerSec: 120,
    maxOxygenSec: 120,
    malfunctionsSurvived: 0,
  };
}

/**
 * Triggers a catastrophic wormhole malfunction that shears off part of the
 * ship's hull/wing and starts a survival repair objective.
 */
export function triggerWormholeMalfunction(state: SurvivalState): SurvivalState {
  return {
    ...state,
    hullDamaged: true,
    damageStage: 3,
    salvageCollected: 0,
    salvageRequired: 3,
    oxygenTimerSec: state.maxOxygenSec,
  };
}

/**
 * Collects one hull salvage piece from a derelict shipwreck, progressively
 * restoring ship integrity and clearing the crisis once all pieces are fitted.
 */
export function applyWreckSalvage(
  state: SurvivalState,
): { repairedNow: boolean; state: SurvivalState } {
  if (!state.hullDamaged) {
    return { repairedNow: false, state };
  }
  const nextCollected = Math.min(state.salvageRequired, state.salvageCollected + 1);
  const remaining = state.salvageRequired - nextCollected;
  if (remaining <= 0) {
    return {
      repairedNow: true,
      state: {
        ...state,
        hullDamaged: false,
        damageStage: 0,
        salvageCollected: 0,
        oxygenTimerSec: state.maxOxygenSec,
        malfunctionsSurvived: state.malfunctionsSurvived + 1,
      },
    };
  }
  const nextStage = Math.min(3, Math.max(1, remaining)) as 1 | 2 | 3;
  return {
    repairedNow: false,
    state: {
      ...state,
      damageStage: nextStage,
      salvageCollected: nextCollected,
      oxygenTimerSec: Math.min(state.maxOxygenSec, state.oxygenTimerSec + 35),
    },
  };
}

/**
 * Ticks emergency hull integrity / reserve oxygen timer while damaged.
 */
export function tickSurvivalState(
  state: SurvivalState,
  dt: number,
): { criticalTick: boolean; state: SurvivalState } {
  if (!state.hullDamaged) {
    return { criticalTick: false, state };
  }
  const safeDt = Math.max(0, Math.min(0.25, dt));
  const nextOxy = Math.max(0, state.oxygenTimerSec - safeDt);
  const criticalTick = nextOxy <= 0 && state.oxygenTimerSec > 0;
  return {
    criticalTick,
    state: {
      ...state,
      oxygenTimerSec: nextOxy,
    },
  };
}

/**
 * Speed multiplier applied to flight when ship hull is sheared off.
 */
export function getSurvivalSpeedMultiplier(state: SurvivalState): number {
  if (!state.hullDamaged) return 1.0;
  if (state.damageStage >= 3) return 0.78;
  if (state.damageStage === 2) return 0.86;
  return 0.93;
}
