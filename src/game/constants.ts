import type {
  AuraDef,
  BestRecords,
  BrowStyle,
  CharacterCustomization,
  EnemyState,
  FightingStyleDef,
  FightingStyleId,
  GloveDef,
  HairStyleId,
  MouthStyle,
  RivalHistoryRecord,
  RivalMatchLogEntry,
  RivalryJournalMap,
  RosterEnemy,
  ScarLocationId,
  ScarRecord,
  TrainingBonusStats,
  TrainingDrillDef,
  TrainingDrillId,
  TrainingMethodDef,
  TrainingMethodId,
  TrainingOutcome,
} from './types';

export const ARENA_HALF_WIDTH = 4.35;
export const ARENA_HALF_DEPTH = 2.65;
export const FIGHTER_BODY_GAP = 0.92;
export const PARRY_WINDOW_FRAMES = 11;
export const COMBO_WINDOW_MS = 400;
export const COMBO_WINDOW_FRAMES = Math.round((COMBO_WINDOW_MS / 1000) * 60);
export const COMBO_BANNER_MS = 1150;
export const COMBO_MULTIPLIER = 1.2;
export const MAX_MATCH_ROUNDS = 3;
export const ROUND_DURATION_SECONDS = 210; // 3 menit 30 detik per ronde
export const ROUND_DURATION_FRAMES = ROUND_DURATION_SECONDS * 60;

export const FIGHTING_STYLES: FightingStyleDef[] = [
  {
    id: 'dempsey',
    name: 'Peek-a-Boo Dempsey',
    subtitle: 'Gaya Warisan Ayah',
    accentColor: '#f59e0b',
    desc: 'Dempsey Smash menembus guard & memulihkan +22 Stamina saat Parry sukses.',
    moveSpeed: 0.088,
    speedMult: 1.0,
    maxHp: 120,
    powerMult: 1.0,
    parryStamina: 22,
    counterBonus: 1.15,
    blockChipMult: 1.0,
  },
  {
    id: 'outboxer',
    name: 'Kilat Out-Boxer',
    subtitle: 'Kecepatan & Counter',
    accentColor: '#38bdf8',
    desc: 'Gerak & pukulan 22% lebih cepat; serangan counter menghasilkan 1.35x DMG.',
    moveSpeed: 0.114,
    speedMult: 1.22,
    maxHp: 110,
    powerMult: 0.95,
    parryStamina: 18,
    counterBonus: 1.35,
    blockChipMult: 1.05,
  },
  {
    id: 'brawler',
    name: 'Brawler Baja',
    subtitle: 'Daya Tahan & Pukulan Berat',
    accentColor: '#ef4444',
    desc: 'HP maks 140, kekuatan pukul +18%, dan menahan 30% lebih banyak chip damage.',
    moveSpeed: 0.078,
    speedMult: 0.92,
    maxHp: 140,
    powerMult: 1.18,
    parryStamina: 16,
    counterBonus: 1.1,
    blockChipMult: 0.7,
  },
];

