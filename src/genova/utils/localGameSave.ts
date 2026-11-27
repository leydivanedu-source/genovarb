// Guarda a partida local (não multiplayer) no localStorage do navegador.
export const LOCAL_GAME_SAVE_KEY = 'genova:local-game-save:v1';

type SavedGame = { players: unknown[]; boardResult: { tiles: unknown[] } } & Record<string, unknown>;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function saveLocalGame(snapshot: object): boolean {
  try {
    storage()?.setItem(LOCAL_GAME_SAVE_KEY, JSON.stringify({ savedAt: Date.now(), snapshot }));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalGame<T = SavedGame>(): T | null {
  try {
    const raw = storage()?.getItem(LOCAL_GAME_SAVE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw)?.snapshot as SavedGame | undefined;
    if (!snap || !Array.isArray(snap.players) || snap.players.length === 0 || !Array.isArray(snap.boardResult?.tiles)) return null;
    return snap as T;
  } catch {
    return null;
  }
}

export function hasLocalGameSave(): boolean {
  return loadLocalGame() !== null;
}

export function clearLocalGameSave(): void {
  try {
    storage()?.removeItem(LOCAL_GAME_SAVE_KEY);
  } catch {
    /* ignore */
  }
}
