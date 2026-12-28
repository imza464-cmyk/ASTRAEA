export type ShipSkinId = 'vanguard' | 'helios_gold' | 'perseus_emerald' | 'crimson_nova';

export type UpgradeId = 'hull' | 'weapon' | 'engine' | 'scanner';

export interface ShipSkinDef {
  readonly id: ShipSkinId;
  readonly name: string;
  readonly description: string;
  readonly cost: number;
  readonly hullHex: number;
  readonly armorHex: number;
  readonly trimHex: number;
  readonly glowHex: number;
  readonly boltHex: number;
  readonly swatchCss: string;
}

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly name: string;
  readonly description: string;
  readonly maxLevel: number;
  readonly costs: readonly [number, number, number];
  readonly effectLabel: (level: number) => string;
}

export interface HangarState {
  credits: number;
  equippedSkin: ShipSkinId;
  ownedSkins: ShipSkinId[];
  upgrades: Record<UpgradeId, number>;
}

export interface ShipBonuses {
  bonusMaxHp: number;
  fireCooldownMult: number;
  twinPlasma: boolean;
  boltDamage: number;
  speedMult: number;
  scannerRangeMult: number;
  scannerCooldownMult: number;
}

export const SHIP_SKINS: readonly ShipSkinDef[] = [
  {
    id: 'vanguard',
    name: 'Öncü Seramik',
    description: 'Standart ASTRAEA-IX görev kaplaması.',
    cost: 0,
    hullHex: 0xd6e1f0,
    armorHex: 0x2c3b57,
    trimHex: 0xf5b038,
    glowHex: 0x22d8ff,
    boltHex: 0x45f0ff,
    swatchCss: 'linear-gradient(135deg, #d6e1f0 0%, #2c3b57 52%, #22d8ff 100%)',
  },
  {
    id: 'helios_gold',
    name: 'Helios Altını',
    description: 'Güneş rüzgarına dayanıklı altın-obsidyen zırh.',
    cost: 450,
    hullHex: 0x252a38,
    armorHex: 0x161922,
    trimHex: 0xffc84a,
    glowHex: 0xffaa2b,
    boltHex: 0xffd15c,
    swatchCss: 'linear-gradient(135deg, #ffd15c 0%, #252a38 55%, #ff8c1a 100%)',
  },
  {
    id: 'perseus_emerald',
    name: 'Perseus Zümrüdü',
    description: 'Kristal Nebula frekansına uyumlu turkuaz gövde.',
    cost: 700,
    hullHex: 0xd8f5ec,
    armorHex: 0x133836,
    trimHex: 0x2ce6a8,
    glowHex: 0x2ce6a8,
    boltHex: 0x62ffd0,
    swatchCss: 'linear-gradient(135deg, #d8f5ec 0%, #133836 52%, #2ce6a8 100%)',
  },
  {
    id: 'crimson_nova',
    name: 'Kızıl Nova',
    description: 'Demirhane ustalarının yüksek enerjili savaş kaplaması.',
    cost: 1000,
    hullHex: 0x2e1722,
    armorHex: 0x1a0c14,
    trimHex: 0xff6b3d,
    glowHex: 0xff4d6d,
    boltHex: 0xff708c,
    swatchCss: 'linear-gradient(135deg, #ff4d6d 0%, #2e1722 54%, #ff8a4c 100%)',
  },
];

export const SHIP_UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'hull',
    name: 'Zırh & Kalkan',
    description: 'Savaş Modunda maksimum gövde kalkanı sayısını artırır.',
    maxLevel: 3,
    costs: [250, 500, 900],
    effectLabel: (lvl) => (lvl === 0 ? 'Standart 5/5' : `+${lvl} Ek Kalkan (${5 + lvl}/${5 + lvl})`),
  },
  {
    id: 'weapon',
    name: 'Plazma Toplar',
    description: 'Atış hızını ve hasarı artırır. Seviye 2’de Çift Plazma açılır.',
    maxLevel: 3,
    costs: [300, 600, 1000],
    effectLabel: (lvl) =>
      lvl === 0
        ? 'Tek Plazma'
        : lvl === 1
          ? '+20% Atış Hızı'
          : lvl === 2
            ? 'Çift Plazma Aktif'
            : 'Çift Plazma · +50% Hasar',
  },
  {
    id: 'engine',
    name: 'İyon İtki',
    description: 'Normal uçuş ve hiper-itki hızını kalıcı olarak yükseltir.',
    maxLevel: 3,
    costs: [250, 500, 850],
    effectLabel: (lvl) => `+${lvl * 10}% Uçuş Hızı`,
  },
  {
    id: 'scanner',
    name: 'Kozmik Tarayıcı',
    description: 'Tarama dalgası menzilini büyütür ve bekleme süresini kısaltır.',
    maxLevel: 3,
    costs: [200, 400, 700],
    effectLabel: (lvl) => `+${lvl * 18}% Menzil · -${lvl * 12}% Bekleme`,
  },
];

const VALID_SKIN_IDS: readonly ShipSkinId[] = SHIP_SKINS.map((s) => s.id);
const VALID_UPGRADE_IDS: readonly UpgradeId[] = ['hull', 'weapon', 'engine', 'scanner'];

