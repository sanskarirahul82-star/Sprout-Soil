import type { GameState } from './types';

const SAVE_KEY = 'sprout_and_soil_save_v1';

function isValidSavePayload(parsed: unknown): parsed is Partial<GameState> {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return false;
  }
  const candidate = parsed as Partial<GameState>;
  return (
    Array.isArray(candidate.beds) ||
    typeof candidate.started === 'boolean' ||
    typeof candidate.year === 'number' ||
    typeof candidate.version === 'number'
  );
}

function readRawSave(): string | null {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    // Storage unavailable or blocked in private/restricted webview
    return null;
  }
}

/**
 * Returns true when a valid, parseable Sprout & Soil save exists in storage.
 * Used to decide whether to show "Continue" vs starting a fresh game.
 */
export function hasSaveData(): boolean {
  const raw = readRawSave();
  if (!raw) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidSavePayload(parsed);
  } catch {
    return false;
  }
}

/**
 * Loads and validates saved game data for "Continue".
 * Returns null if no valid save exists.
 */
export function loadSaveData(): Partial<GameState> | null {
  const raw = readRawSave();
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSavePayload(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Clears saved game data from storage for "Start New Game".
 */
export function resetSaveData(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function saveGame(state: GameState): void {
  try {
    const payload = JSON.stringify(state);
    localStorage.setItem(SAVE_KEY, payload);
  } catch {
    // Storage quota or private browsing fallback
  }
}

export function loadGame(): Partial<GameState> | null {
  return loadSaveData();
}

export function clearSave(): void {
  resetSaveData();
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

export function downloadSaveFile(state: GameState): void {
  const blob = new Blob([exportSaveJson(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sprout-and-soil-year${state.year}-day${state.totalDays}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedSave(jsonText: string): Partial<GameState> | null {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!isValidSavePayload(parsed) || !Array.isArray(parsed.beds)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
