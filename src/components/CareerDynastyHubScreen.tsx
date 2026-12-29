import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  Building2,
  Crown,
  Eye,
  Flame,
  Gavel,
  GraduationCap,
  Landmark,
  Layers,
  Leaf,
  Scissors,
  ShieldCheck,
  Shirt,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  Wind,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import {
  COACHING_TIER_COST_CR,
  computeCoachingBoosts,
  computeOffBooksSwapPreview,
  computePitchTacticalPreview,
  computeValuationMilestoneCr,
  createMentorshipPairing,
  createRookieSchoolPlayer,
  DYNASTY_MAX_SEASONS,
  evaluateCycleRetentionStatus,
  executeOffBooksSwap,
  getRetirementForecasts,
  MEDICAL_TIERS,
  MODULAR_PITCH_SPECS,
  ROOKIE_ACADEMY_LEVELS,
  SCOUTING_TIERS,
  setScoutingFocus,
  STADIUM_TIERS,
  STYLING_SALON_COST_CR,
  TRAINING_FACILITY_TIERS,
  unlockOrInstallModularPitch,
  upgradeCoachSlot,
  upgradeMedicalFacility,
  upgradeRookieAcademy,
  upgradeScoutingNetwork,
  upgradeStadiumTier,
  upgradeTrainingFacility,
  validateRookieSchoolEntry,
  applyStylingSalonCustomization,
} from '../engine/careerDynastyEngine';
import {
  BeardStyleId,
  CareerDynastyState,
  Franchise,
  HairStyleId,
  JerseyKitConfig,
  MatchFixture,
  ModularPitchVariant,
  Player,
  PlayerRole,
  ScoutingFocus,
  SpecsStyleId,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { CricketAthleteRig } from './CricketAthleteRig';
import { DynastyTradeWindowPanel } from './DynastyTradeWindowPanel';
import { TopHudBar } from './GameHudChrome';
import { JerseyStudioModal } from './JerseyStudioModal';
import { PaymentConfirmModal } from './PaymentConfirmModal';
import { SimulationMatchPhase, SimulationMode } from '../engine/types';

export type DynastyTab =
  | 'OVERVIEW'
  | 'TRADES'
  | 'TREASURY'
  | 'FACILITIES'
  | 'ROOKIE_SALON'
  | 'LIFECYCLE'
  | 'STADIUM';

interface CareerDynastyHubScreenProps {
  dynasty: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  fixtures: MatchFixture[];
  devMode: boolean;
  initialTab?: DynastyTab;
  onUpdateDynasty: (nextDynasty: CareerDynastyState, nextFranchises?: Franchise[]) => void;
  onAddRookieToAuctionPool: (player: Player) => void;
  onProceedToPreSeasonAuction: () => void;
  onProceedToLeagueCampaign: () => void;
  onRunBoardEvaluation: () => void;
  onAdvanceNextSeason: () => void;
  onOpenLegacyVault: () => void;
  simulationMode?: SimulationMode;
  onToggleSimulationMode?: (nextMode: SimulationMode, phase: SimulationMatchPhase) => void;
}

interface PendingPaymentRequest {
  title: string;
  subtitle: string;
  costCr: number;
  confirmLabel?: string;
  onConfirm: () => void;
}

export const CareerDynastyHubScreen: React.FC<CareerDynastyHubScreenProps> = ({
  dynasty,
  franchises,
  userFranchiseId,
  fixtures,
  devMode,
  initialTab = 'OVERVIEW',
  onUpdateDynasty,
  onAddRookieToAuctionPool,
  onProceedToPreSeasonAuction,
  onProceedToLeagueCampaign,
  onRunBoardEvaluation,
  onAdvanceNextSeason,
  onOpenLegacyVault,
  simulationMode = 'unreal',
  onToggleSimulationMode,
}) => {
  const [tab, setTab] = useState<DynastyTab>(initialTab);
  const [jerseyModalOpen, setJerseyModalOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pendingPayment, setPendingPayment] = useState<PendingPaymentRequest | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Rookie School state (level-gated potential curve: 50, 52, 54, 56, 58)
  const academyLevel = (dynasty.academyLevel ?? 1) as 1 | 2 | 3 | 4 | 5;
  const academySpec = ROOKIE_ACADEMY_LEVELS[academyLevel] ?? ROOKIE_ACADEMY_LEVELS[1];
  const rookiesUsed = dynasty.rookiesCreatedCount ?? 0;
  const [rookieName, setRookieName] = useState('');
  const [rookieRole, setRookieRole] = useState<PlayerRole>('BAT');
  const [rookieBat, setRookieBat] = useState(Math.min(44, academySpec.maxPotential));
  const [rookieBowl, setRookieBowl] = useState(Math.min(38, academySpec.maxPotential));
  const [rookiePot, setRookiePot] = useState(academySpec.maxPotential);
  const [rookieError, setRookieError] = useState<string | null>(null);

  useEffect(() => {
    setRookiePot((prev) => Math.min(prev, academySpec.maxPotential));
    setRookieBat((prev) => Math.min(prev, academySpec.maxPotential));
    setRookieBowl((prev) => Math.min(prev, academySpec.maxPotential));
  }, [academySpec.maxPotential]);

  // Styling Salon state
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];
  const [salonPlayerId, setSalonPlayerId] = useState(
    userFranchise?.squad[0]?.player.id ?? '',
  );
  const [salonBeard, setSalonBeard] = useState<BeardStyleId>('stubble');
  const [salonHair, setSalonHair] = useState<HairStyleId>('fade_pomp');
  const [salonSpecs, setSalonSpecs] = useState<SpecsStyleId>('none');
  const [salonCape, setSalonCape] = useState<NonNullable<Player['appearance']>['capeStyle']>('none');
  const [salonGoldChain, setSalonGoldChain] = useState(false);
  const [salonNick, setSalonNick] = useState('');

  // Off-the-books swap state
  const rivalFranchises = franchises.filter((f) => f.id !== userFranchiseId && f.squad.length > 0);
  const [swapTeamId, setSwapTeamId] = useState(rivalFranchises[0]?.id ?? '');
  const selectedSwapTeam = rivalFranchises.find((f) => f.id === swapTeamId) ?? rivalFranchises[0];
  const [swapPlayerId, setSwapPlayerId] = useState(selectedSwapTeam?.squad[0]?.player.id ?? '');
  const [swapOutgoingPlayerId, setSwapOutgoingPlayerId] = useState('');
  const [swapCashCr, setSwapCashCr] = useState(4.5);

  // Mentorship state
  const [mentorId, setMentorId] = useState('');
  const [menteeId, setMenteeId] = useState('');

  const squadPlayers = useMemo(
    () => (userFranchise?.squad ?? []).map((s) => s.player),
    [userFranchise],
  );
  const retirementForecasts = useMemo(
    () => getRetirementForecasts(squadPlayers),
    [squadPlayers],
  );
  const cycleRetention = useMemo(
    () => evaluateCycleRetentionStatus(dynasty.seasonNumber, userFranchise?.squad ?? []),
    [dynasty.seasonNumber, userFranchise],
  );
  const swapPreview = useMemo(
    () =>
      computeOffBooksSwapPreview({
        state: dynasty,
        franchises,
        userFranchiseId,
        targetFranchiseId: selectedSwapTeam?.id ?? swapTeamId,
        targetPlayerId: swapPlayerId,
        outgoingPlayerId: swapOutgoingPlayerId || undefined,
        treasuryCashPaidCr: Math.max(0, Number(swapCashCr) || 0),
        devMode,
      }),
    [
      dynasty,
      franchises,
      userFranchiseId,
      selectedSwapTeam?.id,
      swapTeamId,
      swapPlayerId,
      swapOutgoingPlayerId,
      swapCashCr,
      devMode,
    ],
  );
  const pitchPreview = useMemo(
    () => computePitchTacticalPreview(squadPlayers, dynasty.stadium.activePitch),
    [squadPlayers, dynasty.stadium.activePitch],
  );
  const coachBoosts = useMemo(
    () => computeCoachingBoosts(dynasty.coaching),
    [dynasty.coaching],
  );

  const seasonComplete = fixtures.length > 0 && fixtures.every((f) => f.completed);
  const valuationTarget = computeValuationMilestoneCr(dynasty.seasonNumber);
  const lastReport = dynasty.boardReports[0] ?? null;

  const showMsg = (kind: 'ok' | 'err', text: string) => setToast({ kind, text });

  const handleUpdateKit = (
    nextKit: JerseyKitConfig,
    nextTreasuryCr: number,
    chargedCr: number,
    logLabel: string,
    updatedPlayerNumber?: { playerId: string; jerseyNumber: number; jerseyNumberLabel?: string },
  ) => {
    const nextDynasty: CareerDynastyState = {
      ...dynasty,
      clubTreasuryCr: nextTreasuryCr,
      jerseyKit: nextKit,
      ledger:
        chargedCr > 0
          ? [
              {
                id: `led_${Date.now()}`,
                season: dynasty.seasonNumber,
                category: 'JERSEY_STUDIO' as const,
                label: logLabel,
                amountCr: -chargedCr,
                createdAtIso: new Date().toISOString(),
              },
              ...dynasty.ledger,
            ].slice(0, 60)
          : dynasty.ledger,
    };
    const nextFranchises = franchises.map((f) => {
      if (f.id !== userFranchiseId) return f;
      return {
        ...f,
        customJerseyKit: nextKit,
        squad: updatedPlayerNumber
          ? f.squad.map((s) =>
              s.player.id === updatedPlayerNumber.playerId
                ? {
                    ...s,
                    player: {
                      ...s.player,
                      jerseyNumber: updatedPlayerNumber.jerseyNumber,
                      jerseyNumberLabel:
                        updatedPlayerNumber.jerseyNumberLabel ??
                        String(updatedPlayerNumber.jerseyNumber),
                    },
                  }
                : s,
            )
          : f.squad,
      };
    });
    onUpdateDynasty(nextDynasty, nextFranchises);
  };

  const salonPlayer =
    userFranchise?.squad.find((s) => s.player.id === salonPlayerId)?.player ??
    userFranchise?.squad[0]?.player ??
    null;

  return (
    <main
      data-career-dynasty-hub="true"
      className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch] bg-[#0B0B0D] text-[#F8F6F0] safe-area-pt"
    >
      <TopHudBar
        roomBadge={`CAREER DYNASTY · S${dynasty.seasonNumber}/${DYNASTY_MAX_SEASONS} · CHAIRPERSON`}
        franchiseShortCode={userFranchise?.shortCode ?? 'CLUB'}
        franchiseAccentHex={dynasty.jerseyKit.primaryHex}
        purseRemainingCr={devMode ? 999 : userFranchise?.purseRemainingCr}
        squadCount={userFranchise?.squad.length ?? 0}
        rightActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setJerseyModalOpen(true);
              }}
              className="neu-press inline-flex items-center gap-1 rounded-lg border border-[#F5B041]/55 bg-[#F5B041]/15 px-2.5 py-1 text-[10px] font-extrabold text-[#F5B041] hover:bg-[#F5B041] hover:text-[#0B0B0D] whitespace-nowrap"
            >
              <Shirt className="h-3.5 w-3.5" />
              <span>Jersey Studio</span>
            </button>
          </div>
        }
      />

      {/* Compact Executive KPI Strip */}
      <section className="shrink-0 border-b border-[#2B2B33] bg-[#141418] px-3 py-2">
        <div className="mx-auto grid max-w-[1280px] grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5">
            <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase text-[#22C55E]">
              <Wallet className="h-3 w-3" />
              <span>Club Treasury</span>
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
              {devMode ? '₹∞ Cr' : formatCr(dynasty.clubTreasuryCr)}
            </div>
          </div>

          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5">
            <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase text-[#F5B041]">
              <Gavel className="h-3 w-3" />
              <span>Auction Purse</span>
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#F5B041] tabular-nums">
              {devMode ? '₹∞ Cr' : formatCr(userFranchise?.purseRemainingCr ?? 0)}
            </div>
          </div>

          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5">
            <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase text-[#38BDF8]">
              <Landmark className="h-3 w-3" />
              <span>Club Valuation</span>
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
              ₹{dynasty.clubValuationCr.toFixed(0)} Cr
            </div>
          </div>

          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5">
            <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase text-[#8B5CF6]">
              <ShieldCheck className="h-3 w-3" />
              <span>Board Trust</span>
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
              {dynasty.boardConfidence}%
            </div>
          </div>

          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5">
            <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase text-[#F5B041]">
              <Trophy className="h-3 w-3" />
              <span>Dynasty Titles</span>
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#F5B041] tabular-nums">
              {dynasty.titlesWon} · S{dynasty.seasonNumber}/16
            </div>
          </div>

          <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 flex items-center justify-between gap-1">
            <div>
              <div className="text-[9.5px] font-bold uppercase text-[#A3A097]">Fan Loyalty</div>
              <div className="font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
                {dynasty.stadium.fanLoyaltyPct}%
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenLegacyVault}
              className="rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2 py-1 text-[10px] font-bold text-[#8B5CF6]"
            >
              Vault
            </button>
          </div>
        </div>
      </section>

      {/* Elemental Tabs */}
      <nav className="shrink-0 flex items-center gap-1.5 border-b border-[#2B2B33] bg-[#0B0B0D] px-3 py-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap neu-scroll">
        {([
          { id: 'OVERVIEW', label: 'Chairperson Hub', Icon: Crown, color: 'text-[#F5B041]' },
          { id: 'TRADES', label: 'Trades', Icon: ArrowLeftRight, color: 'text-[#F5B041]' },
          { id: 'FACILITIES', label: '4-Path Upgrades', Icon: Activity, color: 'text-[#38BDF8]' },
          { id: 'TREASURY', label: 'Treasury & Ledger', Icon: Landmark, color: 'text-[#22C55E]' },
          { id: 'ROOKIE_SALON', label: 'Rookie & Salon', Icon: GraduationCap, color: 'text-[#22C55E]' },
          { id: 'LIFECYCLE', label: 'Mentors & HoF', Icon: Wind, color: 'text-[#8B5CF6]' },
          { id: 'STADIUM', label: 'Stadium & Pitch', Icon: Building2, color: 'text-[#E85D3F]' },
        ] as const).map(({ id, label, Icon, color }) => (
          <button
            key={id}
            type="button"
            data-dynasty-tab={id}
            onClick={() => {
              soundEngine.playButtonTouch();
              setTab(id);
              setToast(null);
            }}
            className={`neu-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
              tab === id
                ? 'gold-metallic-btn text-[#0B0B0D]'
                : 'border border-[#2B2B33] bg-[#141418] text-[#A3A097] hover:text-[#F8F6F0]'
            }`}
          >
            <Icon className={`h-3.5 w-3.5 ${tab === id ? 'text-[#0B0B0D]' : color}`} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div
          className={`shrink-0 mx-3 mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-[#22C55E]/45 bg-[#22C55E]/12 text-[#22C55E]'
              : 'border-[#E85D3F]/45 bg-[#E85D3F]/12 text-[#E85D3F]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main Unified Page Content */}
      <div className="w-full p-3 pb-24 sm:p-4 sm:pb-24 safe-area-pb">
        <div className="mx-auto max-w-[1280px] space-y-3">
          {/* OVERVIEW */}
          {tab === 'OVERVIEW' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2 rounded-2xl border border-[#F5B041]/45 bg-[#141418] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F5B041]">
                      Career Dynasty Mode · 16-Season Arc
                    </p>
                    <h1 className="font-display text-2xl font-extrabold text-[#F8F6F0]">
                      {userFranchise?.name} — Chairperson Desk
                    </h1>
                    <p className="text-xs text-[#A3A097]">
                      Balance trophy ambition with INR ₹ Club Treasury solvency, Tier 1 &amp; 2 sponsors, facilities, and legacy archival.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setJerseyModalOpen(true)}
                      className="neu-press rounded-xl border border-[#F5B041]/55 bg-[#1E1E24] px-3.5 py-2 text-xs font-extrabold text-[#F5B041]"
                    >
                      Open Jersey Studio
                    </button>
                    {!seasonComplete ? (
                      userFranchise && userFranchise.squad.length >= 5 ? (
                        <button
                          type="button"
                          onClick={onProceedToLeagueCampaign}
                          className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold text-[#0B0B0D]"
                        >
                          Continue League Campaign
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onProceedToPreSeasonAuction}
                          className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold text-[#0B0B0D]"
                        >
                          Enter Pre-Season Auction
                        </button>
                      )
                    ) : !dynasty.seasonArchivedForCurrentYear ? (
                      <button
                        type="button"
                        onClick={onRunBoardEvaluation}
                        className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold text-[#0B0B0D]"
                      >
                        Run Board Review &amp; Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onAdvanceNextSeason}
                        className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold text-[#0B0B0D]"
                      >
                        {dynasty.seasonNumber >= DYNASTY_MAX_SEASONS
                          ? 'View Closing Ceremony'
                          : `Launch Season ${dynasty.seasonNumber + 1}`}
                      </button>
                    )}
                  </div>
                </div>

                {/* Board Expectations */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] p-3">
                    <div className="text-[10px] font-bold uppercase text-[#22C55E]">Commercial Solvency</div>
                    <div className="mt-1 font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
                      {dynasty.clubTreasuryCr >= 0 ? 'SOLVENT' : 'DEFICIT'} ({formatCr(dynasty.clubTreasuryCr)})
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] p-3">
                    <div className="text-[10px] font-bold uppercase text-[#38BDF8]">Sponsor Targets</div>
                    <div className="mt-1 text-xs text-[#F8F6F0]">
                      Tier 1 &amp; Tier 2 Active ({dynasty.sponsorships.length} Deals)
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] p-3">
                    <div className="text-[10px] font-bold uppercase text-[#F5B041]">Valuation Milestone</div>
                    <div className="mt-1 font-mono-num text-sm font-extrabold text-[#F8F6F0] tabular-nums">
                      ₹{dynasty.clubValuationCr.toFixed(0)} / ₹{valuationTarget} Cr
                    </div>
                  </div>
                </div>

                {/* Anchor Star Core & Loyalty Snapshot */}
                {userFranchise && userFranchise.squad.some((s) => s.player.isAnchorStar) && (
                  <div className="rounded-xl border border-[#F5B041]/35 bg-[#0B0B0D] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#F5B041]">Anchor Star Core (Procedural)</span>
                      <span className="text-[11px] text-slate-400">
                        {franchises.length} League Franchises · {userFranchise.squad.length} Players
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {userFranchise.squad
                        .filter((s) => s.player.isAnchorStar)
                        .map((s) => (
                          <div
                            key={s.player.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141418] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white">{s.player.name}</div>
                              <div className="truncate text-[10.5px] text-[#F5B041]">
                                {(s.player.anchorTraits ?? ['Captain Material']).join(' · ')}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono-num text-xs font-extrabold tabular-nums text-white">
                              OVR {s.player.currentFranchiseOVR ?? s.player.ovr ?? 86}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {dynasty.pendingExpansionAnnouncement && dynasty.pendingExpansionAnnouncement.length > 0 && (
                  <div className="rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/12 px-3 py-2 text-xs text-[#BAE6FD]">
                    <strong>League Expansion:</strong> {dynasty.pendingExpansionAnnouncement.join(' ')}
                  </div>
                )}

                {lastReport && (
                  <div className="rounded-xl border border-[#F5B041]/40 bg-[#1E1E24] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#F5B041]">
                        Last Board Evaluation (Season {lastReport.season})
                      </span>
                      <span className="font-mono-num font-extrabold text-[#22C55E]">
                        Grade {lastReport.overallGrade}
                      </span>
                    </div>
                    <p className="text-[#A3A097]">{lastReport.verdictText}</p>
                    <div className="font-mono-num text-[11px] text-[#F8F6F0] tabular-nums">
                      Net Cashflow: ₹{lastReport.revenueBreakdown.netCashflowCr.toFixed(2)} Cr (Gate ₹{lastReport.revenueBreakdown.ticketingCr} + Sponsor ₹{lastReport.revenueBreakdown.sponsorshipCr} + Prize ₹{lastReport.revenueBreakdown.prizeMoneyCr} + Merch ₹{lastReport.revenueBreakdown.merchLicensingCr} − Upkeep ₹{lastReport.revenueBreakdown.upkeepCr})
                    </div>
                  </div>
                )}
              </div>

              {/* Active Kit Card */}
              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 flex flex-col items-center justify-between gap-2">
                <div className="w-full flex items-center justify-between text-xs">
                  <span className="font-bold text-[#F5B041]">Active Dynasty Kit</span>
                  <span className="font-mono-num text-[10px] text-[#A3A097]">
                    {dynasty.jerseyKit.styleId.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="h-[190px] flex items-end justify-center">
                  {userFranchise && (
                    <CricketAthleteRig
                      player={
                        userFranchise.squad[0]?.player ?? {
                          id: 'dynasty_model',
                          name: userFranchise.name,
                          shortName: userFranchise.shortCode,
                          skinTone: 'medium_tan',
                          bodyBuild: 'athletic',
                        }
                      }
                      teamCode={userFranchise.shortCode}
                      customJerseyKit={dynasty.jerseyKit}
                      className="h-full w-auto"
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setJerseyModalOpen(true)}
                  className="w-full neu-press rounded-xl border border-[#F5B041]/55 bg-[#F5B041]/12 py-2 text-xs font-extrabold text-[#F5B041]"
                >
                  Customize Kit &amp; Numbers
                </button>
              </div>
            </div>
          )}

          {/* TREASURY, SPONSORSHIPS & OFF-THE-BOOKS SWAPS */}
          {tab === 'TREASURY' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 space-y-3">
                <h2 className="text-sm font-extrabold text-[#22C55E] flex items-center gap-1.5">
                  <Leaf className="h-4 w-4" />
                  <span>Sponsorship Deals &amp; Off-the-Books Swaps</span>
                </h2>

                <div className="space-y-2">
                  {dynasty.sponsorships.map((sp) => (
                    <div
                      key={sp.id}
                      className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#F8F6F0]">
                          {sp.tier.replace('_', ' ')} · {sp.brandName}
                        </div>
                        <div className="text-[11px] text-[#A3A097]">{sp.targetDescription}</div>
                      </div>
                      <span className="font-mono-num font-extrabold text-[#22C55E] tabular-nums">
                        +₹{sp.seasonalRevenueCr.toFixed(1)} Cr
                      </span>
                    </div>
                  ))}
                </div>

                {/* Combined Player-for-Player + INR Cash Trade */}
                <div className="rounded-xl border border-[#F5B041]/40 bg-[#1E1E24] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-xs font-extrabold text-[#F5B041]">
                      Post-Season Trade: Player Swap + INR Cash
                    </div>
                    <span className="rounded border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#22C55E]">
                      {swapPreview.isCombinedSwap ? 'SWAP + CASH' : 'CASH TRANSFER'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#A3A097]">
                    Combine an outgoing player with direct Club Treasury INR cash (or set cash to ₹0 for a pure swap). Auction Purse stays untouched ({formatCr(userFranchise?.purseRemainingCr ?? 0)}).
                  </p>
                  {rivalFranchises.length === 0 ? (
                    <p className="text-xs text-[#A3A097]">Finish your first auction to unlock rival cash swaps.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="space-y-1 text-[10px] font-bold uppercase text-[#A3A097]">
                        <span>Rival Club</span>
                        <select
                          value={swapTeamId}
                          onChange={(e) => {
                            setSwapTeamId(e.target.value);
                            const team = rivalFranchises.find((f) => f.id === e.target.value);
                            setSwapPlayerId(team?.squad[0]?.player.id ?? '');
                          }}
                          className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs normal-case text-[#F8F6F0]"
                        >
                          {rivalFranchises.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-[10px] font-bold uppercase text-[#A3A097]">
                        <span>Incoming Player</span>
                        <select
                          value={swapPlayerId}
                          onChange={(e) => setSwapPlayerId(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs normal-case text-[#F8F6F0]"
                        >
                          {(selectedSwapTeam?.squad ?? []).map((s) => (
                            <option key={s.player.id} value={s.player.id}>
                              {s.player.name} ({s.player.role} · ₹{s.boughtPriceCr.toFixed(1)}Cr)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-[10px] font-bold uppercase text-[#A3A097]">
                        <span>Outgoing Player (Optional)</span>
                        <select
                          value={swapOutgoingPlayerId}
                          onChange={(e) => setSwapOutgoingPlayerId(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs normal-case text-[#F8F6F0]"
                        >
                          <option value="">None (Cash Only Transfer)</option>
                          {(userFranchise?.squad ?? []).map((s) => (
                            <option key={s.player.id} value={s.player.id}>
                              {s.player.name} ({s.player.role} · ₹{s.boughtPriceCr.toFixed(1)}Cr)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-[10px] font-bold uppercase text-[#A3A097]">
                        <span>Treasury Cash Added (₹ Cr)</span>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={swapCashCr}
                          onChange={(e) => setSwapCashCr(Math.max(0, Number(e.target.value)))}
                          className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs font-mono-num text-[#F5B041]"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!swapPreview.valid}
                        onClick={() => {
                          const cost = Math.max(0, Number(swapCashCr) || 0);
                          setPendingPayment({
                            title: swapPreview.isCombinedSwap
                              ? 'Confirm Combined Swap + Cash Deal'
                              : 'Confirm Off-the-Books Cash Transfer',
                            subtitle: `Cash deducts strictly from Club Treasury (non-negative balance enforced). Official Auction Purse remains unchanged.`,
                            costCr: cost,
                            confirmLabel: 'Approve Trade',
                            onConfirm: () => {
                              const res = executeOffBooksSwap({
                                state: dynasty,
                                franchises,
                                userFranchiseId,
                                targetFranchiseId: selectedSwapTeam?.id ?? swapTeamId,
                                targetPlayerId: swapPlayerId,
                                outgoingPlayerId: swapOutgoingPlayerId || undefined,
                                treasuryCashPaidCr: cost,
                                devMode,
                              });
                              if (!res.ok) return showMsg('err', res.error ?? 'Trade failed');
                              soundEngine.playSoldHammer();
                              onUpdateDynasty(res.state, res.franchises);
                              setSwapOutgoingPlayerId('');
                              showMsg('ok', swapPreview.isCombinedSwap ? 'Combined Swap + Cash Deal completed!' : 'Cash Transfer completed!');
                            },
                          });
                        }}
                        className={`sm:col-span-2 min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${
                          swapPreview.valid
                            ? 'gold-metallic-btn neu-press text-[#0B0B0D]'
                            : 'border border-[#E85D3F]/50 bg-[#E85D3F]/10 text-[#E85D3F] cursor-not-allowed'
                        }`}
                      >
                        {swapPreview.valid
                          ? swapPreview.isCombinedSwap
                            ? `Execute Swap${swapPreview.cashPaidCr > 0 ? ` + ₹${swapPreview.cashPaidCr.toFixed(1)} Cr` : ' (Player-for-Player)'}`
                            : `Execute Cash Transfer (₹${swapPreview.cashPaidCr.toFixed(1)} Cr)`
                          : swapPreview.error ?? 'Invalid Trade'}
                      </button>
                    </div>
                  )}

                  {/* Explicit Cap-Impact & Solvency Preview */}
                  <div
                    data-cap-impact-preview="true"
                    className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] p-2.5 text-[11px] tabular-nums"
                  >
                    <div>
                      <div className="text-[9.5px] font-bold uppercase text-[#A3A097]">Auction Purse</div>
                      <div className="font-mono-num font-bold text-[#22C55E]">
                        UNCHANGED ({devMode ? '₹∞' : formatCr(userFranchise?.purseRemainingCr ?? 0)})
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] font-bold uppercase text-[#A3A097]">Cap Valuation Δ</div>
                      <div className={`font-mono-num font-bold ${swapPreview.auctionCapDeltaCr > 0 ? 'text-[#F5B041]' : 'text-[#38BDF8]'}`}>
                        {swapPreview.auctionCapDeltaCr >= 0 ? '+' : ''}₹{swapPreview.auctionCapDeltaCr.toFixed(1)} Cr
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 sm:text-right">
                      <div className="text-[9.5px] font-bold uppercase text-[#A3A097]">Treasury After</div>
                      <div className={`font-mono-num font-bold ${!swapPreview.treasurySolvent ? 'text-[#E85D3F]' : 'text-[#F5B041]'}`}>
                        {devMode ? '₹∞' : formatCr(swapPreview.netTreasuryAfterCr)}
                      </div>
                    </div>
                  </div>

                  {/* Prominent Start Auction CTA after swaps */}
                  <button
                    type="button"
                    data-start-auction-from-treasury="true"
                    onClick={() => {
                      soundEngine.playScreenSlide();
                      onProceedToPreSeasonAuction();
                    }}
                    className="w-full min-h-[48px] gold-metallic-btn neu-press inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#0B0B0D]"
                  >
                    <Gavel className="h-4 w-4" />
                    <span>
                      {(userFranchise?.squad.length ?? 0) > 0
                        ? 'Start Mini Auction'
                        : 'Start Mega Auction'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Cash Ledger */}
              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 space-y-2">
                <h2 className="text-sm font-extrabold text-[#F8F6F0]">Club Treasury Ledger (INR ₹)</h2>
                <div className="space-y-1.5">
                  {dynasty.ledger.map((e) => (
                    <div
                      key={e.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#F8F6F0]">{e.label}</div>
                        <div className="text-[10px] text-[#A3A097]">S{e.season} · {e.category}</div>
                      </div>
                      <span
                        className={`font-mono-num font-bold tabular-nums ${
                          e.amountCr >= 0 ? 'text-[#22C55E]' : 'text-[#E85D3F]'
                        }`}
                      >
                        {e.amountCr >= 0 ? '+' : ''}₹{e.amountCr.toFixed(2)} Cr
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 24/7 OPEN TRADE WINDOW */}
          {tab === 'TRADES' && (
            <DynastyTradeWindowPanel
              dynasty={dynasty}
              franchises={franchises}
              userFranchiseId={userFranchiseId}
              devMode={devMode}
              isPostSeason={Boolean(seasonComplete || dynasty.tradeWindowSurgeActive)}
              onExecuteTrade={(nextDynasty, nextFranchises, summary) => {
                onUpdateDynasty(nextDynasty, nextFranchises);
                showMsg('ok', summary);
              }}
            />
          )}

          {/* STREAMLINED 4-PATH CLUB UPGRADES */}
          {tab === 'FACILITIES' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Stadium Capacity */}
              <div className="rounded-2xl border border-[#E85D3F]/35 bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#E85D3F]">
                    <Building2 className="h-4 w-4" /> Stadium Capacity
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#F5B041]">Tier {dynasty.stadium.tier}/5</span>
                </div>
                <div className="text-xs text-[#A3A097] space-y-1 tabular-nums">
                  <div>Seats: <strong className="text-[#F8F6F0]">{dynasty.stadium.seatCapacity.toLocaleString()}</strong></div>
                  <div>Gate Ceiling: <strong className="text-[#22C55E]">₹{dynasty.stadium.gateReceiptCeilingCr} Cr/yr</strong></div>
                  <div>Seasonal Upkeep: <strong className="text-[#E85D3F]">₹{dynasty.stadium.seasonalUpkeepCr.toFixed(1)} Cr</strong></div>
                </div>
                <button
                  type="button"
                  disabled={dynasty.stadium.tier >= 5}
                  onClick={() => {
                    const nextCost = STADIUM_TIERS[(dynasty.stadium.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr;
                    setPendingPayment({
                      title: `Upgrade Stadium Capacity to Tier ${dynasty.stadium.tier + 1}`,
                      subtitle: 'Scales attendance, hospitality suites, and annual ticketing revenue ceiling.',
                      costCr: nextCost,
                      confirmLabel: 'Confirm Upgrade',
                      onConfirm: () => {
                        const res = upgradeStadiumTier(dynasty, devMode);
                        if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                        soundEngine.playSoldHammer();
                        onUpdateDynasty(res.state);
                        showMsg('ok', `Upgraded Stadium Capacity to Tier ${res.state.stadium.tier}`);
                      },
                    });
                  }}
                  className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                >
                  {dynasty.stadium.tier >= 5
                    ? 'MAX TIER'
                    : `Upgrade (₹${STADIUM_TIERS[(dynasty.stadium.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                </button>
              </div>

              {/* 2. Training Facility */}
              <div className="rounded-2xl border border-[#F5B041]/35 bg-[#141418] p-4 space-y-3">
                {(() => {
                  const trainingTier = (dynasty.trainingFacilityTier ?? dynasty.coaching.headCoachTier ?? 1) as 1 | 2 | 3 | 4 | 5;
                  const tSpec = TRAINING_FACILITY_TIERS[trainingTier];
                  const nextTSpec = trainingTier < 5 ? TRAINING_FACILITY_TIERS[(trainingTier + 1) as 2 | 3 | 4 | 5] : null;
                  return (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                          <Users className="h-4 w-4" /> Training Facility
                        </span>
                        <span className="font-mono-num text-xs font-bold text-[#F5B041]">Tier {trainingTier}/5</span>
                      </div>
                      <div className="text-xs text-[#A3A097] space-y-1 tabular-nums">
                        <div>Suite: <strong className="text-[#F8F6F0]">{tSpec.label}</strong></div>
                        <div>Attribute Growth: <strong className="text-[#22C55E]">+{tSpec.growthBonusPerSeason} OVR/yr (≤25yo)</strong></div>
                        <div>Match Boosts: <strong className="text-[#F8F6F0]">+{coachBoosts.battingBoostPct}% BAT · +{coachBoosts.bowlingBoostPct}% BOWL</strong></div>
                        <div>Seasonal Upkeep: <strong className="text-[#E85D3F]">₹{tSpec.seasonalUpkeepCr.toFixed(1)} Cr</strong></div>
                      </div>
                      <button
                        type="button"
                        disabled={!nextTSpec}
                        onClick={() => {
                          if (!nextTSpec) return;
                          setPendingPayment({
                            title: `Upgrade Training Facility to Tier ${nextTSpec.tier}`,
                            subtitle: `Accelerates youth development (+${nextTSpec.growthBonusPerSeason} OVR/yr) and lifts squad coaching boosts.`,
                            costCr: nextTSpec.upgradeCostCr,
                            confirmLabel: 'Confirm Upgrade',
                            onConfirm: () => {
                              const res = upgradeTrainingFacility(dynasty, devMode);
                              if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                              soundEngine.playSoldHammer();
                              onUpdateDynasty(res.state);
                              showMsg('ok', `Upgraded Training Facility to Tier ${nextTSpec.tier}`);
                            },
                          });
                        }}
                        className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                      >
                        {!nextTSpec ? 'MAX TIER' : `Upgrade (₹${nextTSpec.upgradeCostCr} Cr)`}
                      </button>
                    </>
                  );
                })()}
              </div>

              {/* 3. Medical */}
              <div className="rounded-2xl border border-[#38BDF8]/35 bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#38BDF8]">
                    <Activity className="h-4 w-4" /> Medical Facility
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#F5B041]">Tier {dynasty.medical.tier}/5</span>
                </div>
                <div className="text-xs text-[#A3A097] space-y-1 tabular-nums">
                  <div>Injury Duration Reduction: <strong className="text-[#F8F6F0]">{dynasty.medical.injuryReductionPct}%</strong></div>
                  <div>Fatigue Recovery / Match: <strong className="text-[#F8F6F0]">{dynasty.medical.fatigueRecoveryPct}%</strong></div>
                  <div>Seasonal Upkeep: <strong className="text-[#E85D3F]">₹{dynasty.medical.seasonalUpkeepCr.toFixed(1)} Cr</strong></div>
                </div>
                <button
                  type="button"
                  disabled={dynasty.medical.tier >= 5}
                  onClick={() => {
                    const nextCost = MEDICAL_TIERS[(dynasty.medical.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr;
                    setPendingPayment({
                      title: `Upgrade Medical to Tier ${dynasty.medical.tier + 1}`,
                      subtitle: 'Reduces injury duration and accelerates fatigue recovery between matches.',
                      costCr: nextCost,
                      confirmLabel: 'Confirm Upgrade',
                      onConfirm: () => {
                        const res = upgradeMedicalFacility(dynasty, devMode);
                        if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                        soundEngine.playSoldHammer();
                        onUpdateDynasty(res.state);
                        showMsg('ok', `Upgraded Medical Facility to Tier ${res.state.medical.tier}`);
                      },
                    });
                  }}
                  className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                >
                  {dynasty.medical.tier >= 5
                    ? 'MAX TIER'
                    : `Upgrade (₹${MEDICAL_TIERS[(dynasty.medical.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                </button>
              </div>

              {/* Scouting */}
              <div className="rounded-2xl border border-[#8B5CF6]/35 bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#8B5CF6]">
                    <Eye className="h-4 w-4" /> Scouting Network
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#F5B041]">Tier {dynasty.scouting.tier}/5</span>
                </div>
                <div className="text-xs text-[#A3A097] space-y-1 tabular-nums">
                  <div>Rating Accuracy Band: <strong className="text-[#F8F6F0]">±{dynasty.scouting.accuracyBandPct}%</strong></div>
                  <div>Seasonal Upkeep: <strong className="text-[#E85D3F]">₹{dynasty.scouting.seasonalUpkeepCr.toFixed(1)} Cr</strong></div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['DOMESTIC_GEMS', 'INTERNATIONAL', 'ROLE_SPECIFIC'] as ScoutingFocus[]).map((focus) => (
                    <button
                      key={focus}
                      type="button"
                      onClick={() => onUpdateDynasty(setScoutingFocus(dynasty, focus))}
                      className={`min-h-[34px] rounded-md px-2 py-1 text-[10px] font-bold ${
                        dynasty.scouting.focus === focus
                          ? 'bg-[#8B5CF6] text-white'
                          : 'border border-[#2B2B33] bg-[#0B0B0D] text-[#A3A097]'
                      }`}
                    >
                      {focus.replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={dynasty.scouting.tier >= 5}
                  onClick={() => {
                    const nextCost = SCOUTING_TIERS[(dynasty.scouting.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr;
                    setPendingPayment({
                      title: `Upgrade Scouting to Tier ${dynasty.scouting.tier + 1}`,
                      subtitle: 'Tightens prospect rating accuracy bands across domestic and overseas pools.',
                      costCr: nextCost,
                      confirmLabel: 'Confirm Upgrade',
                      onConfirm: () => {
                        const res = upgradeScoutingNetwork(dynasty, devMode);
                        if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                        soundEngine.playSoldHammer();
                        onUpdateDynasty(res.state);
                        showMsg('ok', `Upgraded Scouting to Tier ${res.state.scouting.tier}`);
                      },
                    });
                  }}
                  className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                >
                  {dynasty.scouting.tier >= 5
                    ? 'MAX TIER'
                    : `Upgrade (₹${SCOUTING_TIERS[(dynasty.scouting.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                </button>
              </div>
            </div>
          )}

          {/* ROOKIE SCHOOL & STYLING SALON */}
          {tab === 'ROOKIE_SALON' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Rookie School Academy (Lv 1-5: 50, 52, 54, 56, 58 potential & +1 slot/lv) */}
              <div className="rounded-2xl border border-[#22C55E]/35 bg-[#141418] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#22C55E]">
                      <GraduationCap className="h-4 w-4" /> Rookie School Academy
                    </h2>
                    <p className="font-mono-num text-[10.5px] text-[#A3A097] tabular-nums">
                      Lv {academyLevel}/5 · Max Pot {academySpec.maxPotential} · {rookiesUsed}/{academySpec.maxSlots} slots used
                    </p>
                  </div>
                  <button
                    type="button"
                    data-upgrade-academy="true"
                    disabled={academyLevel >= 5}
                    onClick={() => {
                      const nextLv = (academyLevel + 1) as 2 | 3 | 4 | 5;
                      const nextSpec = ROOKIE_ACADEMY_LEVELS[nextLv];
                      setPendingPayment({
                        title: `Upgrade Academy to Lv ${nextLv}`,
                        subtitle: `Raises rookie potential cap to ${nextSpec.maxPotential} and unlocks ${nextSpec.maxSlots} total slots.`,
                        costCr: nextSpec.upgradeCostCr,
                        confirmLabel: 'Confirm Upgrade',
                        onConfirm: () => {
                          const res = upgradeRookieAcademy(dynasty, devMode);
                          if (!res.ok) return showMsg('err', res.error ?? 'Upgrade failed');
                          soundEngine.playSoldHammer();
                          onUpdateDynasty(res.state);
                          showMsg('ok', `Rookie Academy upgraded to Lv ${nextLv} (Max Pot ${nextSpec.maxPotential})!`);
                        },
                      });
                    }}
                    className="min-h-[40px] rounded-lg border border-[#22C55E]/55 bg-[#22C55E]/15 px-3 py-1.5 font-mono-num text-[10.5px] font-extrabold text-[#22C55E] disabled:opacity-40"
                  >
                    {academyLevel >= 5
                      ? 'MAX LV 5'
                      : `Upgrade (₹${ROOKIE_ACADEMY_LEVELS[(academyLevel + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="col-span-2 space-y-1">
                    <input
                      type="text"
                      aria-label="Rookie Prospect Name"
                      data-rookie-name-input="true"
                      placeholder="Enter Prospect Name (required)..."
                      value={rookieName}
                      onChange={(e) => {
                        setRookieName(e.target.value);
                        if (rookieError) setRookieError(null);
                      }}
                      className={`w-full min-h-[44px] rounded-lg border bg-[#0B0B0D] px-3 py-2 text-[#F8F6F0] ${
                        rookieError ? 'border-[#E85D3F]' : 'border-[#2B2B33]'
                      }`}
                    />
                    {rookieError && (
                      <p
                        role="alert"
                        data-rookie-validation-error="true"
                        className="text-[11px] font-semibold text-[#E85D3F]"
                      >
                        {rookieError}
                      </p>
                    )}
                  </div>
                  <select
                    value={rookieRole}
                    onChange={(e) => setRookieRole(e.target.value as PlayerRole)}
                    className="min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-2 text-[#F8F6F0]"
                  >
                    <option value="BAT">Batter (BAT)</option>
                    <option value="BOWL">Bowler (BOWL)</option>
                    <option value="AR">All-Rounder (AR)</option>
                    <option value="WK">Wicketkeeper (WK)</option>
                  </select>
                  <label className="flex flex-col justify-center text-[10px] text-[#A3A097] tabular-nums">
                    Potential: {Math.min(rookiePot, academySpec.maxPotential)} / {academySpec.maxPotential}
                    <input
                      type="range"
                      min={35}
                      max={academySpec.maxPotential}
                      value={Math.min(rookiePot, academySpec.maxPotential)}
                      onChange={(e) => setRookiePot(Number(e.target.value))}
                      className="accent-[#22C55E]"
                    />
                  </label>
                  <label className="flex flex-col text-[10px] text-[#A3A097] tabular-nums">
                    Batting Base: {Math.min(rookieBat, academySpec.maxPotential)}
                    <input
                      type="range"
                      min={35}
                      max={academySpec.maxPotential}
                      value={Math.min(rookieBat, academySpec.maxPotential)}
                      onChange={(e) => setRookieBat(Number(e.target.value))}
                      className="accent-[#F5B041]"
                    />
                  </label>
                  <label className="flex flex-col text-[10px] text-[#A3A097] tabular-nums">
                    Bowling Base: {Math.min(rookieBowl, academySpec.maxPotential)}
                    <input
                      type="range"
                      min={35}
                      max={academySpec.maxPotential}
                      value={Math.min(rookieBowl, academySpec.maxPotential)}
                      onChange={(e) => setRookieBowl(Number(e.target.value))}
                      className="accent-[#38BDF8]"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-rookie-add-squad="true"
                    onClick={() => {
                      const check = validateRookieSchoolEntry({
                        name: rookieName,
                        academyLevel,
                        rookiesCreatedCount: rookiesUsed,
                        requestedPotential: rookiePot,
                      });
                      if (!check.ok) {
                        setRookieError(check.error ?? 'Invalid rookie entry.');
                        return;
                      }
                      setRookieError(null);
                      const prospect = createRookieSchoolPlayer({
                        name: rookieName,
                        role: rookieRole,
                        battingBase: rookieBat,
                        bowlingBase: rookieBowl,
                        potential: rookiePot,
                        academyLevel,
                        existingJerseyNumbers: squadPlayers.map((p) => p.jerseyNumber ?? 0),
                      });
                      const nextFranchises = franchises.map((f) =>
                        f.id === userFranchiseId
                          ? { ...f, squad: [...f.squad, { player: { ...prospect, currentTeamId: f.id }, boughtPriceCr: 0.3 }] }
                          : f,
                      );
                      const nextDynasty: CareerDynastyState = {
                        ...dynasty,
                        rookiesCreatedCount: rookiesUsed + 1,
                      };
                      soundEngine.playSoldHammer();
                      onUpdateDynasty(nextDynasty, nextFranchises);
                      setRookieName('');
                      showMsg('ok', `Signed Rookie ${prospect.name} (#${prospect.jerseyNumber}, OVR ${prospect.ovr}) to squad!`);
                    }}
                    className="flex-1 min-h-[48px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D]"
                  >
                    Route to My Squad
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const check = validateRookieSchoolEntry({
                        name: rookieName,
                        academyLevel,
                        rookiesCreatedCount: rookiesUsed,
                        requestedPotential: rookiePot,
                      });
                      if (!check.ok) {
                        setRookieError(check.error ?? 'Invalid rookie entry.');
                        return;
                      }
                      setRookieError(null);
                      const prospect = createRookieSchoolPlayer({
                        name: rookieName,
                        role: rookieRole,
                        battingBase: rookieBat,
                        bowlingBase: rookieBowl,
                        potential: rookiePot,
                        academyLevel,
                      });
                      soundEngine.playButtonTouch();
                      onAddRookieToAuctionPool(prospect);
                      onUpdateDynasty({ ...dynasty, rookiesCreatedCount: rookiesUsed + 1 });
                      setRookieName('');
                      showMsg('ok', `Routed ${prospect.name} into the Mega Auction pool!`);
                    }}
                    className="flex-1 min-h-[48px] neu-press rounded-xl border border-[#22C55E]/50 bg-[#22C55E]/15 py-2 text-xs font-extrabold text-[#22C55E]"
                  >
                    Send to Auction Pool
                  </button>
                </div>
              </div>

              {/* Styling Salon */}
              <div className="rounded-2xl border border-[#F5B041]/35 bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                    <Scissors className="h-4 w-4" /> Styling Salon
                  </h2>
                  <span className="font-mono-num text-[11px] font-bold text-[#F5B041]">₹{STYLING_SALON_COST_CR.toFixed(2)} Cr</span>
                </div>
                {!salonPlayer ? (
                  <p className="text-xs text-[#A3A097]">Add players to customize beards, hairstyles, specs &amp; nicknames.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_minmax(0,1fr)] gap-3 items-center">
                    <div className="h-[145px] flex items-end justify-center rounded-xl border border-[#2B2B33] bg-[#0B0B0D]">
                      <CricketAthleteRig
                        player={{
                          ...salonPlayer,
                          appearance: {
                            beardStyle: salonBeard,
                            hairStyle: salonHair,
                            specsStyle: salonSpecs,
                            capeStyle: salonCape,
                            accessoryGoldChain: salonGoldChain,
                          },
                        }}
                        teamCode={userFranchise?.shortCode}
                        customJerseyKit={dynasty.jerseyKit}
                        className="h-full w-auto"
                      />
                    </div>
                    <div className="space-y-2 text-xs">
                      <select
                        value={salonPlayerId}
                        onChange={(e) => setSalonPlayerId(e.target.value)}
                        className="w-full rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-[#F8F6F0]"
                      >
                        {userFranchise.squad.map((s) => (
                          <option key={s.player.id} value={s.player.id}>{s.player.name}</option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select value={salonBeard} onChange={(e) => setSalonBeard(e.target.value as BeardStyleId)} className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]">
                          <option value="clean">Clean</option>
                          <option value="stubble">Stubble</option>
                          <option value="full_beard">Full Beard</option>
                          <option value="goatee">Goatee</option>
                          <option value="imperial">Imperial</option>
                        </select>
                        <select value={salonHair} onChange={(e) => setSalonHair(e.target.value as HairStyleId)} className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]">
                          <option value="short_crop">Crop</option>
                          <option value="fade_pomp">Fade Pomp</option>
                          <option value="slick_back">Slick Back</option>
                          <option value="curly_volume">Curly Volume</option>
                          <option value="buzz">Buzz</option>
                          <option value="long_hair">Long Hair</option>
                          <option value="man_bun">Man-Bun</option>
                        </select>
                        <select value={salonSpecs} onChange={(e) => setSalonSpecs(e.target.value as SpecsStyleId)} className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]">
                          <option value="none">No Specs</option>
                          <option value="aviator_shades">Aviators</option>
                          <option value="sport_visor">Sport Visor</option>
                          <option value="classic_frames">Frames</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={salonCape ?? 'none'}
                          onChange={(e) =>
                            setSalonCape(
                              e.target.value as NonNullable<Player['appearance']>['capeStyle'],
                            )
                          }
                          className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]"
                        >
                          <option value="none">No Cape</option>
                          <option value="universe_boss_royal">Royal Boss Cape</option>
                          <option value="star_mantle">Star Mantle</option>
                          <option value="captain_sovereign">Captain Sovereign</option>
                          <option value="imperial_gold">Imperial Gold Cape</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setSalonGoldChain((v) => !v)}
                          className={`rounded border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                            salonGoldChain
                              ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                              : 'border-[#2B2B33] bg-[#0B0B0D] text-[#A3A097]'
                          }`}
                        >
                          {salonGoldChain ? 'Gold Chain: ON' : 'Gold Chain: OFF'}
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Custom Jersey Back Name (optional)"
                        value={salonNick}
                        onChange={(e) => setSalonNick(e.target.value)}
                        className="w-full rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-xs text-[#F8F6F0]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPendingPayment({
                            title: `Apply Salon Makeover for ${salonPlayer.name}`,
                            subtitle: 'Updates physique styling, beard, hair, eyewear, cape, and jersey back name across Auction and Match.',
                            costCr: STYLING_SALON_COST_CR,
                            confirmLabel: 'Confirm & Pay',
                            onConfirm: () => {
                              const res = applyStylingSalonCustomization(
                                salonPlayer,
                                {
                                  beardStyle: salonBeard,
                                  hairStyle: salonHair,
                                  specsStyle: salonSpecs,
                                  capeStyle: salonCape,
                                  accessoryGoldChain: salonGoldChain,
                                  nickname: salonNick,
                                },
                                dynasty.clubTreasuryCr,
                                devMode,
                              );
                              if (!res.ok) return showMsg('err', res.error ?? 'Insufficient funds');
                              const nextFranchises = franchises.map((f) =>
                                f.id === userFranchiseId
                                  ? { ...f, squad: f.squad.map((s) => (s.player.id === salonPlayer.id ? { ...s, player: res.player } : s)) }
                                  : f,
                              );
                              soundEngine.playSoldHammer();
                              onUpdateDynasty({ ...dynasty, clubTreasuryCr: res.treasuryCr }, nextFranchises);
                              showMsg('ok', `Updated ${salonPlayer.name}'s look!`);
                            },
                          });
                        }}
                        className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-lg py-2 font-extrabold text-[#0B0B0D]"
                      >
                        Apply Makeover (₹{STYLING_SALON_COST_CR.toFixed(2)} Cr)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* LIFECYCLE: RETIREMENT FORECASTS, 3-CYCLE RETENTION, MENTORSHIP & HALL OF FAME */}
          {tab === 'LIFECYCLE' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#F5B041]/40 bg-[#141418] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                      <Layers className="h-4 w-4" /> 3-Cycle Retention &amp; Mega Draft
                    </h2>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${cycleRetention.isMegaAuctionSeason ? 'border-[#E85D3F]/60 bg-[#E85D3F]/15 text-[#E85D3F]' : 'border-[#38BDF8]/45 bg-[#38BDF8]/10 text-[#BAE6FD]'}`}>
                      {cycleRetention.isMegaAuctionSeason ? 'MEGA DRAFT YR' : `${cycleRetention.seasonsUntilMegaAuction} YR TO MEGA`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A3A097]">
                    Cycle {cycleRetention.cycleNumber} · Year {cycleRetention.seasonInCycle}/3 · Max {cycleRetention.maxRetentionsPerCycle} retentions before mandatory release clause triggers.
                  </p>
                  <div className="space-y-1.5 pr-1">
                    {cycleRetention.entries.slice(0, 6).map((entry) => (
                      <div key={entry.playerId} className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#F8F6F0] truncate">{entry.playerName}</div>
                          <div className="text-[10px] text-[#A3A097]">
                            {entry.role} · OVR {entry.ovr} · Clause ₹{entry.releaseClauseCr.toFixed(1)}Cr
                          </div>
                        </div>
                        <span className={`shrink-0 font-mono-num text-[10px] font-bold ${entry.mandatoryReleaseDue ? 'text-[#E85D3F]' : 'text-[#F5B041]'}`}>
                          {entry.mandatoryReleaseDue ? 'RELEASE DUE' : `${entry.cycleRetentionCount}/${entry.maxCyclesAllowed}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E85D3F]/35 bg-[#141418] p-4 space-y-2">
                  <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#E85D3F]">
                    <Flame className="h-4 w-4" /> Aging &amp; Retirement (34–40)
                  </h2>
                  {retirementForecasts.length === 0 ? (
                    <p className="text-xs text-[#A3A097]">No players projected to decline or retire in the next 1–2 seasons.</p>
                  ) : (
                    <div className="space-y-1.5 pr-1">
                      {retirementForecasts.map((rf) => (
                        <div key={rf.playerId} className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 text-xs flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#F8F6F0] truncate">{rf.playerName}</div>
                            <div className="text-[10px] text-[#A3A097] font-mono-num tabular-nums">
                              Age {rf.currentAge}→{rf.predictedRetirementAge} · OVR {rf.ovr}→{rf.projectedOvrNextSeason}→{rf.projectedOvrTwoSeasons}
                            </div>
                          </div>
                          <span className={`shrink-0 font-mono-num text-[10px] font-bold ${rf.seasonsRemaining <= 1 || rf.declinePerSeason >= 3 ? 'text-[#E85D3F]' : 'text-[#F5B041]'}`}>
                            {rf.seasonsRemaining === 0
                              ? 'RETIRING'
                              : rf.declineRiskLabel === 'RETIREMENT_IMMINENT'
                                ? `${rf.seasonsRemaining} YR LEFT`
                                : `-${rf.declinePerSeason}/YR`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#8B5CF6]/35 bg-[#141418] p-4 space-y-2">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#8B5CF6]">
                  <Sparkles className="h-4 w-4" /> Veteran Mentorship
                </h2>
                <select value={mentorId} onChange={(e) => setMentorId(e.target.value)} className="w-full rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs">
                  <option value="">Select Veteran Mentor...</option>
                  {squadPlayers.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.role} · Age {p.age ?? 28})</option>
                  ))}
                </select>
                <select value={menteeId} onChange={(e) => setMenteeId(e.target.value)} className="w-full rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs">
                  <option value="">Select Rookie / Prospect...</option>
                  {squadPlayers.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.role} · OVR {p.currentFranchiseOVR ?? p.ovr ?? 70})</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const mentor = squadPlayers.find((p) => p.id === mentorId);
                    const rookie = squadPlayers.find((p) => p.id === menteeId);
                    if (!mentor || !rookie) return showMsg('err', 'Select both mentor and prospect.');
                    const res = createMentorshipPairing(dynasty, mentor, rookie);
                    if (!res.ok) return showMsg('err', res.error ?? 'Cannot pair');
                    const nextFranchises = franchises.map((f) =>
                      f.id === userFranchiseId
                        ? { ...f, squad: f.squad.map((s) => (s.player.id === rookie.id ? { ...s, player: res.updatedRookie } : s)) }
                        : f,
                    );
                    onUpdateDynasty(res.state, nextFranchises);
                    showMsg('ok', `${mentor.name} now mentors ${rookie.name}!`);
                  }}
                  className="w-full gold-metallic-btn neu-press rounded-lg py-1.5 text-xs font-extrabold text-[#0B0B0D]"
                >
                  Pair Mentor &amp; Boost Prospect
                </button>
                <div className="space-y-1">
                  {dynasty.mentorships.map((m) => (
                    <div key={m.id} className="rounded border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-[11px] text-[#A3A097]">
                      <strong className="text-[#F8F6F0]">{m.mentorName}</strong> → <strong className="text-[#22C55E]">{m.rookieName}</strong> (+{m.ovrBoost} OVR · {m.traitGranted})
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#F5B041]/35 bg-[#141418] p-4 space-y-2">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                  <Award className="h-4 w-4" /> Franchise Hall of Fame
                </h2>
                {dynasty.hallOfFame.length === 0 ? (
                  <p className="text-xs text-[#A3A097]">Retiring legends (ages 38–40) are auto-inducted here and archived into the 50-Year Legacy Vault.</p>
                ) : (
                  dynasty.hallOfFame.map((hof) => (
                    <div key={`${hof.playerId}_${hof.retiredSeason}`} className="rounded-lg border border-[#F5B041]/35 bg-[#0B0B0D] p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#F5B041]">#{hof.jerseyNumber} {hof.playerName}</span>
                        <span className="font-mono-num text-[10px] text-[#A3A097]">S{hof.retiredSeason}</span>
                      </div>
                      <div className="text-[11px] text-[#F8F6F0] tabular-nums">
                        {hof.runs} Runs · {hof.wickets} Wkts · {hof.mvpAwards} MVPs
                      </div>
                      <div className="text-[10px] text-[#A3A097]">{hof.keyFeat}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* STADIUM EXPANSIONS & MODULAR PITCHES */}
          {tab === 'STADIUM' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                    <Building2 className="h-4 w-4" /> {dynasty.stadium.name}
                  </h2>
                  <span className="font-mono-num text-xs font-bold text-[#F5B041]">Tier {dynasty.stadium.tier}/5</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] p-2.5">
                    <div className="text-[10px] text-[#A3A097]">Seat Capacity</div>
                    <div className="font-mono-num font-extrabold text-[#F8F6F0]">{dynasty.stadium.seatCapacity.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] p-2.5">
                    <div className="text-[10px] text-[#A3A097]">Hospitality Suites</div>
                    <div className="font-mono-num font-extrabold text-[#F8F6F0]">{dynasty.stadium.hospitalitySuites}</div>
                  </div>
                  <div className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] p-2.5">
                    <div className="text-[10px] text-[#A3A097]">Gate Receipt Ceiling</div>
                    <div className="font-mono-num font-extrabold text-[#22C55E]">₹{dynasty.stadium.gateReceiptCeilingCr} Cr</div>
                  </div>
                  <div className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] p-2.5">
                    <div className="text-[10px] text-[#A3A097]">Fan Loyalty</div>
                    <div className="font-mono-num font-extrabold text-[#38BDF8]">{dynasty.stadium.fanLoyaltyPct}%</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={dynasty.stadium.tier >= 5}
                  onClick={() => {
                    const nextTier = (dynasty.stadium.tier + 1) as 2 | 3 | 4 | 5;
                    const nextCost = STADIUM_TIERS[nextTier].upgradeCostCr;
                    setPendingPayment({
                      title: `Expand Stadium to Tier ${nextTier}`,
                      subtitle: `Increases seating to ${STADIUM_TIERS[nextTier].seatCapacity.toLocaleString()} and boosts gate receipt ceiling.`,
                      costCr: nextCost,
                      confirmLabel: 'Confirm Expansion',
                      onConfirm: () => {
                        const res = upgradeStadiumTier(dynasty, devMode);
                        if (!res.ok) return showMsg('err', res.error ?? 'Cannot expand');
                        soundEngine.playSoldHammer();
                        onUpdateDynasty(res.state);
                        showMsg('ok', `Expanded stadium to Tier ${res.state.stadium.tier}!`);
                      },
                    });
                  }}
                  className="w-full min-h-[44px] gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                >
                  {dynasty.stadium.tier >= 5
                    ? 'MAX STADIUM TIER'
                    : `Expand Stadium (₹${STADIUM_TIERS[(dynasty.stadium.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                </button>
              </div>

              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#38BDF8]">
                    <Layers className="h-4 w-4" /> Modular Pitch Customization
                  </h2>
                  <span className="font-mono-num text-[11px] font-bold text-[#22C55E]">
                    Fit {pitchPreview.fitScore}%
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(MODULAR_PITCH_SPECS) as ModularPitchVariant[]).map((vid) => {
                    const spec = MODULAR_PITCH_SPECS[vid];
                    const unlocked = dynasty.stadium.unlockedPitches.includes(vid);
                    const active = dynasty.stadium.activePitch === vid;
                    const actionCost = unlocked ? spec.installCostCr : spec.unlockCostCr;
                    return (
                      <button
                        key={vid}
                        type="button"
                        onClick={() => {
                          if (active) return;
                          if (actionCost > 0) {
                            setPendingPayment({
                              title: `${unlocked ? 'Rotate' : 'Unlock'} Pitch: ${spec.label}`,
                              subtitle: spec.summary,
                              costCr: actionCost,
                              confirmLabel: unlocked ? 'Rotate Pitch' : 'Unlock & Install',
                              onConfirm: () => {
                                const res = unlockOrInstallModularPitch(dynasty, vid, devMode);
                                if (!res.ok) return showMsg('err', res.error ?? 'Cannot install');
                                soundEngine.playButtonTouch();
                                onUpdateDynasty(res.state);
                                showMsg('ok', `${spec.label} active for home matches!`);
                              },
                            });
                            return;
                          }
                          const res = unlockOrInstallModularPitch(dynasty, vid, devMode);
                          if (!res.ok) return showMsg('err', res.error ?? 'Cannot install');
                          soundEngine.playButtonTouch();
                          onUpdateDynasty(res.state);
                          showMsg('ok', `${spec.label} active for home matches!`);
                        }}
                        className={`min-h-[64px] rounded-xl border p-2.5 text-left text-xs ${
                          active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[#F8F6F0]">{spec.label}</span>
                          <span className="font-mono-num text-[10px] text-[#F5B041] shrink-0">
                            {active ? 'ACTIVE' : unlocked ? `Rotate ₹${spec.installCostCr}Cr` : `₹${spec.unlockCostCr}Cr`}
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-[#A3A097]">{spec.summary}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0B0B0D] p-3 text-xs">
                  <div className="font-bold text-[#38BDF8]">Pre-Match Tactical Preview</div>
                  <p className="text-[#A3A097] mt-0.5">{pitchPreview.verdict}</p>
                  <div className="mt-1 font-mono-num text-[10.5px] text-[#F8F6F0] tabular-nums">
                    Squad Mix: {pitchPreview.batCount} BAT/WK · {pitchPreview.paceCount} Pace · {pitchPreview.spinCount} Spin
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {userFranchise && (
        <JerseyStudioModal
          open={jerseyModalOpen}
          onClose={() => setJerseyModalOpen(false)}
          franchise={userFranchise}
          dynasty={dynasty}
          devMode={devMode}
          retiredNumbers={dynasty.retiredNumbers ?? []}
          onUpdateKit={handleUpdateKit}
        />
      )}

      <PaymentConfirmModal
        open={Boolean(pendingPayment)}
        title={pendingPayment?.title ?? ''}
        description={pendingPayment?.subtitle ?? ''}
        currentTreasuryCr={dynasty.clubTreasuryCr}
        costCr={pendingPayment?.costCr ?? 0}
        devMode={devMode}
        confirmLabel={pendingPayment?.confirmLabel}
        onCancel={() => setPendingPayment(null)}
        onConfirm={() => {
          const fn = pendingPayment?.onConfirm;
          setPendingPayment(null);
          fn?.();
        }}
      />
    </main>
  );
};