export const TRAINING_METHODS: TrainingMethodDef[] = [
  {
    id: 'balanced',
    name: 'Kalistenik & Lari',
    subtitle: 'Tubuh Atletis Seimbang',
    desc: 'Postur proporsional seimbang untuk kecepatan, tenaga, dan daya tahan.',
    physique: {
      chestScaleX: 0.82,
      chestScaleZ: 1.12,
      torsoScaleY: 1.0,
      waistScale: 1.0,
      armScale: 1.0,
      shoulderWidth: 0.33,
      legScale: 1.0,
    },
    hpBonus: 0,
    powerMult: 1.0,
    moveMult: 1.0,
    speedMult: 1.0,
    stmRegenBonus: 0,
    blockChipMult: 1.0,
  },
  {
    id: 'heavy',
    name: 'Angkat Beban Berat',
    subtitle: 'Tubuh Kekar Berotot',
    desc: 'Bahu lebar, dada bidang, lengan besar. +25 HP & +16% DMG, gerak lebih berat.',
    physique: {
      chestScaleX: 1.05,
      chestScaleZ: 1.38,
      torsoScaleY: 1.06,
      waistScale: 1.15,
      armScale: 1.34,
      shoulderWidth: 0.42,
      legScale: 1.2,
    },
    hpBonus: 25,
    powerMult: 1.16,
    moveMult: 0.9,
    speedMult: 0.94,
    stmRegenBonus: -0.04,
    blockChipMult: 0.9,
  },
  {
    id: 'lean',
    name: 'Skipping & Shadowbox',
    subtitle: 'Tubuh Ramping Gesit',
    desc: 'Pinggang ramping & otot cepat. +22% kecepatan gerak & regen stamina lebih cepat.',
    physique: {
      chestScaleX: 0.7,
      chestScaleZ: 0.94,
      torsoScaleY: 0.98,
      waistScale: 0.84,
      armScale: 0.84,
      shoulderWidth: 0.28,
      legScale: 0.9,
    },
    hpBonus: -10,
    powerMult: 0.95,
    moveMult: 1.22,
    speedMult: 1.14,
    stmRegenBonus: 0.24,
    blockChipMult: 1.05,
  },
  {
    id: 'iron',
    name: 'Pukulan Kayu & Pasir',
    subtitle: 'Tubuh Padat Baja',
    desc: 'Otot padat & lengan kokoh. +15 HP, +10% kecepatan pukul, dan +20% tahan guard.',
    physique: {
      chestScaleX: 0.95,
      chestScaleZ: 1.25,
      torsoScaleY: 1.02,
      waistScale: 1.06,
      armScale: 1.2,
      shoulderWidth: 0.37,
      legScale: 1.12,
    },
    hpBonus: 15,
    powerMult: 1.08,
    moveMult: 0.98,
    speedMult: 1.1,
    stmRegenBonus: 0.05,
    blockChipMult: 0.8,
  },
];

export const TRAINING_DRILLS: TrainingDrillDef[] = [
  {
    id: 'heavy_bag',
    name: 'Samsak Besi Tengah Malam',
    subtitle: 'Pukulan Berat Tanpa Sarung',
    drillPrompt: 'Tepatkan ritme hantaman saat jarum energi masuk zona emas!',
    mysteryHint: 'Hasil Latihan: ??? (Rahasia — fisik, status, atau risiko cedera)',
    accentColor: '#ef4444',
    speedFactor: 1.0,
  },
  {
    id: 'roadwork',
    name: 'Lari Tangga & Bayangan Hujan',
    subtitle: 'Ketahanan Kaki & Napas',
    drillPrompt: 'Jaga fokus dan tekan saat irama langkah mencapai titik puncak!',
    mysteryHint: 'Hasil Latihan: ??? (Rahasia — hanya terasa setelah selesai)',
    accentColor: '#38bdf8',
    speedFactor: 1.22,
  },
  {
    id: 'blind_spar',
    name: 'Sparring Mata Tertutup',
    subtitle: 'Insting & Refleks Ring',
    drillPrompt: 'Tangkis bayangan pukulan mendadak di zona fokus!',
    mysteryHint: 'Hasil Latihan: ??? (Rahasia — berpeluang membekas luka)',
    accentColor: '#f59e0b',
    speedFactor: 1.34,
  },
  {
    id: 'iron_fist',
    name: 'Tinju Kayu & Pasir Panas',
    subtitle: 'Tempaan Tubuh Baja',
    drillPrompt: 'Hantam tiang kayu secara konsisten tanpa goyah!',
    mysteryHint: 'Hasil Latihan: ??? (Rahasia — tempaan fisik tak terduga)',
    accentColor: '#10b981',
    speedFactor: 1.12,
  },
];

export const SCAR_CATALOG: Record<
  ScarLocationId,
  { label: string; trainingDesc: string; matchDesc: string }
> = {
  left_brow: {
    label: 'Sayatan Alis Kiri',
    trainingDesc: 'Pelipis tergores saat menghantam samsak terlalu keras.',
    matchDesc: 'Alis terbelah oleh pukulan tajam lawan di ring.',
  },
  right_cheek: {
    label: 'Luka Pipi Kanan',
    trainingDesc: 'Terserempet pukulan balik saat sparring mata tertutup.',
    matchDesc: 'Goresan keras di tulang pipi kanan dari pertarungan sengit.',
  },
  nose_bridge: {
    label: 'Perban Tulang Hidung',
    trainingDesc: 'Plester pelindung setelah latihan kontak fisik penuh.',
    matchDesc: 'Hidung lecet dan dipasangi plester pasca benturan keras.',
  },
  lip_split: {
    label: 'Bibir Pecah',
    trainingDesc: 'Bibir robek menggigit pelindung saat menahan beban ekstrem.',
    matchDesc: 'Pukulan telak meninggalkan bekas luka di sudut bibir.',
  },
  forehead_patch: {
    label: 'Perban Pelipis',
    trainingDesc: 'Pelipis memar diperban usai latihan di bawah hujan.',
    matchDesc: 'Benturan uppercut membuat pelipis harus dibalut perban.',
  },
  shoulder_scar: {
    label: 'Bekas Luka Bahu',
    trainingDesc: 'Gesekan tiang kayu dan tali latihan menggores bahu.',
    matchDesc: 'Goresan pertempuran di dada dan bahu dari duel jarak dekat.',
  },
};

