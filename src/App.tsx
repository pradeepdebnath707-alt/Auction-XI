/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionArenaScreen } from './components/AuctionArenaScreen';
import { BootLoadingScreen } from './components/BootLoadingScreen';
import { CaptainSelectScreen } from './components/CaptainSelectScreen';
import { ChampionScreen } from './components/ChampionScreen';
import { HomeScreen } from './components/HomeScreen';
import { LineupScreen } from './components/LineupScreen';
import { MatchSimScreen } from './components/MatchSimScreen';
import { OffseasonCareerScreen } from './components/OffseasonCareerScreen';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { TossResultPayload, TossScreen } from './components/TossScreen';
import { TournamentHubScreen } from './components/TournamentHubScreen';
import {
  assignAllBotCaptains,
  createInitialAuctionState,
  createInitialFranchises,
  selectAuctionDeckMode,
} from './engine/auctionEngine';
import {
  CAREER_MAX_YEARS,
  CareerSnapshot,
  appendCareerYearArchive,
  autoReleaseBotPlayersForOffseason,
  buildMegaAuctionRetentionState,
  buildMiniAuctionState,
  createInitialCareerState,
  generateIncomingTradeOffers,
  isMegaAuctionTriggerYear,
  proposeUserTrade,
  releasePlayerFromSquad,
  respondToTradeOffer,
  saveCareerSnapshot,
} from './engine/careerEngine';
import { autoSelectLineup } from './engine/matchSimulator';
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
  Franchise,
  LiveMatchSnapshot,
  MatchFixture,
  MatchLineup,
  RoomConfig,
  ScreenRoute,
  SessionState,
  resolveModeSpec,
} from './engine/types';
import { subscribeWipeAllData } from './utils/leagueHistory';
import {
  SaveSlotsArray,
  deleteSaveSlotByNumber,
  loadSaveSlots,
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
    difficulty: 'NORMAL',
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
  const liveMatchProviderRef = useRef<(() => LiveMatchSnapshot) | null>(null);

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
      difficulty: next.config.difficulty ?? 'NORMAL',
      savedAtIso: new Date().toISOString(),
    });
  }, []);

  const canSaveCurrentGame =
    session.route !== 'HOME' &&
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
      setSession(record.session);
      if (record.session.route !== 'HOME') {
        persistCareer(record.session);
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
    ],
  );

  const handleStartOfflineAuction = (
    cfg: RoomConfig,
    deckMode: AuctionDeckMode,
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
    setSession({
      seasonId: makeSeasonId(),
      route: 'AUCTION',
      career: createInitialCareerState(),
      config: cfg,
      franchises,
      userFranchiseId: 'team_host',
      auction: configuredAuction,
      fixtures: [],
      releasedPlayers: [],
      incomingOffers: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    });
  };

  const handleResumeCareer = (snapshot: CareerSnapshot) => {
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
      const next: SessionState = {
        ...prev,
        route: 'CAPTAIN_SELECT',
        franchises: assignAllBotCaptains(finalFranchises),
      };
      persistCareer(next);
      return next;
    });
  };

  const handleConfirmCaptainsAndStartSeason = (
    captainedFranchises: Franchise[],
  ) => {
    if (!session.config) return;
    const modeSpec = resolveModeSpec(session.config);
    const schedule = generateLeagueSchedule(
      captainedFranchises,
      session.config.matchesPerTeam,
      Boolean(modeSpec.isTestFormat),
    );
    setSession((prev) => {
      const next: SessionState = {
        ...prev,
        route: 'TOURNAMENT_HUB',
        career: { ...prev.career, phase: 'SEASON' },
        franchises: captainedFranchises,
        fixtures: schedule,
      };
      persistCareer(next);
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
        activeHomeLineup: autoSelectLineup(home, mode),
        activeAwayLineup: autoSelectLineup(away, mode),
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
        : autoSelectLineup(home, mode);
    const awayLineup =
      away.id === session.userFranchiseId
        ? userLineup
        : autoSelectLineup(away, mode);

    setSession((prev) => ({
      ...prev,
      route: 'TOSS',
      activeHomeLineup: homeLineup,
      activeAwayLineup: awayLineup,
    }));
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
      return next;
    });
  };

  const handleSimSingleFixture = (fixtureId: string) => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    const difficulty = session.config.difficulty ?? 'NORMAL';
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
      return next;
    });
  };

  const handleSimAllRemaining = () => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    const difficulty = session.config.difficulty ?? 'NORMAL';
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
        };
        persistCareer(next);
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
          releasedPlayers: [],
          incomingOffers: [],
        };
        persistCareer(next);
        return next;
      });
      return;
    }

    const botRel = autoReleaseBotPlayersForOffseason(
      session.franchises,
      session.userFranchiseId,
      mode,
    );
    const offers = generateIncomingTradeOffers(
      botRel.franchises,
      session.userFranchiseId,
      mode,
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
        releasedPlayers: botRel.releasedPlayers,
        incomingOffers: offers,
      };
      persistCareer(next);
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

  if (showBoot) {
    return <BootLoadingScreen onComplete={() => setShowBoot(false)} />;
  }

  return (
    <SaveSystemContext.Provider value={saveSystemValue}>
      {session.route === 'HOME' && (
        <HomeScreen
          onStartOfflineAuction={handleStartOfflineAuction}
          onResumeCareer={handleResumeCareer}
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
          onViewChampion={() => {
            soundFx.playChampionFanfare();
            setSession((prev) => ({ ...prev, route: 'CHAMPION' }));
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
              difficulty={session.config.difficulty ?? 'NORMAL'}
              muted={muted}
              onToggleMute={toggleMute}
              initialMatchSnapshot={session.restoredMatchSnapshot ?? null}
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
              onProceedToOffseason={handleProceedToOffseason}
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
          onReleasePlayer={(playerId) => {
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
                return next;
              });
            }
            return { error: res.error };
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
          onProposeTrade={(params) => {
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
              cashOfferCr: params.cashOfferCr,
              mode: resolveModeSpec(session.config),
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
            );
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
                auction: miniAuction,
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
            });
            if (res.error) {
              return { error: res.error };
            }
            setSession((prev) => {
              const next: SessionState = {
                ...prev,
                seasonId: makeSeasonId(),
                route: 'AUCTION',
                career: {
                  ...prev.career,
                  currentYear: Math.min(CAREER_MAX_YEARS, prev.career.currentYear + 1),
                  phase: 'MEGA_AUCTION',
                },
                franchises: res.franchises,
                auction: res.auctionState,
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

      <SaveSlotsModal />
    </SaveSystemContext.Provider>
  );
}
