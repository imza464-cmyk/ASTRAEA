import type { GameMode, RealmId } from './spaceRules';

export type OdysseyChapterNumber = 1 | 2 | 3 | 4 | 5;

export type OdysseyChoiceId = 'science' | 'velocity' | 'harmony' | 'archive';

export interface OdysseyChoiceOption {
  readonly id: OdysseyChoiceId;
  readonly keyHint: '1' | '2';
  readonly title: string;
  readonly tagline: string;
  readonly effectLabel: string;
  readonly narrativeSummary: string;
  readonly scannerRangeBonus: number;
  readonly speedBonus: number;
  readonly bonusScore: number;
}

export interface OdysseyChoicePrompt {
  readonly id: 'chapter1_protocol' | 'chapter3_resonance';
  readonly chapterNumber: OdysseyChapterNumber;
  readonly kicker: string;
  readonly title: string;
  readonly prompt: string;
  readonly options: readonly [OdysseyChoiceOption, OdysseyChoiceOption];
}

export interface OdysseyChapterDef {
  readonly number: OdysseyChapterNumber;
  readonly roman: string;
  readonly title: string;
  readonly realmHint: RealmId;
  readonly prologue: string;
  readonly exploreObjective: string;
  readonly combatObjective: string;
  readonly completionNote: string;
}

export interface OdysseyState {
  readonly chapter: OdysseyChapterNumber;
  readonly completedChapters: readonly OdysseyChapterNumber[];
  readonly visitedPlanetsByRealm: Readonly<Record<RealmId, readonly string[]>>;
  readonly visitedPlanetTotal: number;
  readonly relicsCollected: number;
  readonly wondersDiscovered: number;
  readonly currentRealm: RealmId;
  readonly ascentCompleted: boolean;
  readonly odysseyCompleted: boolean;
  readonly choicesTaken: readonly OdysseyChoiceId[];
  readonly choiceSummaries: readonly string[];
  readonly pendingChoice: OdysseyChoicePrompt | null;
  readonly scannerRangeMult: number;
  readonly speedMult: number;
  readonly bonusScoreAwarded: number;
}

export interface OdysseyProgressSnapshot {
  readonly realm: RealmId;
  readonly mode: GameMode;
  readonly totalRelicsCollected: number;
  readonly totalWondersDiscovered: number;
  readonly ascentCompleted?: boolean;
}

export interface OdysseyTransitionResult {
  readonly state: OdysseyState;
  readonly advancedChapter: OdysseyChapterDef | null;
  readonly unlockedChoice: OdysseyChoicePrompt | null;
  readonly odysseyCompletedNow: boolean;
}

export const ODYSSEY_CHAPTERS: readonly OdysseyChapterDef[] = [
  {
    number: 1,
    roman: 'I',
    title: 'ORİON’DAN UYANIŞ',
    realmHint: 'helios',
    prologue:
      'ASTRAEA-IX uyanıyor. Orion Kolu’ndaki Helios Eşiği’nde ilk gezegen yörüngesine yaklaş ve kadim sinyali tara.',
    exploreObjective: 'Helios Eşiği’nde 1 gezegen yörüngesi keşfet ve 1 Kozmik Anıt tara',
    combatObjective: 'Helios Eşiği’nde 1 gezegen yörüngesine gir ve 1 Galaksi Kalıntısı topla',
    completionNote:
      'Orion Kolu’nun ilk yankısı çözüldü. Kaptan Protokolü gemi sistemlerine yüklenmeye hazır.',
  },
  {
    number: 2,
    roman: 'II',
    title: 'HALKALARIN FISILTISI',
    realmHint: 'crystal',
    prologue:
      'Yıldız Kalıntıları Perseus Kolu’na uzanan sıçrama kapısını aydınlatıyor. En az 2 kalıntı toplayıp Kristal Nebula’ya geç.',
    exploreObjective: '2 Galaksi Kalıntısı topla ve Kristal Nebula portalından atla',
    combatObjective: '2 Galaksi Kalıntısı topla ve Kristal Nebula portalından atla',
    completionNote:
      'Perseus Kolu’nun zümrüt kristalleri arasında yeni bir yıldız haritası belirdi.',
  },
  {
    number: 3,
    roman: 'III',
    title: 'PERSEUS’UN ZÜMRÜT ŞARKISI',
    realmHint: 'crystal',
    prologue:
      'Kristal Nebula’nın buzlu ve okyanus dünyaları kadim bir armoni yayıyor. Bir gezegen yörüngesini ziyaret et ve keşfini derinleştir.',
    exploreObjective: 'Kristal Nebula’da 1 gezegen yörüngesi ziyaret et ve 3 Kozmik Anıt’a ulaş',
    combatObjective: 'Kristal Nebula’da 1 gezegen yörüngesi ziyaret et ve 4 Kalıntı’ya ulaş',
    completionNote:
      'Nebulanın kristal yankısı ASTRAEA-IX’in çekirdeğiyle rezonansa girdi.',
  },
  {
    number: 4,
    roman: 'IV',
    title: 'YAY KOLUNUN ATEŞİ',
    realmHint: 'forge',
    prologue:
      'Kızıl Demirhane’nin lav dünyaları ve nötron fırtınaları seni bekliyor. Demirhane’ye geç, bir yörüngeye gir ve 6 kalıntıya ulaş.',
    exploreObjective: 'Kızıl Demirhane’de 1 gezegen yörüngesi ziyaret et ve 6 Kalıntı’ya ulaş',
    combatObjective: 'Kızıl Demirhane’de 1 gezegen yörüngesi ziyaret et ve 6 Kalıntı’ya ulaş',
    completionNote:
      'Yay Kolu’nun alevli haritası tamamlandı. Samanyolu’nun kalbine giden rota açılıyor.',
  },
  {
    number: 5,
    roman: 'V',
    title: 'GALAKTİK MERKEZİN TACI',
    realmHint: 'citadel',
    prologue:
      'Kadim Çekirdek’tesin. 10 Galaksi Kalıntısını tamamla ve Yükseliş Çekirdeği’nden geçerek ASTRAEA Odisesi’ni ölümsüzleştir.',
    exploreObjective: '10 Galaksi Kalıntısı ile Kadim Çekirdek’teki Yükseliş Çekirdeği’ne gir',
    combatObjective: '10 Galaksi Kalıntısı ile Kadim Çekirdek’teki Yükseliş Çekirdeği’ne gir',
    completionNote:
      'Samanyolu’nun dört kolu birleşti. ASTRAEA-IX ve Kaptan, kozmik tarihe adını yazdırdı.',
  },
] as const;

