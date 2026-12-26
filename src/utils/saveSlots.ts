import { registerCustomFranchiseKit } from '../engine/athleteRig';
import {
  AUCTION_SET_META,
  LiveMatchSnapshot,
  OFFICIAL_IPL_FRANCHISES,
  SaveSlotRecord,
  SessionState,
  resolveModeSpec,
} from '../engine/types';

export const MAX_SAVE_SLOTS = 6;
export const SAVE_SLOTS_STORAGE_KEY = 'auction_xi_save_slots_v1';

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
    playerRatings: session.playerRatings,
    customGround: userFranchise?.customGround ?? session.config?.customGround ?? null,
    customFranchise: session.config?.customFranchise ?? null,
    customPlayers: session.config?.activeRules?.customPlayers ?? [],
    isCareerDynasty: Boolean(session.isCareerDynasty),
    clubTreasuryCr: session.careerDynasty?.clubTreasuryCr,
    devModeUsed: Boolean(session.devModeUsed),
    session: clonedSession,
  };

  const next = [...existing];
  next[slotNumber - 1] = record;
  writeSaveSlots(next, storage);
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

const slotListeners = new Set<(slots: SaveSlotsArray) => void>();

export function subscribeSaveSlots(
  listener: (slots: SaveSlotsArray) => void,
): () => void {
  slotListeners.add(listener);
  return () => {
    slotListeners.delete(listener);
  };
}
