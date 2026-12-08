import { soundEngine } from './audio';
import {
  ARENA_HALF_DEPTH,
  ARENA_HALF_WIDTH,
  COMBO_BANNER_MS,
  COMBO_MULTIPLIER,
  COMBO_WINDOW_FRAMES,
  COMBO_WINDOW_MS,
  DEFAULT_CUSTOMIZATION,
  FIGHTER_BODY_GAP,
  MAX_MATCH_ROUNDS,
  PARRY_WINDOW_FRAMES,
  ROSTER,
  ROUND_DURATION_FRAMES,
  addScarIfAvailable,
  createEnemy,
  getAura,
  getFightingStyle,
  getGlove,
  getTrainingMethod,
  loadCustomization,
  saveBestRecords,
  saveCustomization,
} from './constants';
import type {
  AttackType,
  BestRecords,
  CharacterCustomization,
  CombatCallout,
  CornerBreakData,
  EnemyState,
  FightingStyleId,
  HudSnapshot,
  ImpactBurst,
  LiveWoundDecal,
  PlayerState,
  RoundSummaryData,
  ScarLocationId,
  ScarRecord,
} from './types';

export interface GameSimulation {
  lv: number;
  matchRound: number;
  roundFramesLeft: number;
  playerPoints: number;
  enemyPoints: number;
  sk: number;
  hitStopMs: number;
  hitStopMaxMs: number;
  tickCount: number;
  roundXpStart: number;
  nextId: number;
  p: PlayerState;
  e: EnemyState;
  bursts: ImpactBurst[];
  callouts: CombatCallout[];
  keys: Record<string, boolean>;
}

function computePlayerMaxHp(
  styleMaxHp: number,
  custom: CharacterCustomization
): number {
  const training = getTrainingMethod(custom.trainingId);
  return Math.max(
    75,
    styleMaxHp + training.hpBonus + (custom.trainingStats?.hp ?? 0)
  );
}

export function createInitialSimulation(
  styleId: FightingStyleId = 'dempsey',
  customOverride?: CharacterCustomization
): GameSimulation {
  const style = getFightingStyle(styleId);
  const custom = customOverride ?? loadCustomization() ?? DEFAULT_CUSTOMIZATION;
  const maxHp = computePlayerMaxHp(style.maxHp, custom);

  return {
    lv: 1,
    matchRound: 1,
    roundFramesLeft: ROUND_DURATION_FRAMES,
    playerPoints: 0,
    enemyPoints: 0,
    sk: 0,
    hitStopMs: 0,
    hitStopMaxMs: 0,
    tickCount: 0,
    roundXpStart: 0,
    nextId: 1,
    p: {
      x: -1.65,
      z: 0,
      vx: 0,
      vz: 0,
      facingAngle: 0,
      hp: maxHp,
      mhp: maxHp,
      stm: 100,
      mstm: 100,
      xp: 0,
      wins: 0,
      style,
      custom,
      state: 'idle',
      timer: 0,
      walk: 0,
      blockFrames: 0,
      dashVx: 0,
      dashVz: 0,
      lastAttack: null,
      comboWindow: 0,
      comboWindowMs: 0,
      comboChain: 0,
      lastComboActive: false,
      comboBannerMs: 0,
      comboSequenceLabel: '',
      bufferedAttack: null,
      heavyHitsTaken: 0,
      liveWounds: [],
    },
    e: createEnemy(1),
    bursts: [],
    callouts: [],
    keys: {},
  };
}

export function setPlayerFightingStyle(
  sim: GameSimulation,
  styleId: FightingStyleId
): void {
  const style = getFightingStyle(styleId);
  const ratio = sim.p.hp / sim.p.mhp;
  const nextMax = computePlayerMaxHp(style.maxHp, sim.p.custom);
  sim.p.style = style;
  sim.p.mhp = nextMax;
  sim.p.hp = Math.max(1, Math.round(nextMax * ratio));
}

export function setPlayerCustomization(
  sim: GameSimulation,
  custom: CharacterCustomization
): void {
  const ratio = sim.p.hp / sim.p.mhp;
  const nextMax = computePlayerMaxHp(sim.p.style.maxHp, custom);
  sim.p.custom = custom;
  sim.p.mhp = nextMax;
  sim.p.hp = Math.max(1, Math.round(nextMax * ratio));
}

function toArenaNormX(worldX: number): number {
  return Math.max(
    0.1,
    Math.min(0.9, (worldX + ARENA_HALF_WIDTH) / (ARENA_HALF_WIDTH * 2))
  );
}

function spawnCallout(
  sim: GameSimulation,
  text: string,
  worldX: number,
  yNorm: number,
  color: string,
  maxAge = 46
): void {
  sim.callouts.push({
    id: sim.nextId++,
    text,
    xNorm: toArenaNormX(worldX),
    yNorm,
    color,
    age: 0,
    maxAge,
  });
}

function spawnBurst(
  sim: GameSimulation,
  worldX: number,
  y: number,
  worldZ: number,
  color: string,
  size = 1.0,
  maxAge = 18
): void {
  sim.bursts.push({
    id: sim.nextId++,
    x: worldX,
    y,
    z: worldZ,
    color,
    size,
    age: 0,
    maxAge,
  });
}

function pushLiveWound(
  sim: GameSimulation,
  target: { liveWounds: LiveWoundDecal[] },
  region: 'head' | 'torso' | 'limb',
  u: number,
  v: number,
  radius: number,
  kind: 'bruise' | 'cut' | 'heavy'
): void {
  if (target.liveWounds.length >= 28) {
    target.liveWounds.shift();
  }
  target.liveWounds.push({
    id: sim.nextId++,
    region,
    u,
    v,
    radius,
    kind,
    angle: (Math.random() - 0.5) * 1.4,
  });
}

function clampArena(p: { x: number; z: number }): void {
  p.x = Math.max(-ARENA_HALF_WIDTH + 0.45, Math.min(ARENA_HALF_WIDTH - 0.45, p.x));
  p.z = Math.max(-ARENA_HALF_DEPTH + 0.35, Math.min(ARENA_HALF_DEPTH - 0.35, p.z));
}