export const ODYSSEY_CHOICE_PROMPTS: Readonly<
  Record<'chapter1_protocol' | 'chapter3_resonance', OdysseyChoicePrompt>
> = {
  chapter1_protocol: {
    id: 'chapter1_protocol',
    chapterNumber: 1,
    kicker: 'BÖLÜM I KARARI · KAPTAN PROTOKOLÜ',
    title: 'ASTRAEA-IX ÇEKİRDEK YÖNELİMİ',
    prompt:
      'Orion Kolu’ndan ilk veri akışı alındı. Geminin ana çekirdeğini hangi keşif doktrinine göre kalibre edeceksin?',
    options: [
      {
        id: 'science',
        keyHint: '1',
        title: 'BİLİM PROTOKOLÜ',
        tagline: 'Derin uzay rezonans antenlerini genişletir.',
        effectLabel: '+25% Kozmik Tarayıcı Menzili · +400 Puan',
        narrativeSummary: 'Bölüm I: Bilim Protokolü seçildi (Genişletilmiş Derin Uzay Tarayıcısı)',
        scannerRangeBonus: 0.25,
        speedBonus: 0,
        bonusScore: 400,
      },
      {
        id: 'velocity',
        keyHint: '2',
        title: 'YILDIZ İTKİSİ PROTOKOLÜ',
        tagline: 'İyon motorlarına kuantum yakıt enjekte eder.',
        effectLabel: '+18% Seyir & Hiper-İtki Hızı · +400 Puan',
        narrativeSummary: 'Bölüm I: Yıldız İtkisi Protokolü seçildi (Yüksek Hızlı İyon Sürüşü)',
        scannerRangeBonus: 0,
        speedBonus: 0.18,
        bonusScore: 400,
      },
    ],
  },
  chapter3_resonance: {
    id: 'chapter3_resonance',
    chapterNumber: 3,
    kicker: 'BÖLÜM III KARARI · PERSEUS REZONANSI',
    title: 'KRİSTAL ŞARKININ YANKISI',
    prompt:
      'Perseus Kolu’ndaki kadim kristal yapılar gemi bilinciyle eşleşti. Bu enerjiyi nasıl yönlendirmek istersin?',
    options: [
      {
        id: 'harmony',
        keyHint: '1',
        title: 'HARMONİK YANKI',
        tagline: 'Motor ve sensör sistemlerini ortak bir frekansta dengeler.',
        effectLabel: '+12% Hız · +15% Tarayıcı · +600 Puan',
        narrativeSummary: 'Bölüm III: Harmonik Yankı seçildi (Dengeli Motor ve Sensör Rezonansı)',
        scannerRangeBonus: 0.15,
        speedBonus: 0.12,
        bonusScore: 600,
      },
      {
        id: 'archive',
        keyHint: '2',
        title: 'DERİN UZAY ARŞİVİ',
        tagline: 'Kristal belleği tümüyle ASTRAEA-IX kozmik kaydına işler.',
        effectLabel: '+1200 Odise Puanı · Arşiv Onuru',
        narrativeSummary: 'Bölüm III: Derin Uzay Arşivi seçildi (Kadim Kristal Bellek Kaydedildi)',
        scannerRangeBonus: 0,
        speedBonus: 0,
        bonusScore: 1200,
      },
    ],
  },
};

