<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## GENOVA game
- Game code lives in src/genova/ (imported from the original AI Studio project) and renders at / with `ssr: false`, because three.js/WebGL and saved preferences need the browser.
- Imported files that fail this repo's stricter tsconfig carry `// @ts-nocheck`; remove it file by file when hardening types.
- The game has no backend: matches and preferences stay in the browser by design of the original.
- Keep the opening soundtrack element mounted across credits and the start menu, with shared sound muting; this preserves uninterrupted playback and stops music on game entry.

- Local (non-multiplayer) matches autosave to localStorage (src/genova/utils/localGameSave.ts) only at stable moments, since pending animations/choices rely on in-memory resolvers; online matches never save.
- Online rooms use a dual path: PeerJS direct first, falling back after ~8s to a public Lovable Cloud Realtime broadcast channel (same room code) that the host always joins; this keeps play working on school/company networks that block WebRTC.
- Online spectators keep the board and camera controls mounted with a compact HUD status; render turn-decision modals only for the controlling device so remote choices never obscure the spectator board.
