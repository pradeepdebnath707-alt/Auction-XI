import { registerCustomFranchiseKit } from '../engine/athleteRig';
import {
  AUCTION_SET_META,
  AuctionMode,
  DEFAULT_FREESTYLE_RULES,
  FreestyleRules,
  LiveMatchSnapshot,
  OFFICIAL_IPL_FRANCHISES,
  SaveSlotRecord,
  SessionState,
  SimulationMode,
  gameModeIdToAuctionMode,
  normalizeFreestyleRules,
  resolveModeSpec,
} from '../engine/types';
import {
  DEFAULT_SIMULATION_MODE,
  normalizeSimulationMode,
} from '../engine/simulationModeEngine';

export const MAX_SAVE_SLOTS = 6;
export const SAVE_SLOTS_STORAGE_KEY = 'auction_xi_save_slots_v1';
export const AUCTION_MODE_PREFS_KEY = 'auction_xi_mode_prefs_v1';
export const ACTIVE_SAVE_SLOT_KEY = 'auction_xi_active_save_slot_v1';
export const SIMULATION_MODE_STORAGE_KEY = 'auction_xi_simulation_mode_v1';
export const SIMULATION_SLOT_MODES_KEY = 'auction_xi_slot_sim_modes_v1';

export type SaveSlotsArray = Array<SaveSlotRecord | null>;

type StorageReader = Pick<Storage, 'getItem'>;
type StorageWriter = Pick<Storage, 'getItem' | 'setItem'>;

function createEmptySlots(): SaveSlotsArray {
  return [null, null, null, null, null, null];
}

export function inferSavePhaseLabel(session: SessionState): string {
  switch (session.route) {
    case 'AUCTION': {
      const setMeta = session.auction?.activeSet
        ? AUCTION_SET_META[session.auction.activeSet]
        : null;
      return setMeta ? `Auction · ${setMeta.title.split(':')[0]}` : 'Auction';
    }
    case 'CAPTAIN_SELECT':
      return 'Captain Select';
    case 'LINEUP':
      return 'Lineup Prep';
    case 'TOSS':
      return 'Match Toss';
    case 'MATCH_SIM': {
      const active = session.fixtures.find(
        (f) => f.id === session.activeFixtureId,
      );
      return active ? `Live · ${active.label}` : 'Live Match';
    }
    case 'TOURNAMENT_HUB': {
      const nextUnplayed = session.fixtures.find((f) => !f.completed);
      if (!nextUnplayed) return 'Tournament Complete';
      if (nextUnplayed.stage !== 'LEAGUE') {
        return `Playoffs · ${nextUnplayed.label}`;
      }
      return 'League Stage';
    }
    case 'CHAMPION':
      return 'Season Podium';
    case 'CAREER_HUB':
      return `Dynasty Hub · S${session.careerDynasty?.seasonNumber ?? session.career.currentYear}`;
    case 'OFFSEASON':
      if (session.career.phase === 'MEGA_RETENTION') return 'Mega Retention';
      if (session.career.phase === 'CAREER_COMPLETE') return 'Career Complete';
      return 'Off-Season';
    case 'HOME':
    default:
      return 'Lobby Setup';
  }
}

export function loadSaveSlots(
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SaveSlotsArray {
  const empty = createEmptySlots();
  if (!storage) return empty;
  try {
    const raw = storage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return empty;
    return empty.map((_, idx) => {
      const item = parsed[idx];
      if (!item || typeof item !== 'object') return null;
      const rec = item as SaveSlotRecord;
      if (
        !rec.session ||
        typeof rec.franchiseName !== 'string' ||
        typeof rec.savedAtIso !== 'string'
      ) {
        return null;
      }
      if (rec.customFranchise) {
        registerCustomFranchiseKit(rec.customFranchise);
      } else if (rec.session?.config?.customFranchise) {
        registerCustomFranchiseKit(rec.session.config.customFranchise);
      }
      return {
        ...rec,
        slotNumber: (idx + 1) as SaveSlotRecord['slotNumber'],
      };
    });
  } catch {
    return empty;
  }
}

function writeSaveSlots(
  slots: SaveSlotsArray,
  storage: StorageWriter | null,
): void {
  if (storage) {
    try {
      storage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(slots));
    } catch {
      // Ignore quota exceeded errors
    }
  }
  slotListeners.forEach((fn) => fn(slots));
}

