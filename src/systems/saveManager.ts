import type { GameState } from './types';

const SAVE_KEY = 'sprout_and_soil_save_v1';

export function saveGame(state: GameState): void {
  try {
    const payload = JSON.stringify(state);
    localStorage.setItem(SAVE_KEY, payload);
  } catch {
    // Storage quota or private browsing fallback
  }
}

export function loadGame(): Partial<GameState> | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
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
    const parsed = JSON.parse(jsonText) as Partial<GameState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.beds)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
