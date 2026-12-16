## GENOVA game
- The root route renders only the server-renderable retirement notice and repository link; do not import src/genova/ from active routes, so the retired game, media and online connections never initialize. Legacy game source remains in src/genova/ for preservation.
- Imported files that fail this repo's stricter tsconfig carry `// @ts-nocheck`; remove it file by file when hardening types.
- The game has no backend: matches and preferences stay in the browser by design of the original.
- Keep the opening soundtrack element mounted across credits and the start menu, with shared sound muting; this preserves uninterrupted playback and stops music on game entry.
- Local (non-multiplayer) matches autosave to localStorage (src/genova/utils/localGameSave.ts) only at stable moments, since pending animations/choices rely on in-memory resolvers; online matches never save.
- The legacy online-room hook is an inert retirement adapter: it must never generate room capabilities, open connections, register remote handlers or transmit/apply snapshots, preventing the retired multiplayer attack paths from returning.
- Online spectators keep the board and camera controls mounted with a compact HUD status; render turn-decision modals only for the controlling device so remote choices never obscure the spectator board.
