import { mergeLevelRecord } from '../engine/rules.ts';
import type { ClearResult, SaveData } from '../engine/types.ts';

const SAVE_KEY = 'apple-dash-save-v1';

export function defaultSave(): SaveData {
  return {
    unlockedUpTo: 1,
    records: {},
    theme: 'light',
    muted: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedUpTo:
        typeof parsed.unlockedUpTo === 'number' && parsed.unlockedUpTo >= 1
          ? parsed.unlockedUpTo
          : 1,
      records:
        parsed.records && typeof parsed.records === 'object'
          ? parsed.records
          : {},
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function recordClearInSave(
  save: SaveData,
  levelId: number,
  result: ClearResult,
  maxImplementedLevelId: number
): {
  save: SaveData;
  isNewRecord: boolean;
  previousBestScore: number;
  newlyUnlocked: boolean;
} {
  const existing = save.records[levelId];
  const merged = mergeLevelRecord(existing, result);
  const nextUnlocked = Math.max(
    save.unlockedUpTo,
    Math.min(maxImplementedLevelId, levelId + 1)
  );
  const newlyUnlocked = nextUnlocked > save.unlockedUpTo;

  const updated: SaveData = {
    ...save,
    unlockedUpTo: nextUnlocked,
    records: {
      ...save.records,
      [levelId]: merged.record,
    },
  };
  persistSave(updated);

  return {
    save: updated,
    isNewRecord: merged.isNewRecord,
    previousBestScore: merged.previousBestScore,
    newlyUnlocked,
  };
}