function separateFighters(p: PlayerState, e: EnemyState): void {
  const dx = e.x - p.x;
  const dz = e.z - p.z;
  const dist = Math.hypot(dx, dz);
  if (dist < FIGHTER_BODY_GAP) {
    const nx = dist > 0.001 ? dx / dist : 1;
    const nz = dist > 0.001 ? dz / dist : 0;
    const push = (FIGHTER_BODY_GAP - dist) * 0.5;
    p.x -= nx * push;
    p.z -= nz * push;
    e.x += nx * push;
    e.z += nz * push;
    clampArena(p);
    clampArena(e);
  }
}

export function performPlayerDash(sim: GameSimulation): boolean {
  const { p, e, keys } = sim;
  if ((p.state !== 'idle' && p.state !== 'block') || p.hp <= 0 || e.hp <= 0) {
    return false;
  }
  if (p.stm < 10) return false;

  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let mz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);

  if (mx === 0 && mz === 0) {
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    mx = dx / len;
    mz = dz / len;
  } else {
    const len = Math.hypot(mx, mz);
    mx /= len;
    mz /= len;
  }

  const training = getTrainingMethod(p.custom.trainingId);
  const moveBonus = 1 + (p.custom.trainingStats?.movePct ?? 0) / 100;
  const dashSpd = 0.25 * training.moveMult * moveBonus;
  p.stm -= 10;
  p.state = 'dash';
  p.timer = 9;
  p.dashVx = mx * dashSpd;
  p.dashVz = mz * dashSpd;
  soundEngine.play('jab');
  spawnBurst(sim, p.x, 0.25, p.z, p.style.accentColor, 0.65, 10);
  return true;
}

function formatAttackTag(tp: AttackType): string {
  if (tp === 'jab') return 'JAB';
  if (tp === 'hook') return 'HOOK';
  return 'DEMPSEY';
}

