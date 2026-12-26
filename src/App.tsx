/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionArenaScreen } from './components/AuctionArenaScreen';
import { BootLoadingScreen } from './components/BootLoadingScreen';
import { CaptainSelectScreen } from './components/CaptainSelectScreen';
import { CareerDynastyHubScreen } from './components/CareerDynastyHubScreen';
import { EngineDisclaimerModal } from './components/EngineDisclaimerModal';
import { ChampionScreen } from './components/ChampionScreen';
import { FranchiseSelectScreen } from './components/FranchiseSelectScreen';
import { HomeScreen } from './components/HomeScreen';
import { LegacyVaultModal } from './components/LegacyVaultModal';
import { LineupScreen } from './components/LineupScreen';
import { MatchSimScreen } from './components/MatchSimScreen';
import { OffseasonCareerScreen } from './components/OffseasonCareerScreen';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { SquadAuditCard } from './components/SquadAuditCard';
import { TossResultPayload, TossScreen } from './components/TossScreen';
import { TournamentHubScreen } from './components/TournamentHubScreen';
import { registerCustomFranchiseKit } from './engine/athleteRig';
import {
  DEV_MODE_PASSCODE,
  DEV_UNLIMITED_PURSE_CR,
  DEV_UNLIMITED_TREASURY_CR,
  DYNASTY_MAX_SEASONS,
  createInitialCareerDynastyState,
  processEndOfSeasonBoardAndLifecycle,
} from './engine/careerDynastyEngine';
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
  simulateFixtureInstant,
} from './engine/tournamentScheduler';
import {
  ALL_ERAS,
  AuctionDeckMode,
  CareerState,
  CustomGroundProfile,
  Franchise,
  LiveMatchSnapshot,
  MatchFixture,
  MatchLineup,
  RoomConfig,
  ScreenRoute,
  SessionState,
  TradeOfferType,
  resolveModeSpec,
} from './engine/types';
import { subscribeWipeAllData } from './utils/leagueHistory';
import {
  SaveSlotsArray,
  autoSaveToSlot1,
  deleteSaveSlotByNumber,
  loadSaveSlots,
  loadSavedSlot1ActiveRules,
  saveSessionToSlot,
  subscribeSaveSlots,
} from './utils/saveSlots';
import { SaveSystemContext } from './utils/SaveSlotsContext';
import { soundEngine } from './utils/soundEngine';
import { soundFx } from './utils/soundFx';

