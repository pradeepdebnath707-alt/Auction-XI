/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AuctionArenaScreen } from './components/AuctionArenaScreen';
import { CaptainSelectScreen } from './components/CaptainSelectScreen';
import { ChampionScreen } from './components/ChampionScreen';
import { HomeScreen } from './components/HomeScreen';
import { HostSetupScreen } from './components/HostSetupScreen';
import { JoinRoomScreen } from './components/JoinRoomScreen';
import { KotlinSourceModal } from './components/KotlinSourceModal';
import { LineupScreen } from './components/LineupScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { MatchSimScreen } from './components/MatchSimScreen';
import { TossResultPayload, TossScreen } from './components/TossScreen';
import { TournamentHubScreen } from './components/TournamentHubScreen';
import {
  assignAllBotCaptains,
  createInitialAuctionState,
  createInitialFranchises,
  switchFranchiseSelection,
} from './engine/auctionEngine';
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
  AuctionState,
  Franchise,
  MatchFixture,
  MatchLineup,
  OfficialFranchise,
  RoomConfig,
  ScreenRoute,
  TransportMode,
  resolveModeSpec,
} from './engine/types';
import { soundFx } from './utils/soundFx';

interface SessionState {
  route: ScreenRoute;
  selectedTransport: TransportMode;
  config: RoomConfig | null;
  franchises: Franchise[];
  userFranchiseId: string;
  auction: AuctionState | null;
  fixtures: MatchFixture[];
  activeFixtureId: string | null;
  activeHomeLineup: MatchLineup | null;
  activeAwayLineup: MatchLineup | null;
}

const INITIAL_SESSION: SessionState = {
  route: 'HOME',
  selectedTransport: 'WIFI_HOTSPOT',
  config: null,
  franchises: [],
  userFranchiseId: 'team_host',
  auction: null,
  fixtures: [],
  activeFixtureId: null,
  activeHomeLineup: null,
  activeAwayLineup: null,
};

