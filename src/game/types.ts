export type GamePhase =
  | 'TITLE_MENU'
  | 'STORY_PROLOGUE'
  | 'RIVAL_INTRO'
  | 'PLAYING'
  | 'CORNER_BREAK'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type FightingStyleId = 'dempsey' | 'outboxer' | 'brawler';

export interface FightingStyleDef {
  id: FightingStyleId;
  name: string;
  subtitle: string;
  accentColor: string;
  desc: string;
  moveSpeed: number;
  speedMult: number;
  maxHp: number;
  powerMult: number;
  parryStamina: number;
  counterBonus: number;
  blockChipMult: number;
}

export type TrainingMethodId = 'balanced' | 'heavy' | 'lean' | 'iron';

export interface BodyPhysique {
  chestScaleX: number;
  chestScaleZ: number;
  torsoScaleY: number;
  waistScale: number;
  armScale: number;
  shoulderWidth: number;
  legScale: number;
}

export interface TrainingMethodDef {
  id: TrainingMethodId;
  name: string;
  subtitle: string;
  desc: string;
  physique: BodyPhysique;
  hpBonus: number;
  powerMult: number;
  moveMult: number;
  speedMult: number;
  stmRegenBonus: number;
  blockChipMult: number;
}

export type HairStyleId =
  | 'kaito'
  | 'miyata'
  | 'mashiba'
  | 'sendo'
  | 'volg'
  | 'ricardo'
  | 'buzz';

export type BrowStyle = 'determined' | 'sharp' | 'menacing' | 'fierce' | 'stoic';
export type MouthStyle = 'grit' | 'smirk' | 'calm' | 'snarl';

export interface FaceProfile {
  eyeColor: string;
  browStyle: BrowStyle;
  mouthStyle: MouthStyle;
  hasMustache?: boolean;
  eyeShadow?: boolean;
}

export type ScarLocationId =
  | 'left_brow'
  | 'right_cheek'
  | 'nose_bridge'
  | 'lip_split'
  | 'forehead_patch'
  | 'shoulder_scar';

export interface ScarRecord {
  id: ScarLocationId;
  label: string;
  source: 'training' | 'match';
  originDetail: string;
}

export interface TrainingBonusStats {
  hp: number;
  powerPct: number;
  speedPct: number;
  movePct: number;
  stmRegen: number;
  guardPct: number;
  sessions: number;
}

export type TrainingDrillId = 'heavy_bag' | 'roadwork' | 'blind_spar' | 'iron_fist';

export interface TrainingDrillDef {
  id: TrainingDrillId;
  name: string;
  subtitle: string;
  drillPrompt: string;
  mysteryHint: string;
  accentColor: string;
  speedFactor: number;
}

export interface TrainingOutcome {
  drillName: string;
  grade: 'SEMPURNA' | 'BAIK' | 'NEKAT';
  headline: string;
  detail: string;
  statChanges: string[];
  newPhysique?: TrainingMethodDef;
  newScar?: ScarRecord;
}

export interface CharacterCustomization {
  name: string;
  skinColor: string;
  hairStyle: HairStyleId;
  hairColor: string;
  eyeColor: string;
  browStyle: BrowStyle;
  mouthStyle: MouthStyle;
  hasHeadband: boolean;
  headbandColor: string;
  shirtColor: string;
  trunksColor: string;
  trainingId: TrainingMethodId;
  trainingStats: TrainingBonusStats;
  scars: ScarRecord[];
  showScars: boolean;
}

export interface AuraDef {
  lv: number;
  title: string;
  xp: number;
  glow: number;
  mult: number;
}

export interface GloveDef {
  name: string;
  wins: number;
  color: string;
  trim: string;
  size: number;
  reach: number;
  dmg: number;
}

export type EnemyAbilityId =
  | 'jolt_counter'
  | 'flicker_whip'
  | 'smash_uppercut'
  | 'white_fang'
  | 'el_diablo';

export type StanceArchetype =
  | 'dempsey'
  | 'outboxer'
  | 'brawler'
  | 'miyata'
  | 'mashiba'
  | 'sendo'
  | 'volg'
  | 'ricardo';

export interface RosterEnemy {
  name: string;
  shirt: string;
  trunks: string;
  glove: string;
  hair: string;
  skin: string;
  hp: number;
  dmg: number;
  spd: number;
  cd: number;
  reach: number;
  abilityId: EnemyAbilityId;
  abilityName: string;
  abilityDesc: string;
  guardChance: number;
  evadeChance: number;
  stance: StanceArchetype;
  face: FaceProfile;
  physique: BodyPhysique;
  signatureScars: ScarLocationId[];
}