export function createInitialOdysseyState(): OdysseyState {
  return {
    chapter: 1,
    completedChapters: [],
    visitedPlanetsByRealm: {
      helios: [],
      crystal: [],
      forge: [],
      citadel: [],
    },
    visitedPlanetTotal: 0,
    relicsCollected: 0,
    wondersDiscovered: 0,
    currentRealm: 'helios',
    ascentCompleted: false,
    odysseyCompleted: false,
    choicesTaken: [],
    choiceSummaries: [],
    pendingChoice: null,
    scannerRangeMult: 1,
    speedMult: 1,
    bonusScoreAwarded: 0,
  };
}

export function getOdysseyChapterDef(chapter: OdysseyChapterNumber): OdysseyChapterDef {
  return ODYSSEY_CHAPTERS[chapter - 1];
}

export function getOdysseyObjectiveText(state: OdysseyState, mode: GameMode): string {
  if (state.odysseyCompleted) {
    return 'Samanyolu Odisesi Tamamlandı · Özgür Keşif';
  }
  const def = getOdysseyChapterDef(state.chapter);
  return mode === 'explore' ? def.exploreObjective : def.combatObjective;
}

export function getOdysseyProgressRatio(state: OdysseyState, mode: GameMode): number {
  if (state.odysseyCompleted) return 1;
  switch (state.chapter) {
    case 1: {
      const p1 = state.visitedPlanetsByRealm.helios.length >= 1 ? 0.5 : 0;
      const p2 =
        mode === 'explore'
          ? Math.min(1, state.wondersDiscovered / 1) * 0.5
          : Math.min(1, state.relicsCollected / 1) * 0.5;
      return Math.min(1, p1 + p2);
    }
    case 2: {
      const r = Math.min(1, state.relicsCollected / 2) * 0.6;
      const arrived = state.currentRealm === 'crystal' ? 0.4 : 0;
      return Math.min(1, r + arrived);
    }
    case 3: {
      const p = state.visitedPlanetsByRealm.crystal.length >= 1 ? 0.5 : 0;
      const goal =
        mode === 'explore'
          ? Math.min(1, state.wondersDiscovered / 3) * 0.5
          : Math.min(1, state.relicsCollected / 4) * 0.5;
      return Math.min(1, p + goal);
    }
    case 4: {
      const p = state.visitedPlanetsByRealm.forge.length >= 1 ? 0.45 : 0;
      const r = Math.min(1, state.relicsCollected / 6) * 0.55;
      return Math.min(1, p + r);
    }
    case 5: {
      const r = Math.min(1, state.relicsCollected / 10) * 0.8;
      const realmBonus = state.currentRealm === 'citadel' ? 0.15 : 0;
      return Math.min(0.95, r + realmBonus);
    }
  }
}

export function getAllVisitedPlanetNames(state: OdysseyState): string[] {
  return [
    ...state.visitedPlanetsByRealm.helios,
    ...state.visitedPlanetsByRealm.crystal,
    ...state.visitedPlanetsByRealm.forge,
    ...state.visitedPlanetsByRealm.citadel,
  ];
}

function isChapterMet(state: OdysseyState, chapter: OdysseyChapterNumber, mode: GameMode): boolean {
  switch (chapter) {
    case 1: {
      const hasOrbit = state.visitedPlanetsByRealm.helios.length >= 1;
      const hasScanOrRelic =
        mode === 'explore' ? state.wondersDiscovered >= 1 : state.relicsCollected >= 1;
      return hasOrbit && hasScanOrRelic;
    }
    case 2:
      return state.relicsCollected >= 2 && state.currentRealm === 'crystal';
    case 3: {
      const hasCrystalOrbit = state.visitedPlanetsByRealm.crystal.length >= 1;
      const hasGoal =
        mode === 'explore' ? state.wondersDiscovered >= 3 : state.relicsCollected >= 4;
      return hasCrystalOrbit && hasGoal;
    }
    case 4:
      return state.visitedPlanetsByRealm.forge.length >= 1 && state.relicsCollected >= 6;
    case 5:
      return state.ascentCompleted;
  }
}

