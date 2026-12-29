import type { GameMode, RealmId } from './spaceRules';

export type OdysseyChapterNumber = 1 | 2 | 3 | 4 | 5;

export type OdysseyChoiceId = 'science' | 'velocity' | 'harmony' | 'archive';

export type OdysseyBranchId = 'undecided' | 'explorer' | 'vanguard' | 'archivist';

export type OdysseyBranchAffinity = 'explorer' | 'vanguard' | 'archivist';

export interface OdysseyBranchDef {
  readonly id: OdysseyBranchId;
  readonly badge: string;
  readonly title: string;
  readonly colorCss: string;
  readonly finaleTitle: string;
  readonly finaleEpilogue: string;
  readonly chapterFlavor: Readonly<Partial<Record<OdysseyChapterNumber, string>>>;
}

export interface AiWaypointTarget {
  readonly label: string;
  readonly kind: 'planet' | 'portal' | 'signal';
}

export interface OdysseyChoiceOption {
  readonly id: OdysseyChoiceId;
  readonly keyHint: '1' | '2';
  readonly title: string;
  readonly tagline: string;
  readonly effectLabel: string;
  readonly narrativeSummary: string;
  readonly branchAffinity: OdysseyBranchAffinity;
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
  readonly branch: OdysseyBranchId;
  readonly branchPoints: Readonly<Record<OdysseyBranchAffinity, number>>;
  readonly decodedAiSignals: number;
  readonly activeAiWaypoint: AiWaypointTarget | null;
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

export const ODYSSEY_BRANCHES: Readonly<Record<OdysseyBranchId, OdysseyBranchDef>> = {
  undecided: {
    id: 'undecided',
    badge: 'ROTA BELİRLENİYOR',
    title: 'Özgür Kaptan Rotası',
    colorCss: '#38d9f5',
    finaleTitle: 'SAMANYOLU YOLCUSU',
    finaleEpilogue:
      'ASTRAEA-IX dört galaktik kolu aşarak merkeze ulaştı; senin seçimlerin yeni nesil yıldız kaptanlarına ilk haritayı bıraktı.',
    chapterFlavor: {},
  },
  explorer: {
    id: 'explorer',
    badge: 'KAŞİF YOLU',
    title: 'Yıldız Haritacısı Doktrini',
    colorCss: '#38d9f5',
    finaleTitle: 'YILDIZ HARİTACISI FİNALİ',
    finaleEpilogue:
      'Kadim sinyalin bir silah değil, Samanyolu’nun dört kolunu birbirine bağlayan bir astrofizik haritası olduğu ortaya çıktı. ASTRAEA-IX tüm galaksiyi canlı olarak haritalandırdı.',
    chapterFlavor: {
      2: 'Kaşif Rotası: Perseus Kolu’nun kristal spektrumunu çözmek için 2 Kalıntı topla ve Kristal Nebula’ya atla',
      4: 'Kaşif Rotası: Kızıl Demirhane’nin nötron radyasyonunu kaydet — 1 yörüngeye gir ve 6 Kalıntı’ya ulaş',
      5: 'Kaşif Rotası: 10 Kalıntı ile Galaktik Çekirdek’teki büyük yıldız haritasını mühürle',
    },
  },
  vanguard: {
    id: 'vanguard',
    badge: 'ÖNCÜ YOLU',
    title: 'Karanlık Madde Öncüsü',
    colorCss: '#f5a623',
    finaleTitle: 'KARANLIK MADDE ÖNCÜSÜ FİNALİ',
    finaleEpilogue:
      'Hiper-itki çekirdeği Yükseliş Kapısı’nda kritik eşiği aştı. ASTRAEA-IX Samanyolu sınırlarını geride bırakıp Andromeda’ya uzanan ilk sıçrama koridorunu açtı.',
    chapterFlavor: {
      2: 'Öncü Rotası: Hiper-itkiyi besleyecek 2 Kalıntı’yı kap ve Kristal Nebula portalından hızla fırlat',
      4: 'Öncü Rotası: Kızıl Demirhane’nin lav fırtınalarını yar — 1 yörüngeyi geç ve 6 Kalıntı’ya ulaş',
      5: 'Öncü Rotası: 10 Kalıntı ile Yükseliş Çekirdeği’ni ateşle ve galaksi ötesi koridoru aç',
    },
  },
  archivist: {
    id: 'archivist',
    badge: 'ARŞİV YOLU',
    title: 'Samanyolu Koruyucusu',
    colorCss: '#c58cff',
    finaleTitle: 'SAMANYOLU KORUYUCUSU FİNALİ',
    finaleEpilogue:
      'Dört koldan toplanan kristal bellekler Kadim Çekirdek’te tek bir koroya dönüştü. ASTRAEA-IX artık Samanyolu’nun tüm unutulmuş uygarlıklarının yaşayan hafızası.',
    chapterFlavor: {
      2: 'Arşiv Rotası: Kadim yankıyı korumak için 2 Kalıntı’yı topla ve Kristal Nebula’nın korosuna katıl',
      4: 'Arşiv Rotası: Kızıl Demirhane’deki sönmüş yıldız kayıtlarını kurtar — 1 yörüngeye gir ve 6 Kalıntı’ya ulaş',
      5: 'Arşiv Rotası: 10 Kalıntı ile Yükseliş Çekirdeği’nde Samanyolu’nun kadim hafızasını uyandır',
    },
  },
};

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
        tagline: 'Derin uzay rezonans antenlerini genişletir ve Kaşif Yolunu açar.',
        effectLabel: 'Kaşif Yolu · +25% Tarayıcı · +400 Puan',
        narrativeSummary: 'Bölüm I: Bilim Protokolü seçildi (Kaşif Yolu · Genişletilmiş Tarayıcı)',
        branchAffinity: 'explorer',
        scannerRangeBonus: 0.25,
        speedBonus: 0,
        bonusScore: 400,
      },
      {
        id: 'velocity',
        keyHint: '2',
        title: 'YILDIZ İTKİSİ PROTOKOLÜ',
        tagline: 'İyon motorlarına kuantum yakıt enjekte eder ve Öncü Yolunu açar.',
        effectLabel: 'Öncü Yolu · +18% Hız · +400 Puan',
        narrativeSummary: 'Bölüm I: Yıldız İtkisi Protokolü seçildi (Öncü Yolu · Hızlı İyon Sürüşü)',
        branchAffinity: 'vanguard',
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
        effectLabel: 'Kaşif Dengesi · +12% Hız · +15% Tarayıcı · +600 Puan',
        narrativeSummary: 'Bölüm III: Harmonik Yankı seçildi (Dengeli Motor ve Sensör Rezonansı)',
        branchAffinity: 'explorer',
        scannerRangeBonus: 0.15,
        speedBonus: 0.12,
        bonusScore: 600,
      },
      {
        id: 'archive',
        keyHint: '2',
        title: 'DERİN UZAY ARŞİVİ',
        tagline: 'Kristal belleği tümüyle ASTRAEA-IX kozmik kaydına işler ve Arşiv Yolunu açar.',
        effectLabel: 'Arşiv Yolu · +1200 Odise Puanı · Koruyucu Finali',
        narrativeSummary: 'Bölüm III: Derin Uzay Arşivi seçildi (Arşiv Yolu · Kadim Kristal Bellek)',
        branchAffinity: 'archivist',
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
      andromeda: [],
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
    branch: 'undecided',
    branchPoints: {
      explorer: 0,
      vanguard: 0,
      archivist: 0,
    },
    decodedAiSignals: 0,
    activeAiWaypoint: null,
    scannerRangeMult: 1,
    speedMult: 1,
    bonusScoreAwarded: 0,
  };
}