function createAutostartSession(): SessionState {
  const cfg: RoomConfig = {
    roomId: '7420',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  return {
    route: 'AUCTION',
    selectedTransport: 'WIFI_HOTSPOT',
    config: cfg,
    franchises: createInitialFranchises(cfg),
    userFranchiseId: 'team_host',
    auction: createInitialAuctionState(cfg),
    fixtures: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
  };
}

export default function App() {
  const [session, setSession] = useState<SessionState>(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1'
    ) {
      return createAutostartSession();
    }
    return INITIAL_SESSION;
  });

  const [muted, setMuted] = useState<boolean>(false);
  const [showKotlinModal, setShowKotlinModal] = useState<boolean>(false);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.muted = next;
      return next;
    });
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

  const handleCreateRoom = (cfg: RoomConfig) => {
    const franchises = createInitialFranchises(cfg);
    setSession((prev) => ({
      route: 'LOBBY',
      selectedTransport: cfg.transportMode ?? prev.selectedTransport,
      config: cfg,
      franchises,
      userFranchiseId: 'team_host',
      auction: null,
      fixtures: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    }));
  };

  const handleJoinRoom = (cfg: RoomConfig, guestName: string) => {
    const franchises = createInitialFranchises(cfg, [{ name: guestName }]);
    setSession((prev) => ({
      route: 'LOBBY',
      selectedTransport: cfg.transportMode ?? prev.selectedTransport,
      config: cfg,
      franchises,
      userFranchiseId: 'team_guest_1',
      auction: null,
      fixtures: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    }));
  };

  const handleSwitchFranchiseInLobby = (official: OfficialFranchise) => {
    setSession((prev) => {
      const updatedFranchises = switchFranchiseSelection(
        prev.franchises,
        prev.userFranchiseId,
        official,
      );
      const nextConfig =
        prev.config && prev.userFranchiseId === 'team_host'
          ? { ...prev.config, hostFranchiseName: official.name }
          : prev.config;
      return {
        ...prev,
        config: nextConfig,
        franchises: updatedFranchises,
      };
    });
  };

  const handleStartAuction = () => {
    if (!session.config) return;
    setSession((prev) => ({
      ...prev,
      route: 'AUCTION',
      auction: createInitialAuctionState(prev.config!),
    }));
  };

  const handleProceedToCaptainSelect = (finalFranchises: Franchise[]) => {
    setSession((prev) => ({
      ...prev,
      route: 'CAPTAIN_SELECT',
      franchises: assignAllBotCaptains(finalFranchises),
    }));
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
    setSession((prev) => ({
      ...prev,
      route: 'TOURNAMENT_HUB',
      franchises: captainedFranchises,
      fixtures: schedule,
    }));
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
      return {
        ...prev,
        route: 'TOURNAMENT_HUB',
        fixtures: withPlayoffs,
        activeFixtureId: null,
        activeHomeLineup: null,
        activeAwayLineup: null,
      };
    });
  };

  const handleSimSingleFixture = (fixtureId: string) => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    setSession((prev) => {
      const updated = prev.fixtures.map((fx) =>
        fx.id === fixtureId && !fx.completed
          ? simulateFixtureInstant(fx, prev.franchises, mode)
          : fx,
      );
      const table = calculatePointsTable(prev.franchises, updated);
      const withPlayoffs = advancePlayoffBracket(updated, table, mode);
      return {
        ...prev,
        fixtures: withPlayoffs,
      };
    });
  };

  const handleSimAllRemaining = () => {
    if (!session.config) return;
    const mode = resolveModeSpec(session.config);
    setSession((prev) => {
      let current = [...prev.fixtures];
      let guard = 0;
      while (current.some((f) => !f.completed) && guard < 12) {
        guard++;
        current = current.map((fx) =>
          fx.completed ? fx : simulateFixtureInstant(fx, prev.franchises, mode),
        );
        const table = calculatePointsTable(prev.franchises, current);
        current = advancePlayoffBracket(current, table, mode);
      }
      return {
        ...prev,
        fixtures: current,
      };
    });
  };

  const handleWipeMemoryAndClose = () => {
    setSession(INITIAL_SESSION);
  };

  const activeFixture = session.fixtures.find(
    (f) => f.id === session.activeFixtureId,
  );

  return (
    <>
      {session.route === 'HOME' && (
        <HomeScreen
          muted={muted}
          selectedTransport={session.selectedTransport}
          onSelectTransport={(mode) =>
            setSession((prev) => ({ ...prev, selectedTransport: mode }))
          }
          onToggleMute={toggleMute}
          onHostRoom={() =>
            setSession((prev) => ({ ...prev, route: 'HOST_SETUP' }))
          }
          onJoinRoom={() =>
            setSession((prev) => ({ ...prev, route: 'JOIN_ROOM' }))
          }
          onOpenKotlinSource={() => setShowKotlinModal(true)}
        />
      )}

      {session.route === 'HOST_SETUP' && (
        <HostSetupScreen
          initialTransport={session.selectedTransport}
          onBack={() => setSession(INITIAL_SESSION)}
          onCreateRoom={handleCreateRoom}
        />
      )}

      {session.route === 'JOIN_ROOM' && (
        <JoinRoomScreen
          initialTransport={session.selectedTransport}
          onBack={() => setSession(INITIAL_SESSION)}
          onJoinSuccess={handleJoinRoom}
        />
      )}

      {session.route === 'LOBBY' && session.config && (
        <LobbyScreen
          config={session.config}
          franchises={session.franchises}
          userFranchiseId={session.userFranchiseId}
          onSwitchFranchise={handleSwitchFranchiseInLobby}
          onLeaveRoom={handleWipeMemoryAndClose}
          onStartAuction={handleStartAuction}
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
              muted={muted}
              onToggleMute={toggleMute}
              onMatchComplete={applyCompletedFixture}
            />
          );
        })()}

      {session.route === 'CHAMPION' &&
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
              champion={champion}
              finalFixture={finalFx}
              orangeCap={boards.orangeCapList[0] ?? null}
              purpleCap={boards.purpleCapList[0] ?? null}
              mvpLeader={boards.mvpLeaderboard[0] ?? null}
              pointsTable={pointsTable}
              onWipeMemoryAndClose={handleWipeMemoryAndClose}
            />
          );
        })()}

      {showKotlinModal && (
        <KotlinSourceModal onClose={() => setShowKotlinModal(false)} />
      )}
    </>
  );
}