export const SKIN_TONES = [
  { label: 'Sawo Cerah', color: '#e6b88a' },
  { label: 'Kuning Langsat', color: '#f3cfb3' },
  { label: 'Sawo Matang', color: '#c68b59' },
  { label: 'Cokelat Gelap', color: '#8d5524' },
];

export const HAIR_OPTIONS: Array<{ id: HairStyleId; label: string }> = [
  { id: 'kaito', label: 'Spiky Penantang' },
  { id: 'sendo', label: 'Puncak Liar' },
  { id: 'miyata', label: 'Rapi Menyamping' },
  { id: 'mashiba', label: 'Poni Tajam' },
  { id: 'volg', label: 'Belah Tengah' },
  { id: 'ricardo', label: 'Mahkota Juara' },
  { id: 'buzz', label: 'Cepak Petarung' },
];

export const BROW_OPTIONS: Array<{ id: BrowStyle; label: string }> = [
  { id: 'determined', label: 'Tekad Kuat' },
  { id: 'fierce', label: 'Garang Liar' },
  { id: 'sharp', label: 'Fokus Tajam' },
  { id: 'menacing', label: 'Dingin Mengancam' },
  { id: 'stoic', label: 'Tenang Juara' },
];

export const MOUTH_OPTIONS: Array<{ id: MouthStyle; label: string }> = [
  { id: 'grit', label: 'Geram Tahan Gigi' },
  { id: 'smirk', label: 'Seringai Percaya Diri' },
  { id: 'calm', label: 'Tenang Fokus' },
  { id: 'snarl', label: 'Ganas Siap Tarung' },
];

export const EYE_COLOR_SWATCHES = [
  '#0f172a',
  '#2563eb',
  '#b45309',
  '#dc2626',
  '#059669',
  '#7c3aed',
];

export const COLOR_SWATCHES = [
  '#dc2626',
  '#2563eb',
  '#f59e0b',
  '#10b981',
  '#7c3aed',
  '#f8fafc',
  '#1e293b',
  '#0f172a',
];

export const DEFAULT_TRAINING_STATS: TrainingBonusStats = {
  hp: 0,
  powerPct: 0,
  speedPct: 0,
  movePct: 0,
  stmRegen: 0,
  guardPct: 0,
  sessions: 0,
};

export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  name: 'Kaito',
  skinColor: '#e6b88a',
  hairStyle: 'kaito',
  hairColor: '#0f172a',
  eyeColor: '#2563eb',
  browStyle: 'determined',
  mouthStyle: 'grit',
  hasHeadband: true,
  headbandColor: '#ef4444',
  shirtColor: '#dc2626',
  trunksColor: '#f8fafc',
  trainingId: 'balanced',
  trainingStats: { ...DEFAULT_TRAINING_STATS },
  scars: [],
  showScars: true,
};

export function getFightingStyle(id: FightingStyleId): FightingStyleDef {
  return FIGHTING_STYLES.find((s) => s.id === id) ?? FIGHTING_STYLES[0];
}

export function getTrainingMethod(id: TrainingMethodId): TrainingMethodDef {
  return TRAINING_METHODS.find((t) => t.id === id) ?? TRAINING_METHODS[0];
}

export function createScarRecord(
  id: ScarLocationId,
  source: 'training' | 'match',
  originDetail: string
): ScarRecord {
  const meta = SCAR_CATALOG[id];
  return {
    id,
    label: meta.label,
    source,
    originDetail,
  };
}

export function addScarIfAvailable(
  existing: ScarRecord[],
  preferredOrder: ScarLocationId[],
  source: 'training' | 'match',
  originDetail: string
): { scars: ScarRecord[]; added: ScarRecord | null } {
  const taken = new Set(existing.map((s) => s.id));
  const candidate = preferredOrder.find((id) => !taken.has(id));
  if (!candidate) {
    return { scars: existing, added: null };
  }
  const added = createScarRecord(candidate, source, originDetail);
  return { scars: [...existing, added], added };
}

