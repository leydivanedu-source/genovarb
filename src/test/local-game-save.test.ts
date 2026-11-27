import { describe, it, expect, beforeEach } from 'vitest';
import { saveLocalGame, loadLocalGame, hasLocalGameSave, clearLocalGameSave } from '../genova/utils/localGameSave';

const snap = { players: [{ id: 1 }], boardResult: { tiles: [{}] }, currentTurn: 4 };

describe('local game save', () => {
  beforeEach(() => localStorage.clear());
  it('saves and restores a match', () => {
    saveLocalGame(snap);
    expect(loadLocalGame()).toMatchObject({ currentTurn: 4 });
    expect(hasLocalGameSave()).toBe(true);
  });
  it('clears the save', () => {
    saveLocalGame(snap);
    clearLocalGameSave();
    expect(hasLocalGameSave()).toBe(false);
  });
  it('ignores a save without players', () => {
    saveLocalGame({ ...snap, players: [] });
    expect(loadLocalGame()).toBeNull();
  });
});