export function performPlayerAttack(
  sim: GameSimulation,
  tp: AttackType
): boolean {
  const { p, e } = sim;
  if (p.hp <= 0 || e.hp <= 0) {
    return false;
  }

  const isInStrike = p.state === 'jab' || p.state === 'hook';
  const canComboCancel =
    isInStrike &&
    p.lastAttack !== null &&
    p.lastAttack !== tp &&
    p.comboWindowMs > 0 &&
    p.timer <= 5;

  if (isInStrike && p.lastAttack !== null && p.lastAttack !== tp && p.comboWindowMs > 0 && !canComboCancel) {
    // Buffer follow-up different attack pressed during the 400ms combo flow
    p.bufferedAttack = tp;
    return true;
  }

  if (p.state !== 'idle' && p.state !== 'dash' && !canComboCancel) {
    return false;
  }

  const cost = tp === 'jab' ? 8 : tp === 'hook' ? 20 : 34;
  if (p.stm < cost) {
    p.bufferedAttack = null;
    spawnCallout(sim, 'Stamina Habis!', p.x, 0.34, '#fbbf24', 32);
    return false;
  }

  p.bufferedAttack = null;
  const au = getAura(p.xp);
  const gl = getGlove(p.wins);
  const st = p.style;
  const tr = getTrainingMethod(p.custom.trainingId);
  const speedBonus = 1 + (p.custom.trainingStats?.speedPct ?? 0) / 100;
  const powerBonus = 1 + (p.custom.trainingStats?.powerPct ?? 0) / 100;
  const speedTotal = au.mult * st.speedMult * tr.speedMult * speedBonus;

  p.state = tp;
  p.stm -= cost;

  const dxToEnemy = e.x - p.x;
  const dzToEnemy = e.z - p.z;
  const distBefore = Math.max(0.01, Math.hypot(dxToEnemy, dzToEnemy));
  const dirX = dxToEnemy / distBefore;
  const dirZ = dzToEnemy / distBefore;

  let reachDistance = distBefore;
  if (tp === 'jab') {
    p.timer = Math.max(7, Math.round(13 / speedTotal));
    p.vx += dirX * 0.032;
    p.vz += dirZ * 0.032;
    soundEngine.play('jab');
  } else if (tp === 'hook') {
    p.timer = Math.max(11, Math.round(22 / speedTotal));
    p.vx += dirX * 0.045;
    p.vz += dirZ * 0.045;
    soundEngine.play('hook');
  } else {
    p.timer = Math.max(13, Math.round(25 / speedTotal));
    const step = Math.max(0, Math.min(0.75, distBefore - FIGHTER_BODY_GAP));
    reachDistance = Math.max(FIGHTER_BODY_GAP, distBefore - step);
    p.vx += dirX * step * 0.24;
    p.vz += dirZ * step * 0.24;
    soundEngine.play('special');
  }

  if (e.lastPlayerMove === tp) {
    e.spamCount += 1;
  } else {
    e.spamCount = 0;
  }
  e.lastPlayerMove = tp;

  if (
    e.state === 'idle' &&
    tp !== 'special' &&
    Math.random() < e.evadeChance + (e.spamCount >= 2 ? 0.28 : 0)
  ) {
    e.state = 'backstep';
    e.timer = 14;
    e.stm = Math.max(0, e.stm - 8);
    e.vx += dirX * 0.145;
    e.vz += dirZ * 0.145;
    spawnCallout(sim, 'HINDAR!', e.x, 0.32, '#94a3b8', 34);
    e.cd = Math.min(e.cd, e.abilityId === 'jolt_counter' ? 4 : 7);
  }

  const reach = gl.reach + (tp === 'hook' ? 0.28 : tp === 'special' ? 0.55 : 0);
  const distance = Math.min(reachDistance, Math.hypot(e.x - p.x, e.z - p.z));

  if (distance <= reach && e.state !== 'backstep') {
    const isComboChain =
      p.comboWindowMs > 0 && p.lastAttack !== null && p.lastAttack !== tp;
    const comboMult = isComboChain ? COMBO_MULTIPLIER : 1;
    const prevAttack = p.lastAttack;

    const isCounterHit =
      e.state === 'jab' ||
      e.state === 'hook' ||
      e.state === 'special' ||
      e.state === 'telegraph';
    const counterMult = isCounterHit ? st.counterBonus : 1;

    const baseDmg = tp === 'jab' ? 10 : tp === 'hook' ? 21 : 32;
    let totalDmg = Math.round(
      (baseDmg + gl.dmg) *
        au.mult *
        st.powerMult *
        tr.powerMult *
        powerBonus *
        comboMult *
        counterMult
    );

    const reactiveBlock =
      e.state === 'idle' &&
      tp !== 'special' &&
      e.spamCount >= 1 &&
      Math.random() < e.guardChance + (e.spamCount >= 2 ? 0.3 : 0.1);

    const specialGuarded =
      tp === 'special' && (e.state === 'block' || e.spamCount >= 2);

    if (specialGuarded) {
      totalDmg = Math.max(2, Math.round(totalDmg * 0.52));
      e.state = 'block';
      e.timer = 11;
      e.cd = Math.min(e.cd, 10);
      e.vx += dirX * 0.08;
      e.vz += dirZ * 0.08;
      sim.playerPoints += Math.round(totalDmg * 0.6);
      soundEngine.play('block');
      spawnCallout(sim, `TAHAN -${totalDmg}!`, e.x, 0.3, '#fbbf24', 38);
      spawnBurst(
        sim,
        (p.x + e.x) / 2,
        1.45,
        (p.z + e.z) / 2,
        '#fbbf24',
        1.0,
        14
      );
      p.xp += 14;
      p.lastAttack = tp;
      p.comboWindow = COMBO_WINDOW_FRAMES;
      p.comboWindowMs = COMBO_WINDOW_MS;
      p.comboChain = isComboChain ? p.comboChain + 1 : 1;
      p.lastComboActive = isComboChain;
      if (isComboChain && prevAttack) {
        p.comboBannerMs = COMBO_BANNER_MS;
        p.comboSequenceLabel = `${formatAttackTag(prevAttack)} → ${formatAttackTag(tp)}`;
      }
    } else if ((e.state === 'block' || reactiveBlock) && tp !== 'special') {
      e.state = 'block';
      if (reactiveBlock) e.timer = 15;
      e.cd = Math.min(e.cd, 8);
      totalDmg = Math.max(1, Math.round(totalDmg * 0.14));
      sim.playerPoints += 2;
      soundEngine.play('block');
      spawnCallout(sim, 'GUARD!', e.x, 0.32, '#cbd5e1', 38);
      spawnBurst(
        sim,
        (p.x + e.x) / 2,
        1.45,
        (p.z + e.z) / 2,
        '#94a3b8',
        0.75,
        12
      );
      p.xp += 10;
      p.lastAttack = tp;
      p.comboWindow = COMBO_WINDOW_FRAMES;
      p.comboWindowMs = COMBO_WINDOW_MS;
      p.comboChain = isComboChain ? p.comboChain + 1 : 1;
      p.lastComboActive = isComboChain;
      if (isComboChain && prevAttack) {
        p.comboBannerMs = COMBO_BANNER_MS;
        p.comboSequenceLabel = `${formatAttackTag(prevAttack)} → ${formatAttackTag(tp)}`;
      }
    } else {
      const enraged = e.hp <= e.mhp * 0.5;
      const keepPoise =
        e.state === 'telegraph' &&
        (e.abilityId === 'smash_uppercut' ||
          e.abilityId === 'el_diablo' ||
          e.abilityId === 'white_fang') &&
        (tp === 'jab' || (enraged && tp === 'hook' && e.abilityId !== 'white_fang'));

      if (!keepPoise) {
        e.state = 'hurt';
        e.timer = tp === 'special' ? 18 : isCounterHit ? 15 : 11;
      }

      sim.sk = tp === 'special' ? 1.0 : isComboChain ? 0.65 : 0.4;
      const knock =
        (tp === 'special' ? 0.72 : tp === 'hook' ? 0.4 : 0.18) *
        (st.id === 'brawler' ? 1.2 : 1);
      e.vx += dirX * knock * 0.22;
      e.vz += dirZ * knock * 0.22;
      soundEngine.play(tp === 'special' ? 'special' : 'elem');

      if (isCounterHit) {
        spawnCallout(sim, 'COUNTER!', e.x - 0.15, 0.24, '#38bdf8', 42);
      }

      if (isComboChain && prevAttack) {
        p.comboChain += 1;
        p.lastComboActive = true;
        p.comboBannerMs = COMBO_BANNER_MS;
        p.comboSequenceLabel = `${formatAttackTag(prevAttack)} → ${formatAttackTag(tp)}`;
        spawnCallout(
          sim,
          `COMBO x${p.comboChain} (1.2x)!`,
          e.x,
          0.2,
          '#ffd166',
          48
        );
      } else {
        p.comboChain = 1;
        p.lastComboActive = false;
      }

      p.lastAttack = tp;
      p.comboWindow = COMBO_WINDOW_FRAMES;
      p.comboWindowMs = COMBO_WINDOW_MS;
      sim.playerPoints +=
        totalDmg + (isComboChain ? 10 : 0) + (isCounterHit ? 12 : 0);

      spawnCallout(
        sim,
        tp === 'special' ? `DEMPSEY -${totalDmg}!` : `-${totalDmg}`,
        e.x,
        0.3,
        tp === 'special' ? '#f59e0b' : st.accentColor,
        46
      );
      spawnBurst(
        sim,
        e.x - dirX * 0.3,
        1.45,
        e.z - dirZ * 0.3,
        isComboChain ? '#ffd166' : st.accentColor,
        tp === 'special' ? 1.6 : isComboChain ? 1.25 : 0.95,
        tp === 'special' ? 22 : 16
      );
      p.xp += tp === 'special' ? 30 : tp === 'hook' ? 22 : 14;

      // Paint wound directly onto the area struck on the opponent's 3D model
      if (tp === 'jab') {
        pushLiveWound(
          sim,
          e,
          'head',
          0.46 + (Math.random() - 0.5) * 0.08,
          0.46 + (Math.random() - 0.5) * 0.08,
          14,
          Math.random() < 0.35 ? 'cut' : 'bruise'
        );
      } else if (tp === 'hook') {
        const hitRightSide = Math.random() < 0.65;
        pushLiveWound(
          sim,
          e,
          'head',
          hitRightSide ? 0.41 + Math.random() * 0.04 : 0.55 + Math.random() * 0.04,
          0.44 + (Math.random() - 0.5) * 0.08,
          18,
          Math.random() < 0.6 ? 'cut' : 'heavy'
        );
      } else {
        // Dempsey Smash hits ribs/chest, jaw/cheek, and shoulder/arm skin!
        pushLiveWound(
          sim,
          e,
          'torso',
          0.21 + (Math.random() - 0.5) * 0.08,
          0.46 + (Math.random() - 0.5) * 0.14,
          24,
          'heavy'
        );
        pushLiveWound(
          sim,
          e,
          'head',
          0.44 + (Math.random() - 0.5) * 0.1,
          0.5 + (Math.random() - 0.5) * 0.1,
          20,
          'heavy'
        );
        pushLiveWound(
          sim,
          e,
          'limb',
          0.35 + Math.random() * 0.35,
          0.45 + Math.random() * 0.25,
          20,
          'heavy'
        );
      }
    }

    e.hp = Math.max(0, e.hp - totalDmg);
    e.stm = Math.max(
      0,
      e.stm - (tp === 'special' ? 14 : tp === 'hook' ? 7 : 3)
    );

    // Trigger anime impact-frame freeze & slow-motion when Dempsey Smash connects cleanly
    if (tp === 'special' && !specialGuarded) {
      const durationMs = e.hp <= 0 ? 580 : 440;
      sim.hitStopMs = durationMs;
      sim.hitStopMaxMs = durationMs;
    }
  } else {
    p.lastAttack = null;
    p.comboWindow = 0;
    p.comboWindowMs = 0;
    p.comboChain = 0;
    p.lastComboActive = false;
    p.bufferedAttack = null;
    e.cd = Math.min(e.cd, 8);
  }

  return true;
}