export function createDefaultHangar(): HangarState {
  return {
    credits: 300,
    equippedSkin: 'vanguard',
    ownedSkins: ['vanguard'],
    upgrades: {
      hull: 0,
      weapon: 0,
      engine: 0,
      scanner: 0,
    },
  };
}

export function sanitizeHangar(raw: unknown): HangarState {
  const def = createDefaultHangar();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const credits =
    typeof obj.credits === 'number' && Number.isFinite(obj.credits)
      ? Math.max(0, Math.min(99_999_999, Math.round(obj.credits)))
      : def.credits;

  const ownedRaw = Array.isArray(obj.ownedSkins) ? obj.ownedSkins : [];
  const ownedSet = new Set<ShipSkinId>(['vanguard']);
  for (const item of ownedRaw) {
    if (typeof item === 'string' && VALID_SKIN_IDS.includes(item as ShipSkinId)) {
      ownedSet.add(item as ShipSkinId);
    }
  }
  const ownedSkins = Array.from(ownedSet);

  const equippedCandidate =
    typeof obj.equippedSkin === 'string' && VALID_SKIN_IDS.includes(obj.equippedSkin as ShipSkinId)
      ? (obj.equippedSkin as ShipSkinId)
      : 'vanguard';
  const equippedSkin: ShipSkinId = ownedSet.has(equippedCandidate) ? equippedCandidate : 'vanguard';

  const upgObj =
    obj.upgrades && typeof obj.upgrades === 'object'
      ? (obj.upgrades as Record<string, unknown>)
      : {};
  const upgrades: Record<UpgradeId, number> = {
    hull: 0,
    weapon: 0,
    engine: 0,
    scanner: 0,
  };
  for (const key of VALID_UPGRADE_IDS) {
    const val = upgObj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      upgrades[key] = Math.max(0, Math.min(3, Math.floor(val)));
    }
  }

  return { credits, equippedSkin, ownedSkins, upgrades };
}

export function getShipSkinDef(id: ShipSkinId): ShipSkinDef {
  return SHIP_SKINS.find((s) => s.id === id) ?? SHIP_SKINS[0];
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  return SHIP_UPGRADES.find((u) => u.id === id) ?? SHIP_UPGRADES[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = getUpgradeDef(id);
  if (currentLevel < 0 || currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel] ?? null;
}

export function computeShipBonuses(hangar: HangarState): ShipBonuses {
  const hull = Math.max(0, Math.min(3, hangar.upgrades.hull));
  const weapon = Math.max(0, Math.min(3, hangar.upgrades.weapon));
  const engine = Math.max(0, Math.min(3, hangar.upgrades.engine));
  const scanner = Math.max(0, Math.min(3, hangar.upgrades.scanner));

  return {
    bonusMaxHp: hull,
    fireCooldownMult: weapon === 0 ? 1 : weapon === 1 ? 0.82 : weapon === 2 ? 0.78 : 0.72,
    twinPlasma: weapon >= 2,
    boltDamage: weapon >= 3 ? 1.5 : 1,
    speedMult: Number((1 + engine * 0.1).toFixed(2)),
    scannerRangeMult: Number((1 + scanner * 0.18).toFixed(2)),
    scannerCooldownMult: Number(Math.max(0.55, 1 - scanner * 0.12).toFixed(2)),
  };
}

export function awardCredits(hangar: HangarState, amount: number): HangarState {
  if (!Number.isFinite(amount) || amount <= 0) return hangar;
  return {
    ...hangar,
    credits: Math.min(99_999_999, Math.round(hangar.credits + amount)),
  };
}

export function purchaseUpgrade(
  hangar: HangarState,
  id: UpgradeId,
): { hangar: HangarState; ok: boolean; reason?: string } {
  const currentLevel = hangar.upgrades[id] ?? 0;
  const cost = getUpgradeCost(id, currentLevel);
  if (cost === null) {
    return { hangar, ok: false, reason: 'Maksimum seviye.' };
  }
  if (hangar.credits < cost) {
    return { hangar, ok: false, reason: 'Yetersiz kredi.' };
  }
  return {
    ok: true,
    hangar: {
      ...hangar,
      credits: hangar.credits - cost,
      upgrades: {
        ...hangar.upgrades,
        [id]: currentLevel + 1,
      },
    },
  };
}

export function purchaseOrEquipSkin(
  hangar: HangarState,
  id: ShipSkinId,
): { hangar: HangarState; ok: boolean; purchased: boolean; reason?: string } {
  const skin = getShipSkinDef(id);
  if (hangar.ownedSkins.includes(id)) {
    return {
      ok: true,
      purchased: false,
      hangar: {
        ...hangar,
        equippedSkin: id,
      },
    };
  }
  if (hangar.credits < skin.cost) {
    return { hangar, ok: false, purchased: false, reason: 'Yetersiz kredi.' };
  }
  return {
    ok: true,
    purchased: true,
    hangar: {
      ...hangar,
      credits: hangar.credits - skin.cost,
      ownedSkins: [...hangar.ownedSkins, id],
      equippedSkin: id,
    },
  };
}