function evaluateProgression(
  baseState: OdysseyState,
  mode: GameMode,
): OdysseyTransitionResult {
  if (baseState.odysseyCompleted) {
    return {
      state: baseState,
      advancedChapter: null,
      unlockedChoice: null,
      odysseyCompletedNow: false,
    };
  }

  let current = baseState;
  let lastCompletedDef: OdysseyChapterDef | null = null;
  let unlockedChoice: OdysseyChoicePrompt | null = null;
  let odysseyCompletedNow = false;

  // Evaluate at most one or chained chapter completions (stopping if a Captain Choice needs player input)
  while (!current.odysseyCompleted && !current.pendingChoice) {
    const ch = current.chapter;
    if (!isChapterMet(current, ch, mode)) break;

    const completedDef = getOdysseyChapterDef(ch);
    lastCompletedDef = completedDef;
    const completedChapters = current.completedChapters.includes(ch)
      ? current.completedChapters
      : [...current.completedChapters, ch];

    if (ch === 5) {
      current = {
        ...current,
        completedChapters,
        odysseyCompleted: true,
      };
      odysseyCompletedNow = true;
      break;
    }

    const nextChapter = (ch + 1) as OdysseyChapterNumber;
    let nextPendingChoice: OdysseyChoicePrompt | null = null;
    if (
      ch === 1 &&
      !current.choicesTaken.includes('science') &&
      !current.choicesTaken.includes('velocity')
    ) {
      nextPendingChoice = ODYSSEY_CHOICE_PROMPTS.chapter1_protocol;
      unlockedChoice = nextPendingChoice;
    } else if (
      ch === 3 &&
      !current.choicesTaken.includes('harmony') &&
      !current.choicesTaken.includes('archive')
    ) {
      nextPendingChoice = ODYSSEY_CHOICE_PROMPTS.chapter3_resonance;
      unlockedChoice = nextPendingChoice;
    }

    current = {
      ...current,
      chapter: nextChapter,
      completedChapters,
      pendingChoice: nextPendingChoice,
    };

    if (nextPendingChoice) break;
  }

  return {
    state: current,
    advancedChapter: lastCompletedDef,
    unlockedChoice,
    odysseyCompletedNow,
  };
}

export function recordPlanetOrbitVisit(
  state: OdysseyState,
  realm: RealmId,
  planetName: string,
  mode: GameMode,
): OdysseyTransitionResult & { readonly firstTimeForPlanet: boolean } {
  const existing = state.visitedPlanetsByRealm[realm];
  if (existing.includes(planetName)) {
    return {
      state,
      advancedChapter: null,
      unlockedChoice: null,
      odysseyCompletedNow: false,
      firstTimeForPlanet: false,
    };
  }

  const nextVisitedByRealm: Record<RealmId, readonly string[]> = {
    ...state.visitedPlanetsByRealm,
    [realm]: [...existing, planetName],
  };
  const updated: OdysseyState = {
    ...state,
    currentRealm: realm,
    visitedPlanetsByRealm: nextVisitedByRealm,
    visitedPlanetTotal: state.visitedPlanetTotal + 1,
  };

  const prog = evaluateProgression(updated, mode);
  return {
    ...prog,
    firstTimeForPlanet: true,
  };
}

export function syncOdysseyProgress(
  state: OdysseyState,
  snapshot: OdysseyProgressSnapshot,
): OdysseyTransitionResult {
  const updated: OdysseyState = {
    ...state,
    currentRealm: snapshot.realm,
    relicsCollected: Math.max(state.relicsCollected, snapshot.totalRelicsCollected),
    wondersDiscovered: Math.max(state.wondersDiscovered, snapshot.totalWondersDiscovered),
    ascentCompleted: state.ascentCompleted || Boolean(snapshot.ascentCompleted),
  };
  return evaluateProgression(updated, snapshot.mode);
}

export function applyOdysseyChoice(
  state: OdysseyState,
  choiceId: OdysseyChoiceId,
): {
  readonly state: OdysseyState;
  readonly chosen: OdysseyChoiceOption | null;
} {
  const prompt = state.pendingChoice;
  if (!prompt) {
    return { state, chosen: null };
  }
  const option = prompt.options.find((opt) => opt.id === choiceId);
  if (!option) {
    return { state, chosen: null };
  }

  const nextState: OdysseyState = {
    ...state,
    pendingChoice: null,
    choicesTaken: [...state.choicesTaken, option.id],
    choiceSummaries: [...state.choiceSummaries, option.narrativeSummary],
    scannerRangeMult: Number((state.scannerRangeMult + option.scannerRangeBonus).toFixed(3)),
    speedMult: Number((state.speedMult + option.speedBonus).toFixed(3)),
    bonusScoreAwarded: state.bonusScoreAwarded + option.bonusScore,
  };

  return { state: nextState, chosen: option };
}