export function getImpactFrameMotion(sim: GameSimulation): {
  active: boolean;
  progress: number;
  phase: 'none' | 'freeze' | 'slowmo';
  simScale: number;
  animScale: number;
} {
  if (sim.hitStopMs <= 0 || sim.hitStopMaxMs <= 0) {
    return {
      active: false,
      progress: 0,
      phase: 'none',
      simScale: 1,
      animScale: 1,
    };
  }
  const progress = Math.max(
    0,
    Math.min(1, 1 - sim.hitStopMs / sim.hitStopMaxMs)
  );
  if (progress < 0.14) {
    // Snap arms & camera into contact pose while simulation clock pauses
    return {
      active: true,
      progress,
      phase: 'freeze',
      simScale: 0,
      animScale: 1.65,
    };
  }
  if (progress < 0.42) {
    // Crisp anime impact-frame pause
    return {
      active: true,
      progress,
      phase: 'freeze',
      simScale: 0,
      animScale: 0.02,
    };
  }
  // Dramatic slow-motion follow-through easing back to normal speed
  const ramp = (progress - 0.42) / 0.58;
  const slowScale = 0.14 + ramp * ramp * 0.72;
  return {
    active: true,
    progress,
    phase: 'slowmo',
    simScale: slowScale,
    animScale: slowScale,
  };
}

export function advanceSimulationClock(
  sim: GameSimulation,
  realDeltaMs: number
): { simDeltaMs: number; animScale: number; active: boolean } {
  const motion = getImpactFrameMotion(sim);
  if (!motion.active) {
    return { simDeltaMs: realDeltaMs, animScale: 1, active: false };
  }
  sim.hitStopMs = Math.max(0, sim.hitStopMs - realDeltaMs);
  if (sim.hitStopMs <= 0) {
    sim.hitStopMaxMs = 0;
  }
  return {
    simDeltaMs: realDeltaMs * motion.simScale,
    animScale: motion.animScale,
    active: true,
  };
}

export interface StepResult {
  cornerBreak: CornerBreakData | null;
  roundWon: RoundSummaryData | null;
  gameOver: {
    rivalKey: string;
    level: number;
    finishRound: number;
    playerScore: number;
    enemyScore: number;
    records: BestRecords;
    newScar: ScarRecord | null;
    lossMethod: 'KO' | 'ANGKA';
  } | null;
}