/**
 * Executes a mystery training outcome after completing an interactive drill.
 * Outcomes are intentionally unpredictable until the player finishes the drill!
 */
export function rollMysteryTrainingOutcome(
  drillId: TrainingDrillId,
  perfectHits: number,
  totalTargets: number,
  currentCustom: CharacterCustomization
): { nextCustom: CharacterCustomization; outcome: TrainingOutcome } {
  const drill =
    TRAINING_DRILLS.find((d) => d.id === drillId) ?? TRAINING_DRILLS[0];
  const ratio = totalTargets > 0 ? perfectHits / totalTargets : 0;
  const grade: TrainingOutcome['grade'] =
    ratio >= 0.75 ? 'SEMPURNA' : ratio >= 0.4 ? 'BAIK' : 'NEKAT';

  const stats: TrainingBonusStats = {
    ...currentCustom.trainingStats,
    sessions: currentCustom.trainingStats.sessions + 1,
  };
  const statChanges: string[] = [];
  let nextTrainingId = currentCustom.trainingId;
  let newPhysique: TrainingMethodDef | undefined;

  const mult = grade === 'SEMPURNA' ? 1.5 : grade === 'BAIK' ? 1.0 : 0.65;
  const roll = Math.random();

  if (drillId === 'heavy_bag') {
    const pwrGain = Math.max(2, Math.round((4 + Math.random() * 4) * mult));
    const hpGain = Math.max(4, Math.round((6 + Math.random() * 6) * mult));
    stats.powerPct = Math.min(48, stats.powerPct + pwrGain);
    stats.hp = Math.min(70, stats.hp + hpGain);
    statChanges.push(`+${pwrGain}% Tenaga Pukulan`, `+${hpGain} HP Maks`);
    if (roll < 0.55 || currentCustom.trainingId !== 'heavy') {
      if (Math.random() < 0.65) {
        nextTrainingId = 'heavy';
        newPhysique = getTrainingMethod('heavy');
      }
    }
  } else if (drillId === 'roadwork') {
    const moveGain = Math.max(2, Math.round((4 + Math.random() * 4) * mult));
    const stmGain = Number((0.04 * mult + Math.random() * 0.04).toFixed(2));
    stats.movePct = Math.min(40, stats.movePct + moveGain);
    stats.stmRegen = Number(
      Math.min(0.45, stats.stmRegen + stmGain).toFixed(2)
    );
    statChanges.push(
      `+${moveGain}% Kelincahan Gerak`,
      `+${Math.round(stmGain * 100)}% Regen Stamina`
    );
    if (roll < 0.6) {
      nextTrainingId = 'lean';
      newPhysique = getTrainingMethod('lean');
    }
  } else if (drillId === 'blind_spar') {
    const spdGain = Math.max(2, Math.round((4 + Math.random() * 4) * mult));
    const guardGain = Math.max(3, Math.round((5 + Math.random() * 4) * mult));
    stats.speedPct = Math.min(42, stats.speedPct + spdGain);
    stats.guardPct = Math.min(35, stats.guardPct + guardGain);
    statChanges.push(
      `+${spdGain}% Kecepatan Pukulan`,
      `+${guardGain}% Ketahanan Guard`
    );
    if (roll < 0.5) {
      nextTrainingId = 'balanced';
      newPhysique = getTrainingMethod('balanced');
    }
  } else {
    const hpGain = Math.max(5, Math.round((7 + Math.random() * 6) * mult));
    const guardGain = Math.max(3, Math.round((4 + Math.random() * 4) * mult));
    const pwrGain = Math.max(1, Math.round((2 + Math.random() * 3) * mult));
    stats.hp = Math.min(70, stats.hp + hpGain);
    stats.guardPct = Math.min(35, stats.guardPct + guardGain);
    stats.powerPct = Math.min(48, stats.powerPct + pwrGain);
    statChanges.push(
      `+${hpGain} HP Maks`,
      `+${guardGain}% Tahan Guard`,
      `+${pwrGain}% Tenaga`
    );
    if (roll < 0.65) {
      nextTrainingId = 'iron';
      newPhysique = getTrainingMethod('iron');
    }
  }

  // Training scars can occur organically, especially when pushing hard or missing timings!
  let nextScars = currentCustom.scars;
  let newScar: ScarRecord | undefined;
  const scarChance = grade === 'NEKAT' ? 0.65 : grade === 'BAIK' ? 0.34 : 0.2;
  if (Math.random() < scarChance) {
    const poolByDrill: Record<TrainingDrillId, ScarLocationId[]> = {
      heavy_bag: ['shoulder_scar', 'lip_split', 'left_brow'],
      roadwork: ['forehead_patch', 'right_cheek', 'nose_bridge'],
      blind_spar: ['left_brow', 'right_cheek', 'lip_split'],
      iron_fist: ['nose_bridge', 'shoulder_scar', 'forehead_patch'],
    };
    const res = addScarIfAvailable(
      currentCustom.scars,
      poolByDrill[drillId],
      'training',
      `Latihan: ${drill.name}`
    );
    nextScars = res.scars;
    if (res.added) {
      newScar = res.added;
    }
  }

  const nextCustom: CharacterCustomization = {
    ...currentCustom,
    trainingId: nextTrainingId,
    trainingStats: stats,
    scars: nextScars,
  };

  const headline =
    grade === 'SEMPURNA'
      ? 'Terobosan Latihan Luar Biasa!'
      : grade === 'BAIK'
        ? 'Tubuh & Insting Meningkat!'
        : 'Latihan Ekstrem Membekas!';

  const detail = newScar
    ? `Tempaan ${drill.name} membuahkan peningkatan sekaligus meninggalkan ${newScar.label} permanen.`
    : newPhysique && newPhysique.id !== currentCustom.trainingId
      ? `Ototmu beradaptasi menjadi ${newPhysique.subtitle} setelah menyelesaikan ${drill.name}.`
      : `Sesi ${drill.name} selesai! Kemampuanmu berkembang secara diam-diam.`;

  return {
    nextCustom,
    outcome: {
      drillName: drill.name,
      grade,
      headline,
      detail,
      statChanges,
      newPhysique:
        newPhysique && newPhysique.id !== currentCustom.trainingId
          ? newPhysique
          : undefined,
      newScar,
    },
  };
}