export type FighterState =
  | 'idle'
  | 'jab'
  | 'hook'
  | 'special'
  | 'telegraph'
  | 'block'
  | 'backstep'
  | 'dash'
  | 'hurt';

export type AttackType = 'jab' | 'hook' | 'special';

export interface LiveWoundDecal {
  id: number;
  region: 'head' | 'torso' | 'limb';
  u: number;
  v: number;
  radius: number;
  kind: 'bruise' | 'cut' | 'heavy';
  angle: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingAngle: number;
  hp: number;
  mhp: number;
  stm: number;
  mstm: number;
  xp: number;
  wins: number;
  style: FightingStyleDef;
  custom: CharacterCustomization;
  state: FighterState;
  timer: number;
  walk: number;
  blockFrames: number;
  dashVx: number;
  dashVz: number;
  lastAttack: AttackType | null;
  comboWindow: number;
  comboWindowMs: number;
  comboChain: number;
  lastComboActive: boolean;
  comboBannerMs: number;
  comboSequenceLabel: string;
  bufferedAttack: AttackType | null;
  heavyHitsTaken: number;
  liveWounds: LiveWoundDecal[];
}

export interface EnemyState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingAngle: number;
  name: string;
  shirt: string;
  trunks: string;
  glove: string;
  hair: string;
  skin: string;
  hp: number;
  mhp: number;
  stm: number;
  mstm: number;
  dmg: number;
  spd: number;
  cdBase: number;
  reach: number;
  abilityId: EnemyAbilityId;
  abilityName: string;
  abilityDesc: string;
  guardChance: number;
  evadeChance: number;
  stance: StanceArchetype;
  face: FaceProfile;
  physique: BodyPhysique;
  signatureScars: ScarLocationId[];
  state: FighterState;
  timer: number;
  cd: number;
  specialCd: number;
  telegraphMax: number;
  walk: number;
  spamCount: number;
  lastPlayerMove: AttackType | null;
  strafeDir: number;
  liveWounds: LiveWoundDecal[];
}

export interface ImpactBurst {
  id: number;
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
}

export interface CombatCallout {
  id: number;
  text: string;
  xNorm: number;
  yNorm: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface CornerBreakData {
  finishedRound: number;
  nextRound: number;
  playerScore: number;
  enemyScore: number;
  playerHpPct: number;
  enemyHpPct: number;
  tip: string;
}

export interface RoundSummaryData {
  rivalKey: string;
  defeatedName: string;
  roundCleared: number;
  finishRound: number;
  winMethod: 'KO' | 'ANGKA';
  playerScore: number;
  enemyScore: number;
  xpEarned: number;
  newGlove: GloveDef | null;
  newAura: AuraDef | null;
  newScar: ScarRecord | null;
}

export interface RivalMatchLogEntry {
  id: number;
  level: number;
  result: 'WIN' | 'LOSS';
  method: 'KO' | 'ANGKA';
  finishRound: number;
  playerScore: number;
  enemyScore: number;
  note: string;
}

export interface RivalHistoryRecord {
  rivalKey: string;
  wins: number;
  losses: number;
  koWins: number;
  decisionWins: number;
  bestFinishRound: number | null;
  encountered: boolean;
  logs: RivalMatchLogEntry[];
}

export type RivalryJournalMap = Record<string, RivalHistoryRecord>;

export interface BestRecords {
  bestLevel: number;
  bestWins: number;
  bestXp: number;
}

export interface HudSnapshot {
  lv: number;
  matchRound: number;
  maxMatchRounds: number;
  roundSecondsLeft: number;
  playerPoints: number;
  enemyPoints: number;
  hp: number;
  mhp: number;
  stm: number;
  mstm: number;
  xp: number;
  wins: number;
  style: FightingStyleDef;
  custom: CharacterCustomization;
  training: TrainingMethodDef;
  aura: AuraDef;
  glove: GloveDef;
  enemyName: string;
  enemyHp: number;
  enemyMhp: number;
  enemyState: FighterState;
  enemyAbilityName: string;
  enemyTelegraphRatio: number;
  lastAttack: AttackType | null;
  comboWindow: number;
  comboWindowMs: number;
  comboChain: number;
  lastComboActive: boolean;
  comboBannerMs: number;
  comboSequenceLabel: string;
  impactFrameIntensity: number;
  impactFramePhase: 'none' | 'freeze' | 'slowmo';
}