function resolveEnemyStrike(
  sim: GameSimulation,
  attackKind: AttackType
): void {
  const { p, e } = sim;
  const isSpecial = attackKind === 'special';
  const isHook = attackKind === 'hook';
  const dx = p.x - e.x;
  const dz = p.z - e.z;
  const ds = Math.hypot(dx, dz);
  const strikeReach = isSpecial
    ? e.reach + (e.abilityId === 'flicker_whip' ? 0.68 : 0.48)
    : isHook
      ? e.reach + 0.22
      : e.reach;

  if (ds > strikeReach) {
    spawnCallout(sim, 'LUPUT!', p.x, 0.36, '#38bdf8', 28);
    return;
  }

  const len = Math.max(0.01, ds);
  const pushX = dx / len;
  const pushZ = dz / len;

  let mult = isHook ? 1.42 : 1.0;
  let breaksNormalBlock = false;
  let drainsStamina = isHook ? 10 : 0;

  if (isSpecial) {
    if (e.abilityId === 'jolt_counter') mult = 1.65;
    else if (e.abilityId === 'flicker_whip') mult = 1.5;
    else if (e.abilityId === 'smash_uppercut') {
      mult = 1.85;
      breaksNormalBlock = true;
    } else if (e.abilityId === 'white_fang') {
      mult = 1.75;
      drainsStamina = 18;
    } else if (e.abilityId === 'el_diablo') {
      mult = 1.95;
      breaksNormalBlock = true;
    }
  }

  const rawDmg = Math.max(1, Math.round(e.dmg * mult));
  const training = getTrainingMethod(p.custom.trainingId);
  const guardBonusMult = Math.max(
    0.55,
    1 - (p.custom.trainingStats?.guardPct ?? 0) / 100
  );

  if (p.state === 'block') {
    if (p.blockFrames <= PARRY_WINDOW_FRAMES) {
      soundEngine.play('parry');
      e.state = 'hurt';
      e.timer = isSpecial ? 34 : 26;
      e.vx -= pushX * 0.1;
      e.vz -= pushZ * 0.1;
      p.stm = Math.min(p.mstm, p.stm + p.style.parryStamina);
      p.xp += isSpecial ? 26 : 18;
      sim.playerPoints += isSpecial ? 25 : 15;
      sim.sk = 0.65;
      spawnCallout(sim, 'PARRY!', p.x, 0.28, '#ffd166', 48);
      spawnBurst(
        sim,
        (p.x + e.x) / 2,
        1.5,
        (p.z + e.z) / 2,
        '#ffd166',
        1.4,
        18
      );
      return;
    }

    if (breaksNormalBlock) {
      const crushedDmg = Math.max(1, Math.round(rawDmg * 0.72 * guardBonusMult));
      p.hp = Math.max(0, p.hp - crushedDmg);
      p.heavyHitsTaken += 1;
      sim.enemyPoints += crushedDmg + 10;
      p.state = 'hurt';
      p.timer = 16;
      p.lastAttack = null;
      p.comboWindow = 0;
      p.comboWindowMs = 0;
      p.comboChain = 0;
      p.lastComboActive = false;
      p.bufferedAttack = null;
      p.vx += pushX * 0.1;
      p.vz += pushZ * 0.1;
      sim.sk = 0.9;
      soundEngine.play('special');
      spawnCallout(
        sim,
        `GUARD HANCUR -${crushedDmg}!`,
        p.x,
        0.28,
        '#fb7185',
        46
      );
      spawnBurst(sim, p.x, 1.45, p.z, '#fb7185', 1.4, 18);
      pushLiveWound(
        sim,
        p,
        'head',
        0.44 + (Math.random() - 0.5) * 0.1,
        0.48 + (Math.random() - 0.5) * 0.1,
        20,
        'heavy'
      );
      return;
    }

    soundEngine.play('block');
    const chip = Math.max(
      1,
      Math.round(
        rawDmg *
          0.26 *
          p.style.blockChipMult *
          training.blockChipMult *
          guardBonusMult
      )
    );
    p.hp = Math.max(0, p.hp - chip);
    sim.enemyPoints += chip;
    p.xp += 6;
    if (chip >= 3 || isSpecial) {
      pushLiveWound(
        sim,
        p,
        'limb',
        0.3 + Math.random() * 0.4,
        0.45 + Math.random() * 0.25,
        16,
        'bruise'
      );
    }
    spawnCallout(sim, `BLOCK -${chip}`, p.x, 0.34, '#cbd5e1', 34);
    spawnBurst(
      sim,
      (p.x + e.x) / 2,
      1.48,
      (p.z + e.z) / 2,
      '#94a3b8',
      0.7,
      12
    );
    return;
  }

  p.hp = Math.max(0, p.hp - rawDmg);
  sim.enemyPoints += rawDmg + (isSpecial ? 14 : 4);
  if (isSpecial) {
    p.heavyHitsTaken += 1;
  }
  if (drainsStamina > 0) {
    p.stm = Math.max(0, p.stm - drainsStamina);
  }
  p.state = 'hurt';
  p.timer = isSpecial ? 17 : isHook ? 14 : 11;
  p.lastAttack = null;
  p.comboWindow = 0;
  p.comboWindowMs = 0;
  p.comboChain = 0;
  p.lastComboActive = false;
  p.bufferedAttack = null;
  const hitPush = isSpecial ? 0.13 : isHook ? 0.095 : 0.068;
  p.vx += pushX * hitPush;
  p.vz += pushZ * hitPush;
  sim.sk = isSpecial ? 0.85 : isHook ? 0.62 : 0.45;
  soundEngine.play(isSpecial || isHook ? 'hook' : 'jab');
  spawnCallout(
    sim,
    isSpecial
      ? `${e.abilityName.toUpperCase()} -${rawDmg}!`
      : isHook
        ? `HOOK -${rawDmg}!`
        : `-${rawDmg}`,
    p.x,
    0.3,
    '#ef4444',
    44
  );
  spawnBurst(
    sim,
    p.x,
    1.42,
    p.z,
    '#ef4444',
    isSpecial ? 1.45 : isHook ? 1.2 : 0.95,
    16
  );

  if (isSpecial) {
    if (e.abilityId === 'smash_uppercut' || e.abilityId === 'white_fang') {
      pushLiveWound(
        sim,
        p,
        'torso',
        0.22 + (Math.random() - 0.5) * 0.09,
        0.46 + (Math.random() - 0.5) * 0.14,
        22,
        'heavy'
      );
    }
    pushLiveWound(
      sim,
      p,
      'head',
      e.abilityId === 'flicker_whip'
        ? 0.42 + Math.random() * 0.12
        : 0.44 + (Math.random() - 0.5) * 0.08,
      e.abilityId === 'flicker_whip' ? 0.41 : 0.49,
      19,
      e.abilityId === 'flicker_whip' || e.abilityId === 'jolt_counter'
        ? 'cut'
        : 'heavy'
    );
  } else {
    const hitTorso = Math.random() < 0.38;
    if (hitTorso) {
      pushLiveWound(
        sim,
        p,
        'torso',
        0.22 + (Math.random() - 0.5) * 0.09,
        0.48 + (Math.random() - 0.5) * 0.12,
        16,
        'bruise'
      );
    } else {
      pushLiveWound(
        sim,
        p,
        'head',
        0.45 + (Math.random() - 0.5) * 0.1,
        0.47 + (Math.random() - 0.5) * 0.08,
        14,
        Math.random() < 0.4 ? 'cut' : 'bruise'
      );
    }
  }
}

function maybeGrantMatchScar(
  sim: GameSimulation,
  isKnockoutLoss: boolean
): ScarRecord | null {
  const { p, e, lv } = sim;
  const tookPunishment = p.heavyHitsTaken >= 1 || p.hp <= p.mhp * 0.55;
  if (!isKnockoutLoss && !tookPunishment) return null;

  const chance = isKnockoutLoss ? 0.8 : 0.45;
  if (Math.random() > chance) return null;

  const preferredByEnemy: Record<string, ScarLocationId[]> = {
    jolt_counter: ['right_cheek', 'lip_split', 'left_brow'],
    flicker_whip: ['left_brow', 'forehead_patch', 'right_cheek'],
    smash_uppercut: ['lip_split', 'nose_bridge', 'right_cheek'],
    white_fang: ['left_brow', 'shoulder_scar', 'lip_split'],
    el_diablo: ['forehead_patch', 'left_brow', 'shoulder_scar'],
  };

  const pool = preferredByEnemy[e.abilityId] ?? [
    'left_brow',
    'right_cheek',
    'lip_split',
  ];
  const origin = isKnockoutLoss
    ? `KO oleh ${e.name} (Ronde ${lv})`
    : `Duel sengit vs ${e.name} (Ronde ${lv})`;

  const res = addScarIfAvailable(p.custom.scars, pool, 'match', origin);
  if (res.added) {
    p.custom = saveCustomization({
      ...p.custom,
      scars: res.scars,
    });
    return res.added;
  }
  return null;
}