export const AURAS: AuraDef[] = [
  { lv: 1, title: 'Lv.1 Rookie', xp: 0, glow: 0, mult: 1.0 },
  { lv: 2, title: 'Lv.2 Spirit Aura', xp: 45, glow: 0.45, mult: 1.2 },
  { lv: 3, title: 'Lv.3 Fighting Spirit', xp: 110, glow: 0.75, mult: 1.42 },
  { lv: 4, title: 'Lv.4 Champion Aura', xp: 200, glow: 1.1, mult: 1.68 },
];

export const GLOVES: GloveDef[] = [
  {
    name: 'Kulit Latihan',
    wins: 0,
    color: '#9c6644',
    trim: '#582f0e',
    size: 1.0,
    reach: 1.45,
    dmg: 0,
  },
  {
    name: 'Crimson Pro',
    wins: 1,
    color: '#d90429',
    trim: '#ffd6e0',
    size: 1.08,
    reach: 1.58,
    dmg: 5,
  },
  {
    name: 'Titanium Iron',
    wins: 3,
    color: '#64748b',
    trim: '#e2e8f0',
    size: 1.16,
    reach: 1.7,
    dmg: 11,
  },
  {
    name: 'Golden Dempsey',
    wins: 5,
    color: '#f59e0b',
    trim: '#fef3c7',
    size: 1.24,
    reach: 1.84,
    dmg: 18,
  },
];

