import React, { useMemo, useState } from 'react';
import {
  Activity,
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
  computePitchTacticalPreview,
  computeValuationMilestoneCr,
  createMentorshipPairing,
  createRookieSchoolPlayer,
  DYNASTY_MAX_SEASONS,
  executeOffBooksSwap,
  getRetirementForecasts,
  MEDICAL_TIERS,
  MODULAR_PITCH_SPECS,
  SCOUTING_TIERS,
  setScoutingFocus,
  STADIUM_TIERS,
  STYLING_SALON_COST_CR,
  unlockOrInstallModularPitch,
  upgradeCoachSlot,
  upgradeMedicalFacility,
  upgradeScoutingNetwork,
  upgradeStadiumTier,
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
import { TopHudBar } from './GameHudChrome';
import { JerseyStudioModal } from './JerseyStudioModal';

interface CareerDynastyHubScreenProps {
  dynasty: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  fixtures: MatchFixture[];
  devMode: boolean;
  onUpdateDynasty: (nextDynasty: CareerDynastyState, nextFranchises?: Franchise[]) => void;
  onAddRookieToAuctionPool: (player: Player) => void;
  onProceedToPreSeasonAuction: () => void;
  onProceedToLeagueCampaign: () => void;
  onRunBoardEvaluation: () => void;
  onAdvanceNextSeason: () => void;
  onOpenLegacyVault: () => void;
}

type DynastyTab =
  | 'OVERVIEW'
  | 'TREASURY'
  | 'FACILITIES'
  | 'ROOKIE_SALON'
  | 'LIFECYCLE'
  | 'STADIUM';

export const CareerDynastyHubScreen: React.FC<CareerDynastyHubScreenProps> = ({
  dynasty,
  franchises,
  userFranchiseId,
  fixtures,
  devMode,
  onUpdateDynasty,
  onAddRookieToAuctionPool,
  onProceedToPreSeasonAuction,
  onProceedToLeagueCampaign,
  onRunBoardEvaluation,
  onAdvanceNextSeason,
  onOpenLegacyVault,
}) => {
  const [tab, setTab] = useState<DynastyTab>('OVERVIEW');
  const [jerseyModalOpen, setJerseyModalOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Rookie School state
  const [rookieName, setRookieName] = useState('');
  const [rookieRole, setRookieRole] = useState<PlayerRole>('BAT');
  const [rookieBat, setRookieBat] = useState(74);
  const [rookieBowl, setRookieBowl] = useState(52);
  const [rookiePot, setRookiePot] = useState(86);

  // Styling Salon state
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];
  const [salonPlayerId, setSalonPlayerId] = useState(
    userFranchise?.squad[0]?.player.id ?? '',
  );
  const [salonBeard, setSalonBeard] = useState<BeardStyleId>('stubble');
  const [salonHair, setSalonHair] = useState<HairStyleId>('fade_pomp');
  const [salonSpecs, setSalonSpecs] = useState<SpecsStyleId>('none');
  const [salonNick, setSalonNick] = useState('');

  // Off-the-books swap state
  const rivalFranchises = franchises.filter((f) => f.id !== userFranchiseId && f.squad.length > 0);
  const [swapTeamId, setSwapTeamId] = useState(rivalFranchises[0]?.id ?? '');
  const selectedSwapTeam = rivalFranchises.find((f) => f.id === swapTeamId) ?? rivalFranchises[0];
  const [swapPlayerId, setSwapPlayerId] = useState(selectedSwapTeam?.squad[0]?.player.id ?? '');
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
    updatedPlayerNumber?: { playerId: string; jerseyNumber: number },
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
                ? { ...s, player: { ...s.player, jerseyNumber: updatedPlayerNumber.jerseyNumber } }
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
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0B0B0D] text-[#F8F6F0]"
    >
      <TopHudBar
        roomBadge={`CAREER DYNASTY · S${dynasty.seasonNumber}/${DYNASTY_MAX_SEASONS} · CHAIRPERSON`}
        franchiseShortCode={userFranchise?.shortCode ?? 'CLUB'}
        franchiseAccentHex={dynasty.jerseyKit.primaryHex}
        purseRemainingCr={devMode ? 999 : userFranchise?.purseRemainingCr}
        squadCount={userFranchise?.squad.length ?? 0}
        rightActions={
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
      <nav className="shrink-0 flex items-center gap-1.5 border-b border-[#2B2B33] bg-[#0B0B0D] px-3 py-1.5 overflow-x-auto neu-scroll">
        {([
          { id: 'OVERVIEW', label: 'Chairperson Hub', Icon: Crown, color: 'text-[#F5B041]' },
          { id: 'TREASURY', label: 'Treasury & Swaps', Icon: Landmark, color: 'text-[#22C55E]' },
          { id: 'FACILITIES', label: 'Medical & Staff', Icon: Activity, color: 'text-[#38BDF8]' },
          { id: 'ROOKIE_SALON', label: 'Rookie & Salon', Icon: GraduationCap, color: 'text-[#22C55E]' },
          { id: 'LIFECYCLE', label: 'Mentors & HoF', Icon: Wind, color: 'text-[#8B5CF6]' },
          { id: 'STADIUM', label: 'Stadium & Pitch', Icon: Building2, color: 'text-[#E85D3F]' },
        ] as const).map(({ id, label, Icon, color }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              setTab(id);
              setToast(null);
            }}
            className={`neu-press inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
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

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3 sm:p-4">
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
                          ? 'Dynasty Complete'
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

                {/* Off-the-Books Cash Swap */}
                <div className="rounded-xl border border-[#F5B041]/40 bg-[#1E1E24] p-3 space-y-2">
                  <div className="text-xs font-extrabold text-[#F5B041]">
                    Off-the-Books Cash Trade (Uses Club Treasury Only)
                  </div>
                  <p className="text-[10.5px] text-[#A3A097]">
                    Official Auction Purse stays untouched ({formatCr(userFranchise?.purseRemainingCr ?? 0)}). Cash deducts from Club Treasury.
                  </p>
                  {rivalFranchises.length === 0 ? (
                    <p className="text-xs text-[#A3A097]">Finish your first auction to unlock rival cash swaps.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={swapTeamId}
                        onChange={(e) => {
                          setSwapTeamId(e.target.value);
                          const team = rivalFranchises.find((f) => f.id === e.target.value);
                          setSwapPlayerId(team?.squad[0]?.player.id ?? '');
                        }}
                        className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs text-[#F8F6F0]"
                      >
                        {rivalFranchises.map((f) => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                      <select
                        value={swapPlayerId}
                        onChange={(e) => setSwapPlayerId(e.target.value)}
                        className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1.5 text-xs text-[#F8F6F0]"
                      >
                        {(selectedSwapTeam?.squad ?? []).map((s) => (
                          <option key={s.player.id} value={s.player.id}>
                            {s.player.name} ({s.player.role})
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#A3A097]">Cash (₹ Cr):</span>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={swapCashCr}
                          onChange={(e) => setSwapCashCr(Number(e.target.value))}
                          className="w-20 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2 py-1 font-mono-num text-[#F5B041]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = executeOffBooksSwap({
                            state: dynasty,
                            franchises,
                            userFranchiseId,
                            targetFranchiseId: selectedSwapTeam?.id ?? swapTeamId,
                            targetPlayerId: swapPlayerId,
                            treasuryCashPaidCr: swapCashCr,
                            devMode,
                          });
                          if (!res.ok) return showMsg('err', res.error ?? 'Trade failed');
                          soundEngine.playSoldHammer();
                          onUpdateDynasty(res.state, res.franchises);
                          showMsg('ok', 'Off-the-Books Cash Swap completed!');
                        }}
                        className="gold-metallic-btn neu-press rounded-lg px-3 py-1.5 text-xs font-extrabold text-[#0B0B0D]"
                      >
                        Execute Swap
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Cash Ledger */}
              <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-4 space-y-2">
                <h2 className="text-sm font-extrabold text-[#F8F6F0]">Club Treasury Ledger (INR ₹)</h2>
                <div className="max-h-[300px] overflow-y-auto neu-scroll space-y-1.5">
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

          {/* FACILITIES & STAFF */}
          {tab === 'FACILITIES' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Medical */}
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
                    const res = upgradeMedicalFacility(dynasty, devMode);
                    if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                    soundEngine.playSoldHammer();
                    onUpdateDynasty(res.state);
                    showMsg('ok', `Upgraded Medical Facility to Tier ${res.state.medical.tier}`);
                  }}
                  className="w-full gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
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
                      className={`rounded-md px-2 py-1 text-[10px] font-bold ${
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
                    const res = upgradeScoutingNetwork(dynasty, devMode);
                    if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                    soundEngine.playSoldHammer();
                    onUpdateDynasty(res.state);
                    showMsg('ok', `Upgraded Scouting to Tier ${res.state.scouting.tier}`);
                  }}
                  className="w-full gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
                >
                  {dynasty.scouting.tier >= 5
                    ? 'MAX TIER'
                    : `Upgrade (₹${SCOUTING_TIERS[(dynasty.scouting.tier + 1) as 2 | 3 | 4 | 5].upgradeCostCr} Cr)`}
                </button>
              </div>

              {/* Coaching Staff */}
              <div className="rounded-2xl border border-[#F5B041]/35 bg-[#141418] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#F5B041]">
                    <Users className="h-4 w-4" /> Elite Coaching Staff
                  </span>
                  <span className="font-mono-num text-[10px] text-[#E85D3F]">
                    Upkeep ₹{dynasty.coaching.seasonalUpkeepCr}Cr
                  </span>
                </div>
                <div className="text-[11px] text-[#A3A097] tabular-nums">
                  Boosts: +{coachBoosts.battingBoostPct}% BAT · +{coachBoosts.bowlingBoostPct}% BOWL · +{coachBoosts.fieldingBoostPct}% FLD · {coachBoosts.progressionMultiplier}x Dev
                </div>
                {([
                  ['headCoachTier', 'Head Coach'],
                  ['battingCoachTier', 'Batting Coach'],
                  ['bowlingCoachTier', 'Bowling Coach'],
                  ['fieldingCoachTier', 'Fielding Coach'],
                ] as const).map(([slot, label]) => {
                  const tier = dynasty.coaching[slot];
                  const nextCost = tier < 5 ? COACHING_TIER_COST_CR[(tier + 1) as 2 | 3 | 4 | 5] : 0;
                  return (
                    <div key={slot} className="flex items-center justify-between gap-2 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-xs">
                      <span className="font-semibold text-[#F8F6F0]">{label} · T{tier}</span>
                      <button
                        type="button"
                        disabled={tier >= 5}
                        onClick={() => {
                          const res = upgradeCoachSlot(dynasty, slot, devMode);
                          if (!res.ok) return showMsg('err', res.error ?? 'Cannot upgrade');
                          onUpdateDynasty(res.state);
                          showMsg('ok', `${label} upgraded to Tier ${res.state.coaching[slot]}`);
                        }}
                        className="rounded-md border border-[#F5B041]/50 bg-[#F5B041]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#F5B041] disabled:opacity-40"
                      >
                        {tier >= 5 ? 'MAX' : `+1 (₹${nextCost}Cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ROOKIE SCHOOL & STYLING SALON */}
          {tab === 'ROOKIE_SALON' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Rookie School */}
              <div className="rounded-2xl border border-[#22C55E]/35 bg-[#141418] p-4 space-y-3">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#22C55E]">
                  <GraduationCap className="h-4 w-4" /> Rookie School Academy
                </h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Prospect Name..."
                    value={rookieName}
                    onChange={(e) => setRookieName(e.target.value)}
                    className="col-span-2 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 text-[#F8F6F0]"
                  />
                  <select
                    value={rookieRole}
                    onChange={(e) => setRookieRole(e.target.value as PlayerRole)}
                    className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-2 text-[#F8F6F0]"
                  >
                    <option value="BAT">Batter (BAT)</option>
                    <option value="BOWL">Bowler (BOWL)</option>
                    <option value="AR">All-Rounder (AR)</option>
                    <option value="WK">Wicketkeeper (WK)</option>
                  </select>
                  <label className="flex flex-col text-[10px] text-[#A3A097]">
                    Potential: {rookiePot}
                    <input type="range" min={72} max={96} value={rookiePot} onChange={(e) => setRookiePot(Number(e.target.value))} className="accent-[#22C55E]" />
                  </label>
                  <label className="flex flex-col text-[10px] text-[#A3A097]">
                    Batting Base: {rookieBat}
                    <input type="range" min={45} max={86} value={rookieBat} onChange={(e) => setRookieBat(Number(e.target.value))} className="accent-[#F5B041]" />
                  </label>
                  <label className="flex flex-col text-[10px] text-[#A3A097]">
                    Bowling Base: {rookieBowl}
                    <input type="range" min={40} max={86} value={rookieBowl} onChange={(e) => setRookieBowl(Number(e.target.value))} className="accent-[#38BDF8]" />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const prospect = createRookieSchoolPlayer({
                        name: rookieName || 'Academy Star',
                        role: rookieRole,
                        battingBase: rookieBat,
                        bowlingBase: rookieBowl,
                        potential: rookiePot,
                        existingJerseyNumbers: squadPlayers.map((p) => p.jerseyNumber ?? 0),
                      });
                      const nextFranchises = franchises.map((f) =>
                        f.id === userFranchiseId
                          ? { ...f, squad: [...f.squad, { player: { ...prospect, currentTeamId: f.id }, boughtPriceCr: 0.3 }] }
                          : f,
                      );
                      soundEngine.playSoldHammer();
                      onUpdateDynasty(dynasty, nextFranchises);
                      setRookieName('');
                      showMsg('ok', `Signed Rookie ${prospect.name} (#${prospect.jerseyNumber}, OVR ${prospect.ovr}) to squad!`);
                    }}
                    className="flex-1 gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D]"
                  >
                    Route to My Squad
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const prospect = createRookieSchoolPlayer({
                        name: rookieName || 'Auction Gem',
                        role: rookieRole,
                        battingBase: rookieBat,
                        bowlingBase: rookieBowl,
                        potential: rookiePot,
                      });
                      soundEngine.playButtonTouch();
                      onAddRookieToAuctionPool(prospect);
                      setRookieName('');
                      showMsg('ok', `Routed ${prospect.name} into the Mega Auction pool!`);
                    }}
                    className="flex-1 neu-press rounded-xl border border-[#22C55E]/50 bg-[#22C55E]/15 py-2 text-xs font-extrabold text-[#22C55E]"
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
                          appearance: { beardStyle: salonBeard, hairStyle: salonHair, specsStyle: salonSpecs },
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
                        </select>
                        <select value={salonHair} onChange={(e) => setSalonHair(e.target.value as HairStyleId)} className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]">
                          <option value="short_crop">Crop</option>
                          <option value="fade_pomp">Fade Pomp</option>
                          <option value="slick_back">Slick Back</option>
                          <option value="buzz">Buzz</option>
                        </select>
                        <select value={salonSpecs} onChange={(e) => setSalonSpecs(e.target.value as SpecsStyleId)} className="rounded bg-[#0B0B0D] border border-[#2B2B33] px-1.5 py-1 text-[10px]">
                          <option value="none">No Specs</option>
                          <option value="aviator_shades">Aviators</option>
                          <option value="sport_visor">Sport Visor</option>
                          <option value="classic_frames">Frames</option>
                        </select>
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
                          const res = applyStylingSalonCustomization(
                            salonPlayer,
                            { beardStyle: salonBeard, hairStyle: salonHair, specsStyle: salonSpecs, nickname: salonNick },
                            dynasty.clubTreasuryCr,
                            devMode,
                          );
                          if (!res.ok) return showMsg('err', res.error ?? 'Insufficient funds');
                          const nextFranchises = franchises.map((f) =>
                            f.id === userFranchiseId
                              ? { ...f, squad: f.squad.map((s) => (s.player.id === salonPlayer.id ? { ...s, player: res.player } : s)) }
                              : f,
                          );
                          onUpdateDynasty({ ...dynasty, clubTreasuryCr: res.treasuryCr }, nextFranchises);
                          showMsg('ok', `Updated ${salonPlayer.name}'s look!`);
                        }}
                        className="w-full gold-metallic-btn neu-press rounded-lg py-1.5 font-extrabold text-[#0B0B0D]"
                      >
                        Apply Makeover
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* LIFECYCLE: RETIREMENT FORECASTS, MENTORSHIP & HALL OF FAME */}
          {tab === 'LIFECYCLE' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-[#E85D3F]/35 bg-[#141418] p-4 space-y-2">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#E85D3F]">
                  <Flame className="h-4 w-4" /> Retirement Forecasts (38–40)
                </h2>
                {retirementForecasts.length === 0 ? (
                  <p className="text-xs text-[#A3A097]">No players projected to retire in the next 1–2 seasons.</p>
                ) : (
                  retirementForecasts.map((rf) => (
                    <div key={rf.playerId} className="rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-bold text-[#F8F6F0]">{rf.playerName}</div>
                        <div className="text-[10px] text-[#A3A097]">Age {rf.currentAge} · Target {rf.predictedRetirementAge}</div>
                      </div>
                      <span className="font-mono-num text-[11px] font-bold text-[#E85D3F]">
                        {rf.seasonsRemaining === 0 ? 'THIS YR' : `${rf.seasonsRemaining} YR LEFT`}
                      </span>
                    </div>
                  ))
                )}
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
                    const res = upgradeStadiumTier(dynasty, devMode);
                    if (!res.ok) return showMsg('err', res.error ?? 'Cannot expand');
                    soundEngine.playSoldHammer();
                    onUpdateDynasty(res.state);
                    showMsg('ok', `Expanded stadium to Tier ${res.state.stadium.tier}!`);
                  }}
                  className="w-full gold-metallic-btn neu-press rounded-xl py-2 text-xs font-extrabold text-[#0B0B0D] disabled:opacity-40"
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
                    return (
                      <button
                        key={vid}
                        type="button"
                        onClick={() => {
                          const res = unlockOrInstallModularPitch(dynasty, vid, devMode);
                          if (!res.ok) return showMsg('err', res.error ?? 'Cannot install');
                          soundEngine.playButtonTouch();
                          onUpdateDynasty(res.state);
                          showMsg('ok', `${spec.label} active for home matches!`);
                        }}
                        className={`rounded-xl border p-2.5 text-left text-xs ${
                          active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#F8F6F0]">{spec.label}</span>
                          <span className="font-mono-num text-[10px] text-[#F5B041]">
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
          onUpdateKit={handleUpdateKit}
        />
      )}
    </main>
  );
};
