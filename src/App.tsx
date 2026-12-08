import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { soundEngine } from './game/audio';
import {
  AURAS,
  BROW_OPTIONS,
  COLOR_SWATCHES,
  COMBO_BANNER_MS,
  COMBO_WINDOW_MS,
  DEFAULT_CUSTOMIZATION,
  EYE_COLOR_SWATCHES,
  FIGHTING_STYLES,
  GLOVES,
  HAIR_OPTIONS,
  MOUTH_OPTIONS,
  ROSTER,
  SKIN_TONES,
  TRAINING_DRILLS,
  loadBestRecords,
  loadCustomization,
  loadRivalryJournal,
  markRivalEncountered,
  recordRivalBout,
  resetRivalryJournal,
  rollMysteryTrainingOutcome,
  saveCustomization,
} from './game/constants';
import {
  advanceSimulationClock,
  advanceToNextRound,
  continueFromCornerBreak,
  createInitialSimulation,
  getHudSnapshot,
  performPlayerAttack,
  performPlayerDash,
  setPlayerCustomization,
  setPlayerFightingStyle,
  stepSimulation,
  type GameSimulation,
} from './game/engine';
import {
  PROLOGUE_SCENES,
  getRivalStory,
  getRivalStoryByKey,
} from './game/story';
import {
  mountThreeBoxingScene,
  type ThreeBoxingController,
} from './game/threeScene';
import { RivalryJournalSidebar } from './components/RivalryJournalSidebar';
import type {
  AttackType,
  BestRecords,
  CharacterCustomization,
  CombatCallout,
  CornerBreakData,
  FightingStyleId,
  GamePhase,
  HudSnapshot,
  RivalryJournalMap,
  RoundSummaryData,
  ScarRecord,
  TrainingDrillDef,
  TrainingOutcome,
} from './game/types';