export const ROSTER: RosterEnemy[] = [
  {
    name: 'Miyata Jr.',
    shirt: '#1d4ed8',
    trunks: '#1e3a8a',
    glove: '#3b82f6',
    hair: '#0f172a',
    skin: '#f1cfb3',
    hp: 360,
    dmg: 15,
    spd: 0.082,
    cd: 28,
    reach: 1.56,
    abilityId: 'jolt_counter',
    abilityName: 'Jolt Counter',
    abilityDesc:
      'Gaya Out-Boxer lincah; mundur gesit lalu menyergap balik dengan counter secepat kilat.',
    guardChance: 0.42,
    evadeChance: 0.38,
    stance: 'miyata',
    face: {
      eyeColor: '#2563eb',
      browStyle: 'sharp',
      mouthStyle: 'calm',
    },
    physique: {
      chestScaleX: 0.72,
      chestScaleZ: 0.96,
      torsoScaleY: 1.0,
      waistScale: 0.86,
      armScale: 0.88,
      shoulderWidth: 0.29,
      legScale: 0.92,
    },
    signatureScars: [],
  },
  {
    name: 'Mashiba Style',
    shirt: '#312e81',
    trunks: '#1e1b4b',
    glove: '#6366f1',
    hair: '#0f172a',
    skin: '#dec4a8',
    hp: 480,
    dmg: 19,
    spd: 0.074,
    cd: 25,
    reach: 2.18,
    abilityId: 'flicker_whip',
    abilityName: 'Flicker Whip',
    abilityDesc:
      'Kuda-kuda Hitman bertangan rendah dengan jangkauan lengan ekstra panjang dan cambukan bertubi-tubi.',
    guardChance: 0.46,
    evadeChance: 0.3,
    stance: 'mashiba',
    face: {
      eyeColor: '#475569',
      browStyle: 'menacing',
      mouthStyle: 'snarl',
      eyeShadow: true,
    },
    physique: {
      chestScaleX: 0.74,
      chestScaleZ: 0.98,
      torsoScaleY: 1.09,
      waistScale: 0.85,
      armScale: 0.86,
      shoulderWidth: 0.31,
      legScale: 0.9,
    },
    signatureScars: ['right_cheek'],
  },
  {
    name: 'Sendo Tiger',
    shirt: '#991b1b',
    trunks: '#7f1d1d',
    glove: '#ef4444',
    hair: '#c2410c',
    skin: '#d9a173',
    hp: 620,
    dmg: 24,
    spd: 0.078,
    cd: 23,
    reach: 1.64,
    abilityId: 'smash_uppercut',
    abilityName: 'Smash Uppercut',
    abilityDesc:
      'Petarung liar bertubuh kekar; Smash Uppercut menghancurkan block biasa—harus di-Parry atau dihindari!',
    guardChance: 0.4,
    evadeChance: 0.25,
    stance: 'sendo',
    face: {
      eyeColor: '#b45309',
      browStyle: 'fierce',
      mouthStyle: 'smirk',
    },
    physique: {
      chestScaleX: 1.02,
      chestScaleZ: 1.32,
      torsoScaleY: 1.03,
      waistScale: 1.1,
      armScale: 1.28,
      shoulderWidth: 0.4,
      legScale: 1.15,
    },
    signatureScars: ['nose_bridge'],
  },
  {
    name: 'Volg Wolf',
    shirt: '#0f766e',
    trunks: '#134e4a',
    glove: '#14b8a6',
    hair: '#eab308',
    skin: '#f3d6c1',
    hp: 760,
    dmg: 27,
    spd: 0.086,
    cd: 20,
    reach: 1.7,
    abilityId: 'white_fang',
    abilityName: 'White Fang',
    abilityDesc:
      'Petinju teknis disiplin dengan kombinasi taring ganda (uppercut + hook) dan pertahanan rapat.',
    guardChance: 0.52,
    evadeChance: 0.34,
    stance: 'volg',
    face: {
      eyeColor: '#0284c7',
      browStyle: 'determined',
      mouthStyle: 'calm',
    },
    physique: {
      chestScaleX: 0.86,
      chestScaleZ: 1.15,
      torsoScaleY: 1.02,
      waistScale: 0.96,
      armScale: 1.06,
      shoulderWidth: 0.34,
      legScale: 1.02,
    },
    signatureScars: ['left_brow'],
  },
  {
    name: 'Ricardo Champ',
    shirt: '#f8fafc',
    trunks: '#ca8a04',
    glove: '#facc15',
    hair: '#18181b',
    skin: '#cc9262',
    hp: 960,
    dmg: 33,
    spd: 0.092,
    cd: 17,
    reach: 1.78,
    abilityId: 'el_diablo',
    abilityName: 'El Diablo Barrage',
    abilityDesc:
      'Juara dunia berwajah tenang dengan kuda-kuda klasik tak bercelah dan rentetan 3 pukulan presisi.',
    guardChance: 0.56,
    evadeChance: 0.4,
    stance: 'ricardo',
    face: {
      eyeColor: '#0f172a',
      browStyle: 'stoic',
      mouthStyle: 'calm',
      hasMustache: true,
    },
    physique: {
      chestScaleX: 0.94,
      chestScaleZ: 1.24,
      torsoScaleY: 1.03,
      waistScale: 1.02,
      armScale: 1.18,
      shoulderWidth: 0.37,
      legScale: 1.1,
    },
    signatureScars: ['lip_split'],
  },
];