export function saveSessionToSlot(
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
  session: SessionState,
  liveMatchSnapshot: LiveMatchSnapshot | null = null,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): { slots: SaveSlotsArray; savedRecord: SaveSlotRecord } {
  const existing = loadSaveSlots(storage);
  const userFranchise =
    session.franchises.find((f) => f.id === session.userFranchiseId) ??
    session.franchises[0];
  const official = OFFICIAL_IPL_FRANCHISES.find(
    (f) =>
      f.name.toLowerCase() ===
      (
        userFranchise?.name ??
        session.config?.hostFranchiseName ??
        'Mumbai Indians'
      ).toLowerCase(),
  );

  const franchiseName =
    userFranchise?.name ??
    session.config?.hostFranchiseName ??
    'Mumbai Indians';
  const franchiseShortCode =
    userFranchise?.shortCode ?? official?.shortCode ?? 'XI';
  const franchiseAccentHex =
    userFranchise?.accentHex ?? official?.primaryHex ?? '#00E5FF';
  const gameModeLabel = session.config
    ? resolveModeSpec(session.config).label
    : 'Blitz Mode';

  const clonedSession: SessionState = JSON.parse(
    JSON.stringify({
      ...session,
      restoredMatchSnapshot: liveMatchSnapshot ?? session.restoredMatchSnapshot ?? null,
    }),
  ) as SessionState;

  const record: SaveSlotRecord = {
    slotNumber,
    franchiseName,
    franchiseShortCode,
    franchiseAccentHex,
    gameModeLabel,
    currentYear: session.career.currentYear,
    maxYears: session.career.maxYears,
    phaseLabel: inferSavePhaseLabel(session),
    savedAtIso: new Date().toISOString(),
    activeRules: session.config?.activeRules,
    selectedAuctionMode: session.config?.mode
      ? gameModeIdToAuctionMode(session.config.mode)
      : 'blitz',
    freestyleConfig: session.config?.customRules
      ? normalizeFreestyleRules(session.config.customRules)
      : existing[slotNumber - 1]?.freestyleConfig,
    playerRatings: session.playerRatings,
    customGround: userFranchise?.customGround ?? session.config?.customGround ?? null,
    customFranchise: session.config?.customFranchise ?? null,
    customPlayers: session.config?.activeRules?.customPlayers ?? [],
    isCareerDynasty: Boolean(session.isCareerDynasty),
    clubTreasuryCr: session.careerDynasty?.clubTreasuryCr,
    devModeUsed: Boolean(session.devModeUsed),
    devModified: Boolean(session.devModified || session.devModeUsed),
    simulationMode: normalizeSimulationMode(
      session.simulationMode ?? DEFAULT_SIMULATION_MODE,
    ),
    session: clonedSession,
  };

  const next = [...existing];
  next[slotNumber - 1] = record;
  writeSaveSlots(next, storage);
  setActiveSaveSlotNumber(slotNumber, storage);
  return { slots: next, savedRecord: record };
}

export function deleteSaveSlotByNumber(
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SaveSlotsArray {
  const existing = loadSaveSlots(storage);
  const next = [...existing];
  next[slotNumber - 1] = null;
  writeSaveSlots(next, storage);
  return next;
}

export const AUTO_SAVE_SLOT_NUMBER = 1 as const;
export const AUTO_SAVE_META_KEY = 'save_slot_1';

export function autoSaveToSlot1(
  session: SessionState,
  liveMatchSnapshot: LiveMatchSnapshot | null = null,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): { slots: SaveSlotsArray; savedRecord: SaveSlotRecord } {
  const result = saveSessionToSlot(
    AUTO_SAVE_SLOT_NUMBER,
    session,
    liveMatchSnapshot,
    storage,
  );
  if (storage) {
    try {
      storage.setItem(
        AUTO_SAVE_META_KEY,
        JSON.stringify({
          slotNumber: AUTO_SAVE_SLOT_NUMBER,
          franchiseName: result.savedRecord.franchiseName,
          franchiseShortCode: result.savedRecord.franchiseShortCode,
          currentYear: result.savedRecord.currentYear,
          phaseLabel: result.savedRecord.phaseLabel,
          activeRules: session.config?.activeRules ?? null,
          selectedAuctionMode: result.savedRecord.selectedAuctionMode ?? 'blitz',
          freestyleConfig: result.savedRecord.freestyleConfig ?? null,
          playerRatings: session.playerRatings ?? null,
          customGround: result.savedRecord.customGround ?? null,
          customFranchise: result.savedRecord.customFranchise ?? null,
          customPlayers: result.savedRecord.customPlayers ?? [],
          savedAtIso: result.savedRecord.savedAtIso,
        }),
      );
    } catch {
      // Ignore quota exceeded errors
    }
  }
  return result;
}

export function loadSavedSlot1ActiveRules(
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SessionState['config'] extends { activeRules?: infer R } ? R | null : null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTO_SAVE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.activeRules) {
        return parsed.activeRules;
      }
    }
    const slots = loadSaveSlots(storage);
    return (slots[0]?.activeRules ?? slots[0]?.session?.config?.activeRules ?? null) as any;
  } catch {
    return null;
  }
}

