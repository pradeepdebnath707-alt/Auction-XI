/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionArenaScreen } from './components/AuctionArenaScreen';
import { BootLoadingScreen } from './components/BootLoadingScreen';
import { CaptainSelectScreen } from './components/CaptainSelectScreen';
import { CareerDynastyHubScreen, DynastyTab } from './components/CareerDynastyHubScreen';
import { EngineDisclaimerModal } from './components/EngineDisclaimerModal';
import { ChampionScreen } from './components/ChampionScreen';
import { FranchiseSelectScreen } from './components/FranchiseSelectScreen';
import { HomeScreen } from './components/HomeScreen';
import { JerseyStudioModal } from './components/JerseyStudioModal';
import { LegacyVaultModal } from './components/LegacyVaultModal';
import { LineupScreen } from './components/LineupScreen';
import { MatchSimScreen } from './components/MatchSimScreen';
import { OffseasonCareerScreen } from './components/OffseasonCareerScreen';
import { PvpModeScreen } from './components/PvpModeScreen';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { Season16ClosingCeremonyScreen } from './components/Season16ClosingCeremonyScreen';
import { SquadAuditCard } from './components/SquadAuditCard';
import { TossResultPayload, TossScreen } from './components/TossScreen';
import { TournamentHubScreen } from './components/TournamentHubScreen';
import { registerCustomFranchiseKit } from './engine/athleteRig';
import { createInstantQuickModeTournament } from './engine/batchAuctionEngine';
import {
  DEV_MODE_PASSCODE,
  DEV_UNLIMITED_PURSE_CR,
  DEV_UNLIMITED_TREASURY_CR,
  DYNASTY_MAX_SEASONS,
  DYNASTY_MEGA_PURSE_CAP_CR,
  calculateDynastyRetentionSlabCr,
  createInitialCareerDynastyState,
  createProceduralExpansionFranchises,
  generateAnnualYouthRegenBatch,
  getDynastyExpansionWaveForSeason,
  processEndOfSeasonBoardAndLifecycle,
  seedBalancedSeason1Squad,
  validateDynastyMegaRetentions,
} from './engine/careerDynastyEngine';
import {
  generateFictionalLeagueFranchises,
  generateProceduralCareerPool,
} from './engine/fictionalCareerGenerator';
import { ensureSquadJerseyNumbers } from './engine/jerseyStudioEngine';
import {
  assignAllBotCaptains,
  createInitialAuctionState,
  createInitialFranchises,
  selectAuctionDeckMode,
  subCr,
} from './engine/auctionEngine';
import {
  CAREER_MAX_YEARS,
  CareerSnapshot,
  advanceFranchiseSeasonLifecycle,
  appendCareerYearArchive,
  autoReleaseBotPlayersForOffseason,
  buildMegaAuctionRetentionState,
  buildMiniAuctionState,
  computeSeasonPerformanceScores,
  createInitialCareerState,
  generateIncomingTradeOffers,
  isMegaAuctionTriggerYear,
  proposeUserSellOffer,
  proposeUserTrade,
  recordSeasonIntoCareerPlayerStats,
  releasePlayerFromSquad,
  respondToTradeOffer,
  saveCareerSnapshot,
} from './engine/careerEngine';
import {
  applyPlayerRatingsMap,
  applySeasonLivingOvrAndAudit,
  buildOrUpdateLegacyVault,
  extractPlayerRatingsMap,
  syncCaptainTenure,
} from './engine/franchiseSystemsEngine';
import { autoSelectLineup, resolveTournamentXI } from './engine/matchSimulator';
import {
  advancePlayoffBracket,
  calculatePointsTable,
  computeTournamentLeaderboards,
  generateLeagueSchedule,
  isFixtureUnlocked,
  simulateFixtureInstant,
} from './engine/tournamentScheduler';
import {
  ALL_ERAS,
  AuctionDeckMode,
  AuctionSetId,
  AuctionState,
  BowlingPlanPreset,
  BowlingPlanPresetId,
  BowlingSelectionMode,
  CareerState,
  CustomGroundProfile,
  Franchise,
  LiveMatchSnapshot,
  MatchFixture,
  MatchLineup,
  Player,
  RoomConfig,
  ScreenRoute,
  SessionState,
  SimulationMatchPhase,
  SimulationMode,
  TradeOfferType,
  auctionModeToGameModeId,
  getPresetTeamCount,
  normalizeFreestyleRules,
  resolveModeSpec,
} from './engine/types';
import {
  SimulationModeTransitionController,
  stampMatchSummaryProvenance,
} from './engine/simulationModeEngine';
import { subscribeWipeAllData } from './utils/leagueHistory';
import {
  SaveSlotsArray,
  autoSaveToSlot1,
  deleteSaveSlotByNumber,
  getActiveSaveSlotNumber,
  loadGlobalSimulationMode,
  loadSaveSlots,
  loadSavedSlot1ActiveRules,
  saveSessionToSlot,
  subscribeSaveSlots,
  updateSaveSlotSimulationMode,
} from './utils/saveSlots';
import { SaveSystemContext } from './utils/SaveSlotsContext';
import { soundEngine } from './utils/soundEngine';
import { soundFx } from './utils/soundFx';