type InfoDrawerTab = 'train' | 'customize' | 'styles' | 'gloves' | null;

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [selectedStyleId, setSelectedStyleId] =
    useState<FightingStyleId>('dempsey');
  const [custom, setCustom] = useState<CharacterCustomization>(() =>
    loadCustomization()
  );

  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const threeCtrlRef = useRef<ThreeBoxingController | null>(null);
  const playerComboHudRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  if (simRef.current === null) {
    simRef.current = createInitialSimulation('dempsey', custom);
  }

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const infoTabRef = useRef<InfoDrawerTab>(null);

  const [storyIndex, setStoryIndex] = useState(0);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [webglLost, setWebglLost] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    getHudSnapshot(simRef.current!)
  );
  const [callouts, setCallouts] = useState<CombatCallout[]>([]);
  const [cornerBreak, setCornerBreak] = useState<CornerBreakData | null>(null);
  const [roundSummary, setRoundSummary] = useState<RoundSummaryData | null>(
    null
  );
  const [lossInfo, setLossInfo] = useState<{
    lossMethod: 'KO' | 'ANGKA';
    newScar: ScarRecord | null;
  } | null>(null);
  const [bestRecords, setBestRecords] = useState<BestRecords>(() =>
    loadBestRecords()
  );
  const [journal, setJournal] = useState<RivalryJournalMap>(() =>
    loadRivalryJournal()
  );
  const [selectedRivalKey, setSelectedRivalKey] = useState<string>(
    () => ROSTER[0].name
  );
  const [muted, setMuted] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoDrawerTab>(null);

  // Mystery interactive training drill state
  const [activeDrill, setActiveDrill] = useState<TrainingDrillDef | null>(null);
  const [drillCursor, setDrillCursor] = useState(50);
  const [drillRep, setDrillRep] = useState(0);
  const [drillHits, setDrillHits] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);
  const [trainingResult, setTrainingResult] = useState<TrainingOutcome | null>(
    null
  );

  const syncInfoTab = useCallback(
    (updater: InfoDrawerTab | ((cur: InfoDrawerTab) => InfoDrawerTab)) => {
      setInfoTab((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        infoTabRef.current = next;
        return next;
      });
    },
    []
  );

  const syncPhase = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const syncHud = useCallback(() => {
    if (!simRef.current) return;
    setHud(getHudSnapshot(simRef.current));
    setCallouts([...simRef.current.callouts]);
  }, []);

  const handleSelectStyle = useCallback(
    (styleId: FightingStyleId) => {
      setSelectedStyleId(styleId);
      if (simRef.current) {
        setPlayerFightingStyle(simRef.current, styleId);
      }
      syncHud();
    },
    [syncHud]
  );

  const handleUpdateCustom = useCallback(
    (patch: Partial<CharacterCustomization>) => {
      setCustom((prev) => {
        const merged: CharacterCustomization = { ...prev, ...patch };
        const saved = saveCustomization(merged);
        if (simRef.current) {
          setPlayerCustomization(simRef.current, saved);
        }
        return saved;
      });
      queueMicrotask(() => syncHud());
    },
    [syncHud]
  );

  const handleResetAppearanceOnly = useCallback(() => {
    handleUpdateCustom({
      name: DEFAULT_CUSTOMIZATION.name,
      skinColor: DEFAULT_CUSTOMIZATION.skinColor,
      hairStyle: DEFAULT_CUSTOMIZATION.hairStyle,
      hairColor: DEFAULT_CUSTOMIZATION.hairColor,
      eyeColor: DEFAULT_CUSTOMIZATION.eyeColor,
      browStyle: DEFAULT_CUSTOMIZATION.browStyle,
      mouthStyle: DEFAULT_CUSTOMIZATION.mouthStyle,
      hasHeadband: DEFAULT_CUSTOMIZATION.hasHeadband,
      headbandColor: DEFAULT_CUSTOMIZATION.headbandColor,
      shirtColor: DEFAULT_CUSTOMIZATION.shirtColor,
      trunksColor: DEFAULT_CUSTOMIZATION.trunksColor,
    });
  }, [handleUpdateCustom]);

  // Animate Gym Timing Bar while activeDrill is running
  useEffect(() => {
    if (!activeDrill) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const val =
        50 + 48 * Math.sin(elapsed * 4.4 * activeDrill.speedFactor);
      setDrillCursor(val);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [activeDrill]);

  const handleStartDrill = useCallback((drill: TrainingDrillDef) => {
    soundEngine.init();
    setActiveDrill(drill);
    setDrillRep(0);
    setDrillHits(0);
    setDrillFeedback('Tekan saat jarum berada di zona emas!');
    setTrainingResult(null);
  }, []);

  const handleTriggerDrillRep = useCallback(() => {
    if (!activeDrill) return;
    soundEngine.init();
    const isHit = drillCursor >= 35 && drillCursor <= 65;
    const nextHits = drillHits + (isHit ? 1 : 0);
    const nextRep = drillRep + 1;
    soundEngine.play(isHit ? 'hook' : 'jab');
    setDrillHits(nextHits);
    setDrillRep(nextRep);
    setDrillFeedback(isHit ? 'TEPAT! Fokus mantap!' : 'Meleset, tahan irama!');

    if (nextRep >= 4) {
      const { nextCustom, outcome } = rollMysteryTrainingOutcome(
        activeDrill.id,
        nextHits,
        4,
        custom
      );
      const saved = saveCustomization(nextCustom);
      setCustom(saved);
      if (simRef.current) {
        setPlayerCustomization(simRef.current, saved);
      }
      soundEngine.play(outcome.grade === 'SEMPURNA' ? 'parry' : 'gacha');
      setActiveDrill(null);
      setTrainingResult(outcome);
      queueMicrotask(() => syncHud());
    }
  }, [activeDrill, custom, drillCursor, drillHits, drillRep, syncHud]);

  const handleToggleMute = useCallback(() => {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMuted(next);
  }, []);

  const syncActiveRivalInJournal = useCallback((level: number) => {
    const key = ROSTER[(level - 1) % ROSTER.length].name;
    setSelectedRivalKey(key);
    setJournal((prev) => markRivalEncountered(prev, key));
  }, []);

  const handleOpenPrologue = useCallback(() => {
    soundEngine.init();
    simRef.current = createInitialSimulation(selectedStyleId, custom);
    setCornerBreak(null);
    setRoundSummary(null);
    setLossInfo(null);
    syncInfoTab(null);
    setStoryIndex(0);
    syncHud();
    syncPhase('STORY_PROLOGUE');
  }, [custom, selectedStyleId, syncHud, syncInfoTab, syncPhase]);

  const handleBeginRing = useCallback(() => {
    soundEngine.init();
    syncActiveRivalInJournal(simRef.current?.lv ?? 1);
    syncHud();
    syncPhase('RIVAL_INTRO');
  }, [syncActiveRivalInJournal, syncHud, syncPhase]);

  const handleQuickStartMatch = useCallback(() => {
    soundEngine.init();
    simRef.current = createInitialSimulation(selectedStyleId, custom);
    setCornerBreak(null);
    setRoundSummary(null);
    setLossInfo(null);
    syncInfoTab(null);
    syncActiveRivalInJournal(1);
    syncHud();
    syncPhase('PLAYING');
    soundEngine.play('bell');
  }, [custom, selectedStyleId, syncActiveRivalInJournal, syncHud, syncInfoTab, syncPhase]);

  const handleEnterFightFromIntro = useCallback(() => {
    soundEngine.init();
    syncInfoTab(null);
    syncActiveRivalInJournal(simRef.current?.lv ?? 1);
    syncHud();
    syncPhase('PLAYING');
    soundEngine.play('bell');
  }, [syncActiveRivalInJournal, syncHud, syncInfoTab, syncPhase]);

  const handleContinueCorner = useCallback(() => {
    if (!simRef.current) return;
    soundEngine.init();
    continueFromCornerBreak(simRef.current);
    setCornerBreak(null);
    syncHud();
    syncPhase('PLAYING');
  }, [syncHud, syncPhase]);

  const handleAdvanceStory = useCallback(() => {
    soundEngine.init();
    setStoryIndex((prev) => {
      if (prev + 1 < PROLOGUE_SCENES.length) {
        return prev + 1;
      }
      syncActiveRivalInJournal(simRef.current?.lv ?? 1);
      syncHud();
      syncPhase('RIVAL_INTRO');
      return prev;
    });
  }, [syncActiveRivalInJournal, syncHud, syncPhase]);

  const handleNextRound = useCallback(() => {
    if (!simRef.current) return;
    soundEngine.init();
    advanceToNextRound(simRef.current);
    setCornerBreak(null);
    setRoundSummary(null);
    syncActiveRivalInJournal(simRef.current.lv);
    syncHud();
    syncPhase('RIVAL_INTRO');
  }, [syncActiveRivalInJournal, syncHud, syncPhase]);

  const handleTogglePause = useCallback(() => {
    if (!simRef.current) return;
    if (phaseRef.current === 'PLAYING') {
      simRef.current.keys = {};
      syncPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      syncPhase('PLAYING');
    }
  }, [syncPhase]);

  const triggerAttack = useCallback(
    (type: AttackType) => {
      if (phaseRef.current !== 'PLAYING' || !simRef.current) return;
      soundEngine.init();
      performPlayerAttack(simRef.current, type);
      syncHud();
    },
    [syncHud]
  );

  const triggerDash = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || !simRef.current) return;
    soundEngine.init();
    performPlayerDash(simRef.current);
    syncHud();
  }, [syncHud]);

  const setVirtualKey = useCallback((key: string, pressed: boolean) => {
    if (phaseRef.current !== 'PLAYING' || !simRef.current) return;
    soundEngine.init();
    simRef.current.keys[key] = pressed;
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (
        ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLTextAreaElement ||
        ev.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const sim = simRef.current;
      if (!sim) return;
      const k = ev.key.toLowerCase();

      if (activeDrill && (k === ' ' || k === 'j' || k === 'enter')) {
        ev.preventDefault();
        if (!ev.repeat) handleTriggerDrillRep();
        return;
      }

      if (k === 'escape' || k === 'p') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          ev.preventDefault();
          handleTogglePause();
          return;
        }
      }

      if (k === 'h' && phaseRef.current === 'PLAYING') {
        ev.preventDefault();
        setDockCollapsed((prev) => !prev);
        return;
      }

      if (
        (k === 'enter' || k === ' ') &&
        phaseRef.current !== 'PLAYING' &&
        infoTabRef.current === null
      ) {
        if (phaseRef.current === 'TITLE_MENU') {
          ev.preventDefault();
          handleOpenPrologue();
          return;
        }
        if (phaseRef.current === 'STORY_PROLOGUE') {
          ev.preventDefault();
          handleAdvanceStory();
          return;
        }
        if (phaseRef.current === 'RIVAL_INTRO') {
          ev.preventDefault();
          handleEnterFightFromIntro();
          return;
        }
        if (phaseRef.current === 'CORNER_BREAK') {
          ev.preventDefault();
          handleContinueCorner();
          return;
        }
        if (phaseRef.current === 'ROUND_SUMMARY') {
          ev.preventDefault();
          handleNextRound();
          return;
        }
        if (phaseRef.current === 'GAME_OVER') {
          ev.preventDefault();
          handleQuickStartMatch();
          return;
        }
      }

      if (phaseRef.current !== 'PLAYING') return;

      if (
        [
          'w',
          'a',
          's',
          'd',
          'arrowup',
          'arrowleft',
          'arrowdown',
          'arrowright',
          'l',
          'j',
          'k',
          'i',
          'e',
          'shift',
          ' ',
        ].includes(k)
      ) {
        ev.preventDefault();
      }

      soundEngine.init();
      sim.keys[k] = true;

      if (ev.repeat) return;

      if (k === 'j') {
        if (performPlayerAttack(sim, 'jab')) {
          syncHud();
        }
      } else if (k === 'k') {
        if (performPlayerAttack(sim, 'hook')) {
          syncHud();
        }
      } else if (k === 'i') {
        if (performPlayerAttack(sim, 'special')) {
          syncHud();
        }
      } else if (k === 'shift' || k === ' ' || k === 'e') {
        performPlayerDash(sim);
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (!simRef.current) return;
      const k = ev.key.toLowerCase();
      simRef.current.keys[k] = false;
    };

    const onBlur = () => {
      if (!simRef.current) return;
      simRef.current.keys = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    activeDrill,
    handleAdvanceStory,
    handleContinueCorner,
    handleEnterFightFromIntro,
    handleNextRound,
    handleOpenPrologue,
    handleQuickStartMatch,
    handleTogglePause,
    handleTriggerDrillRep,
    syncHud,
  ]);

  // Mount Three.js 3D Arena once and run fixed-60fps simulation + 3D sync loop
  useEffect(() => {
    const mountEl = threeMountRef.current;
    const initialSim = simRef.current;
    if (!mountEl || !initialSim) return;

    const controller = mountThreeBoxingScene(mountEl, initialSim, setWebglLost);
    threeCtrlRef.current = controller;

    const onResize = () => controller.resize();
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudTick = 0;
    const STEP_MS = 1000 / 60;

    const frame = (now: number) => {
      const sim = simRef.current;
      if (!sim) return;

      const deltaMs = Math.min(100, now - lastTime);
      lastTime = now;

      if (phaseRef.current === 'PLAYING') {
        const wasInHitStop = sim.hitStopMs > 0;
        const clock = advanceSimulationClock(sim, deltaMs);
        accumulator += clock.simDeltaMs;
        while (accumulator >= STEP_MS) {
          const result = stepSimulation(sim);
          accumulator -= STEP_MS;

          if (result.cornerBreak) {
            sim.keys = {};
            setCornerBreak(result.cornerBreak);
            syncHud();
            syncPhase('CORNER_BREAK');
            break;
          }
          if (result.roundWon) {
            const won = result.roundWon;
            const rStory = getRivalStoryByKey(won.rivalKey);
            sim.keys = {};
            setCustom(sim.p.custom);
            setRoundSummary(won);
            setBestRecords(loadBestRecords());
            setJournal((prev) =>
              recordRivalBout(prev, {
                rivalKey: won.rivalKey,
                level: won.roundCleared,
                result: 'WIN',
                method: won.winMethod,
                finishRound: won.finishRound,
                playerScore: won.playerScore,
                enemyScore: won.enemyScore,
                note: rStory.postWinLine,
              })
            );
            setSelectedRivalKey(won.rivalKey);
            syncHud();
            syncPhase('ROUND_SUMMARY');
            break;
          }
          if (result.gameOver) {
            const gOver = result.gameOver;
            const rStory = getRivalStoryByKey(gOver.rivalKey);
            sim.keys = {};
            setCustom(sim.p.custom);
            setBestRecords(gOver.records);
            setLossInfo({
              lossMethod: gOver.lossMethod,
              newScar: gOver.newScar,
            });
            setJournal((prev) =>
              recordRivalBout(prev, {
                rivalKey: gOver.rivalKey,
                level: gOver.level,
                result: 'LOSS',
                method: gOver.lossMethod,
                finishRound: gOver.finishRound,
                playerScore: gOver.playerScore,
                enemyScore: gOver.enemyScore,
                note: rStory.lossReflection,
              })
            );
            setSelectedRivalKey(gOver.rivalKey);
            syncHud();
            syncPhase('GAME_OVER');
            break;
          }
        }

        hudTick += 1;
        if (wasInHitStop || clock.active || hudTick % 3 === 0) {
          syncHud();
        }
      }

      controller.syncSimulation(sim, deltaMs / 1000);

      if (playerComboHudRef.current) {
        const headPos = controller.getPlayerHeadScreenPos();
        playerComboHudRef.current.style.left = `${headPos.xPct.toFixed(2)}%`;
        playerComboHudRef.current.style.top = `${headPos.yPct.toFixed(2)}%`;
        playerComboHudRef.current.style.opacity = headPos.visible ? '1' : '0';
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controller.dispose();
      threeCtrlRef.current = null;
    };
  }, [syncHud, syncPhase]);

  const activeScene = PROLOGUE_SCENES[storyIndex] ?? PROLOGUE_SCENES[0];
  const rivalStory = getRivalStory(hud.lv);
  const currentRosterBase = ROSTER[(hud.lv - 1) % ROSTER.length];
  const clearedStory = roundSummary
    ? getRivalStory(roundSummary.roundCleared)
    : null;
  const isTitleWin = roundSummary?.roundCleared === 5;

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.mhp) * 100));
  const stmPct = Math.max(0, Math.min(100, (hud.stm / hud.mstm) * 100));
  const enemyHpPct = Math.max(
    0,
    Math.min(100, (hud.enemyHp / hud.enemyMhp) * 100)
  );
  const comboPct = Math.max(
    0,
    Math.min(100, (hud.comboWindowMs / COMBO_WINDOW_MS) * 100)
  );
  const comboBannerOpacity =
    hud.comboBannerMs > 0
      ? Math.min(1, hud.comboBannerMs / (COMBO_BANNER_MS * 0.25))
      : 0;
  const ts = hud.custom.trainingStats;

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="w-full border-b border-slate-800/80 bg-[#0D1119] px-4 sm:px-6 py-3.5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4 sm:gap-6">
          {/* Zone 1: Brand wordmark only */}
          <span className="font-display text-xl font-bold tracking-wide text-amber-400 whitespace-nowrap shrink-0">
            DEMPSEY SMASH 3D
          </span>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="flex items-center gap-4 sm:gap-5 text-xs sm:text-sm font-medium text-slate-300 overflow-x-auto">
            <button
              type="button"
              onClick={handleOpenPrologue}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                phase === 'STORY_PROLOGUE'
                  ? 'text-amber-400 underline underline-offset-4'
                  : ''
              }`}
            >
              Kisah
            </button>
            <button
              type="button"
              onClick={() =>
                syncInfoTab((cur) => (cur === 'train' ? null : 'train'))
              }
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                infoTab === 'train'
                  ? 'text-amber-400 underline underline-offset-4'
                  : ''
              }`}
            >
              Latihan Mandiri
            </button>
            <button
              type="button"
              onClick={() =>
                syncInfoTab((cur) =>
                  cur === 'customize' ? null : 'customize'
                )
              }
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                infoTab === 'customize'
                  ? 'text-amber-400 underline underline-offset-4'
                  : ''
              }`}
            >
              Karakter &amp; Luka
            </button>
            <button
              type="button"
              onClick={() =>
                syncInfoTab((cur) => (cur === 'styles' ? null : 'styles'))
              }
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                infoTab === 'styles'
                  ? 'text-amber-400 underline underline-offset-4'
                  : ''
              }`}
            >
              Gaya &amp; Lawan
            </button>
            <button
              type="button"
              onClick={() =>
                syncInfoTab((cur) => (cur === 'gloves' ? null : 'gloves'))
              }
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                infoTab === 'gloves'
                  ? 'text-amber-400 underline underline-offset-4'
                  : ''
              }`}
            >
              Sarung &amp; Aura
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
              <span>{muted ? 'Suara Mati' : 'Suara Aktif'}</span>
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            {phase === 'PLAYING' || phase === 'PAUSED' ? (
              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {phase === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    <span>Lanjutkan</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Jeda</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleQuickStartMatch}
                className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Mulai Cepat
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main 3D Arena Stage + Persistent Rivalry Journal Sidebar */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="min-w-0 w-full flex flex-col items-center gap-3">
        {/* Reference, Mystery Training & Customization Drawer */}
        {infoTab && (
          <section
            aria-label="Panel Kustomisasi dan Latihan"
            className="w-full max-w-[960px] bg-[#111622] border border-slate-800 rounded-xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold tracking-wide text-slate-100">
                {infoTab === 'train'
                  ? 'Sesi Latihan Mandiri (Hasil Peningkatan & Tubuh Tidak Diketahui Sebelumnya)'
                  : infoTab === 'customize'
                    ? 'Kustomisasi Wajah Anime, Penampilan & Catatan Luka'
                    : infoTab === 'styles'
                      ? 'Pilih Gaya Bertarung & Profil Kemampuan Lawan'
                      : 'Progresi Sarung Tinju & Aura (XP Murni Tanpa Gacha)'}
              </h2>
              <div className="flex items-center gap-3 shrink-0">
                {infoTab === 'customize' && (
                  <button
                    type="button"
                    onClick={handleResetAppearanceOnly}
                    className="text-xs font-medium text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    Reset Tampilan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrill(null);
                    syncInfoTab(null);
                  }}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>

            {infoTab === 'train' ? (
              <div className="space-y-4 text-xs">
                {/* Current Earned Training Summary */}
                <div className="bg-[#0D1119] border border-slate-800 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-200">
                      Bentuk Tubuh Saat Ini:{' '}
                      <span className="text-amber-400">
                        {hud.training.subtitle}
                      </span>{' '}
                      ({ts.sessions} Sesi Latihan)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono-tabular">
                      Bonus Terkumpul: +{ts.hp} HP · +{ts.powerPct}% Tenaga · +
                      {ts.speedPct}% Pukulan · +{ts.movePct}% Gerak · +
                      {ts.guardPct}% Guard
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Luka Permanen: {custom.scars.length}/6
                  </div>
                </div>

                {/* Active Interactive Timing Drill */}
                {activeDrill ? (
                  <div className="bg-[#161D2C] border border-amber-400/50 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display text-base font-bold text-amber-400">
                          {activeDrill.name}
                        </div>
                        <div className="text-slate-300">
                          {activeDrill.drillPrompt}
                        </div>
                      </div>
                      <div className="font-mono-tabular text-sm font-bold text-white">
                        Ulangan {drillRep}/4 · Tepat {drillHits}
                      </div>
                    </div>

                    <div className="relative h-8 bg-[#090B10] border border-slate-700 rounded-lg overflow-hidden">
                      {/* Target Gold Zone */}
                      <div
                        className="absolute inset-y-0 bg-amber-400/25 border-x border-amber-400"
                        style={{ left: '35%', width: '30%' }}
                      />
                      {/* Moving Marker */}
                      <div
                        className="absolute inset-y-0 w-2 bg-white shadow-[0_0_8px_#fff]"
                        style={{ left: `calc(${drillCursor}% - 4px)` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-amber-300 font-medium">
                        {drillFeedback}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveDrill(null)}
                          className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleTriggerDrillRep}
                          className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-lg cursor-pointer"
                        >
                          Pukul / Tahan Fokus! (Spasi / J)
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {trainingResult && (
                      <div className="bg-[#161D2C] border border-emerald-500/50 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-display text-base font-bold text-emerald-400">
                            {trainingResult.headline} ({trainingResult.grade})
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {trainingResult.drillName}
                          </span>
                        </div>
                        <p className="text-slate-200">
                          {trainingResult.detail}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 font-mono-tabular text-[11px]">
                          {trainingResult.statChanges.map((sc) => (
                            <span
                              key={sc}
                              className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                            >
                              {sc}
                            </span>
                          ))}
                          {trainingResult.newPhysique && (
                            <span className="px-2 py-1 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300">
                              Postur: {trainingResult.newPhysique.subtitle}
                            </span>
                          )}
                          {trainingResult.newScar && (
                            <span className="px-2 py-1 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300">
                              Luka Baru: {trainingResult.newScar.label}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 4 Mystery Drills */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {TRAINING_DRILLS.map((dr) => (
                        <div
                          key={dr.id}
                          className="p-3 rounded-lg bg-[#161D2C] border border-slate-800 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div
                              className="font-display text-sm font-bold"
                              style={{ color: dr.accentColor }}
                            >
                              {dr.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {dr.subtitle}
                            </div>
                            <p className="text-[11px] text-amber-300/90 mt-2 leading-snug">
                              {dr.mysteryHint}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStartDrill(dr)}
                            className="w-full py-2 px-3 bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-slate-100 font-semibold rounded-lg border border-slate-700 transition-colors cursor-pointer"
                          >
                            Jalani Latihan
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : infoTab === 'customize' ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Column 1: Name, Skin, Eyes */}
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="boxer-name-input"
                        className="block font-semibold text-slate-300 mb-1"
                      >
                        Nama Petinju
                      </label>
                      <input
                        id="boxer-name-input"
                        type="text"
                        maxLength={16}
                        value={custom.name}
                        onChange={(e) =>
                          handleUpdateCustom({ name: e.target.value })
                        }
                        placeholder="Kaito"
                        className="w-full px-3 py-1.5 rounded-lg bg-[#0D1119] border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Warna Kulit
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {SKIN_TONES.map((st) => (
                          <button
                            key={st.color}
                            type="button"
                            title={st.label}
                            aria-label={st.label}
                            onClick={() =>
                              handleUpdateCustom({ skinColor: st.color })
                            }
                            className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                              custom.skinColor === st.color
                                ? 'border-amber-400 scale-110'
                                : 'border-slate-700 hover:border-slate-400'
                            }`}
                            style={{ backgroundColor: st.color }}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Warna Mata Anime
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {EYE_COLOR_SWATCHES.map((col) => (
                          <button
                            key={`eye-${col}`}
                            type="button"
                            aria-label={`Warna mata ${col}`}
                            onClick={() =>
                              handleUpdateCustom({ eyeColor: col })
                            }
                            className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                              custom.eyeColor === col
                                ? 'border-amber-400 scale-110'
                                : 'border-slate-700 hover:border-slate-400'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Anime Face Expressions & Hair */}
                  <div className="space-y-3">
                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Tatapan Alis
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {BROW_OPTIONS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() =>
                              handleUpdateCustom({ browStyle: b.id })
                            }
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium text-left truncate cursor-pointer ${
                              custom.browStyle === b.id
                                ? 'bg-slate-800 border-amber-400 text-amber-300'
                                : 'bg-[#161D2C] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Ekspresi Mulut
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {MOUTH_OPTIONS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              handleUpdateCustom({ mouthStyle: m.id })
                            }
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium text-left truncate cursor-pointer ${
                              custom.mouthStyle === m.id
                                ? 'bg-slate-800 border-amber-400 text-amber-300'
                                : 'bg-[#161D2C] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Model &amp; Warna Rambut
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 mb-2">
                        {HAIR_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              handleUpdateCustom({ hairStyle: opt.id })
                            }
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium text-left truncate cursor-pointer ${
                              custom.hairStyle === opt.id
                                ? 'bg-slate-800 border-amber-400 text-amber-300'
                                : 'bg-[#161D2C] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COLOR_SWATCHES.map((col) => (
                          <button
                            key={`hair-${col}`}
                            type="button"
                            aria-label={`Warna rambut ${col}`}
                            onClick={() =>
                              handleUpdateCustom({ hairColor: col })
                            }
                            className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                              custom.hairColor === col
                                ? 'border-amber-400 scale-110'
                                : 'border-slate-700 hover:border-slate-400'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Column 3: Gear Colors & Earned Scars */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-slate-300">
                          Ikat Kepala
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCustom({
                              hasHeadband: !custom.hasHeadband,
                            })
                          }
                          className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                            custom.hasHeadband
                              ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {custom.hasHeadband ? 'Pakai' : 'Lepas'}
                        </button>
                      </div>
                      {custom.hasHeadband && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {COLOR_SWATCHES.map((col) => (
                            <button
                              key={`hb-${col}`}
                              type="button"
                              aria-label={`Warna ikat kepala ${col}`}
                              onClick={() =>
                                handleUpdateCustom({ headbandColor: col })
                              }
                              className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                                custom.headbandColor === col
                                  ? 'border-amber-400 scale-110'
                                  : 'border-slate-700 hover:border-slate-400'
                              }`}
                              style={{ backgroundColor: col }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="font-semibold text-slate-300 mb-1.5">
                        Kaos &amp; Celana Ring
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        {COLOR_SWATCHES.map((col) => (
                          <button
                            key={`shirt-${col}`}
                            type="button"
                            aria-label={`Warna kaos ${col}`}
                            onClick={() =>
                              handleUpdateCustom({ shirtColor: col })
                            }
                            className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                              custom.shirtColor === col
                                ? 'border-amber-400 scale-110'
                                : 'border-slate-700 hover:border-slate-400'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COLOR_SWATCHES.map((col) => (
                          <button
                            key={`trunks-${col}`}
                            type="button"
                            aria-label={`Warna celana ${col}`}
                            onClick={() =>
                              handleUpdateCustom({ trunksColor: col })
                            }
                            className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                              custom.trunksColor === col
                                ? 'border-amber-400 scale-110'
                                : 'border-slate-700 hover:border-slate-400'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#0D1119] border border-slate-800 rounded-lg p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">
                          Jejak Luka ({custom.scars.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCustom({ showScars: !custom.showScars })
                          }
                          className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                        >
                          {custom.showScars ? 'Tampil' : 'Sembunyi'}
                        </button>
                      </div>
                      {custom.scars.length === 0 ? (
                        <p className="text-[11px] text-slate-400 leading-snug">
                          Belum ada luka permanen. Bertarung keras atau jalani
                          latihan ekstrem untuk mendapatkannya.
                        </p>
                      ) : (
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {custom.scars.map((sc) => (
                            <div
                              key={sc.id}
                              className="text-[11px] text-rose-300 leading-tight"
                            >
                              <strong className="text-slate-100">
                                {sc.label}
                              </strong>{' '}
                              · {sc.originDetail}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : infoTab === 'styles' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  {FIGHTING_STYLES.map((st) => {
                    const active = selectedStyleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSelectStyle(st.id)}
                        className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-[#161D2C] border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-display font-bold tracking-wide"
                            style={{ color: st.accentColor }}
                          >
                            {st.name}
                          </span>
                          {active && (
                            <span className="text-xs font-semibold text-amber-400">
                              Dipilih
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {st.subtitle}
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-snug">
                          {st.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="text-xs font-semibold text-slate-400 mb-2">
                    Ciri Khas, Wajah &amp; Kemampuan Para Penantang
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                    {ROSTER.map((r) => (
                      <div
                        key={r.name}
                        className="p-2.5 rounded-lg bg-[#161D2C] border border-slate-800"
                      >
                        <div className="font-display font-bold text-slate-100">
                          {r.name}
                        </div>
                        <div className="text-amber-400 font-semibold mt-0.5">
                          {r.abilityName} · {r.hp} HP
                        </div>
                        <p className="text-slate-400 mt-1 leading-snug">
                          {r.abilityDesc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    Sarung Tinju (Terbuka lewat Kemenangan)
                  </div>
                  {GLOVES.map((g) => {
                    const unlocked = hud.wins >= g.wins;
                    return (
                      <div
                        key={g.name}
                        className="flex items-center justify-between py-1.5 border-b border-slate-800/80 last:border-0"
                      >
                        <span
                          className="font-medium"
                          style={{ color: unlocked ? '#f8fafc' : '#64748b' }}
                        >
                          {g.name}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">
                          {g.wins} Menang · +{g.dmg} DMG · Jangkauan{' '}
                          {g.reach.toFixed(2)}m
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    Evolusi Aura (Naik Otomatis via XP Pertarungan)
                  </div>
                  {AURAS.map((a) => {
                    const unlocked = hud.xp >= a.xp;
                    return (
                      <div
                        key={a.lv}
                        className="flex items-center justify-between py-1.5 border-b border-slate-800/80 last:border-0"
                      >
                        <span
                          className="font-medium"
                          style={{ color: unlocked ? '#ffd166' : '#64748b' }}
                        >
                          {a.title}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">
                          {a.xp} XP · {a.mult}x Kekuatan
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 3D WebGL Viewport Container */}
        <div className="relative w-full max-w-[960px] aspect-[16/9] rounded-xl overflow-hidden border border-slate-700/80 bg-[#090B10] shadow-2xl">
          {/* Isolated WebGL Mount Node */}
          <div ref={threeMountRef} className="w-full h-full" />

          {/* Anime Impact-Frame Overlay (Dempsey Smash Hit-Stop) */}
          {hud.impactFramePhase !== 'none' && (
            <div
              className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${
                hud.impactFramePhase === 'freeze'
                  ? 'ring-4 ring-inset ring-amber-300'
                  : 'ring-2 ring-inset ring-amber-400/50'
              }`}
              style={{ opacity: Math.min(1, hud.impactFrameIntensity * 1.25) }}
            >
              {hud.impactFramePhase === 'freeze' && (
                <div
                  className="absolute inset-0 bg-white/15"
                  style={{ opacity: hud.impactFrameIntensity > 0.85 ? 0.55 : 0 }}
                />
              )}
              <svg
                viewBox="0 0 100 56"
                preserveAspectRatio="none"
                className="w-full h-full"
              >
                {Array.from({ length: 24 }).map((_, idx) => {
                  const ang = (idx / 24) * Math.PI * 2;
                  const r1 = hud.impactFramePhase === 'freeze' ? 20 : 28;
                  const r2 = 62;
                  const x1 = 50 + Math.cos(ang) * r1;
                  const y1 = 28 + Math.sin(ang) * (r1 * 0.65);
                  const x2 = 50 + Math.cos(ang) * r2;
                  const y2 = 28 + Math.sin(ang) * (r2 * 0.65);
                  return (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={idx % 2 === 0 ? '#fde047' : '#ffffff'}
                      strokeWidth={idx % 3 === 0 ? '0.55' : '0.28'}
                      strokeOpacity={
                        hud.impactFramePhase === 'freeze' ? 0.85 : 0.4
                      }
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {/* WebGL Context Lost Fallback */}
          {webglLost && (
            <div className="absolute inset-0 bg-[#090B10] flex flex-col items-center justify-center p-6 text-center">
              <p className="font-display text-xl text-amber-400">
                Arena 3D Sedang Memulihkan Tampilan WebGL
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Mohon tunggu sebentar atau muat ulang bila grafis belum tampil.
              </p>
            </div>
          )}

          {/* Semantic Top HUD Bar (Solid/RGBA surfaces, zero backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-0 inset-x-0 z-10 bg-[#090B10]/85 border-b border-white/10 px-4 py-2.5 flex items-start justify-between gap-4">
            {/* Player Stats */}
            <div className="w-[35%] min-w-[175px] space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display font-bold tracking-wide text-white truncate">
                  {hud.custom.name.toUpperCase()} · {hud.style.name}
                </span>
                <span className="font-mono-tabular text-amber-300 shrink-0">
                  XP {hud.xp}
                </span>
              </div>
              <div className="h-3.5 bg-slate-800 rounded overflow-hidden relative">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 35 ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center px-2 font-mono-tabular text-[10px] font-bold text-white">
                  HP {hud.hp}/{hud.mhp}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-slate-800 rounded overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${stmPct}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[10px] text-slate-300 shrink-0">
                  STM {hud.stm}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {hud.training.subtitle} · {hud.aura.title}
              </div>
            </div>

            {/* Center Official 3-Round Match Clock & Score */}
            <div className="text-center shrink-0 space-y-0.5">
              <div className="text-[10px] font-semibold tracking-wider text-slate-300">
                LAGA {hud.lv} · RONDE {hud.matchRound}/{hud.maxMatchRounds}
              </div>
              <div
                className={`font-display text-xl sm:text-2xl font-bold leading-none font-mono-tabular ${
                  hud.roundSecondsLeft <= 30 ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                {formatClock(hud.roundSecondsLeft)}
              </div>
              <div className="font-mono-tabular text-[10px] text-slate-300">
                POIN {hud.playerPoints} - {hud.enemyPoints}
              </div>
              {hud.comboWindowMs > 0 && hud.lastAttack && (
                <div className="pt-0.5 space-y-0.5">
                  <div
                    className={`font-mono-tabular text-[10px] font-bold ${
                      hud.lastComboActive ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {hud.lastComboActive
                      ? `COMBO x${hud.comboChain} · 1.2x`
                      : `LANJUT BEDA (${hud.comboWindowMs}ms): 1.2x`}
                  </div>
                  <div className="w-28 mx-auto h-1 bg-slate-800 rounded overflow-hidden">
                    <div
                      className={`h-full ${
                        hud.lastComboActive ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${comboPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Opponent Stats & Signature Ability Telegraph */}
            <div className="w-[35%] min-w-[175px] space-y-1 text-right">
              <div className="flex items-center justify-end gap-2 text-xs">
                <span className="font-display font-bold tracking-wide text-white truncate">
                  {hud.enemyName.toUpperCase()}
                </span>
              </div>
              <div className="h-3.5 bg-slate-800 rounded overflow-hidden relative">
                <div
                  className="h-full bg-rose-500 ml-auto transition-all duration-150"
                  style={{ width: `${enemyHpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-end px-2 font-mono-tabular text-[10px] font-bold text-white">
                  HP {hud.enemyHp}/{hud.enemyMhp}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {hud.enemyState === 'telegraph' ? (
                  <span className="font-bold text-amber-300">
                    SIAP: {hud.enemyAbilityName.toUpperCase()}!
                  </span>
                ) : hud.enemyState === 'block' ? (
                  <span className="text-sky-300 font-semibold">
                    BERTAHAN · {hud.enemyAbilityName}
                  </span>
                ) : hud.enemyState === 'backstep' ? (
                  <span className="text-slate-200 font-semibold">
                    MENGHINDAR · {hud.enemyAbilityName}
                  </span>
                ) : (
                  <span>Ciri Khas: {hud.enemyAbilityName}</span>
                )}
              </div>
              {hud.enemyState === 'telegraph' && (
                <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div
                    className="h-full bg-amber-400 ml-auto"
                    style={{
                      width: `${Math.round(hud.enemyTelegraphRatio * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Overhead Boxer Combo HUD (tracks player's 3D head position) */}
          <div
            ref={playerComboHudRef}
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
            style={{ left: '34%', top: '36%' }}
          >
            {phase === 'PLAYING' &&
              ((hud.comboBannerMs > 0 && hud.comboChain >= 2) ||
                (hud.comboWindowMs > 0 && hud.lastAttack !== null)) && (
                <div
                  className="flex flex-col items-center gap-1"
                  style={{
                    opacity:
                      hud.comboBannerMs > 0 && hud.comboChain >= 2
                        ? comboBannerOpacity
                        : 1,
                  }}
                >
                  {hud.comboBannerMs > 0 && hud.comboChain >= 2 && (
                    <div className="bg-[#090B10]/92 border border-amber-400/80 border-b-2 border-b-amber-300 px-3 py-1 -skew-x-12 shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
                      <div className="skew-x-12 flex items-baseline gap-2 whitespace-nowrap">
                        <span className="font-display text-base sm:text-lg font-extrabold tracking-wider text-amber-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
                          COMBO x{hud.comboChain}
                        </span>
                        <span className="font-mono-tabular text-[11px] font-bold text-white">
                          1.2x DMG
                        </span>
                      </div>
                      {hud.comboSequenceLabel && (
                        <div className="skew-x-12 text-center font-mono-tabular text-[10px] font-semibold tracking-wide text-amber-100/90">
                          {hud.comboSequenceLabel}
                        </div>
                      )}
                    </div>
                  )}

                  {hud.comboWindowMs > 0 && hud.lastAttack !== null && (
                    <div className="bg-[#090B10]/85 border border-slate-700/90 px-2 py-0.5 flex flex-col items-center gap-0.5 shadow-md">
                      <div className="flex items-center gap-1.5 font-mono-tabular text-[9px] font-bold text-sky-300 whitespace-nowrap">
                        <span>
                          {hud.comboChain >= 2
                            ? 'SAMBUNG LAGI'
                            : 'SERANGAN BEDA · 1.2x'}
                        </span>
                        <span className="text-slate-300">
                          {hud.comboWindowMs}ms
                        </span>
                      </div>
                      <div className="w-24 h-1 bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${
                            hud.comboChain >= 2 ? 'bg-amber-400' : 'bg-sky-400'
                          }`}
                          style={{ width: `${comboPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Floating Combat Callouts */}
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            {callouts.map((c) => {
              const progress = c.age / c.maxAge;
              const yOffset = progress * 8;
              const opacity = Math.max(0, Math.min(1, 1.3 - progress * 1.2));
              return (
                <div
                  key={c.id}
                  className="absolute -translate-x-1/2 font-display text-sm sm:text-base font-bold tracking-wide whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                  style={{
                    left: `${c.xNorm * 100}%`,
                    top: `${(c.yNorm * 100 - yOffset).toFixed(1)}%`,
                    color: c.color,
                    opacity,
                  }}
                >
                  {c.text}
                </div>
              );
            })}
          </div>

          {/* TITLE_MENU Overlay (hidden while previewing customization or training) */}
          {phase === 'TITLE_MENU' &&
            infoTab !== 'customize' &&
            infoTab !== 'train' && (
              <div className="absolute inset-0 z-20 bg-[#090B10]/88 flex items-center justify-center p-4 sm:p-6">
                <div className="w-full max-w-2xl bg-[#111622] border border-slate-700/80 rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="text-center space-y-1">
                    <p className="text-xs font-medium text-amber-400">
                      Arena Tinju Anime 3D · Maksimal 3 Ronde (03:30/Ronde)
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                      DEMPSEY SMASH 3D
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
                      Tempa tubuhmu lewat latihan mandiri berhadiah misterius,
                      ukir luka pertarungan yang membekas, dan hadapi penantang
                      tangguh dalam duel 3 ronde penuh!
                    </p>
                  </div>

                  {/* Fighting Style Selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {FIGHTING_STYLES.map((st) => {
                      const active = selectedStyleId === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleSelectStyle(st.id)}
                          className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-800 border-amber-400'
                              : 'bg-[#161D2C] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="font-display text-sm font-bold"
                              style={{ color: st.accentColor }}
                            >
                              {st.name}
                            </span>
                            {active && (
                              <span className="text-[10px] font-bold text-amber-400">
                                AKTIF
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                            {st.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="py-2 border-y border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="text-white">Kontrol:</strong>{' '}
                      WASD/Panah Gerak 3D · Shift/Spasi Dash · J Jab · K Hook ·
                      I Dempsey Smash · L Parry
                    </span>
                    <span className="font-mono-tabular text-amber-400">
                      Rekor: Laga {bestRecords.bestLevel} ·{' '}
                      {bestRecords.bestWins} Menang
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenPrologue}
                      className="flex-1 py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                    >
                      Mulai Mode Cerita
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickStartMatch}
                      className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm rounded-lg border border-slate-700 transition-colors cursor-pointer"
                    >
                      Langsung ke Ring 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => syncInfoTab('train')}
                      className="py-2.5 px-4 bg-[#161D2C] hover:bg-slate-800 text-amber-300 font-semibold text-sm rounded-lg border border-amber-400/40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Latihan Mandiri
                    </button>
                  </div>
                </div>
              </div>
            )}

          {/* STORY_PROLOGUE Cutscene Overlay */}
          {phase === 'STORY_PROLOGUE' && (
            <div className="absolute inset-0 z-20 bg-[#090B10] flex flex-col justify-end">
              {!imgFailed[activeScene.id] ? (
                <img
                  src={activeScene.image}
                  alt={activeScene.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgFailed((prev) => ({
                      ...prev,
                      [activeScene.id]: true,
                    }))
                  }
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#151c2c] to-slate-950" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/20" />

              <div className="relative z-10 flex items-center justify-between px-5 pt-4 mb-auto">
                <span className="text-xs font-semibold text-amber-400">
                  {activeScene.chapter} · {storyIndex + 1}/
                  {PROLOGUE_SCENES.length}
                </span>
                <button
                  type="button"
                  onClick={handleBeginRing}
                  className="text-xs font-medium text-slate-200 hover:text-white bg-black/65 hover:bg-black/85 px-3 py-1.5 rounded-md border border-white/15 transition-colors cursor-pointer"
                >
                  Lewati Cerita
                </button>
              </div>

              <div className="relative z-10 p-5 sm:p-6 space-y-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-amber-300">
                    {activeScene.speaker} — {activeScene.title}
                  </div>
                  <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed max-w-2xl">
                    {activeScene.narration}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    {storyIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => setStoryIndex((i) => Math.max(0, i - 1))}
                        className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-600/60 transition-colors cursor-pointer"
                      >
                        Sebelumnya
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAdvanceStory}
                    className="px-5 py-2.5 text-xs sm:text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors cursor-pointer"
                  >
                    {storyIndex + 1 < PROLOGUE_SCENES.length
                      ? 'Lanjut Kisah'
                      : 'Masuk Arena Tinju'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* RIVAL_INTRO Pre-Fight Story Overlay */}
          {phase === 'RIVAL_INTRO' && (
            <div className="absolute inset-0 z-20 bg-[#090B10]/88 flex items-center justify-center p-4 sm:p-6">
              <div className="w-full max-w-lg bg-[#111622] border border-slate-700/80 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-xs font-semibold text-amber-400">
                      Laga {hud.lv} · Maksimal 3 Ronde (03:30/Ronde)
                    </p>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {hud.enemyName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-rose-400">
                      {currentRosterBase.abilityName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {rivalStory.subtitle}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-sm">
                  <p className="italic text-slate-200 leading-relaxed">
                    {rivalStory.preFightQuote}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Gaya &amp; Ciri Khas Lawan: {currentRosterBase.abilityDesc}
                  </p>
                  <p className="text-xs text-amber-300 leading-relaxed bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    {rivalStory.fatherAdvice}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleEnterFightFromIntro}
                  className="w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                >
                  Bunyikan Bel Ronde 1/3
                </button>
              </div>
            </div>
          )}

          {/* CORNER_BREAK Overlay (between Round 1 -> 2 -> 3) */}
          {phase === 'CORNER_BREAK' && cornerBreak && (
            <div className="absolute inset-0 z-20 bg-[#090B10]/88 flex items-center justify-center p-4 sm:p-6">
              <div className="w-full max-w-md bg-[#111622] border border-slate-700/80 rounded-xl p-5 sm:p-6 text-center space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-amber-400">
                    Istirahat Sudut Ring · Ronde {cornerBreak.finishedRound}{' '}
                    Selesai
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white">
                    BEL BERBUNYI!
                  </h2>
                </div>

                <div className="py-3 border-y border-slate-800 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Skor Poin Sementara</span>
                    <span className="font-mono-tabular font-bold text-amber-400">
                      {cornerBreak.playerScore} - {cornerBreak.enemyScore}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Sisa Kondisi Tubuh</span>
                    <span className="font-mono-tabular text-xs text-slate-200">
                      Anda {cornerBreak.playerHpPct}% vs Lawan{' '}
                      {cornerBreak.enemyHpPct}%
                    </span>
                  </div>
                  <p className="text-xs text-sky-300 pt-1">
                    {cornerBreak.tip}
                  </p>
                  <p className="text-[11px] text-emerald-400">
                    Stamina pulih 100% · Nafas &amp; HP pulih sebagian
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleContinueCorner}
                  className="w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                >
                  Masuk Ronde {cornerBreak.nextRound}/3
                </button>
              </div>
            </div>
          )}

          {/* PAUSED Overlay */}
          {phase === 'PAUSED' && (
            <div className="absolute inset-0 z-20 bg-[#090B10]/85 flex items-center justify-center p-6">
              <div className="w-full max-w-sm bg-[#111622] border border-slate-700/80 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">
                  Pertandingan Dijeda
                </h2>
                <p className="text-xs text-slate-300">
                  {hud.custom.name} · Laga {hud.lv} · Ronde {hud.matchRound}/3 (
                  {formatClock(hud.roundSecondsLeft)})
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    Lanjutkan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncPhase('PAUSED');
                      syncInfoTab('train');
                    }}
                    className="w-full py-2.5 px-4 bg-[#161D2C] hover:bg-slate-800 text-amber-300 font-medium text-sm rounded-lg border border-amber-400/40 transition-colors cursor-pointer"
                  >
                    Latihan Mandiri
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickStartMatch}
                    className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm rounded-lg border border-slate-700 transition-colors cursor-pointer"
                  >
                    Ulang dari Laga 1
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ROUND_SUMMARY Overlay */}
          {phase === 'ROUND_SUMMARY' && roundSummary && (
            <div className="absolute inset-0 z-20 bg-[#090B10]/88 flex items-center justify-center p-4 sm:p-6">
              <div className="w-full max-w-md bg-[#111622] border border-slate-700/80 rounded-xl p-5 sm:p-6 text-center space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-400">
                    {isTitleWin
                      ? `JUARA DUNIA TAK TERKALAHKAN (${roundSummary.winMethod} · Ronde ${roundSummary.finishRound}/3)!`
                      : `Kemenangan ${roundSummary.winMethod} · Ronde ${roundSummary.finishRound}/3`}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {roundSummary.defeatedName} Takluk!
                  </h2>
                </div>

                {clearedStory && (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {clearedStory.postWinLine}
                  </p>
                )}

                <div className="py-3 border-y border-slate-800 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>XP Spirit Bertambah</span>
                    <span className="font-mono-tabular font-bold text-amber-400">
                      +{roundSummary.xpEarned} XP
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Total Kemenangan</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {hud.wins} Menang
                    </span>
                  </div>
                  {roundSummary.newGlove && (
                    <div className="pt-1 text-xs font-semibold text-amber-300">
                      Sarung Baru Terbuka: {roundSummary.newGlove.name} (+
                      {roundSummary.newGlove.dmg} DMG)
                    </div>
                  )}
                  {roundSummary.newAura && (
                    <div className="text-xs font-semibold text-sky-300">
                      Aura Meningkat: {roundSummary.newAura.title} (
                      {roundSummary.newAura.mult}x Kekuatan)
                    </div>
                  )}
                  {roundSummary.newScar && (
                    <div className="text-xs font-semibold text-rose-300">
                      Luka Pertandingan Membekas: {roundSummary.newScar.label}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleNextRound}
                  className="w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                >
                  {isTitleWin
                    ? `Pertahankan Gelar (Laga ${roundSummary.roundCleared + 1})`
                    : `Lanjut Laga ${roundSummary.roundCleared + 1}`}
                </button>
              </div>
            </div>
          )}

          {/* GAME_OVER Overlay */}
          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 z-20 bg-[#090B10]/90 flex items-center justify-center p-6">
              <div className="w-full max-w-md bg-[#111622] border border-slate-700/80 rounded-xl p-6 text-center space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-rose-400">
                    {lossInfo?.lossMethod === 'ANGKA'
                      ? 'Keputusan Juri Setelah 3 Ronde'
                      : 'Tumbang di Ring'}
                  </p>
                  <h2 className="font-display text-3xl font-bold text-white">
                    {lossInfo?.lossMethod === 'ANGKA'
                      ? 'KALAH ANGKA'
                      : 'KNOCKOUT!'}
                  </h2>
                  <p className="text-xs text-slate-300">
                    Ayah: &ldquo;Bangkit lagi, {hud.custom.name}. Tempa tubuhmu
                    di Latihan Mandiri sebelum menantang mereka kembali.&rdquo;
                  </p>
                </div>

                <div className="py-3 border-y border-slate-800 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Laga &amp; Ronde</span>
                    <span className="font-mono-tabular font-bold text-white">
                      Laga {hud.lv} · Ronde {hud.matchRound}/3
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Total Kemenangan</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {hud.wins} Menang
                    </span>
                  </div>
                  {lossInfo?.newScar && (
                    <div className="text-xs font-semibold text-rose-300 pt-1">
                      Luka Baru Membekas: {lossInfo.newScar.label} (
                      {lossInfo.newScar.originDetail})
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-400 text-xs pt-1">
                    <span>Rekor Terbaik</span>
                    <span className="font-mono-tabular">
                      Laga {bestRecords.bestLevel} · {bestRecords.bestWins}{' '}
                      Menang
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={handleQuickStartMatch}
                    className="flex-1 py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    Tanding Lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => syncInfoTab('train')}
                    className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-sm rounded-lg border border-slate-700 transition-colors cursor-pointer"
                  >
                    Latihan Dulu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Dock Toggle Tab at bottom edge of 3D viewport */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#090B10]/85 hover:bg-slate-800 border border-slate-700/80 rounded-md text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tampilkan Kontrol (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sembunyikan Kontrol (H)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Unified Bottom Control Dock */}
        {!dockCollapsed && (
          <section
            aria-label="Kontrol Pertandingan"
            className="w-full max-w-[960px] bg-[#111622] border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
          >
            {/* 3D Ring Movement + Dash */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onMouseDown={() => setVirtualKey('a', true)}
                onMouseUp={() => setVirtualKey('a', false)}
                onMouseLeave={() => setVirtualKey('a', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setVirtualKey('a', true);
                }}
                onTouchEnd={() => setVirtualKey('a', false)}
                className="h-10 px-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 rounded-lg text-xs font-semibold text-slate-100 transition-colors select-none cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-amber-400 mr-1">A</span>
                Kiri
              </button>
              <button
                type="button"
                onMouseDown={() => setVirtualKey('w', true)}
                onMouseUp={() => setVirtualKey('w', false)}
                onMouseLeave={() => setVirtualKey('w', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setVirtualKey('w', true);
                }}
                onTouchEnd={() => setVirtualKey('w', false)}
                className="h-10 px-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 rounded-lg text-xs font-semibold text-slate-100 transition-colors select-none cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-amber-400 mr-1">W</span>
                Atas
              </button>
              <button
                type="button"
                onMouseDown={() => setVirtualKey('s', true)}
                onMouseUp={() => setVirtualKey('s', false)}
                onMouseLeave={() => setVirtualKey('s', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setVirtualKey('s', true);
                }}
                onTouchEnd={() => setVirtualKey('s', false)}
                className="h-10 px-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 rounded-lg text-xs font-semibold text-slate-100 transition-colors select-none cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-amber-400 mr-1">S</span>
                Bawah
              </button>
              <button
                type="button"
                onMouseDown={() => setVirtualKey('d', true)}
                onMouseUp={() => setVirtualKey('d', false)}
                onMouseLeave={() => setVirtualKey('d', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setVirtualKey('d', true);
                }}
                onTouchEnd={() => setVirtualKey('d', false)}
                className="h-10 px-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 rounded-lg text-xs font-semibold text-slate-100 transition-colors select-none cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-amber-400 mr-1">D</span>
                Kanan
              </button>
              <button
                type="button"
                onClick={triggerDash}
                className="h-10 px-3 bg-sky-500/15 hover:bg-sky-500/25 active:bg-sky-500/35 border border-sky-400/50 rounded-lg text-xs font-semibold text-sky-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-sky-300 mr-1">
                  Shift
                </span>
                Dash
              </button>
            </div>

            {/* Boxing Attacks & Defense */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerAttack('jab')}
                className={`h-10 px-3.5 border rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  hud.comboWindow > 0 &&
                  hud.lastAttack !== null &&
                  hud.lastAttack !== 'jab'
                    ? 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/60 text-sky-100'
                    : 'bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-slate-700 text-slate-100'
                }`}
              >
                <span className="font-mono-tabular text-amber-400 mr-1.5">
                  J
                </span>
                Jab
              </button>
              <button
                type="button"
                onClick={() => triggerAttack('hook')}
                className={`h-10 px-3.5 border rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  hud.comboWindow > 0 &&
                  hud.lastAttack !== null &&
                  hud.lastAttack !== 'hook'
                    ? 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/60 text-sky-100'
                    : 'bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-slate-700 text-slate-100'
                }`}
              >
                <span className="font-mono-tabular text-amber-400 mr-1.5">
                  K
                </span>
                Hook
              </button>
              <button
                type="button"
                onClick={() => triggerAttack('special')}
                className={`h-10 px-3.5 border rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  hud.comboWindow > 0 &&
                  hud.lastAttack !== null &&
                  hud.lastAttack !== 'special'
                    ? 'bg-amber-400/25 hover:bg-amber-400/35 border-amber-400/70 text-amber-100'
                    : 'bg-rose-600/20 hover:bg-rose-600/35 active:bg-rose-600/45 border-rose-500/50 text-rose-100'
                }`}
              >
                <span className="font-mono-tabular text-amber-300 mr-1.5">
                  I
                </span>
                Dempsey Smash
              </button>
              <button
                type="button"
                onMouseDown={() => setVirtualKey('l', true)}
                onMouseUp={() => setVirtualKey('l', false)}
                onMouseLeave={() => setVirtualKey('l', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setVirtualKey('l', true);
                }}
                onTouchEnd={() => setVirtualKey('l', false)}
                className="h-10 px-3.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 rounded-lg text-xs font-semibold text-slate-100 transition-colors select-none cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono-tabular text-amber-400 mr-1.5">
                  L
                </span>
                Block / Parry
              </button>
            </div>
          </section>
        )}

        {/* Clean Unboxed Status Caption */}
        <p className="text-xs text-slate-400 text-center">
          {hud.custom.name}:{' '}
          <span
            className="font-semibold"
            style={{ color: hud.style.accentColor }}
          >
            {hud.style.name}
          </span>{' '}
          · Postur: {hud.training.subtitle} ({ts.sessions} Latihan) · Luka:{' '}
          {custom.scars.length} · Sarung: {hud.glove.name}
        </p>
        </div>

        <div className="w-full lg:sticky lg:top-4">
          <RivalryJournalSidebar
            journal={journal}
            selectedRivalKey={selectedRivalKey}
            activeRivalKey={currentRosterBase.name}
            currentLevel={hud.lv}
            onSelectRival={setSelectedRivalKey}
            onResetJournal={() => setJournal(resetRivalryJournal())}
          />
        </div>
      </main>
    </div>
  );
}
