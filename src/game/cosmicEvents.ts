import type { RealmId } from './spaceRules';

export type CosmicEventId = 'solar_surge' | 'meteor_shower' | 'ion_storm';

export interface CosmicEventDef {
  readonly id: CosmicEventId;
  readonly title: string;
  readonly subtitle: string;
  readonly durationSec: number;
  readonly accentCss: string;
  readonly accentHex: number;
  readonly voiceLine: string;
}

export interface CosmicEventRuntimeState {
  activeEvent: CosmicEventId | null;
  remainingSec: number;
  nextEventInSec: number;
  eventsExperienced: number;
}

export const COSMIC_EVENTS: Readonly<Record<CosmicEventId, CosmicEventDef>> = {
  solar_surge: {
    id: 'solar_surge',
    title: 'GÜNEŞ PATLAMASI',
    subtitle: 'Hiper-itki tamamen doldu · +250 Puan',
    durationSec: 16,
    accentCss: '#ffb84d',
    accentHex: 0xffb84d,
    voiceLine: 'Dikkat Kaptan. Güneş patlaması yaklaşıyor. İyon rezervleri tam kapasiteye ulaştı.',
  },
  meteor_shower: {
    id: 'meteor_shower',
    title: 'ALTIN METEOR YAĞMURU',
    subtitle: 'Ön alanda 4 altın meteor tespit edildi',
    durationSec: 20,
    accentCss: '#ffd866',
    accentHex: 0xffd866,
    voiceLine: 'Kaptan, ön sektörden altın meteor yağmuru geçiyor. Tarayarak veya toplayarak kredi kazanabilirsiniz.',
  },
  ion_storm: {
    id: 'ion_storm',
    title: 'İYON FIRTINASI',
    subtitle: '+%35 Tarayıcı Menzili · Kalkan Güçlendirmesi',
    durationSec: 18,
    accentCss: '#38e4ff',
    accentHex: 0x38e4ff,
    voiceLine: 'İyon fırtınası algılandı Kaptan. Tarayıcı menzilimiz yüzde otuz beş genişledi.',
  },
};

const REALM_EVENT_POOL: Record<RealmId, readonly [CosmicEventId, CosmicEventId, CosmicEventId]> = {
  helios: ['solar_surge', 'meteor_shower', 'ion_storm'],
  crystal: ['ion_storm', 'meteor_shower', 'solar_surge'],
  forge: ['meteor_shower', 'solar_surge', 'ion_storm'],
  citadel: ['ion_storm', 'solar_surge', 'meteor_shower'],
  andromeda: ['ion_storm', 'meteor_shower', 'solar_surge'],
};

export function createInitialCosmicEventState(): CosmicEventRuntimeState {
  return {
    activeEvent: null,
    remainingSec: 0,
    nextEventInSec: 28,
    eventsExperienced: 0,
  };
}

export function getCosmicEventDef(id: CosmicEventId): CosmicEventDef {
  return COSMIC_EVENTS[id];
}

export function tickCosmicEvents(
  state: CosmicEventRuntimeState,
  dt: number,
  realm: RealmId,
  roll = Math.random(),
): {
  state: CosmicEventRuntimeState;
  startedEvent: CosmicEventId | null;
  endedEvent: CosmicEventId | null;
} {
  const safeDt = Math.max(0, Math.min(dt, 0.2));

  if (state.activeEvent) {
    const remainingSec = state.remainingSec - safeDt;
    if (remainingSec <= 0) {
      return {
        endedEvent: state.activeEvent,
        startedEvent: null,
        state: {
          ...state,
          activeEvent: null,
          remainingSec: 0,
          nextEventInSec: 42,
        },
      };
    }
    return {
      startedEvent: null,
      endedEvent: null,
      state: { ...state, remainingSec },
    };
  }

  const nextEventInSec = state.nextEventInSec - safeDt;
  if (nextEventInSec <= 0) {
    const pool = REALM_EVENT_POOL[realm] ?? REALM_EVENT_POOL.helios;
    const clampedRoll = Math.max(0, Math.min(0.9999, roll));
    const picked = pool[Math.floor(clampedRoll * pool.length)];
    const def = COSMIC_EVENTS[picked];
    return {
      startedEvent: picked,
      endedEvent: null,
      state: {
        activeEvent: picked,
        remainingSec: def.durationSec,
        nextEventInSec: 0,
        eventsExperienced: state.eventsExperienced + 1,
      },
    };
  }

  return {
    startedEvent: null,
    endedEvent: null,
    state: { ...state, nextEventInSec },
  };
}