function makeSeasonId(): string {
  return `season_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

const PROCEDURAL_SET_ORDER = ['MARQUEE', 'BAT', 'WK', 'ALL', 'BOWL'];

function buildProceduralCareerAuctionState(
  config: RoomConfig,
  extraPlayers: Player[] = [],
  existingSquadIds: Set<string> = new Set(),
  poolSize = 140,
): AuctionState {
  const mode = resolveModeSpec(config);
  const generated: Player[] = generateProceduralCareerPool(poolSize).map((p) => {
    const auctionSet: AuctionSetId =
      (p.ovr ?? 0) >= 86
        ? 'MARQUEE'
        : p.role === 'AR'
          ? 'ALL'
          : p.role;
    return { ...p, auctionSet };
  });
  const mergedMap = new Map<string, Player>();
  for (const p of [...extraPlayers, ...generated]) {
    if (!existingSquadIds.has(p.id) && !mergedMap.has(p.id)) {
      mergedMap.set(p.id, p);
    }
  }
  const pool = [...mergedMap.values()].sort((a, b) => {
    const idxA = PROCEDURAL_SET_ORDER.indexOf(String(a.auctionSet ?? 'BOWL'));
    const idxB = PROCEDURAL_SET_ORDER.indexOf(String(b.auctionSet ?? 'BOWL'));
    const orderDiff = (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    if (orderDiff !== 0) return orderDiff;
    return (b.ovr ?? 0) - (a.ovr ?? 0);
  });
  return {
    deckMode: 'SET_WISE',
    pool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: pool[0]?.auctionSet ?? 'MARQUEE',
    currentIndex: 0,
    currentBidCr: pool[0]?.basePriceCr ?? 0.3,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: pool.length > 0 ? 'SET_PREVIEW' : 'COMPLETE',
  };
}

function createInitialSession(): SessionState {
  return {
    seasonId: makeSeasonId(),
    route: 'HOME',
    career: createInitialCareerState(),
    config: null,
    franchises: [],
    userFranchiseId: 'team_host',
    auction: null,
    fixtures: [],
    releasedPlayers: [],
    incomingOffers: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
    restoredMatchSnapshot: null,
  };
}

function createAutostartSession(): SessionState {
  const cfg: RoomConfig = {
    roomId: 'OFFLINE',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    difficulty: 'PRO',
  };
  return {
    seasonId: makeSeasonId(),
    route: 'AUCTION',
    career: createInitialCareerState(),
    config: cfg,
    franchises: createInitialFranchises(cfg),
    userFranchiseId: 'team_host',
    auction: selectAuctionDeckMode(
      createInitialAuctionState(cfg),
      cfg,
      'SET_WISE',
    ),
    fixtures: [],
    releasedPlayers: [],
    incomingOffers: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
    restoredMatchSnapshot: null,
  };
}

export default function App() {
  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showBoot, setShowBoot] = useState<boolean>(() => !isAutostart);
  const [session, setSession] = useState<SessionState>(() => {
    if (isAutostart) {
      return createAutostartSession();
    }
    return createInitialSession();
  });

  const [muted, setMuted] = useState<boolean>(() => soundEngine.muted);
  const [slots, setSlots] = useState<SaveSlotsArray>(() => loadSaveSlots());
  const [saveLoadModalOpen, setSaveLoadModalOpen] = useState<boolean>(false);
  const [saveLoadMode, setSaveLoadMode] = useState<'SAVE' | 'LOAD'>('LOAD');
  const [legacyVaultOpen, setLegacyVaultOpen] = useState<boolean>(false);
  const [devModeUnlocked, setDevModeUnlocked] = useState<boolean>(false);
  const [devModeEnabled, setDevModeEnabled] = useState<boolean>(false);
  const [dynastyInitialTab, setDynastyInitialTab] = useState<DynastyTab>('OVERVIEW');
  const [showClosingCeremony, setShowClosingCeremony] = useState(false);
  const [awardsJerseyModalOpen, setAwardsJerseyModalOpen] = useState<boolean>(false);
  const [autoSaveToastVisible, setAutoSaveToastVisible] = useState<boolean>(false);
  const [pvpActive, setPvpActive] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<SimulationMode>(() =>
    loadGlobalSimulationMode(),
  );
  const simModeControllerRef = useRef<SimulationModeTransitionController | null>(null);
  if (!simModeControllerRef.current) {
    simModeControllerRef.current = new SimulationModeTransitionController();
  }
  const autoSaveTimerRef = useRef<number | null>(null);
  const liveMatchProviderRef = useRef<(() => LiveMatchSnapshot) | null>(null);

  const handleToggleSimulationMode = useCallback(
    (nextMode: SimulationMode, phase: SimulationMatchPhase) => {
      const controller = simModeControllerRef.current;
      if (!controller) return;
      const result = controller.requestTransition({
        nextMode,
        phase,
        checkpoint: {
          activeMode: simulationMode,
          phase,
          inningsNumber: 1,
          battingOrderIds: [],
          ballLedgerCount: 0,
          runs: 0,
          wickets: 0,
          pitchWear: 0,
          fatigue: 0,
          regenOvrMap: session.playerRatings ?? {},
          devModeUsed: Boolean(session.devModeUsed),
          devModified: Boolean(session.devModified || session.devModeUsed),
        },
        // Strictly isolated write — ZERO writes to matchHistory, oversLog, seasonStats, or legacyVault
        persistMode: (modeToPersist) => {
          updateSaveSlotSimulationMode(modeToPersist, getActiveSaveSlotNumber());
        },
        applyPipelineProfile: (modeToApply) => {
          setSimulationMode(modeToApply);
        },
        onRollback: (cp) => {
          setSimulationMode(cp.activeMode);
        },
      });
      if (result.status === 'COMMITTED') {
        setSimulationMode(result.activeMode);
      }
    },
    [simulationMode, session.playerRatings, session.devModeUsed, session.devModified],
  );

  useEffect(() => {
    // Allow full-screen portrait mobile-first play without forcing landscape lock.
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setMuted(soundEngine.muted);
    });
  }, []);

  useEffect(() => {
    return subscribeSaveSlots((updated) => {
      setSlots(updated);
    });
  }, []);

  useEffect(() => {
    return subscribeWipeAllData(() => {
      setSession(createInitialSession());
      setSlots(loadSaveSlots());
    });
  }, []);

  const toggleMute = () => {
    const next = !soundEngine.muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playButtonTouch();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'm') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (session.route === 'HOME') {
      document.body.dataset.state = 'title';
    } else if (session.route === 'CHAMPION') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [session.route]);

  const pointsTable = useMemo(
    () => calculatePointsTable(session.franchises, session.fixtures),
    [session.franchises, session.fixtures],
  );

  const persistCareer = useCallback((next: SessionState) => {
    if (!next.config || next.franchises.length === 0) return;
    saveCareerSnapshot({
      career: next.career,
      config: next.config,
      franchises: next.franchises,
      userFranchiseId: next.userFranchiseId,
      fixtures: next.fixtures,
      teamLineups: {},
      difficulty: next.config.difficulty ?? 'PRO',
      savedAtIso: new Date().toISOString(),
    });
  }, []);

  const triggerAutoSaveSlot1 = useCallback((next: SessionState) => {
    if (!next.config || next.franchises.length === 0) return;
    autoSaveToSlot1(next, null);
    setAutoSaveToastVisible(true);
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      setAutoSaveToastVisible(false);
    }, 2600);
  }, []);

  const canSaveCurrentGame =
    session.route !== 'HOME' &&
    session.route !== 'FRANCHISE_SELECT' &&
    session.franchises.length > 0 &&
    Boolean(session.config);

  const openSaveLoadModal = useCallback(
    (mode?: 'SAVE' | 'LOAD') => {
      setSaveLoadMode(mode ?? (canSaveCurrentGame ? 'SAVE' : 'LOAD'));
      setSaveLoadModalOpen(true);
    },
    [canSaveCurrentGame],
  );

  const closeSaveLoadModal = useCallback(() => {
    setSaveLoadModalOpen(false);
  }, []);

  const saveToSlot = useCallback(
    (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
      const liveSnap =
        session.route === 'MATCH_SIM'
          ? (liveMatchProviderRef.current?.() ?? null)
          : null;
      saveSessionToSlot(slotNumber, session, liveSnap);
    },
    [session],
  );

  const loadFromSlot = useCallback(
    (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
      const currentSlots = loadSaveSlots();
      const record = currentSlots[slotNumber - 1];
      if (!record) return;
      const liveRatings = record.playerRatings ?? record.session.playerRatings;
      const syncedFranchises = applyPlayerRatingsMap(
        record.session.franchises,
        liveRatings,
      );
      const hydratedSession: SessionState = {
        ...record.session,
        playerRatings: liveRatings ?? extractPlayerRatingsMap(syncedFranchises),
        franchises: syncedFranchises,
      };
      setSession(hydratedSession);
      if (hydratedSession.route !== 'HOME') {
        persistCareer(hydratedSession);
      }
      setSaveLoadModalOpen(false);
    },
    [persistCareer],
  );

  const deleteSlot = useCallback((slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
    deleteSaveSlotByNumber(slotNumber);
  }, []);

  const registerLiveMatchProvider = useCallback(
    (provider: (() => LiveMatchSnapshot) | null) => {
      liveMatchProviderRef.current = provider;
    },
    [],
  );

  const returnToMainMenu = useCallback(() => {
    if (session.config && session.franchises.length > 0 && session.route !== 'HOME') {
      const liveSnap =
        session.route === 'MATCH_SIM'
          ? (liveMatchProviderRef.current?.() ?? null)
          : null;
      autoSaveToSlot1(session, liveSnap);
      setAutoSaveToastVisible(true);
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        setAutoSaveToastVisible(false);
      }, 2600);
    }
    setSession((prev) => ({
      ...prev,
      route: 'HOME',
    }));
  }, [session]);

  const unlockDevMode = useCallback((code: string): boolean => {
    if (code.trim() !== DEV_MODE_PASSCODE) return false;
    setDevModeUnlocked(true);
    setDevModeEnabled(true);
    setSession((prev) => {
      const userFr = prev.franchises.find((f) => f.id === prev.userFranchiseId);
      const snapshot = prev.devModeEnabled && prev.devModeSnapshot
        ? prev.devModeSnapshot
        : {
            clubTreasuryCr: prev.careerDynasty?.clubTreasuryCr,
            purseRemainingCr: userFr?.purseRemainingCr,
            devModeUsedBefore: Boolean(prev.devModeUsed),
          };
      const nextDynasty = prev.careerDynasty
        ? {
            ...prev.careerDynasty,
            clubTreasuryCr: Math.max(prev.careerDynasty.clubTreasuryCr, DEV_UNLIMITED_TREASURY_CR),
          }
        : prev.careerDynasty;
      const nextFranchises = prev.franchises.map((f) =>
        f.id === prev.userFranchiseId
          ? { ...f, purseRemainingCr: Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR) }
          : f,
      );
      return {
        ...prev,
        devModeEnabled: true,
        devModeUsed: true,
        devModeSnapshot: snapshot,
        careerDynasty: nextDynasty,
        franchises: nextFranchises,
      };
    });
    return true;
  }, []);

  const toggleDevMode = useCallback(() => {
    setDevModeEnabled((prevEnabled) => {
      const nextEnabled = !prevEnabled;
      setSession((prev) => {
        if (nextEnabled) {
          const userFr = prev.franchises.find((f) => f.id === prev.userFranchiseId);
          const snapshot = prev.devModeSnapshot ?? {
            clubTreasuryCr: prev.careerDynasty?.clubTreasuryCr,
            purseRemainingCr: userFr?.purseRemainingCr,
            devModeUsedBefore: Boolean(prev.devModeUsed),
          };
          return {
            ...prev,
            devModeEnabled: true,
            devModeUsed: true,
            devModeSnapshot: snapshot,
            careerDynasty: prev.careerDynasty
              ? {
                  ...prev.careerDynasty,
                  clubTreasuryCr: Math.max(prev.careerDynasty.clubTreasuryCr, DEV_UNLIMITED_TREASURY_CR),
                }
              : prev.careerDynasty,
            franchises: prev.franchises.map((f) =>
              f.id === prev.userFranchiseId
                ? { ...f, purseRemainingCr: Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR) }
                : f,
            ),
          };
        }

        // Turning Dev Mode OFF: cleanly restore exact original Club Treasury & Auction Purse balances
        const snap = prev.devModeSnapshot;
        return {
          ...prev,
          devModeEnabled: false,
          devModeUsed: snap ? Boolean(snap.devModeUsedBefore) : false,
          devModeSnapshot: null,
          careerDynasty:
            prev.careerDynasty && snap?.clubTreasuryCr !== undefined
              ? {
                  ...prev.careerDynasty,
                  clubTreasuryCr: snap.clubTreasuryCr,
                }
              : prev.careerDynasty,
          franchises:
            snap?.purseRemainingCr !== undefined
              ? prev.franchises.map((f) =>
                  f.id === prev.userFranchiseId
                    ? { ...f, purseRemainingCr: snap.purseRemainingCr! }
                    : f,
                )
              : prev.franchises,
        };
      });
      return nextEnabled;
    });
  }, []);

  const currentSimulationPhase = useMemo<SimulationMatchPhase>(() => {
    if (session.route === 'LINEUP') return 'LINEUP';
    if (session.route === 'TOSS') return 'TOSS';
    if (session.route === 'MATCH_SIM') return 'LIVE_OVERS';
    return 'IDLE';
  }, [session.route]);

  const handleSettingsToggleSimulationMode = useCallback(
    (nextMode: SimulationMode): boolean => {
      if (currentSimulationPhase !== 'IDLE' && currentSimulationPhase !== 'POST_MATCH') {
        return false;
      }
      handleToggleSimulationMode(nextMode, currentSimulationPhase);
      return true;
    },
    [currentSimulationPhase, handleToggleSimulationMode],
  );

  const saveSystemValue = useMemo(
    () => ({
      slots,
      canSaveCurrentGame,
      saveLoadModalOpen,
      saveLoadMode,
      openSaveLoadModal,
      closeSaveLoadModal,
      saveToSlot,
      loadFromSlot,
      deleteSlot,
      registerLiveMatchProvider,
      returnToMainMenu,
      devModeUnlocked,
      devModeEnabled,
      unlockDevMode,
      toggleDevMode,
      simulationMode,
      simulationPhase: currentSimulationPhase,
      onToggleSimulationMode: handleSettingsToggleSimulationMode,
    }),
    [
      slots,
      canSaveCurrentGame,
      saveLoadModalOpen,
      saveLoadMode,
      openSaveLoadModal,
      closeSaveLoadModal,
      saveToSlot,
      loadFromSlot,
      deleteSlot,
      registerLiveMatchProvider,
      returnToMainMenu,
      devModeUnlocked,
      devModeEnabled,
      unlockDevMode,
      toggleDevMode,
      simulationMode,
      currentSimulationPhase,
      handleSettingsToggleSimulationMode,
    ],
  );

  const launchConfirmedAuction = (
    cfg: RoomConfig,
    deckMode: AuctionDeckMode,
    selectedFranchiseId: string | null = null,
  ) => {
    const franchises = createInitialFranchises(cfg);
    const baseAuction = createInitialAuctionState(cfg);
    const configuredAuction = selectAuctionDeckMode(
      baseAuction,
      cfg,
      deckMode,
      Math.random,
      deckMode === 'BALANCED_SHUFFLE' ? cfg.shuffleDeckConfig : undefined,
    );
    soundEngine.playScreenSlide();
    const nextSession: SessionState = {
      seasonId: makeSeasonId(),
      route: 'AUCTION',
      career: createInitialCareerState(),
      config: cfg,
      franchises,
      userFranchiseId: 'team_host',
      selectedFranchiseId,
      pendingLaunchDeckMode: deckMode,
      auction: configuredAuction,
      fixtures: [],
      releasedPlayers: [],
      incomingOffers: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    };
    setSession(nextSession);
    triggerAutoSaveSlot1(nextSession);
  };

  const handleStartOfflineAuction = (
    cfg: RoomConfig,
    deckMode: AuctionDeckMode,
  ) => {
    const restoredRules = cfg.activeRules ?? loadSavedSlot1ActiveRules() ?? undefined;
    const enrichedCfg: RoomConfig = restoredRules
      ? { ...cfg, activeRules: restoredRules }
      : cfg;
    // Enforce mandatory manual Franchise Selection slider on fresh career start (no default MI lock)
    if (!enrichedCfg.hostFranchiseName.trim()) {
      soundEngine.playScreenSlide();
      setSession({
        seasonId: makeSeasonId(),
        route: 'FRANCHISE_SELECT',
        career: createInitialCareerState(),
        config: { ...enrichedCfg, hostFranchiseName: '' },
        franchises: [],
        userFranchiseId: 'team_host',
        selectedFranchiseId: null,
        pendingLaunchDeckMode: deckMode,
        auction: null,
        fixtures: [],
        releasedPlayers: [],
        incomingOffers: [],
        activeFixtureId: null,
        activeHomeLineup: null,
        activeAwayLineup: null,
      });
      return;
    }
    launchConfirmedAuction(cfg, deckMode, null);
  };

  const handleStartCareerDynasty = () => {
    const restoredRules = loadSavedSlot1ActiveRules() ?? undefined;
    const baseCfg: RoomConfig = {
      roomId: 'DYNASTY',
      roomPin: '0000',
      hostFranchiseName: '',
      totalTeams: 4,
      botAllowance: 3,
      mode: 'BLITZ',
      selectedEras: ALL_ERAS,
      matchesPerTeam: 2,
      leagueRounds: 1,
      rtmEnabled: false,
      difficulty: 'PRO',
      activeRules: restoredRules,
    };
    soundEngine.playScreenSlide();
    setSession({
      seasonId: makeSeasonId(),
      route: 'FRANCHISE_SELECT',
      career: { ...createInitialCareerState(), maxYears: DYNASTY_MAX_SEASONS },
      config: baseCfg,
      franchises: [],
      userFranchiseId: 'team_host',
      selectedFranchiseId: null,
      pendingLaunchDeckMode: 'BALANCED_SHUFFLE',
      isCareerDynasty: true,
      pendingCareerDynastyStart: true,
      devModeEnabled,
      devModeUsed: devModeEnabled,
      auction: null,
      fixtures: [],
      releasedPlayers: [],
      incomingOffers: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    });
  };

  const handleStartQuickMode = () => {
    const seedCfg: RoomConfig = {
      roomId: 'QUICK_INSTANT',
      roomPin: '0000',
      hostFranchiseName: 'Mumbai Indians',
      totalTeams: 4,
      botAllowance: 3,
      mode: 'BLITZ',
      selectedEras: ALL_ERAS,
      matchesPerTeam: 2,
      leagueRounds: 1,
      rtmEnabled: false,
      difficulty: 'PRO',
      activeRules: loadSavedSlot1ActiveRules() ?? undefined,
    };
    const allFranchises = createInitialFranchises({ ...seedCfg, totalTeams: 10, botAllowance: 9 });
    const pool = createInitialAuctionState(seedCfg).pool;
    const instant = createInstantQuickModeTournament({
      pool,
      allFranchises,
      activeRules: loadSavedSlot1ActiveRules() ?? undefined,
    });
    soundEngine.playScreenSlide();
    setSession({
      seasonId: makeSeasonId(),
      route: 'TOURNAMENT_HUB',
      career: createInitialCareerState(),
      config: instant.config,
      franchises: instant.franchises,
      userFranchiseId: instant.userFranchiseId,
      auction: null,
      fixtures: instant.fixtures,
      releasedPlayers: [],
      incomingOffers: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    });
  };

  const handleResumeCareer = (snapshot: CareerSnapshot) => {
    if (snapshot.config?.customFranchise) {
      registerCustomFranchiseKit(snapshot.config.customFranchise);
    }
    soundEngine.playScreenSlide();
    const isOffseasonPhase =
      snapshot.career.phase === 'REGULAR_OFFSEASON' ||
      snapshot.career.phase === 'MEGA_RETENTION' ||
      snapshot.career.phase === 'CAREER_COMPLETE';
    const nextRoute: ScreenRoute = isOffseasonPhase
      ? 'OFFSEASON'
      : snapshot.fixtures.length > 0
        ? 'TOURNAMENT_HUB'
        : 'CAPTAIN_SELECT';
    setSession({
      seasonId: makeSeasonId(),
      route: nextRoute,
      career: snapshot.career,
      config: snapshot.config,
      franchises: snapshot.franchises,
      userFranchiseId: snapshot.userFranchiseId,
      auction: null,
      fixtures: snapshot.fixtures,
      releasedPlayers: [],
      incomingOffers:
        snapshot.career.phase === 'REGULAR_OFFSEASON'
          ? generateIncomingTradeOffers(
              snapshot.franchises,
              snapshot.userFranchiseId,
              resolveModeSpec(snapshot.config),
            )
          : [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    });
  };

  const handleProceedToCaptainSelect = (finalFranchises: Franchise[]) => {
    setSession((prev) => {
      const withNumbers = prev.isCareerDynasty
        ? finalFranchises.map((f) => {
            if (f.id !== prev.userFranchiseId) return f;
            const numberedPlayers = ensureSquadJerseyNumbers(f.squad.map((s) => s.player));
            return {
              ...f,
              customJerseyKit: prev.careerDynasty?.jerseyKit ?? f.customJerseyKit,
              squad: f.squad.map((slot, i) => ({
                ...slot,
                player: numberedPlayers[i] ?? slot.player,
              })),
            };
          })
        : finalFranchises;
      const next: SessionState = {
        ...prev,
        route: 'CAPTAIN_SELECT',
        franchises: assignAllBotCaptains(withNumbers),
      };
      persistCareer(next);
      return next;
    });
  };

  const handleConfirmCaptainsAndStartSeason = (
    captainedFranchises: Franchise[],
    customGround?: CustomGroundProfile | null,
  ) => {
    if (!session.config) return;
    const syncedFranchises = captainedFranchises.map((fr) => {
      const prevFr = session.franchises.find((p) => p.id === fr.id);
      const base = prevFr
        ? {
            ...fr,
            lastCaptainId: prevFr.lastCaptainId ?? prevFr.captainId,
            captainTenureYears: prevFr.captainTenureYears,
          }
        : fr;
      return syncCaptainTenure(base, fr.captainId);
    });
    const modeSpec = resolveModeSpec(session.config);
    const schedule = generateLeagueSchedule(
      syncedFranchises,
      session.config.matchesPerTeam,
      Boolean(modeSpec.isTestFormat),
    );
    const updatedConfig = {
      ...session.config,
      customGround: customGround ?? null,
    };
    setSession((prev) => {
      const next: SessionState = {
        ...prev,
        route: 'TOURNAMENT_HUB',
        career: { ...prev.career, phase: 'SEASON' },
        config: updatedConfig,
        franchises: syncedFranchises,
        fixtures: schedule,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handlePlayMatch = (fixture: MatchFixture) => {
    if (!session.config) return;
    if (!isFixtureUnlocked(session.fixtures, fixture.id)) return;
    const mode = resolveModeSpec(session.config);
    const home = session.franchises.find((f) => f.id === fixture.homeFranchiseId);
    const away = session.franchises.find((f) => f.id === fixture.awayFranchiseId);
    if (!home || !away) return;

    const userInMatch =
      home.id === session.userFranchiseId || away.id === session.userFranchiseId;

    if (userInMatch) {
      setSession((prev) => ({
        ...prev,
        route: 'LINEUP',
        activeFixtureId: fixture.id,
      }));
    } else {
      setSession((prev) => ({
        ...prev,
        route: 'TOSS',
        activeFixtureId: fixture.id,
        activeHomeLineup: autoSelectLineup(
          home,
          mode,
          fixture.pitch,
          session.config?.difficulty,
        ),
        activeAwayLineup: autoSelectLineup(
          away,
          mode,
          fixture.pitch,
          session.config?.difficulty,
        ),
      }));
    }
  };

  const handleLockLineup = (
    userLineup: MatchLineup,
    bowlingPlansPayload?: {
      savedBowlingPlans: BowlingPlanPreset[];
      activeBowlingPlanId: BowlingPlanPresetId;
      bowlingSelectionMode: BowlingSelectionMode;
    },
  ) => {
    if (!session.config || !session.activeFixtureId) return;
    const mode = resolveModeSpec(session.config);
    const fixture = session.fixtures.find((f) => f.id === session.activeFixtureId);
    if (!fixture) return;

    const home = session.franchises.find((f) => f.id === fixture.homeFranchiseId);
    const away = session.franchises.find((f) => f.id === fixture.awayFranchiseId);
    if (!home || !away) return;

    const homeLineup =
      home.id === session.userFranchiseId
        ? userLineup
        : autoSelectLineup(
            home,
            mode,
            fixture.pitch,
            session.config.difficulty,
          );
    const awayLineup =
      away.id === session.userFranchiseId
        ? userLineup
        : autoSelectLineup(
            away,
            mode,
            fixture.pitch,
            session.config.difficulty,
          );

    setSession((prev) => {
      const nextFranchises = prev.franchises.map((f) =>
        f.id === prev.userFranchiseId
          ? {
              ...f,
              savedTournamentXI: userLineup,
              ...(bowlingPlansPayload
                ? {
                    savedBowlingPlans: bowlingPlansPayload.savedBowlingPlans,
                    activeBowlingPlanId: bowlingPlansPayload.activeBowlingPlanId,
                    bowlingSelectionMode: bowlingPlansPayload.bowlingSelectionMode,
                  }
                : {}),
            }
          : f,
      );
      const next: SessionState = {
        ...prev,
        franchises: nextFranchises,
        route: 'TOSS',
        activeHomeLineup: homeLineup,
        activeAwayLineup: awayLineup,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handleSkipLineupWithAutoXI = () => {
    if (!session.config || !session.activeFixtureId) return;
    const mode = resolveModeSpec(session.config);
    const fixture = session.fixtures.find((f) => f.id === session.activeFixtureId);
    const userTeam = session.franchises.find((f) => f.id === session.userFranchiseId);
    if (!fixture || !userTeam) return;
    const resolved = resolveTournamentXI(
      userTeam,
      mode,
      fixture.pitch,
      session.config.difficulty,
    );
    const activePlan = (userTeam.savedBowlingPlans ?? []).find(
      (p) => p.id === (userTeam.activeBowlingPlanId ?? 'plan_1'),
    );
    handleLockLineup({
      ...resolved.lineup,
      bowlingSelectionMode: userTeam.bowlingSelectionMode ?? 'MANUAL',
      activeBowlingPlanId: userTeam.activeBowlingPlanId ?? 'plan_1',
      bowlingPlanOvers: activePlan?.overs ?? {},
    });
  };

  const handleTossComplete = (toss: TossResultPayload) => {
    if (!session.activeFixtureId) return;
    setSession((prev) => ({
      ...prev,
      route: 'MATCH_SIM',
      fixtures: prev.fixtures.map((f) =>
        f.id === prev.activeFixtureId
          ? {
              ...f,
              tossWinnerId: toss.tossWinnerId,
              tossDecision: toss.tossDecision,
              firstInningsTeamId: toss.firstInningsTeamId,
              secondInningsTeamId: toss.secondInningsTeamId,
            }
          : f,
      ),
    }));
  };

  const applyCompletedFixture = (completed: MatchFixture) => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    setSession((prev) => {
      const updated = prev.fixtures.map((f) =>
        f.id === completed.id ? completed : f,
      );
      const table = calculatePointsTable(prev.franchises, updated);
      const withPlayoffs = advancePlayoffBracket(updated, table, mode);
      const next: SessionState = {
        ...prev,
        route: 'TOURNAMENT_HUB',
        fixtures: withPlayoffs,
        activeFixtureId: null,
        activeHomeLineup: null,
        activeAwayLineup: null,
        restoredMatchSnapshot: null,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handleSimSingleFixture = (fixtureId: string) => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    const difficulty = session.config.difficulty ?? 'PRO';
    setSession((prev) => {
      if (!isFixtureUnlocked(prev.fixtures, fixtureId)) {
        return prev;
      }
      const updated = prev.fixtures.map((fx) =>
        fx.id === fixtureId && !fx.completed
          ? stampMatchSummaryProvenance(
              simulateFixtureInstant(
                fx,
                prev.franchises,
                mode,
                Math.random,
                difficulty,
                prev.userFranchiseId,
              ),
              simulationMode,
            )
          : fx,
      );
      const table = calculatePointsTable(prev.franchises, updated);
      const withPlayoffs = advancePlayoffBracket(updated, table, mode);
      const next = {
        ...prev,
        fixtures: withPlayoffs,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handleSimAllRemaining = () => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    const difficulty = session.config.difficulty ?? 'PRO';
    setSession((prev) => {
      let current = [...prev.fixtures];
      let guard = 0;
      while (current.some((f) => !f.completed) && guard < 12) {
        guard++;
        current = current.map((fx) =>
          fx.completed
            ? fx
            : stampMatchSummaryProvenance(
                simulateFixtureInstant(
                  fx,
                  prev.franchises,
                  mode,
                  Math.random,
                  difficulty,
                  prev.userFranchiseId,
                ),
                simulationMode,
              ),
        );
        const table = calculatePointsTable(prev.franchises, current);
        current = advancePlayoffBracket(current, table, mode);
      }
      const next = {
        ...prev,
        fixtures: current,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handleProceedToOffseason = () => {
    if (!session.config) return;
    const cfg = session.config;
    const mode = resolveModeSpec(cfg);
    const finalFx = session.fixtures.find((f) => f.stage === 'FINAL');
    const champion =
      session.franchises.find((f) => f.id === finalFx?.winnerId) ??
      session.franchises[0];
    const table = calculatePointsTable(session.franchises, session.fixtures);
    const boards = computeTournamentLeaderboards(
      session.fixtures,
      session.franchises,
    );
    const userRankIdx = table.findIndex(
      (r) => r.franchiseId === session.userFranchiseId,
    );

    const franchisesWithCareerStats = recordSeasonIntoCareerPlayerStats(
      session.franchises,
      session.fixtures,
    );
    const lifecycle = advanceFranchiseSeasonLifecycle(
      franchisesWithCareerStats,
      session.career.currentYear,
      session.userFranchiseId,
    );
    const ovrResult = applySeasonLivingOvrAndAudit(
      lifecycle.franchises,
      session.fixtures,
      session.userFranchiseId,
      session.career.currentYear,
      session.playerRatings ?? {},
    );
    const syncedRatings = ovrResult.playerRatings;
    const agedFranchises = applyPlayerRatingsMap(ovrResult.franchises, syncedRatings);
    const userFranchiseObj =
      agedFranchises.find((f) => f.id === session.userFranchiseId) ??
      agedFranchises[0];
    const updatedVault = userFranchiseObj
      ? buildOrUpdateLegacyVault(
          session.legacyVault,
          userFranchiseObj,
          session.fixtures,
          session.career.currentYear,
          true,
        )
      : session.legacyVault ?? null;

    const archivedCareer = appendCareerYearArchive(session.career, {
      year: session.career.currentYear,
      championId: champion?.id ?? '',
      championName: champion?.name ?? 'Champion',
      championShortCode: champion?.shortCode ?? 'CHM',
      championAccentHex: champion?.accentHex ?? '#F5B82E',
      userFinishRank: userRankIdx >= 0 ? userRankIdx + 1 : table.length,
      mvpName: boards.mvpLeaderboard[0]?.playerName ?? null,
      mvpPoints: boards.mvpLeaderboard[0]?.mvpPoints ?? 0,
      orangeCapName: boards.orangeCapList[0]?.playerName ?? null,
      purpleCapName: boards.purpleCapList[0]?.playerName ?? null,
    });

    if (session.career.currentYear >= CAREER_MAX_YEARS) {
      const doneCareer: CareerState = {
        ...archivedCareer,
        phase: 'CAREER_COMPLETE',
      };
      setSession((prev) => {
        const next: SessionState = {
          ...prev,
          route: 'OFFSEASON',
          career: doneCareer,
          franchises: agedFranchises,
          playerRatings: syncedRatings,
          legacyVault: updatedVault,
          pendingSquadAudit: ovrResult.userAudit,
        };
        persistCareer(next);
        triggerAutoSaveSlot1(next);
        return next;
      });
      return;
    }

    if (isMegaAuctionTriggerYear(session.career.currentYear)) {
      const megaCareer: CareerState = {
        ...archivedCareer,
        phase: 'MEGA_RETENTION',
      };
      setSession((prev) => {
        const next: SessionState = {
          ...prev,
          route: 'OFFSEASON',
          career: megaCareer,
          franchises: agedFranchises,
          playerRatings: syncedRatings,
          releasedPlayers: [],
          incomingOffers: [],
          legacyVault: updatedVault,
          pendingSquadAudit: ovrResult.userAudit,
        };
        persistCareer(next);
        triggerAutoSaveSlot1(next);
        return next;
      });
      return;
    }

    const botRel = autoReleaseBotPlayersForOffseason(
      agedFranchises,
      session.userFranchiseId,
      mode,
    );
    const lastSeasonPerformances = computeSeasonPerformanceScores(
      botRel.franchises,
      session.fixtures,
    );
    const offers = generateIncomingTradeOffers(
      botRel.franchises,
      session.userFranchiseId,
      mode,
      Math.random,
      lastSeasonPerformances,
    );
    const offCareer: CareerState = {
      ...archivedCareer,
      phase: 'REGULAR_OFFSEASON',
    };
    setSession((prev) => {
      const next: SessionState = {
        ...prev,
        route: 'OFFSEASON',
        career: offCareer,
        franchises: botRel.franchises,
        playerRatings: syncedRatings,
        releasedPlayers: botRel.releasedPlayers,
        incomingOffers: offers,
        lastSeasonPerformances,
        legacyVault: updatedVault,
        pendingSquadAudit: ovrResult.userAudit,
      };
      persistCareer(next);
      triggerAutoSaveSlot1(next);
      return next;
    });
  };

  const handleReturnToSetup = () => {
    setSession(createInitialSession());
  };

  const activeFixture = session.fixtures.find(
    (f) => f.id === session.activeFixtureId,
  );
  const userFranchise = session.franchises.find(
    (f) => f.id === session.userFranchiseId,
  );

  const liveLegacyVault = useMemo(() => {
    if (!userFranchise) {
      return session.legacyVault ?? null;
    }
    if (session.fixtures.some((f) => f.completed)) {
      return buildOrUpdateLegacyVault(
        session.legacyVault,
        userFranchise,
        session.fixtures,
        session.career.currentYear,
        false,
      );
    }
    if (session.legacyVault) {
      // Fresh unplayed season: keep All-Time 50-Year archive untouched while resetting Current Season view.
      return {
        ...session.legacyVault,
        currentSeasonPlayers: {},
        currentSeasonPairs: {},
      };
    }
    return null;
  }, [session.legacyVault, session.fixtures, session.career.currentYear, userFranchise]);

  if (showBoot) {
    return <BootLoadingScreen onComplete={() => setShowBoot(false)} />;
  }

  return (
    <SaveSystemContext.Provider value={saveSystemValue}>
      {pvpActive ? (
        <PvpModeScreen onBackToHome={() => setPvpActive(false)} />
      ) : (
        <>
          {session.route === 'HOME' && (
            <HomeScreen
              onStartOfflineAuction={handleStartOfflineAuction}
              onStartCareerDynasty={handleStartCareerDynasty}
              onStartQuickMode={handleStartQuickMode}
              onStartPvp={() => setPvpActive(true)}
              onResumeCareer={handleResumeCareer}
              onOpenLegacyVault={() => setLegacyVaultOpen(true)}
            />
          )}

      {session.route === 'FRANCHISE_SELECT' && session.config && (
        <FranchiseSelectScreen
          pendingConfig={session.config}
          initialSelectedFranchiseId={session.selectedFranchiseId ?? null}
          isCareerDynasty={Boolean(session.pendingCareerDynastyStart || session.isCareerDynasty)}
          activeSaveSlot={getActiveSaveSlotNumber()}
          onBack={() =>
            setSession((prev) => ({
              ...prev,
              route: 'HOME',
              selectedFranchiseId: null,
              pendingCareerDynastyStart: false,
            }))
          }
          onConfirmAndEnterAuction={(
            club,
            selectedEras,
            seasonEraId,
            selectedYears,
            activeRules,
            customFranchise,
            launchPayload,
          ) => {
            if (!session.config) return;
            if (customFranchise) {
              registerCustomFranchiseKit(customFranchise);
            }
            const nextGameMode = launchPayload
              ? auctionModeToGameModeId(launchPayload.auctionMode)
              : session.config.mode;
            const presetTeamCount = getPresetTeamCount(nextGameMode);
            const nextTotalTeams = session.pendingCareerDynastyStart
              ? session.config.totalTeams
              : (presetTeamCount ?? session.config.totalTeams);
            const enrichedCfg: RoomConfig = {
              ...session.config,
              mode: nextGameMode,
              totalTeams: nextTotalTeams,
              botAllowance: Math.max(0, nextTotalTeams - 1),
              hostFranchiseName: club.name,
              selectedEras: launchPayload?.era ?? selectedEras,
              seasonEraId,
              selectedYears,
              activeRules,
              customRules: launchPayload?.isCustom
                ? normalizeFreestyleRules(launchPayload.freestyleConfig ?? session.config.customRules)
                : session.config.customRules,
              customFranchise: customFranchise ?? null,
            };
            if (session.pendingCareerDynastyStart) {
              // Career Dynasty strictly launches with 4 participating procedural franchises
              const dynastyCfg: RoomConfig = {
                ...enrichedCfg,
                totalTeams: 4,
                botAllowance: 3,
              };
              const dynasty = createInitialCareerDynastyState({
                franchiseName: club.name,
                primaryHex: customFranchise?.primaryHex ?? club.primaryHex,
                secondaryHex: customFranchise?.secondaryHex ?? club.secondaryHex,
                homeStadiumName: club.homeFortress,
              });
              const baseFranchises = createInitialFranchises(dynastyCfg);
              const baseUserPurse =
                baseFranchises.find((f) => f.id === 'team_host')?.purseRemainingCr ?? 100;
              const baseTreasury = dynasty.clubTreasuryCr;
              if (devModeEnabled) {
                dynasty.clubTreasuryCr = DEV_UNLIMITED_TREASURY_CR;
              }
              const fictionalClubs = generateFictionalLeagueFranchises(4, club);
              // Career Dynasty Mode operates strictly on procedural non-IPL rosters
              const season1Pool = generateProceduralCareerPool(140);
              const usedSeedIds = new Set<string>();
              const franchises = baseFranchises.map((f, idx) => {
                const fic = fictionalClubs[idx] ?? club;
                const availableSeedPool = season1Pool.filter((p) => !usedSeedIds.has(p.id));
                const seededSquad = seedBalancedSeason1Squad(
                  availableSeedPool.length >= 12 ? availableSeedPool : season1Pool,
                  f.id,
                );
                for (const s of seededSquad) usedSeedIds.add(s.player.id);
                const anchorCaptainId =
                  seededSquad.find((s) => s.player.isAnchorStar)?.player.id ??
                  seededSquad[0]?.player.id ??
                  null;
                if (f.id === 'team_host') {
                  return {
                    ...f,
                    name: club.name,
                    shortCode: club.shortCode,
                    accentHex: customFranchise?.primaryHex ?? club.primaryHex,
                    secondaryHex: customFranchise?.secondaryHex ?? club.secondaryHex,
                    customJerseyKit: dynasty.jerseyKit,
                    squad: seededSquad,
                    captainId: anchorCaptainId,
                    purseRemainingCr: devModeEnabled
                      ? Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR)
                      : DYNASTY_MEGA_PURSE_CAP_CR,
                  };
                }
                return {
                  ...f,
                  name: fic.name,
                  shortCode: fic.shortCode,
                  accentHex: fic.primaryHex,
                  secondaryHex: fic.secondaryHex,
                  squad: seededSquad,
                  captainId: anchorCaptainId,
                  purseRemainingCr: DYNASTY_MEGA_PURSE_CAP_CR,
                };
              });
              const nextSession: SessionState = {
                seasonId: makeSeasonId(),
                route: 'CAREER_HUB',
                career: { ...createInitialCareerState(), maxYears: DYNASTY_MAX_SEASONS },
                config: dynastyCfg,
                franchises,
                userFranchiseId: 'team_host',
                selectedFranchiseId: club.id,
                pendingLaunchDeckMode: session.pendingLaunchDeckMode ?? 'BALANCED_SHUFFLE',
                isCareerDynasty: true,
                pendingCareerDynastyStart: false,
                careerDynasty: dynasty,
                devModeEnabled,
                devModeUsed: devModeEnabled,
                devModeSnapshot: devModeEnabled
                  ? {
                      clubTreasuryCr: baseTreasury,
                      purseRemainingCr: baseUserPurse,
                      devModeUsedBefore: false,
                    }
                  : null,
                auction: null,
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
                activeFixtureId: null,
                activeHomeLineup: null,
                activeAwayLineup: null,
              };
              setDynastyInitialTab('OVERVIEW');
              soundEngine.playScreenSlide();
              setSession(nextSession);
              triggerAutoSaveSlot1(nextSession);
              return;
            }
            launchConfirmedAuction(
              enrichedCfg,
              session.pendingLaunchDeckMode ?? 'BALANCED_SHUFFLE',
              club.id,
            );
          }}
        />
      )}

      {session.route === 'CAREER_HUB' && session.careerDynasty && session.config && (
        <CareerDynastyHubScreen
          dynasty={session.careerDynasty}
          franchises={session.franchises}
          userFranchiseId={session.userFranchiseId}
          fixtures={session.fixtures}
          devMode={devModeEnabled}
          initialTab={dynastyInitialTab}
          simulationMode={simulationMode}
          onToggleSimulationMode={handleToggleSimulationMode}
          onUpdateDynasty={(nextDynasty, nextFranchises) => {
            setSession((prev) => {
              const baseFranchises = nextFranchises ?? prev.franchises;
              const syncedFranchises = baseFranchises.map((f) =>
                f.id === prev.userFranchiseId
                  ? { ...f, customJerseyKit: nextDynasty.jerseyKit }
                  : f,
              );
              const next: SessionState = {
                ...prev,
                careerDynasty: nextDynasty,
                franchises: syncedFranchises,
                devModeUsed: prev.devModeUsed || devModeEnabled,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onAddRookieToAuctionPool={(player) => {
            setSession((prev) => {
              if (!prev.config) return prev;
              const prevRules = prev.config.activeRules ?? {
                impactPlayer: false,
                bashBoost: false,
                blazeOver: false,
                memeLordsEnabled: false,
                memePoolType: 'MIXED' as const,
                customPlayers: [],
              };
              const nextCfg: RoomConfig = {
                ...prev.config,
                activeRules: {
                  ...prevRules,
                  customPlayers: [...(prevRules.customPlayers ?? []), player],
                },
              };
              const next: SessionState = {
                ...prev,
                config: nextCfg,
                releasedPlayers: [...prev.releasedPlayers, player],
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onProceedToPreSeasonAuction={() => {
            if (!session.config) return;
            const cfg = session.config;
            const hasSquad = (userFranchise?.squad.length ?? 0) > 0;
            const existingIds = new Set(
              session.franchises.flatMap((f) => f.squad.map((s) => s.player.id)),
            );
            const customRookies = cfg.activeRules?.customPlayers ?? [];
            const nextAuction = buildProceduralCareerAuctionState(
              cfg,
              [...session.releasedPlayers, ...customRookies],
              existingIds,
              hasSquad ? 64 : 140,
            );
            const nextFranchises = devModeEnabled
              ? session.franchises.map((f) =>
                  f.id === session.userFranchiseId
                    ? { ...f, purseRemainingCr: Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR) }
                    : f,
                )
              : session.franchises;
            soundEngine.playScreenSlide();
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                route: 'AUCTION',
                franchises: nextFranchises,
                auction: nextAuction,
                career: {
                  ...prev.career,
                  phase: hasSquad ? 'MINI_AUCTION' : 'MEGA_AUCTION',
                },
                devModeUsed: prev.devModeUsed || devModeEnabled,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onProceedToLeagueCampaign={() => {
            soundEngine.playScreenSlide();
            setSession((prev) => ({
              ...prev,
              route: prev.fixtures.length > 0 ? 'TOURNAMENT_HUB' : 'CAPTAIN_SELECT',
            }));
          }}
          onRunBoardEvaluation={() => {
            if (!session.careerDynasty || !userFranchise) return;
            const table = calculatePointsTable(session.franchises, session.fixtures);
            const rankIdx = table.findIndex((r) => r.franchiseId === session.userFranchiseId);
            const finalFx = session.fixtures.find((f) => f.stage === 'FINAL');
            const wonTitle = finalFx?.winnerId === session.userFranchiseId;
            const madePlayoffs = rankIdx >= 0 && rankIdx < Math.min(4, table.length);
            const res = processEndOfSeasonBoardAndLifecycle({
              state: session.careerDynasty,
              userFranchise,
              fixtures: session.fixtures,
              wonTitle,
              madePlayoffs,
              devModeUsed: Boolean(session.devModeUsed),
            });
            const nextFranchises = session.franchises.map((f) =>
              f.id === session.userFranchiseId
                ? { ...f, squad: res.survivingSquad }
                : f,
            );
            const updatedVault = buildOrUpdateLegacyVault(
              session.legacyVault,
              userFranchise,
              session.fixtures,
              session.careerDynasty.seasonNumber,
              true,
            );
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                careerDynasty: res.state,
                franchises: nextFranchises,
                legacyVault: updatedVault,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onAdvanceNextSeason={() => {
            if (!session.careerDynasty || !session.config) return;
            const currentSeason = session.careerDynasty.seasonNumber;
            // Trigger Season 16 Closing Ceremony & Hall of Fame Recap
            if (currentSeason >= DYNASTY_MAX_SEASONS) {
              setShowClosingCeremony(true);
              return;
            }
            const nextSeason = Math.min(DYNASTY_MAX_SEASONS, currentSeason + 1);
            const existingIds = new Set(
              session.franchises.flatMap((f) => f.squad.map((s) => s.player.id)),
            );
            // Annual Youth Regen Injection (ages 18–20) scaled by Scouting Network tier
            const yearlyRegens = generateAnnualYouthRegenBatch({
              seasonNumber: nextSeason,
              scoutingTier: session.careerDynasty.scouting.tier,
              count: 20,
              excludeIds: existingIds,
            });
            // After Season 3 & Season 6, open Mega Retention portal for Expansion Waves 1 & 2
            if (currentSeason === 3 || currentSeason === 6) {
              soundEngine.playScreenSlide();
              setSession((prev) => {
                const next: SessionState = {
                  ...prev,
                  route: 'OFFSEASON',
                  career: {
                    ...prev.career,
                    currentYear: currentSeason,
                    phase: 'MEGA_RETENTION',
                  },
                  releasedPlayers: [...prev.releasedPlayers, ...yearlyRegens],
                  careerDynasty: prev.careerDynasty
                    ? { ...prev.careerDynasty, tradeWindowSurgeActive: true }
                    : prev.careerDynasty,
                };
                persistCareer(next);
                triggerAutoSaveSlot1(next);
                return next;
              });
              return;
            }
            const customRookies = session.config.activeRules?.customPlayers ?? [];
            const miniAuction = buildProceduralCareerAuctionState(
              session.config,
              [...session.releasedPlayers, ...yearlyRegens, ...customRookies],
              existingIds,
              72,
            );
            soundEngine.playScreenSlide();
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                seasonId: makeSeasonId(),
                route: 'AUCTION',
                career: {
                  ...prev.career,
                  currentYear: nextSeason,
                  phase: 'MINI_AUCTION',
                },
                careerDynasty: prev.careerDynasty
                  ? {
                      ...prev.careerDynasty,
                      seasonNumber: nextSeason,
                      seasonArchivedForCurrentYear: false,
                      tradeWindowSurgeActive: false,
                    }
                  : prev.careerDynasty,
                auction: miniAuction,
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onOpenLegacyVault={() => setLegacyVaultOpen(true)}
        />
      )}

      {showClosingCeremony && session.careerDynasty?.closingCeremonySummary && (
        <Season16ClosingCeremonyScreen
          summary={session.careerDynasty.closingCeremonySummary}
          onOpenLegacyVault={() => setLegacyVaultOpen(true)}
          onReturnToMainMenu={() => {
            setShowClosingCeremony(false);
            handleReturnToSetup();
          }}
        />
      )}

      {session.route === 'AUCTION' && session.config && session.auction && (
        <AuctionArenaScreen
          config={session.config}
          franchises={session.franchises}
          auction={session.auction}
          userFranchiseId={session.userFranchiseId}
          muted={muted}
          onToggleMute={toggleMute}
          auctionTitleBadge={
            session.career.phase === 'MINI_AUCTION'
              ? `Year ${session.career.currentYear}/${session.career.maxYears} · Mini-Auction`
              : session.career.phase === 'MEGA_AUCTION'
                ? `Year ${session.career.currentYear}/${session.career.maxYears} · Mega Auction`
                : `Year ${session.career.currentYear}/${session.career.maxYears}`
          }
          onUpdateState={(nextAuction, nextFranchises) =>
            setSession((prev) => ({
              ...prev,
              auction: nextAuction,
              franchises: nextFranchises,
            }))
          }
          onProceedToCaptainSelect={handleProceedToCaptainSelect}
        />
      )}

      {session.route === 'CAPTAIN_SELECT' && session.config && (
        <CaptainSelectScreen
          franchises={session.franchises}
          userFranchiseId={session.userFranchiseId}
          initialCustomGround={session.config.customGround ?? null}
          onConfirmCaptains={handleConfirmCaptainsAndStartSeason}
        />
      )}

      {session.route === 'TOURNAMENT_HUB' && session.config && (
        <TournamentHubScreen
          config={session.config}
          franchises={session.franchises}
          fixtures={session.fixtures}
          pointsTable={pointsTable}
          userFranchiseId={session.userFranchiseId}
          career={session.career}
          dynasty={session.isCareerDynasty ? (session.careerDynasty ?? null) : null}
          devMode={devModeEnabled}
          auctionSoldLog={session.auction?.soldLog ?? []}
          simulationMode={simulationMode}
          onToggleSimulationMode={handleToggleSimulationMode}
          onPlayMatch={handlePlayMatch}
          onSimSingleFixture={handleSimSingleFixture}
          onSimAllRemaining={handleSimAllRemaining}
          onOpenLegacyVault={() => setLegacyVaultOpen(true)}
          onOpenDynastyHub={
            session.isCareerDynasty && session.careerDynasty
              ? (targetTab) => {
                  setDynastyInitialTab((targetTab as DynastyTab) ?? 'OVERVIEW');
                  setSession((prev) => ({ ...prev, route: 'CAREER_HUB' }));
                }
              : undefined
          }
          onUpdateDynasty={
            session.isCareerDynasty && session.careerDynasty
              ? (nextDynasty, nextFranchises) => {
                  setSession((prev) => {
                    const base = nextFranchises ?? prev.franchises;
                    const next: SessionState = {
                      ...prev,
                      careerDynasty: nextDynasty,
                      franchises: base.map((f) =>
                        f.id === prev.userFranchiseId
                          ? { ...f, customJerseyKit: nextDynasty.jerseyKit }
                          : f,
                      ),
                    };
                    persistCareer(next);
                    triggerAutoSaveSlot1(next);
                    return next;
                  });
                }
              : undefined
          }
          onOpenJerseyStudio={
            session.isCareerDynasty && session.careerDynasty
              ? () => setAwardsJerseyModalOpen(true)
              : undefined
          }
          onUpdateCaptaincy={(captainId, viceCaptainId) => {
            setSession((prev) => {
              const nextFranchises = prev.franchises.map((f) =>
                f.id === prev.userFranchiseId
                  ? { ...f, captainId, viceCaptainId }
                  : f,
              );
              const next: SessionState = {
                ...prev,
                franchises: nextFranchises,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onViewChampion={() => {
            soundFx.playChampionFanfare();
            setSession((prev) => {
              const next: SessionState = { ...prev, route: 'CHAMPION' };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
        />
      )}

      {session.route === 'LINEUP' &&
        session.config &&
        activeFixture &&
        (() => {
          const userTeam = session.franchises.find(
            (f) => f.id === session.userFranchiseId,
          );
          const oppId =
            activeFixture.homeFranchiseId === session.userFranchiseId
              ? activeFixture.awayFranchiseId
              : activeFixture.homeFranchiseId;
          const oppTeam = session.franchises.find((f) => f.id === oppId);
          if (!userTeam || !oppTeam) return null;
          return (
            <LineupScreen
              config={session.config}
              fixture={activeFixture}
              userFranchise={userTeam}
              opponentFranchise={oppTeam}
              onLockLineup={handleLockLineup}
              onSkipWithAutoXI={handleSkipLineupWithAutoXI}
            />
          );
        })()}

      {session.route === 'TOSS' &&
        session.config &&
        activeFixture &&
        session.activeHomeLineup &&
        session.activeAwayLineup &&
        (() => {
          const home = session.franchises.find(
            (f) => f.id === activeFixture.homeFranchiseId,
          );
          const away = session.franchises.find(
            (f) => f.id === activeFixture.awayFranchiseId,
          );
          if (!home || !away) return null;
          return (
            <TossScreen
              mode={resolveModeSpec(session.config)}
              fixture={activeFixture}
              homeFranchise={home}
              awayFranchise={away}
              homeLineup={session.activeHomeLineup}
              awayLineup={session.activeAwayLineup}
              userFranchiseId={session.userFranchiseId}
              onTossComplete={handleTossComplete}
            />
          );
        })()}

      {session.route === 'MATCH_SIM' &&
        session.config &&
        activeFixture &&
        session.activeHomeLineup &&
        session.activeAwayLineup &&
        (() => {
          const home = session.franchises.find(
            (f) => f.id === activeFixture.homeFranchiseId,
          );
          const away = session.franchises.find(
            (f) => f.id === activeFixture.awayFranchiseId,
          );
          if (!home || !away) return null;
          return (
            <MatchSimScreen
              mode={resolveModeSpec(session.config)}
              fixture={activeFixture}
              homeFranchise={home}
              awayFranchise={away}
              homeLineup={session.activeHomeLineup}
              awayLineup={session.activeAwayLineup}
              userFranchiseId={session.userFranchiseId}
              difficulty={session.config.difficulty ?? 'PRO'}
              activeRules={session.config.activeRules}
              muted={muted}
              onToggleMute={toggleMute}
              initialMatchSnapshot={session.restoredMatchSnapshot ?? null}
              seasonFixtures={session.fixtures}
              simulationMode={simulationMode}
              onToggleSimulationMode={handleToggleSimulationMode}
              onOpenDynastyHub={
                session.isCareerDynasty && session.careerDynasty
                  ? () => {
                      persistCareer(session);
                      setDynastyInitialTab('FACILITIES');
                      setSession((prev) => ({ ...prev, route: 'CAREER_HUB' }));
                    }
                  : undefined
              }
              onBackToHub={() => {
                persistCareer(session);
                setSession((prev) => ({
                  ...prev,
                  route: 'TOURNAMENT_HUB',
                  activeFixtureId: null,
                  activeHomeLineup: null,
                  activeAwayLineup: null,
                  restoredMatchSnapshot: null,
                }));
              }}
              onMatchComplete={applyCompletedFixture}
            />
          );
        })()}

      {session.route === 'CHAMPION' &&
        session.config &&
        (() => {
          const finalFx = session.fixtures.find((f) => f.stage === 'FINAL');
          const champion =
            session.franchises.find((f) => f.id === finalFx?.winnerId) ??
            session.franchises[0];
          const boards = computeTournamentLeaderboards(
            session.fixtures,
            session.franchises,
          );
          if (!champion) return null;
          return (
            <ChampionScreen
              seasonId={session.seasonId}
              config={session.config}
              champion={champion}
              franchises={session.franchises}
              fixtures={session.fixtures}
              finalFixture={finalFx}
              orangeCap={boards.orangeCapList[0] ?? null}
              purpleCap={boards.purpleCapList[0] ?? null}
              mvpLeader={boards.mvpLeaderboard[0] ?? null}
              pointsTable={pointsTable}
              userFranchiseShortCode={userFranchise?.shortCode ?? 'USER'}
              career={session.career}
              onOpenLegacyVault={() => setLegacyVaultOpen(true)}
              onProceedToOffseason={handleProceedToOffseason}
              onReturnToDynastyHub={
                session.isCareerDynasty && session.careerDynasty
                  ? () => setSession((prev) => ({ ...prev, route: 'CAREER_HUB' }))
                  : undefined
              }
              onReturnToSetup={handleReturnToSetup}
            />
          );
        })()}

      {session.route === 'OFFSEASON' && session.config && (
        <OffseasonCareerScreen
          career={session.career}
          config={session.config}
          franchises={session.franchises}
          userFranchiseId={session.userFranchiseId}
          releasedPlayers={session.releasedPlayers}
          incomingOffers={session.incomingOffers}
          seasonPerformances={session.lastSeasonPerformances}
          isCareerDynasty={Boolean(session.isCareerDynasty)}
          onReleasePlayer={(playerId) => {
            const existingSlot = session.franchises
              .find((f) => f.id === session.userFranchiseId)
              ?.squad.find((s) => s.player.id === playerId);
            const res = releasePlayerFromSquad(
              session.franchises,
              session.userFranchiseId,
              playerId,
            );
            if (!res.error && res.releasedPlayer) {
              setSession((prev) => {
                const next: SessionState = {
                  ...prev,
                  franchises: res.franchises,
                  releasedPlayers: [...prev.releasedPlayers, res.releasedPlayer!],
                };
                persistCareer(next);
                triggerAutoSaveSlot1(next);
                return next;
              });
            }
            return {
              error: res.error,
              releasedSlot: !res.error && existingSlot ? existingSlot : null,
            };
          }}
          onUndoReleasePlayer={(slot) => {
            setSession((prev) => {
              const nextFranchises = prev.franchises.map((f) => {
                if (f.id !== prev.userFranchiseId) return f;
                if (f.squad.some((s) => s.player.id === slot.player.id)) return f;
                return {
                  ...f,
                  purseRemainingCr: Math.max(0, subCr(f.purseRemainingCr, slot.boughtPriceCr)),
                  squad: [...f.squad, slot],
                };
              });
              const nextReleased = prev.releasedPlayers.filter(
                (p) => p.id !== slot.player.id,
              );
              const next: SessionState = {
                ...prev,
                franchises: nextFranchises,
                releasedPlayers: nextReleased,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            });
          }}
          onRespondOffer={(offer, accept) => {
            if (!session.config) return { accepted: false, error: 'Missing config' };
            const res = respondToTradeOffer(
              offer,
              accept,
              session.franchises,
              session.incomingOffers,
              resolveModeSpec(session.config),
            );
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                franchises: res.franchises,
                incomingOffers: res.offers,
              };
              persistCareer(next);
              return next;
            });
            return { accepted: res.accepted, error: res.error };
          }}
          onProposeTrade={(params: {
            targetFranchiseId: string;
            targetPlayerId: string;
            offerType: TradeOfferType;
            offeredUserPlayerId?: string;
            offeredUserPlayerIds?: string[];
            cashOfferCr: number;
          }) => {
            if (!session.config) {
              return { accepted: false, message: 'Missing configuration.' };
            }
            const res = proposeUserTrade({
              franchises: session.franchises,
              userFranchiseId: session.userFranchiseId,
              targetFranchiseId: params.targetFranchiseId,
              targetPlayerId: params.targetPlayerId,
              offerType: params.offerType,
              offeredUserPlayerId: params.offeredUserPlayerId,
              offeredUserPlayerIds: params.offeredUserPlayerIds,
              cashOfferCr: params.cashOfferCr,
              mode: resolveModeSpec(session.config),
              seasonPerformances: session.lastSeasonPerformances,
            });
            if (res.accepted) {
              setSession((prev) => {
                const next: SessionState = {
                  ...prev,
                  franchises: res.franchises,
                };
                persistCareer(next);
                return next;
              });
            }
            return { accepted: res.accepted, message: res.message };
          }}
          onProposeSellOffer={(params: {
            buyerFranchiseId: string;
            sellPlayerId: string;
            offerType: TradeOfferType;
            requestedRivalPlayerIds?: string[];
            cashAskCr: number;
          }) => {
            if (!session.config) {
              return { accepted: false, message: 'Missing configuration.' };
            }
            const res = proposeUserSellOffer({
              franchises: session.franchises,
              userFranchiseId: session.userFranchiseId,
              buyerFranchiseId: params.buyerFranchiseId,
              sellPlayerId: params.sellPlayerId,
              offerType: params.offerType,
              requestedRivalPlayerIds: params.requestedRivalPlayerIds,
              cashAskCr: params.cashAskCr,
              mode: resolveModeSpec(session.config),
              seasonPerformances: session.lastSeasonPerformances,
            });
            if (res.accepted) {
              setSession((prev) => {
                const next: SessionState = {
                  ...prev,
                  franchises: res.franchises,
                };
                persistCareer(next);
                return next;
              });
            }
            return { accepted: res.accepted, message: res.message };
          }}
          onStartMiniAuction={() => {
            if (!session.config) return;
            const cfg = session.config;
            const miniAuction = buildMiniAuctionState(
              session.franchises,
              session.releasedPlayers,
              cfg,
              Math.random,
              session.career.currentYear + 1,
            );
            const syncedMiniPool = session.playerRatings
              ? miniAuction.pool.map((p) => {
                  const live = session.playerRatings?.[p.id];
                  return live !== undefined ? { ...p, currentFranchiseOVR: live } : p;
                })
              : miniAuction.pool;
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                seasonId: makeSeasonId(),
                route: 'AUCTION',
                career: {
                  ...prev.career,
                  currentYear: Math.min(CAREER_MAX_YEARS, prev.career.currentYear + 1),
                  phase: 'MINI_AUCTION',
                },
                auction: { ...miniAuction, pool: syncedMiniPool },
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
              };
              persistCareer(next);
              return next;
            });
          }}
          onSkipToNextSeason={() => {
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                seasonId: makeSeasonId(),
                route: 'CAPTAIN_SELECT',
                career: {
                  ...prev.career,
                  currentYear: Math.min(CAREER_MAX_YEARS, prev.career.currentYear + 1),
                  phase: 'SEASON',
                },
                franchises: assignAllBotCaptains(prev.franchises),
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
              };
              persistCareer(next);
              return next;
            });
          }}
          onConfirmMegaRetentions={(retainedPlayerIds) => {
            if (!session.config) return { error: 'Missing config' };
            if (session.isCareerDynasty && session.careerDynasty && userFranchise) {
              const currentYear = session.careerDynasty.seasonNumber;
              const check = validateDynastyMegaRetentions(
                retainedPlayerIds,
                userFranchise.squad,
              );
              if (!check.valid) return { error: check.error ?? 'Invalid retention selection.' };

              const retainedIdsSet = new Set(retainedPlayerIds);
              let nextFranchises: Franchise[] = session.franchises.map((f) => {
                if (f.id === session.userFranchiseId) {
                  const keptSlots = retainedPlayerIds
                    .map((pid, idx) => {
                      const s = f.squad.find((x) => x.player.id === pid);
                      if (!s) return null;
                      return {
                        player: { ...s.player, cycleRetentionCount: 0, mandatoryReleaseDue: false },
                        boughtPriceCr: calculateDynastyRetentionSlabCr(idx),
                      };
                    })
                    .filter((x): x is NonNullable<typeof x> => Boolean(x));
                  return {
                    ...f,
                    purseRemainingCr: check.remainingPurseCr,
                    squad: keptSlots,
                    captainId:
                      f.captainId && retainedIdsSet.has(f.captainId)
                        ? f.captainId
                        : keptSlots[0]?.player.id ?? null,
                  };
                }
                // AI bots retain up to 4 core stars under same fixed ₹21/₹18 slabs
                const top = [...f.squad]
                  .sort(
                    (a, b) =>
                      (b.player.currentFranchiseOVR ?? b.player.ovr ?? 70) -
                      (a.player.currentFranchiseOVR ?? a.player.ovr ?? 70),
                  )
                  .slice(0, 4);
                const botCost = top.reduce(
                  (sum, _, idx) => sum + calculateDynastyRetentionSlabCr(idx),
                  0,
                );
                return {
                  ...f,
                  purseRemainingCr: Math.max(25, DYNASTY_MEGA_PURSE_CAP_CR - botCost),
                  squad: top.map((s, idx) => ({
                    player: { ...s.player, cycleRetentionCount: 0, mandatoryReleaseDue: false },
                    boughtPriceCr: calculateDynastyRetentionSlabCr(idx),
                  })),
                  captainId: top[0]?.player.id ?? null,
                };
              });

              const wave = getDynastyExpansionWaveForSeason(currentYear);
              let nextConfig = session.config;
              const announcements: string[] = [];
              const completedWaves = new Set(session.careerDynasty.expansionWavesCompleted ?? []);
              if (wave && nextFranchises.length < wave.targetTotal) {
                const added = createProceduralExpansionFranchises(
                  nextFranchises,
                  wave.addTeams,
                  currentYear,
                );
                if (added.length > 0) {
                  nextFranchises = [...nextFranchises, ...added];
                  const nextTotal = Math.min(8, nextFranchises.length) as 4 | 6 | 8;
                  nextConfig = {
                    ...session.config,
                    totalTeams: nextTotal,
                    botAllowance: Math.max(0, nextTotal - 1),
                  };
                  completedWaves.add(currentYear);
                  announcements.push(
                    `${wave.waveLabel}: ${added.map((a) => a.name).join(' & ')} joined with ₹${DYNASTY_MEGA_PURSE_CAP_CR} Cr purses!`,
                  );
                }
              }

              const keptAllIds = new Set(
                nextFranchises.flatMap((f) => f.squad.map((s) => s.player.id)),
              );
              const nextYear = Math.min(DYNASTY_MAX_SEASONS, currentYear + 1);
              const megaRegens = generateAnnualYouthRegenBatch({
                seasonNumber: nextYear,
                scoutingTier: session.careerDynasty.scouting.tier,
                count: 24,
                excludeIds: keptAllIds,
              });
              const targetMegaPoolSize = Math.max(120, nextFranchises.length * 18);
              const megaAuction = buildProceduralCareerAuctionState(
                nextConfig,
                [...session.releasedPlayers, ...megaRegens],
                keptAllIds,
                targetMegaPoolSize,
              );

              setSession((prev) => {
                const next: SessionState = {
                  ...prev,
                  seasonId: makeSeasonId(),
                  route: 'AUCTION',
                  config: nextConfig,
                  career: {
                    ...prev.career,
                    currentYear: nextYear,
                    phase: 'MEGA_AUCTION',
                    expansionLog: [...(prev.career.expansionLog ?? []), ...announcements],
                  },
                  careerDynasty: prev.careerDynasty
                    ? {
                        ...prev.careerDynasty,
                        seasonNumber: nextYear,
                        seasonArchivedForCurrentYear: false,
                        tradeWindowSurgeActive: false,
                        expansionWavesCompleted: Array.from(completedWaves),
                        pendingExpansionAnnouncement: announcements,
                      }
                    : prev.careerDynasty,
                  franchises: nextFranchises,
                  auction: megaAuction,
                  fixtures: [],
                  releasedPlayers: [],
                  incomingOffers: [],
                };
                persistCareer(next);
                triggerAutoSaveSlot1(next);
                return next;
              });
              return { error: null };
            }

            const res = buildMegaAuctionRetentionState({
              franchises: session.franchises,
              userFranchiseId: session.userFranchiseId,
              retainedUserPlayerIds: retainedPlayerIds,
              config: session.config,
              currentYear: session.career.currentYear,
              deckMode: session.auction?.deckMode ?? 'BALANCED_SHUFFLE',
            });
            if (res.error) {
              return { error: res.error };
            }
            setSession((prev) => {
              const nextYear = Math.min(CAREER_MAX_YEARS, prev.career.currentYear + 1);
              const expNote =
                res.expansionAddedNames && res.expansionAddedNames.length > 0
                  ? [
                      `Year ${nextYear}: League expanded (+${res.expansionAddedNames.length}) — ${res.expansionAddedNames.join(' & ')} joined!`,
                    ]
                  : [];
              const syncedMegaPool = prev.playerRatings
                ? res.auctionState.pool.map((p) => {
                    const live = prev.playerRatings?.[p.id];
                    return live !== undefined ? { ...p, currentFranchiseOVR: live } : p;
                  })
                : res.auctionState.pool;
              const next: SessionState = {
                ...prev,
                seasonId: makeSeasonId(),
                route: 'AUCTION',
                config: res.expandedConfig ?? prev.config,
                career: {
                  ...prev.career,
                  currentYear: nextYear,
                  phase: 'MEGA_AUCTION',
                  expansionLog: [...(prev.career.expansionLog ?? []), ...expNote],
                },
                franchises: applyPlayerRatingsMap(res.franchises, prev.playerRatings),
                auction: { ...res.auctionState, pool: syncedMegaPool },
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
              };
              persistCareer(next);
              return next;
            });
            return { error: null };
          }}
          onReturnToSetup={handleReturnToSetup}
        />
      )}

      {session.route === 'OFFSEASON' && session.pendingSquadAudit && (
        <SquadAuditCard
          audit={session.pendingSquadAudit}
          franchiseName={userFranchise?.name ?? 'Your Franchise'}
          onContinue={() =>
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                pendingSquadAudit: null,
              };
              persistCareer(next);
              triggerAutoSaveSlot1(next);
              return next;
            })
          }
        />
      )}

      <LegacyVaultModal
        open={legacyVaultOpen}
        onClose={() => setLegacyVaultOpen(false)}
        franchise={userFranchise ?? null}
        vault={liveLegacyVault}
        devModeUsed={Boolean(session.devModeUsed)}
      />

      <SaveSlotsModal />

      {awardsJerseyModalOpen &&
        session.isCareerDynasty &&
        session.careerDynasty &&
        userFranchise && (
          <JerseyStudioModal
            open={awardsJerseyModalOpen}
            onClose={() => setAwardsJerseyModalOpen(false)}
            franchise={userFranchise}
            dynasty={session.careerDynasty}
            devMode={devModeEnabled}
            retiredNumbers={session.careerDynasty.retiredNumbers ?? []}
            onUpdateKit={(nextKit, nextTreasuryCr, chargedCr, logLabel, updatedNum) => {
              setSession((prev) => {
                if (!prev.careerDynasty) return prev;
                const nextDynasty = {
                  ...prev.careerDynasty,
                  clubTreasuryCr: nextTreasuryCr,
                  jerseyKit: nextKit,
                  ledger:
                    chargedCr > 0
                      ? [
                          {
                            id: `led_${Date.now()}`,
                            season: prev.careerDynasty.seasonNumber,
                            category: 'JERSEY_STUDIO' as const,
                            label: logLabel,
                            amountCr: -chargedCr,
                            createdAtIso: new Date().toISOString(),
                          },
                          ...prev.careerDynasty.ledger,
                        ].slice(0, 40)
                      : prev.careerDynasty.ledger,
                };
                const nextFranchises = prev.franchises.map((f) => {
                  if (f.id !== prev.userFranchiseId) return f;
                  return {
                    ...f,
                    customJerseyKit: nextKit,
                    squad: updatedNum
                      ? f.squad.map((s) =>
                          s.player.id === updatedNum.playerId
                            ? {
                                ...s,
                                player: {
                                  ...s.player,
                                  jerseyNumber: updatedNum.jerseyNumber,
                                  jerseyNumberLabel:
                                    updatedNum.jerseyNumberLabel ?? String(updatedNum.jerseyNumber),
                                },
                              }
                            : s,
                        )
                      : f.squad,
                  };
                });
                const next: SessionState = {
                  ...prev,
                  careerDynasty: nextDynasty,
                  franchises: nextFranchises,
                  devModeUsed: prev.devModeUsed || devModeEnabled,
                };
                persistCareer(next);
                triggerAutoSaveSlot1(next);
                return next;
              });
            }}
          />
        )}

      {autoSaveToastVisible && (
        <div
          role="status"
          aria-live="polite"
          data-testid="autosave-slot1-toast"
          className="pointer-events-none fixed right-4 top-3 z-[90] flex items-center gap-2 rounded-lg border border-[#F5B041]/70 bg-[#141418]/95 px-3.5 py-2 shadow-[0_10px_28px_rgba(2,4,14,0.85)]"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5B041]">
            AUTO-SAVED TO SLOT 1
          </span>
        </div>
      )}

      <EngineDisclaimerModal />
        </>
      )}
    </SaveSystemContext.Provider>
  );
}