export function loadSavedSlot1PlayerRatings(
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): Record<string, number> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTO_SAVE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.playerRatings && typeof parsed.playerRatings === 'object') {
        return parsed.playerRatings as Record<string, number>;
      }
    }
    const slots = loadSaveSlots(storage);
    return slots[0]?.playerRatings ?? slots[0]?.session?.playerRatings ?? null;
  } catch {
    return null;
  }
}

export function getActiveSaveSlotNumber(
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): 1 | 2 | 3 | 4 | 5 | 6 {
  if (!storage) return AUTO_SAVE_SLOT_NUMBER;
  try {
    const raw = Number(storage.getItem(ACTIVE_SAVE_SLOT_KEY));
    if (Number.isInteger(raw) && raw >= 1 && raw <= MAX_SAVE_SLOTS) {
      return raw as 1 | 2 | 3 | 4 | 5 | 6;
    }
  } catch {
    // ignore storage read error
  }
  return AUTO_SAVE_SLOT_NUMBER;
}

export function setActiveSaveSlotNumber(
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_SAVE_SLOT_KEY, String(slotNumber));
  } catch {
    // ignore storage write error
  }
}

export interface StoredAuctionModePrefs {
  selectedAuctionMode: AuctionMode;
  freestyleConfig: FreestyleRules;
}

function isValidAuctionMode(value: unknown): value is AuctionMode {
  return (
    value === 'blitz' ||
    value === 'standard' ||
    value === 'super_realistic' ||
    value === 'freestyle'
  );
}

/**
 * Persists selectedAuctionMode & freestyleConfig to the active save slot (if populated)
 * across all 6 save slots AND mirrors to the local preference key.
 */
export function saveAuctionModePrefs(
  selectedAuctionMode: AuctionMode,
  freestyleConfig: FreestyleRules,
  slotNumber?: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): { slotNumber: 1 | 2 | 3 | 4 | 5 | 6; savedPrefs: StoredAuctionModePrefs } {
  const normalizedRules = normalizeFreestyleRules(freestyleConfig);
  const targetSlot = slotNumber ?? getActiveSaveSlotNumber(storage);
  const savedPrefs: StoredAuctionModePrefs = {
    selectedAuctionMode,
    freestyleConfig: normalizedRules,
  };

  if (storage) {
    try {
      storage.setItem(AUCTION_MODE_PREFS_KEY, JSON.stringify(savedPrefs));
    } catch {
      // Ignore quota exceeded errors
    }
    try {
      const slots = loadSaveSlots(storage);
      const existing = slots[targetSlot - 1];
      if (existing) {
        const nextSlots = [...slots];
        nextSlots[targetSlot - 1] = {
          ...existing,
          selectedAuctionMode,
          freestyleConfig: normalizedRules,
        };
        writeSaveSlots(nextSlots, storage);
      }
      if (targetSlot === AUTO_SAVE_SLOT_NUMBER) {
        const metaRaw = storage.getItem(AUTO_SAVE_META_KEY);
        if (metaRaw) {
          const parsed = JSON.parse(metaRaw);
          if (parsed && typeof parsed === 'object') {
            storage.setItem(
              AUTO_SAVE_META_KEY,
              JSON.stringify({
                ...parsed,
                selectedAuctionMode,
                freestyleConfig: normalizedRules,
              }),
            );
          }
        }
      }
    } catch {
      // Ignore metadata sync errors
    }
  }

  return { slotNumber: targetSlot, savedPrefs };
}

/**
 * Hydrates freestyleConfig & optional selectedAuctionMode from the active save slot
 * (all 6 slots supported), falling back to local preferences and defaults.
 */
