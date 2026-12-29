import {
  BallOutcomeEvent,
  MatchFixture,
  SimulationMatchPhase,
  SimulationMode,
} from './types';

export const DEFAULT_SIMULATION_MODE: SimulationMode = 'unreal';

export interface SimulationModeProfile {
  mode: SimulationMode;
  label: string;
  shortDesc: string;
  /** Probability bias multiplier for boundaries (Unreal = brisk arcade boost) */
  boundaryBoostMult: number;
  /** Probability bias multiplier for sixes */
  sixBoostMult: number;
  /** Probability bias multiplier for wickets */
  wicketBiasMult: number;
  /** Pitch chemistry / wear / dew coupling strength (0..1) */
  chemistryStrength: number;
  /** 2D Canvas subsurface skin bloom strength (0..1) */
  sssSkinStrength: number;
  /** Jersey cloth ripple amplitude multiplier (0..1) */
  clothRippleMult: number;
  /** Progressive pitch wear/crack overlay multiplier (0..1) */
  pitchWearOverlayMult: number;
  /** Outfield dew glaze multiplier (0..1) */
  dewGlazeMult: number;
  shadingTone: 'crisp_light' | 'sss_rich';
}

export const SIMULATION_MODE_PROFILES: Record<SimulationMode, SimulationModeProfile> = {
  unreal: {
    mode: 'unreal',
    label: 'Unreal',
    shortDesc: 'Brisk Arcade',
    boundaryBoostMult: 1.18,
    sixBoostMult: 1.24,
    wicketBiasMult: 0.9,
    chemistryStrength: 0.35,
    sssSkinStrength: 0.28,
    clothRippleMult: 0.35,
    pitchWearOverlayMult: 0.22,
    dewGlazeMult: 0.16,
    shadingTone: 'crisp_light',
  },
  real: {
    mode: 'real',
    label: 'Real',
    shortDesc: 'Full Physics',
    boundaryBoostMult: 1.0,
    sixBoostMult: 1.0,
    wicketBiasMult: 1.0,
    chemistryStrength: 1.0,
    sssSkinStrength: 1.0,
    clothRippleMult: 1.0,
    pitchWearOverlayMult: 1.0,
    dewGlazeMult: 1.0,
    shadingTone: 'sss_rich',
  },
};

export function normalizeSimulationMode(value: unknown): SimulationMode {
  return value === 'real' ? 'real' : 'unreal';
}

export function getSimulationModeProfile(
  mode?: SimulationMode | null,
): SimulationModeProfile {
  return SIMULATION_MODE_PROFILES[normalizeSimulationMode(mode)];
}

/**
 * Strict phase lock: simulation mode may only switch when IDLE (between fixtures)
 * or at POST_MATCH after the match result has settled.
 */
export function canToggleSimulationMode(phase: SimulationMatchPhase): boolean {
  return phase === 'IDLE' || phase === 'POST_MATCH';
}

/**
 * Appends immutable simulationModeAtEvent provenance metadata onto a ball event
 * or match summary without ever overwriting an already-committed stamp.
 */
export function stampEventSimulationMode<
  T extends { simulationModeAtEvent?: SimulationMode },
>(record: T, mode: SimulationMode): T {
  if (record.simulationModeAtEvent === 'real' || record.simulationModeAtEvent === 'unreal') {
    return record;
  }
  return {
    ...record,
    simulationModeAtEvent: normalizeSimulationMode(mode),
  };
}

export function stampBallLedgerProvenance(
  events: BallOutcomeEvent[],
  mode: SimulationMode,
): BallOutcomeEvent[] {
  let changed = false;
  const next = events.map((ev) => {
    if (ev.simulationModeAtEvent === 'real' || ev.simulationModeAtEvent === 'unreal') {
      return ev;
    }
    changed = true;
    return { ...ev, simulationModeAtEvent: normalizeSimulationMode(mode) };
  });
  return changed ? next : events;
}

export function stampMatchSummaryProvenance(
  fixture: MatchFixture,
  mode: SimulationMode,
): MatchFixture {
  if (
    fixture.simulationModeAtEvent === 'real' ||
    fixture.simulationModeAtEvent === 'unreal'
  ) {
    return fixture;
  }
  return {
    ...fixture,
    simulationModeAtEvent: normalizeSimulationMode(mode),
  };
}

export interface SimulationCheckpoint {
  activeMode: SimulationMode;
  phase: SimulationMatchPhase;
  inningsNumber: number;
  battingOrderIds: string[];
  ballLedgerCount: number;
  runs: number;
  wickets: number;
  pitchWear: number;
  fatigue: number;
  regenOvrMap: Record<string, number>;
  devModeUsed: boolean;
  devModified: boolean;
  capturedAtMs: number;
}

export interface SimulationTransitionResult {
  status:
    | 'COMMITTED'
    | 'QUEUED_FOR_BALL_COMPLETE'
    | 'LOCKED_PHASE'
    | 'NOOP'
    | 'ROLLED_BACK';
  activeMode: SimulationMode;
  checkpoint: SimulationCheckpoint;
  profile: SimulationModeProfile;
  fallbackReason?: string;
}