export function stepSimulation(sim: GameSimulation): StepResult {
  const { p, e, keys } = sim;
  const training = getTrainingMethod(p.custom.trainingId);
  const moveBonus = 1 + (p.custom.trainingStats?.movePct ?? 0) / 100;
  const stmBonus = p.custom.trainingStats?.stmRegen ?? 0;

  sim.tickCount += 1;
  if (sim.roundFramesLeft > 0) {
    sim.roundFramesLeft -= 1;
  }
  if (sim.sk > 0) sim.sk = Math.max(0, sim.sk - 0.08);

  if (p.state === 'idle' || p.state === 'block') {
    p.stm = Math.min(p.mstm, p.stm + 0.58 + training.stmRegenBonus + stmBonus);
  }

  if (p.hp > 0 && e.hp > 0) {
    if (keys.l && (p.state === 'idle' || p.state === 'block')) {
      if (p.state !== 'block') {
        p.state = 'block';
        p.blockFrames = 0;
      } else {
        p.blockFrames += 1;
      }
    } else if (p.state === 'block' && !keys.l) {
      p.state = 'idle';
      p.blockFrames = 0;
    }

    if (p.state === 'dash') {
      p.vx = p.vx * 0.35 + p.dashVx * 0.65;
      p.vz = p.vz * 0.35 + p.dashVz * 0.65;
      p.dashVx *= 0.91;
      p.dashVz *= 0.91;
    } else if (p.state === 'idle') {
      const mx =
        (keys.d || keys.arrowright ? 1 : 0) -
        (keys.a || keys.arrowleft ? 1 : 0);
      const mz =
        (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);

      if (mx !== 0 || mz !== 0) {
        const len = Math.hypot(mx, mz);
        const speed = p.style.moveSpeed * training.moveMult * moveBonus;
        const tvx = (mx / len) * speed;
        const tvz = (mz / len) * speed;
        p.vx += (tvx - p.vx) * 0.32;
        p.vz += (tvz - p.vz) * 0.32;
      } else {
        p.vx *= 0.78;
        p.vz *= 0.78;
      }
    } else {
      p.vx *= 0.84;
      p.vz *= 0.84;
    }

    p.x += p.vx;
    p.z += p.vz;
    p.walk += Math.min(0.36, Math.hypot(p.vx, p.vz) * 2.5);
    clampArena(p);
  }

  if (p.comboBannerMs > 0) {
    p.comboBannerMs = Math.max(0, p.comboBannerMs - 1000 / 60);
    if (p.comboBannerMs === 0 && p.comboWindowMs === 0) {
      p.comboSequenceLabel = '';
    }
  }

  if (p.timer > 0) {
    p.timer -= 1;
    if (
      p.bufferedAttack &&
      (p.state === 'jab' || p.state === 'hook') &&
      p.timer <= 5 &&
      p.hp > 0 &&
      e.hp > 0
    ) {
      const nextAtk = p.bufferedAttack;
      p.bufferedAttack = null;
      performPlayerAttack(sim, nextAtk);
    } else if (p.timer === 0) {
      p.state = keys.l ? 'block' : 'idle';
    }
  } else if (p.comboWindowMs > 0 && p.state === 'idle') {
    p.comboWindowMs = Math.max(0, p.comboWindowMs - 1000 / 60);
    p.comboWindow = Math.ceil((p.comboWindowMs / 1000) * 60);
    if (p.comboWindowMs === 0) {
      p.lastAttack = null;
      p.comboChain = 0;
      p.lastComboActive = false;
      p.bufferedAttack = null;
    }
  }

  // Challenging Rival AI with smooth 3D ring footwork, hooks, combos & pressure
  if (e.hp > 0 && p.hp > 0) {
    const enraged = e.hp <= e.mhp * 0.45;
    if (e.specialCd > 0) {
      e.specialCd -= enraged && sim.tickCount % 2 === 0 ? 2 : 1;
    }
    if (e.state === 'idle' || e.state === 'block') {
      const hpRatio = e.hp / Math.max(1, e.mhp);
      e.stm = Math.min(e.mstm, e.stm + 0.28 + 0.18 * hpRatio);
    }

    if (e.timer > 0) {
      e.timer -= 1;
      if (e.timer === 0) {
        if (e.state === 'telegraph') {
          e.state = 'special';
          e.timer = 18;
          e.stm = Math.max(0, e.stm - 20);
          const dx = p.x - e.x;
          const dz = p.z - e.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const lunge = Math.max(0, Math.min(0.65, len - FIGHTER_BODY_GAP));
          e.vx += (dx / len) * lunge * 0.25;
          e.vz += (dz / len) * lunge * 0.25;
          soundEngine.play('special');
          resolveEnemyStrike(sim, 'special');
        } else {
          e.state = 'idle';
        }
      }
      e.vx *= 0.84;
      e.vz *= 0.84;
    } else {
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const ds = Math.hypot(dx, dz);
      const desiredRange =
        e.abilityId === 'flicker_whip' ? e.reach * 0.88 : e.reach * 0.8;

      if (ds > desiredRange) {
        const len = Math.max(0.01, ds);
        const chaseSpd = enraged ? e.spd * 1.12 : e.spd;
        const tvx = (dx / len) * chaseSpd;
        const tvz = (dz / len) * chaseSpd * 0.92;
        e.vx += (tvx - e.vx) * 0.26;
        e.vz += (tvz - e.vz) * 0.26;
      } else if (
        e.abilityId === 'flicker_whip' &&
        ds < 1.15 &&
        Math.random() < 0.08
      ) {
        const len = Math.max(0.01, ds);
        e.vx -= (dx / len) * 0.11;
        e.vz -= (dz / len) * 0.11;
      } else {
        if (Math.random() < 0.025) e.strafeDir *= -1;
        const tvz = e.strafeDir * e.spd * 0.34;
        e.vx *= 0.8;
        e.vz += (tvz - e.vz) * 0.22;

        e.cd -= enraged && sim.tickCount % 4 === 0 ? 2 : 1;
        if (e.cd <= 0) {
          const dirLen = Math.max(0.01, ds);
          const dirX = dx / dirLen;
          const dirZ = dz / dirLen;

          if (e.specialCd <= 0) {
            e.state = 'telegraph';
            e.telegraphMax =
              e.abilityId === 'jolt_counter'
                ? 15
                : enraged
                  ? 17
                  : 20;
            e.timer = e.telegraphMax;
            e.specialCd = (enraged ? 75 : 95) + Math.floor(Math.random() * 45);
            e.cd = e.cdBase;
            spawnCallout(
              sim,
              `AWAS: ${e.abilityName.toUpperCase()}!`,
              e.x,
              0.22,
              '#fbbf24',
              36
            );
          } else if (
            (p.state === 'hook' || p.state === 'special') &&
            Math.random() < e.guardChance * 0.85
          ) {
            e.state = 'block';
            e.timer = 15;
            e.cd = 8;
          } else if (Math.random() < 0.36 + (enraged ? 0.12 : 0)) {
            e.state = 'hook';
            e.timer = 17;
            e.stm = Math.max(0, e.stm - 14);
            e.vx += dirX * 0.08;
            e.vz += dirZ * 0.08;
            e.cd = Math.max(10, e.cdBase + Math.floor(Math.random() * 7));
            soundEngine.play('hook');
            resolveEnemyStrike(sim, 'hook');
          } else {
            e.state = 'jab';
            e.timer = 13;
            e.stm = Math.max(0, e.stm - 9);
            e.vx += dirX * 0.055;
            e.vz += dirZ * 0.055;
            const comboFollowChance = Math.min(0.72, 0.42 + sim.lv * 0.05);
            e.cd =
              Math.random() < comboFollowChance
                ? 11
                : Math.max(10, e.cdBase + Math.floor(Math.random() * 8));
            soundEngine.play('jab');
            resolveEnemyStrike(sim, 'jab');
          }
        }
      }
    }

    e.x += e.vx;
    e.z += e.vz;
    e.walk += Math.min(0.32, Math.hypot(e.vx, e.vz) * 2.5);
    clampArena(e);
  }

  separateFighters(p, e);

  p.facingAngle = Math.atan2(-(e.z - p.z), e.x - p.x);
  e.facingAngle = Math.atan2(-(p.z - e.z), p.x - e.x);

  for (let i = sim.bursts.length - 1; i >= 0; i--) {
    sim.bursts[i].age += 1;
    if (sim.bursts[i].age >= sim.bursts[i].maxAge) {
      sim.bursts.splice(i, 1);
    }
  }

  for (let i = sim.callouts.length - 1; i >= 0; i--) {
    sim.callouts[i].age += 1;
    if (sim.callouts[i].age >= sim.callouts[i].maxAge) {
      sim.callouts.splice(i, 1);
    }
  }

  const currentRivalKey = ROSTER[(sim.lv - 1) % ROSTER.length].name;

  if (e.hp <= 0) {
    const prevGlove = getGlove(p.wins);
    const prevAura = getAura(p.xp);

    p.wins += 1;
    p.xp += 65;

    const nextGlove = getGlove(p.wins);
    const nextAura = getAura(p.xp);
    const newScar = maybeGrantMatchScar(sim, false);

    soundEngine.play('ko');
    saveBestRecords({
      bestLevel: sim.lv,
      bestWins: p.wins,
      bestXp: p.xp,
    });

    const summary: RoundSummaryData = {
      rivalKey: currentRivalKey,
      defeatedName: e.name,
      roundCleared: sim.lv,
      finishRound: sim.matchRound,
      winMethod: 'KO',
      playerScore: Math.round(sim.playerPoints),
      enemyScore: Math.round(sim.enemyPoints),
      xpEarned: p.xp - sim.roundXpStart,
      newGlove: nextGlove.name !== prevGlove.name ? nextGlove : null,
      newAura: nextAura.lv !== prevAura.lv ? nextAura : null,
      newScar,
    };

    return { cornerBreak: null, roundWon: summary, gameOver: null };
  }

  if (p.hp <= 0) {
    const newScar = maybeGrantMatchScar(sim, true);
    soundEngine.play('ko');
    const records = saveBestRecords({
      bestLevel: sim.lv,
      bestWins: p.wins,
      bestXp: p.xp,
    });
    return {
      cornerBreak: null,
      roundWon: null,
      gameOver: {
        rivalKey: currentRivalKey,
        level: sim.lv,
        finishRound: sim.matchRound,
        playerScore: Math.round(sim.playerPoints),
        enemyScore: Math.round(sim.enemyPoints),
        records,
        newScar,
        lossMethod: 'KO',
      },
    };
  }

  // Round Bell Timer Reached 0:00
  if (sim.roundFramesLeft <= 0) {
    soundEngine.play('bell');
    const pHpPct = Math.round((p.hp / p.mhp) * 100);
    const eHpPct = Math.round((e.hp / e.mhp) * 100);

    if (sim.matchRound < MAX_MATCH_ROUNDS) {
      const tip =
        sim.playerPoints >= sim.enemyPoints
          ? 'Poinmu unggul! Jaga jarak, hemat stamina, dan cari celah kombo 1.2x.'
          : 'Kau tertinggal di kartu juri! Tingkatkan tekanan dengan Parry dan Dempsey Smash.';
      return {
        cornerBreak: {
          finishedRound: sim.matchRound,
          nextRound: sim.matchRound + 1,
          playerScore: Math.round(sim.playerPoints),
          enemyScore: Math.round(sim.enemyPoints),
          playerHpPct: pHpPct,
          enemyHpPct: eHpPct,
          tip,
        },
        roundWon: null,
        gameOver: null,
      };
    }

    // End of Round 3 (max 3 rounds): Official Judges' Decision!
    const playerTotal = sim.playerPoints + pHpPct * 2;
    const enemyTotal = sim.enemyPoints + eHpPct * 2;
    if (playerTotal >= enemyTotal) {
      const prevGlove = getGlove(p.wins);
      const prevAura = getAura(p.xp);

      p.wins += 1;
      p.xp += 60;

      const nextGlove = getGlove(p.wins);
      const nextAura = getAura(p.xp);
      const newScar = maybeGrantMatchScar(sim, false);

      saveBestRecords({
        bestLevel: sim.lv,
        bestWins: p.wins,
        bestXp: p.xp,
      });

      return {
        cornerBreak: null,
        roundWon: {
          rivalKey: currentRivalKey,
          defeatedName: e.name,
          roundCleared: sim.lv,
          finishRound: MAX_MATCH_ROUNDS,
          winMethod: 'ANGKA',
          playerScore: Math.round(sim.playerPoints),
          enemyScore: Math.round(sim.enemyPoints),
          xpEarned: p.xp - sim.roundXpStart,
          newGlove: nextGlove.name !== prevGlove.name ? nextGlove : null,
          newAura: nextAura.lv !== prevAura.lv ? nextAura : null,
          newScar,
        },
        gameOver: null,
      };
    }

    const newScar = maybeGrantMatchScar(sim, false);
    const records = saveBestRecords({
      bestLevel: sim.lv,
      bestWins: p.wins,
      bestXp: p.xp,
    });
    return {
      cornerBreak: null,
      roundWon: null,
      gameOver: {
        rivalKey: currentRivalKey,
        level: sim.lv,
        finishRound: MAX_MATCH_ROUNDS,
        playerScore: Math.round(sim.playerPoints),
        enemyScore: Math.round(sim.enemyPoints),
        records,
        newScar,
        lossMethod: 'ANGKA',
      },
    };
  }

  return { cornerBreak: null, roundWon: null, gameOver: null };
}

