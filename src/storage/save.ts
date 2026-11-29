import { mergeLevelRecord } from '../engine/rules.ts';
import type { ClearResult, LevelDef, SaveData } from '../engine/types.ts';

const SAVE_KEY = 'apple-dash-save-v1';

export function defaultSave(): SaveData {
  return {
    unlockedUpTo: 1,
    records: {},
    customLevels: [],
    customRecords: {},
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
      customLevels: Array.isArray(parsed.customLevels)
        ? parsed.customLevels
        : [],
      customRecords:
        parsed.customRecords && typeof parsed.customRecords === 'object'
          ? parsed.customRecords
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

export function recordCustomClearInSave(
  save: SaveData,
  customId: string,
  result: ClearResult
): {
  save: SaveData;
  isNewRecord: boolean;
  previousBestScore: number;
} {
  const existing = save.customRecords[customId];
  const merged = mergeLevelRecord(existing, result);
  const updated: SaveData = {
    ...save,
    customRecords: {
      ...save.customRecords,
      [customId]: merged.record,
    },
  };
  persistSave(updated);
  return {
    save: updated,
    isNewRecord: merged.isNewRecord,
    previousBestScore: merged.previousBestScore,
  };
}

export function upsertCustomLevel(save: SaveData, level: LevelDef): SaveData {
  const customId = level.customId || `custom-${Date.now()}`;
  const normalized: LevelDef = {
    ...level,
    isCustom: true,
    customId,
  };
  const idx = save.customLevels.findIndex((l) => l.customId === customId);
  const nextCustomLevels =
    idx >= 0
      ? save.customLevels.map((l, i) => (i === idx ? normalized : l))
      : [...save.customLevels, normalized];
  const updated: SaveData = {
    ...save,
    customLevels: nextCustomLevels,
  };
  persistSave(updated);
  return updated;
}

export function deleteCustomLevel(save: SaveData, customId: string): SaveData {
  const nextCustomLevels = save.customLevels.filter(
    (l) => l.customId !== customId
  );
  const nextCustomRecords = { ...save.customRecords };
  delete nextCustomRecords[customId];
  const updated: SaveData = {
    ...save,
    customLevels: nextCustomLevels,
    customRecords: nextCustomRecords,
  };
  persistSave(updated);
  return updated;
}