export function getAura(xp: number): AuraDef {
  let current = AURAS[0];
  for (const aura of AURAS) {
    if (xp >= aura.xp) {
      current = aura;
    }
  }
  return current;
}

export function getGlove(wins: number): GloveDef {
  let current = GLOVES[0];
  for (const glove of GLOVES) {
    if (wins >= glove.wins) {
      current = glove;
    }
  }
  return current;
}

export function createEnemy(level: number): EnemyState {
  const base = ROSTER[(level - 1) % ROSTER.length];
  const extra = Math.max(0, level - ROSTER.length);
  const maxHp = base.hp + extra * 135;
  return {
    x: 1.85,
    z: 0,
    vx: 0,
    vz: 0,
    facingAngle: Math.PI,
    name: `${base.name} [Lv.${level}]`,
    shirt: base.shirt,
    trunks: base.trunks,
    glove: base.glove,
    hair: base.hair,
    skin: base.skin,
    hp: maxHp,
    mhp: maxHp,
    stm: 100,
    mstm: 100,
    dmg: base.dmg + extra * 5,
    spd: Math.min(0.115, base.spd + extra * 0.005),
    cdBase: Math.max(13, base.cd - extra * 2),
    reach: base.reach,
    abilityId: base.abilityId,
    abilityName: base.abilityName,
    abilityDesc: base.abilityDesc,
    guardChance: Math.min(0.68, base.guardChance + extra * 0.03),
    evadeChance: Math.min(0.5, base.evadeChance + extra * 0.025),
    stance: base.stance,
    face: base.face,
    physique: base.physique,
    signatureScars: base.signatureScars,
    state: 'idle',
    timer: 0,
    cd: 24,
    specialCd: 95,
    telegraphMax: 20,
    walk: 0,
    spamCount: 0,
    lastPlayerMove: null,
    strafeDir: level % 2 === 0 ? 1 : -1,
    liveWounds: [],
  };
}

const RECORDS_STORAGE_KEY = 'dempsey_smash_3d_records_v1';
const CUSTOM_STORAGE_KEY = 'dempsey_smash_custom_v1';
const RIVALRY_JOURNAL_KEY = 'dempsey_rivalry_journal_v1';

export function createEmptyRivalryJournal(): RivalryJournalMap {
  const map: RivalryJournalMap = {};
  for (const enemy of ROSTER) {
    map[enemy.name] = {
      rivalKey: enemy.name,
      wins: 0,
      losses: 0,
      koWins: 0,
      decisionWins: 0,
      bestFinishRound: null,
      encountered: false,
      logs: [],
    };
  }
  return map;
}