function makeSeasonId(): string {
  return `season_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
  const [autoSaveToastVisible, setAutoSaveToastVisible] = useState<boolean>(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const liveMatchProviderRef = useRef<(() => LiveMatchSnapshot) | null>(null);

  useEffect(() => {
    try {
      if (Capacitor.isNativePlatform?.()) {
        ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {});
      }
      const screenOrientation = window.screen?.orientation as
        | (ScreenOrientation & { lock?: (o: string) => Promise<void> })
        | undefined;
      if (typeof screenOrientation?.lock === 'function') {
        screenOrientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignore browser orientation lock restrictions
    }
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
        careerDynasty: nextDynasty,
        franchises: nextFranchises,
      };
    });
    return true;
  }, []);

  const toggleDevMode = useCallback(() => {
    setDevModeEnabled((prevEnabled) => {
      const nextEnabled = !prevEnabled;
      setSession((prev) => ({
        ...prev,
        devModeEnabled: nextEnabled,
        devModeUsed: prev.devModeUsed || nextEnabled,
        careerDynasty:
          nextEnabled && prev.careerDynasty
            ? {
                ...prev.careerDynasty,
                clubTreasuryCr: Math.max(prev.careerDynasty.clubTreasuryCr, DEV_UNLIMITED_TREASURY_CR),
              }
            : prev.careerDynasty,
        franchises: nextEnabled
          ? prev.franchises.map((f) =>
              f.id === prev.userFranchiseId
                ? { ...f, purseRemainingCr: Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR) }
                : f,
            )
          : prev.franchises,
      }));
      return nextEnabled;
    });
  }, []);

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

  const handleLockLineup = (userLineup: MatchLineup) => {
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
          ? { ...f, savedTournamentXI: userLineup }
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
    handleLockLineup(resolved.lineup);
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
      const updated = prev.fixtures.map((fx) =>
        fx.id === fixtureId && !fx.completed
          ? simulateFixtureInstant(
              fx,
              prev.franchises,
              mode,
              Math.random,
              difficulty,
              prev.userFranchiseId,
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
            : simulateFixtureInstant(
                fx,
                prev.franchises,
                mode,
                Math.random,
                difficulty,
                prev.userFranchiseId,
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
      {session.route === 'HOME' && (
        <HomeScreen
          onStartOfflineAuction={handleStartOfflineAuction}
          onStartCareerDynasty={handleStartCareerDynasty}
          onResumeCareer={handleResumeCareer}
          onOpenLegacyVault={() => setLegacyVaultOpen(true)}
        />
      )}

      {session.route === 'FRANCHISE_SELECT' && session.config && (
        <FranchiseSelectScreen
          pendingConfig={session.config}
          initialSelectedFranchiseId={session.selectedFranchiseId ?? null}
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
          ) => {
            if (!session.config) return;
            if (customFranchise) {
              registerCustomFranchiseKit(customFranchise);
            }
            const enrichedCfg: RoomConfig = {
              ...session.config,
              hostFranchiseName: club.name,
              selectedEras,
              seasonEraId,
              selectedYears,
              activeRules,
              customFranchise: customFranchise ?? null,
            };
            if (session.pendingCareerDynastyStart) {
              const dynasty = createInitialCareerDynastyState({
                franchiseName: club.name,
                primaryHex: customFranchise?.primaryHex ?? club.primaryHex,
                secondaryHex: customFranchise?.secondaryHex ?? club.secondaryHex,
                homeStadiumName: club.homeFortress,
              });
              if (devModeEnabled) {
                dynasty.clubTreasuryCr = DEV_UNLIMITED_TREASURY_CR;
              }
              const franchises = createInitialFranchises(enrichedCfg).map((f) =>
                f.id === 'team_host'
                  ? {
                      ...f,
                      customJerseyKit: dynasty.jerseyKit,
                      purseRemainingCr: devModeEnabled
                        ? Math.max(f.purseRemainingCr, DEV_UNLIMITED_PURSE_CR)
                        : f.purseRemainingCr,
                    }
                  : f,
              );
              const nextSession: SessionState = {
                seasonId: makeSeasonId(),
                route: 'CAREER_HUB',
                career: { ...createInitialCareerState(), maxYears: DYNASTY_MAX_SEASONS },
                config: enrichedCfg,
                franchises,
                userFranchiseId: 'team_host',
                selectedFranchiseId: club.id,
                pendingLaunchDeckMode: session.pendingLaunchDeckMode ?? 'BALANCED_SHUFFLE',
                isCareerDynasty: true,
                pendingCareerDynastyStart: false,
                careerDynasty: dynasty,
                devModeEnabled,
                devModeUsed: devModeEnabled,
                auction: null,
                fixtures: [],
                releasedPlayers: [],
                incomingOffers: [],
                activeFixtureId: null,
                activeHomeLineup: null,
                activeAwayLineup: null,
              };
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
            const nextAuction = hasSquad
              ? buildMiniAuctionState(
                  session.franchises,
                  session.releasedPlayers,
                  cfg,
                  Math.random,
                  session.careerDynasty?.seasonNumber ?? session.career.currentYear,
                )
              : selectAuctionDeckMode(
                  createInitialAuctionState(cfg),
                  cfg,
                  session.pendingLaunchDeckMode ?? 'BALANCED_SHUFFLE',
                  Math.random,
                  cfg.shuffleDeckConfig,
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
            const nextSeason = Math.min(
              DYNASTY_MAX_SEASONS,
              session.careerDynasty.seasonNumber + 1,
            );
            const miniAuction = buildMiniAuctionState(
              session.franchises,
              session.releasedPlayers,
              session.config,
              Math.random,
              nextSeason,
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
          auctionSoldLog={session.auction?.soldLog ?? []}
          onPlayMatch={handlePlayMatch}
          onSimSingleFixture={handleSimSingleFixture}
          onSimAllRemaining={handleSimAllRemaining}
          onOpenLegacyVault={() => setLegacyVaultOpen(true)}
          onOpenDynastyHub={
            session.isCareerDynasty && session.careerDynasty
              ? () => setSession((prev) => ({ ...prev, route: 'CAREER_HUB' }))
              : undefined
          }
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

      {autoSaveToastVisible && (
        <div
          role="status"
          aria-live="polite"
          data-testid="autosave-slot1-toast"
          className="pointer-events-none fixed right-4 top-3 z-[90] flex items-center gap-2 rounded-lg border border-[#F5B82E]/70 bg-[#0A1328]/95 px-3.5 py-2 shadow-[0_10px_28px_rgba(2,4,14,0.85)]"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-[#FDE047]">
            AUTO-SAVED TO SLOT 1
          </span>
        </div>
      )}

      {/* Portrait Mobile Orientation Prompt Fallback */}
      <div
        data-testid="portrait-rotate-overlay"
        className="fixed inset-0 z-[100] hidden flex-col items-center justify-center bg-[#070812]/96 px-8 text-center [@media(orientation:portrait)_and_(max-width:900px)]:flex"
      >
        <div className="mb-5 flex h-16 w-24 items-center justify-center rounded-2xl border-2 border-[#F5B82E]/70 bg-[#0F295C]/60 shadow-[0_0_32px_rgba(245,184,46,0.22)]">
          <div className="h-7 w-12 rounded border border-sky-300/70 bg-sky-400/20" />
        </div>
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-[0.14em] text-[#FDE047]">
          Rotate Device to Landscape
        </h2>
        <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-300">
          My Auction Squad is built exclusively for 16:9 widescreen broadcast controls. Rotate your phone sideways to play.
        </p>
      </div>
      <EngineDisclaimerModal />
    </SaveSystemContext.Provider>
  );
}