export interface BallCompleteFlushResult {
  hadQueuedRequest: boolean;
  queuedMode: SimulationMode | null;
  deferredUntilPostMatch: boolean;
}

/**
 * Atomic Save-State Checkpoint Engine for Real <-> Unreal hot-swaps.
 * Enforces strict post-match phase gating, mid-ball queuing until ballComplete,
 * zero mutation of canonical dev flags, and rollback on pipeline/shader errors.
 */
export class SimulationModeTransitionController {
  private queuedMidBallMode: SimulationMode | null = null;
  private lastCheckpoint: SimulationCheckpoint | null = null;
  private rollbackLogs: string[] = [];

  public getQueuedMode(): SimulationMode | null {
    return this.queuedMidBallMode;
  }

  public getLastCheckpoint(): SimulationCheckpoint | null {
    return this.lastCheckpoint ? { ...this.lastCheckpoint } : null;
  }

  public getRollbackLogs(): string[] {
    return [...this.rollbackLogs];
  }

  public requestTransition(params: {
    nextMode: SimulationMode;
    phase: SimulationMatchPhase;
    checkpoint: Omit<SimulationCheckpoint, 'capturedAtMs'>;
    persistMode: (mode: SimulationMode) => void;
    applyPipelineProfile?: (
      mode: SimulationMode,
      profile: SimulationModeProfile,
    ) => void;
    onRollback?: (checkpoint: SimulationCheckpoint, reason: string) => void;
  }): SimulationTransitionResult {
    const targetMode = normalizeSimulationMode(params.nextMode);
    const snapshot: SimulationCheckpoint = {
      ...params.checkpoint,
      battingOrderIds: [...params.checkpoint.battingOrderIds],
      regenOvrMap: { ...params.checkpoint.regenOvrMap },
      activeMode: normalizeSimulationMode(params.checkpoint.activeMode),
      devModeUsed: Boolean(params.checkpoint.devModeUsed),
      devModified: Boolean(params.checkpoint.devModified || params.checkpoint.devModeUsed),
      capturedAtMs: Date.now(),
    };
    this.lastCheckpoint = snapshot;

    // Mid-ball requests are strictly queued until ballComplete commits
    if (params.phase === 'MID_BALL') {
      this.queuedMidBallMode = targetMode;
      return {
        status: 'QUEUED_FOR_BALL_COMPLETE',
        activeMode: snapshot.activeMode,
        checkpoint: snapshot,
        profile: getSimulationModeProfile(snapshot.activeMode),
      };
    }

    // Strict phase lock: reject transitions outside POST_MATCH or IDLE
    if (!canToggleSimulationMode(params.phase)) {
      return {
        status: 'LOCKED_PHASE',
        activeMode: snapshot.activeMode,
        checkpoint: snapshot,
        profile: getSimulationModeProfile(snapshot.activeMode),
      };
    }

    if (snapshot.activeMode === targetMode) {
      return {
        status: 'NOOP',
        activeMode: snapshot.activeMode,
        checkpoint: snapshot,
        profile: getSimulationModeProfile(snapshot.activeMode),
      };
    }

    const targetProfile = getSimulationModeProfile(targetMode);
    try {
      // Pipeline hot-swap BEFORE committing final success
      params.applyPipelineProfile?.(targetMode, targetProfile);
      params.persistMode(targetMode);
      this.queuedMidBallMode = null;
      return {
        status: 'COMMITTED',
        activeMode: targetMode,
        checkpoint: snapshot,
        profile: targetProfile,
      };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Simulation pipeline hot-swap failed';
      this.rollbackLogs.push(
        `[SimulationModeRollback] Reverted to ${snapshot.activeMode}: ${reason}`,
      );
      try {
        params.persistMode(snapshot.activeMode);
      } catch {
        // Ignore secondary persistence error during rollback
      }
      params.onRollback?.(snapshot, reason);
      return {
        status: 'ROLLED_BACK',
        activeMode: snapshot.activeMode,
        checkpoint: snapshot,
        profile: getSimulationModeProfile(snapshot.activeMode),
        fallbackReason: reason,
      };
    }
  }

  /**
   * Called strictly when a live delivery finishes committing (`ballComplete`).
   * Clears any queued mid-ball switch request and defers mode change until POST_MATCH
   * so mid-over state can never be corrupted or double-counted.
   */
  public onBallComplete(): BallCompleteFlushResult {
    if (!this.queuedMidBallMode) {
      return {
        hadQueuedRequest: false,
        queuedMode: null,
        deferredUntilPostMatch: false,
      };
    }
    const pending = this.queuedMidBallMode;
    this.queuedMidBallMode = null;
    return {
      hadQueuedRequest: true,
      queuedMode: pending,
      deferredUntilPostMatch: true,
    };
  }
}