export function continueFromCornerBreak(sim: GameSimulation): void {
  sim.matchRound = Math.min(MAX_MATCH_ROUNDS, sim.matchRound + 1);
  sim.roundFramesLeft = ROUND_DURATION_FRAMES;
  sim.p.x = -1.65;
  sim.p.z = 0;
  sim.p.vx = 0;
  sim.p.vz = 0;
  sim.p.facingAngle = 0;
  sim.p.hp = Math.min(sim.p.mhp, sim.p.hp + Math.round(sim.p.mhp * 0.16));
  sim.p.stm = sim.p.mstm;
  sim.p.state = 'idle';
  sim.p.timer = 0;
  sim.p.blockFrames = 0;
  sim.p.lastAttack = null;
  sim.p.comboWindow = 0;
  sim.p.comboWindowMs = 0;
  sim.p.comboChain = 0;
  sim.p.lastComboActive = false;
  sim.p.comboBannerMs = 0;
  sim.p.comboSequenceLabel = '';
  sim.p.bufferedAttack = null;

  sim.e.x = 1.85;
  sim.e.z = 0;
  sim.e.vx = 0;
  sim.e.vz = 0;
  sim.e.facingAngle = Math.PI;
  sim.e.hp = Math.min(sim.e.mhp, sim.e.hp + Math.round(sim.e.mhp * 0.12));
  sim.e.stm = sim.e.mstm;
  sim.e.state = 'idle';
  sim.e.timer = 0;
  sim.e.cd = 38;
  sim.hitStopMs = 0;
  sim.hitStopMaxMs = 0;
  sim.bursts = [];
  sim.callouts = [];
  soundEngine.play('bell');
}

