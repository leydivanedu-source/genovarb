## GENOVA game
- Game code lives in src/genova/ (imported from the original AI Studio project) and renders at / with `ssr: false`, because three.js/WebGL and saved preferences need the browser.
- Imported files that fail this repo's stricter tsconfig carry `// @ts-nocheck`; remove it file by file when hardening types.
- The game has no backend: matches and preferences stay in the browser by design of the original.
- Keep the opening soundtrack element mounted across credits and the start menu, with shared sound muting; this preserves uninterrupted playback and stops music on game entry.
- Local (non-multiplayer) matches autosave to localStorage (src/genova/utils/localGameSave.ts) only at stable moments, since pending animations/choices rely on in-memory resolvers; online matches never save.
- Online rooms use direct PeerJS connections only, with no backend relay; restrictive networks that block WebRTC may prevent online play.
- Online spectators keep the board and camera controls mounted with a compact HUD status; render turn-decision modals only for the controlling device so remote choices never obscure the spectator board.