export function loadRivalryJournal(): RivalryJournalMap {
  const base = createEmptyRivalryJournal();
  try {
    const raw = window.localStorage.getItem(RIVALRY_JOURNAL_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, Partial<RivalHistoryRecord>>;
    for (const enemy of ROSTER) {
      const item = parsed[enemy.name];
      if (!item) continue;
      base[enemy.name] = {
        rivalKey: enemy.name,
        wins: typeof item.wins === 'number' ? item.wins : 0,
        losses: typeof item.losses === 'number' ? item.losses : 0,
        koWins: typeof item.koWins === 'number' ? item.koWins : 0,
        decisionWins: typeof item.decisionWins === 'number' ? item.decisionWins : 0,
        bestFinishRound:
          typeof item.bestFinishRound === 'number' ? item.bestFinishRound : null,
        encountered: Boolean(item.encountered),
        logs: Array.isArray(item.logs) ? item.logs.slice(0, 6) : [],
      };
    }
    return base;
  } catch {
    return base;
  }
}

export function saveRivalryJournal(journal: RivalryJournalMap): RivalryJournalMap {
  try {
    window.localStorage.setItem(RIVALRY_JOURNAL_KEY, JSON.stringify(journal));
  } catch {
    // Ignore storage quota errors
  }
  return journal;
}

export function markRivalEncountered(
  journal: RivalryJournalMap,
  rivalKey: string
): RivalryJournalMap {
  const existing = journal[rivalKey];
  if (!existing || existing.encountered) return journal;
  const next: RivalryJournalMap = {
    ...journal,
    [rivalKey]: {
      ...existing,
      encountered: true,
    },
  };
  return saveRivalryJournal(next);
}

export function recordRivalBout(
  journal: RivalryJournalMap,
  params: {
    rivalKey: string;
    level: number;
    result: 'WIN' | 'LOSS';
    method: 'KO' | 'ANGKA';
    finishRound: number;
    playerScore: number;
    enemyScore: number;
    note: string;
  }
): RivalryJournalMap {
  const base = journal[params.rivalKey] ?? {
    rivalKey: params.rivalKey,
    wins: 0,
    losses: 0,
    koWins: 0,
    decisionWins: 0,
    bestFinishRound: null,
    encountered: true,
    logs: [],
  };

  const entry: RivalMatchLogEntry = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    level: params.level,
    result: params.result,
    method: params.method,
    finishRound: params.finishRound,
    playerScore: Math.round(params.playerScore),
    enemyScore: Math.round(params.enemyScore),
    note: params.note,
  };

  const isWin = params.result === 'WIN';
  const nextBestRound = isWin
    ? base.bestFinishRound === null
      ? params.finishRound
      : Math.min(base.bestFinishRound, params.finishRound)
    : base.bestFinishRound;

  const updated: RivalHistoryRecord = {
    ...base,
    encountered: true,
    wins: base.wins + (isWin ? 1 : 0),
    losses: base.losses + (isWin ? 0 : 1),
    koWins: base.koWins + (isWin && params.method === 'KO' ? 1 : 0),
    decisionWins:
      base.decisionWins + (isWin && params.method === 'ANGKA' ? 1 : 0),
    bestFinishRound: nextBestRound,
    logs: [entry, ...base.logs].slice(0, 6),
  };

  return saveRivalryJournal({
    ...journal,
    [params.rivalKey]: updated,
  });
}

export function resetRivalryJournal(): RivalryJournalMap {
  const empty = createEmptyRivalryJournal();
  return saveRivalryJournal(empty);
}

export function loadBestRecords(): BestRecords {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return { bestLevel: 1, bestWins: 0, bestXp: 0 };
    const parsed = JSON.parse(raw) as Partial<BestRecords>;
    return {
      bestLevel: typeof parsed.bestLevel === 'number' ? parsed.bestLevel : 1,
      bestWins: typeof parsed.bestWins === 'number' ? parsed.bestWins : 0,
      bestXp: typeof parsed.bestXp === 'number' ? parsed.bestXp : 0,
    };
  } catch {
    return { bestLevel: 1, bestWins: 0, bestXp: 0 };
  }
}

export function saveBestRecords(records: BestRecords): BestRecords {
  const current = loadBestRecords();
  const next: BestRecords = {
    bestLevel: Math.max(current.bestLevel, records.bestLevel),
    bestWins: Math.max(current.bestWins, records.bestWins),
    bestXp: Math.max(current.bestXp, records.bestXp),
  };
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadCustomization(): CharacterCustomization {
  try {
    const raw = window.localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMIZATION;
    const parsed = JSON.parse(raw) as Partial<CharacterCustomization>;
    return {
      ...DEFAULT_CUSTOMIZATION,
      ...parsed,
      name:
        typeof parsed.name === 'string' && parsed.name.trim().length > 0
          ? parsed.name.trim().slice(0, 16)
          : DEFAULT_CUSTOMIZATION.name,
      trainingStats: {
        ...DEFAULT_TRAINING_STATS,
        ...(parsed.trainingStats ?? {}),
      },
      scars: Array.isArray(parsed.scars) ? parsed.scars : [],
      showScars:
        typeof parsed.showScars === 'boolean' ? parsed.showScars : true,
    };
  } catch {
    return DEFAULT_CUSTOMIZATION;
  }
}

export function saveCustomization(
  custom: CharacterCustomization
): CharacterCustomization {
  const sanitized: CharacterCustomization = {
    ...DEFAULT_CUSTOMIZATION,
    ...custom,
    name: custom.name.trim().slice(0, 16) || 'Kaito',
    trainingStats: {
      ...DEFAULT_TRAINING_STATS,
      ...(custom.trainingStats ?? {}),
    },
    scars: Array.isArray(custom.scars) ? custom.scars : [],
  };
  try {
    window.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
  return sanitized;
}