export function advanceToNextRound(sim: GameSimulation): void {
  sim.lv += 1;
  sim.matchRound = 1;
  sim.roundFramesLeft = ROUND_DURATION_FRAMES;
  sim.playerPoints = 0;
  sim.enemyPoints = 0;
  sim.p.x = -1.65;
  sim.p.z = 0;
  sim.p.vx = 0;
  sim.p.vz = 0;
  sim.p.facingAngle = 0;
  sim.p.hp = Math.min(sim.p.mhp, sim.p.hp + Math.round(sim.p.mhp * 0.5));
  sim.p.stm = sim.p.mstm;
  sim.p.state = 'idle';
  sim.p.timer = 0;
  sim.p.blockFrames = 0;
  sim.p.heavyHitsTaken = 0;
  sim.p.liveWounds = [];
  sim.p.lastAttack = null;
  sim.p.comboWindow = 0;
  sim.p.comboWindowMs = 0;
  sim.p.comboChain = 0;
  sim.p.lastComboActive = false;
  sim.p.comboBannerMs = 0;
  sim.p.comboSequenceLabel = '';
  sim.p.bufferedAttack = null;
  sim.roundXpStart = sim.p.xp;
  sim.hitStopMs = 0;
  sim.hitStopMaxMs = 0;
  sim.e = createEnemy(sim.lv);
  sim.bursts = [];
  sim.callouts = [];
  soundEngine.play('bell');
}

export function getHudSnapshot(sim: GameSimulation): HudSnapshot {
  const { p, e } = sim;
  const motion = getImpactFrameMotion(sim);
  return {
    lv: sim.lv,
    matchRound: sim.matchRound,
    maxMatchRounds: MAX_MATCH_ROUNDS,
    roundSecondsLeft: Math.ceil(sim.roundFramesLeft / 60),
    playerPoints: Math.round(sim.playerPoints),
    enemyPoints: Math.round(sim.enemyPoints),
    hp: Math.ceil(p.hp),
    mhp: p.mhp,
    stm: Math.floor(p.stm),
    mstm: p.mstm,
    xp: p.xp,
    wins: p.wins,
    style: p.style,
    custom: p.custom,
    training: getTrainingMethod(p.custom.trainingId),
    aura: getAura(p.xp),
    glove: getGlove(p.wins),
    enemyName: e.name,
    enemyHp: Math.ceil(e.hp),
    enemyMhp: e.mhp,
    enemyState: e.state,
    enemyAbilityName: e.abilityName,
    enemyTelegraphRatio:
      e.state === 'telegraph' && e.telegraphMax > 0
        ? 1 - e.timer / e.telegraphMax
        : 0,
    lastAttack: p.lastAttack,
    comboWindow: p.comboWindow,
    comboWindowMs: Math.round(p.comboWindowMs),
    comboChain: p.comboChain,
    lastComboActive: p.lastComboActive,
    comboBannerMs: Math.round(p.comboBannerMs),
    comboSequenceLabel: p.comboSequenceLabel,
    impactFrameIntensity: motion.active ? 1 - motion.progress : 0,
    impactFramePhase: motion.phase,
  };
}