export function loadAuctionModePrefs(
  slotNumber?: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): StoredAuctionModePrefs {
  const fallback: StoredAuctionModePrefs = {
    selectedAuctionMode: 'blitz',
    freestyleConfig: { ...DEFAULT_FREESTYLE_RULES },
  };
  if (!storage) return fallback;

  try {
    const targetSlot = slotNumber ?? getActiveSaveSlotNumber(storage);
    const slots = loadSaveSlots(storage);
    const slotRec = slots[targetSlot - 1];

    let localPrefs: Partial<StoredAuctionModePrefs> | null = null;
    const rawLocal = storage.getItem(AUCTION_MODE_PREFS_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (parsed && typeof parsed === 'object') {
        localPrefs = parsed as Partial<StoredAuctionModePrefs>;
      }
    }

    const modeCandidate = slotRec?.selectedAuctionMode ?? localPrefs?.selectedAuctionMode;
    const rulesCandidate =
      slotRec?.freestyleConfig ??
      slotRec?.session?.config?.customRules ??
      localPrefs?.freestyleConfig;

    return {
      selectedAuctionMode: isValidAuctionMode(modeCandidate) ? modeCandidate : 'blitz',
      freestyleConfig: normalizeFreestyleRules(rulesCandidate ?? DEFAULT_FREESTYLE_RULES),
    };
  } catch {
    return fallback;
  }
}

/**
 * Loads the isolated global simulation mode preference.
 * Strictly defaults to 'unreal' for new and existing saves.
 */
export function loadGlobalSimulationMode(
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SimulationMode {
  if (!storage) return DEFAULT_SIMULATION_MODE;
  try {
    const raw = storage.getItem(SIMULATION_MODE_STORAGE_KEY);
    if (!raw) return DEFAULT_SIMULATION_MODE;
    return normalizeSimulationMode(raw);
  } catch {
    return DEFAULT_SIMULATION_MODE;
  }
}

/**
 * Loads simulation mode for a specific save slot (1..6) from the isolated mode index,
 * falling back to global preference and finally 'unreal'.
 */
export function getSaveSlotSimulationMode(
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageReader | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SimulationMode {
  if (!storage) return DEFAULT_SIMULATION_MODE;
  try {
    const rawMap = storage.getItem(SIMULATION_SLOT_MODES_KEY);
    if (rawMap) {
      const parsed = JSON.parse(rawMap) as Record<string, string>;
      const entry = parsed?.[String(slotNumber)];
      if (entry === 'real' || entry === 'unreal') {
        return entry;
      }
    }
  } catch {
    // fallback below
  }
  return loadGlobalSimulationMode(storage);
}

/**
 * STRICT ISOLATION WRITER:
 * Updates ONLY the simulationMode keys (SIMULATION_MODE_STORAGE_KEY and SIMULATION_SLOT_MODES_KEY).
 * Performs ZERO writes to SAVE_SLOTS_STORAGE_KEY, matchHistory, oversLog, seasonStats,
 * legacyVault, clubTreasuryCr, purseRemainingCr, rosters, or devModeUsed/devModified flags.
 */
export function updateSaveSlotSimulationMode(
  nextMode: SimulationMode,
  slotNumber?: 1 | 2 | 3 | 4 | 5 | 6,
  storage: StorageWriter | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): SimulationMode {
  const normalized = normalizeSimulationMode(nextMode);
  if (!storage) return normalized;
  const targetSlot = slotNumber ?? getActiveSaveSlotNumber(storage);
  try {
    storage.setItem(SIMULATION_MODE_STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors
  }
  try {
    const rawMap = storage.getItem(SIMULATION_SLOT_MODES_KEY);
    const parsed =
      rawMap && typeof rawMap === 'string'
        ? (JSON.parse(rawMap) as Record<string, SimulationMode>)
        : {};
    const nextMap: Record<string, SimulationMode> = {
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      [String(targetSlot)]: normalized,
    };
    storage.setItem(SIMULATION_SLOT_MODES_KEY, JSON.stringify(nextMap));
  } catch {
    // ignore storage errors
  }
  return normalized;
}

const slotListeners = new Set<(slots: SaveSlotsArray) => void>();

export function subscribeSaveSlots(
  listener: (slots: SaveSlotsArray) => void,
): () => void {
  slotListeners.add(listener);
  return () => {
    slotListeners.delete(listener);
  };
}