export function getOdysseyBranchDef(branch: OdysseyBranchId): OdysseyBranchDef {
  return ODYSSEY_BRANCHES[branch];
}

export function resolveDominantBranch(
  points: Readonly<Record<OdysseyBranchAffinity, number>>,
  currentBranch: OdysseyBranchId,
): OdysseyBranchId {
  const entries: readonly [OdysseyBranchAffinity, number][] = [
    ['explorer', points.explorer],
    ['vanguard', points.vanguard],
    ['archivist', points.archivist],
  ];
  let bestId: OdysseyBranchAffinity = 'explorer';
  let bestVal = 0;
  for (const [id, val] of entries) {
    if (val > bestVal) {
      bestVal = val;
      bestId = id;
    }
  }
  if (bestVal <= 0) return 'undecided';
  if (currentBranch !== 'undecided' && points[currentBranch] === bestVal) {
    return currentBranch;
  }
  return bestId;
}

export function getOdysseyChapterDef(chapter: OdysseyChapterNumber): OdysseyChapterDef {
  return ODYSSEY_CHAPTERS[chapter - 1];
}

export function getOdysseyObjectiveText(state: OdysseyState, mode: GameMode): string {
  if (state.odysseyCompleted) {
    const branchDef = getOdysseyBranchDef(state.branch);
    return `${branchDef.finaleTitle} · Özgür Keşif`;
  }
  const branchDef = getOdysseyBranchDef(state.branch);
  const flavor = branchDef.chapterFlavor[state.chapter];
  if (flavor) return flavor;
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

export interface OrbitApproachMetrics {
  captureRadius: number;
  scanRadius: number;
  guideRadius: number;
  remainingToOrbit: number;
  inOrbit: boolean;
  inScanRange: boolean;
  withinGuideRange: boolean;
  progress: number;
}

/**
 * Orbital entry radius around a planet center (generous enough to match
 * visual proximity around giant procedural planets).
 */
export function getPlanetOrbitCaptureRadius(planetRadius: number): number {
  return planetRadius * 2.55;
}

/**
 * Outer orbital telemetry radius where triggering the Cosmic Scanner pulse
 * can also lock and discover the planet's orbit.
 */
export function getPlanetOrbitScanRadius(planetRadius: number): number {
  return planetRadius * 3.4;
}

/**
 * Computes pure orbital approach guidance metrics for the HUD & 3D ring.
 */
export function evaluateOrbitApproach(
  distanceToCenter: number,
  planetRadius: number,
): OrbitApproachMetrics {
  const safeRadius = Math.max(1, planetRadius);
  const captureRadius = getPlanetOrbitCaptureRadius(safeRadius);
  const scanRadius = getPlanetOrbitScanRadius(safeRadius);
  const guideRadius = safeRadius * 7.8;
  const remainingToOrbit = Math.max(0, distanceToCenter - captureRadius);
  const span = Math.max(1, guideRadius - captureRadius);
  const progress = Math.max(0, Math.min(1, 1 - remainingToOrbit / span));

  return {
    captureRadius,
    scanRadius,
    guideRadius,
    remainingToOrbit,
    inOrbit: distanceToCenter <= captureRadius,
    inScanRange: distanceToCenter <= scanRadius,
    withinGuideRange: distanceToCenter <= guideRadius,
    progress,
  };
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

  const nextBranchPoints: Record<OdysseyBranchAffinity, number> = {
    ...state.branchPoints,
    [option.branchAffinity]: state.branchPoints[option.branchAffinity] + 2,
  };
  const nextBranch = resolveDominantBranch(nextBranchPoints, state.branch);

  const nextState: OdysseyState = {
    ...state,
    pendingChoice: null,
    choicesTaken: [...state.choicesTaken, option.id],
    choiceSummaries: [...state.choiceSummaries, option.narrativeSummary],
    branch: nextBranch,
    branchPoints: nextBranchPoints,
    scannerRangeMult: Number((state.scannerRangeMult + option.scannerRangeBonus).toFixed(3)),
    speedMult: Number((state.speedMult + option.speedBonus).toFixed(3)),
    bonusScoreAwarded: state.bonusScoreAwarded + option.bonusScore,
  };

  return { state: nextState, chosen: option };
}

export function applyAiBranchInfluence(
  state: OdysseyState,
  affinity: OdysseyBranchAffinity,
  weight = 1,
): { readonly state: OdysseyState; readonly branchChanged: boolean } {
  const nextPoints: Record<OdysseyBranchAffinity, number> = {
    ...state.branchPoints,
    [affinity]: state.branchPoints[affinity] + Math.max(1, weight),
  };
  const nextBranch = resolveDominantBranch(nextPoints, state.branch);
  return {
    state: {
      ...state,
      branch: nextBranch,
      branchPoints: nextPoints,
    },
    branchChanged: nextBranch !== state.branch,
  };
}

export function setOdysseyAiWaypoint(
  state: OdysseyState,
  waypoint: AiWaypointTarget | null,
): OdysseyState {
  return {
    ...state,
    activeAiWaypoint: waypoint,
  };
}

export function recordAiSignalDecoded(state: OdysseyState): OdysseyState {
  return {
    ...state,
    decodedAiSignals: state.decodedAiSignals + 1,
    activeAiWaypoint:
      state.activeAiWaypoint?.kind === 'signal' ? null : state.activeAiWaypoint,
  };
}

