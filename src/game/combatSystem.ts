import type { EnemyArchetype } from './spaceRules';

export type CombatLootKind = 'repair' | 'overdrive' | 'missile';

export interface CombatAbilitiesState {
  readonly missileCharges: number;
  readonly maxMissileCharges: number;
  readonly missileRechargeTimer: number;
  readonly missileRechargeDuration: number;
  readonly missileFireCooldown: number;
  readonly empCooldown: number;
  readonly empCooldownDuration: number;
  readonly rollCooldown: number;
  readonly rollCooldownDuration: number;
  readonly rollActiveTimer: number;
  readonly rollDuration: number;
  readonly rollDir: -1 | 1;
  readonly overdriveTimer: number;
  readonly overdriveDuration: number;
}

export const EMP_BLAST_RADIUS = 68;
export const EMP_STUN_SECONDS = 2.6;
export const EMP_DAMAGE = 2;
export const MISSILE_DAMAGE = 4;
export const MISSILE_SPLASH_RADIUS = 11;

export function createCombatAbilitiesState(): CombatAbilitiesState {
  return {
    missileCharges: 3,
    maxMissileCharges: 3,
    missileRechargeTimer: 0,
    missileRechargeDuration: 5.5,
    missileFireCooldown: 0,
    empCooldown: 0,
    empCooldownDuration: 12.0,
    rollCooldown: 0,
    rollCooldownDuration: 2.4,
    rollActiveTimer: 0,
    rollDuration: 0.55,
    rollDir: 1,
    overdriveTimer: 0,
    overdriveDuration: 8.0,
  };
}

export function tickCombatAbilities(
  state: CombatAbilitiesState,
  dt: number,
): CombatAbilitiesState {
  const safeDt = Math.max(0, Math.min(0.25, dt));
  let missileCharges = state.missileCharges;
  let missileRechargeTimer = state.missileRechargeTimer;

  if (missileCharges < state.maxMissileCharges) {
    missileRechargeTimer += safeDt;
    while (
      missileRechargeTimer >= state.missileRechargeDuration &&
      missileCharges < state.maxMissileCharges
    ) {
      missileRechargeTimer -= state.missileRechargeDuration;
      missileCharges += 1;
    }
    if (missileCharges >= state.maxMissileCharges) {
      missileRechargeTimer = 0;
    }
  } else {
    missileRechargeTimer = 0;
  }

  return {
    ...state,
    missileCharges,
    missileRechargeTimer,
    missileFireCooldown: Math.max(0, state.missileFireCooldown - safeDt),
    empCooldown: Math.max(0, state.empCooldown - safeDt),
    rollCooldown: Math.max(0, state.rollCooldown - safeDt),
    rollActiveTimer: Math.max(0, state.rollActiveTimer - safeDt),
    overdriveTimer: Math.max(0, state.overdriveTimer - safeDt),
  };
}

export function tryFireMissile(
  state: CombatAbilitiesState,
): { fired: boolean; state: CombatAbilitiesState } {
  if (state.missileCharges <= 0 || state.missileFireCooldown > 0) {
    return { fired: false, state };
  }
  return {
    fired: true,
    state: {
      ...state,
      missileCharges: state.missileCharges - 1,
      missileFireCooldown: 0.6,
    },
  };
}

export function tryTriggerEmp(
  state: CombatAbilitiesState,
): { triggered: boolean; state: CombatAbilitiesState } {
  if (state.empCooldown > 0) {
    return { triggered: false, state };
  }
  return {
    triggered: true,
    state: {
      ...state,
      empCooldown: state.empCooldownDuration,
    },
  };
}

export function tryTriggerBarrelRoll(
  state: CombatAbilitiesState,
  preferredDir: -1 | 1 = 1,
): { triggered: boolean; state: CombatAbilitiesState } {
  if (state.rollCooldown > 0 || state.rollActiveTimer > 0) {
    return { triggered: false, state };
  }
  return {
    triggered: true,
    state: {
      ...state,
      rollCooldown: state.rollCooldownDuration,
      rollActiveTimer: state.rollDuration,
      rollDir: preferredDir,
    },
  };
}

export function applyCombatLoot(
  state: CombatAbilitiesState,
  kind: CombatLootKind,
): CombatAbilitiesState {
  if (kind === 'overdrive') {
    return {
      ...state,
      overdriveTimer: state.overdriveDuration,
    };
  }
  if (kind === 'missile') {
    const nextCharges = Math.min(state.maxMissileCharges, state.missileCharges + 2);
    return {
      ...state,
      missileCharges: nextCharges,
      missileRechargeTimer: nextCharges >= state.maxMissileCharges ? 0 : state.missileRechargeTimer,
    };
  }
  return state;
}

export function rollCombatLootDrop(
  archetype: EnemyArchetype,
  isBoss: boolean,
  playerHpRatio: number,
  dropRoll01: number,
  kindRoll01: number,
): CombatLootKind | null {
  const dropChance = isBoss ? 1.0 : archetype === 'dreadnought' ? 0.68 : 0.38;
  if (dropRoll01 > dropChance) return null;

  if (isBoss) {
    return playerHpRatio < 0.7 ? 'repair' : 'overdrive';
  }
  const repairThreshold = playerHpRatio < 0.6 ? 0.55 : 0.25;
  if (kindRoll01 < repairThreshold) return 'repair';
  if (kindRoll01 < repairThreshold + 0.35) return 'missile';
  return 'overdrive';
}

export function getEnemyArchetypeLabel(archetype: EnemyArchetype): string {
  switch (archetype) {
    case 'interceptor':
      return 'AVCI DRON';
    case 'orbiter':
      return 'YÖRÜNGE SAVAŞÇISI';
    case 'dreadnought':
      return 'AĞIR DRETNOT';
  }
}
