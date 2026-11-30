# VaultPatch

Local-first vault patcher: review comments turned into one-click markdown edits.

VaultPatch keeps review comments in sidecar files (`<note>.vaultpatch.yaml`) next to your markdown notes, so the vault stays clean. Each comment can carry a **suggested edit** (original → replacement) that can be applied with one click, with an inline diff preview and undo.

## Features

- Select text and attach a comment with a suggested replacement (or free-text note)
- Sidecar storage (`.vaultpatch.yaml` per note) — markdown stays clean and git-trackable
- One-click apply of a suggested edit with inline diff preview and undo
- Batch "apply all" with a single confirmation
- Comment panel listing all review threads per file with resolve/reply
- Search and filter comments across the vault
- Local-first: no network, no accounts, plain files
- Keyboard-first workflow with hotkeys
- Optional export of a clean note with comments stripped

## Run the web app

```bash
npm install
npm run dev      # Vite dev server (local web UI)
```

Open the printed URL, click **Open note…**, pick a `.md` file, and start reviewing.

Other scripts:

```bash
npm test         # Vitest unit tests
npm run build    # typecheck + production build (dist/)
npm run typecheck
```

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + Enter` | Add comment (from the form) |
| `Cmd/Ctrl + Shift + Enter` | Apply all pending edits |
| `Cmd/Ctrl + Shift + A` | Apply first pending edit |
| `Cmd/Ctrl + Z` | Undo last edit |
| `?` | Toggle shortcuts overlay |
| `Esc` | Close overlay |

## Use the core library

The core (`@vaultpatch/core`) is a framework-agnostic TypeScript library with zero UI dependencies. It lives in `core/` and is consumed as a workspace package.

```bash
npm install
```

### Data model

- `Comment` — id, createdAt/updatedAt, body, optional `suggestedEdit` (`{ original, replacement }`), status (`pending` | `applied` | `resolved` | `dismissed`), replies
- `Sidecar` — `{ version: 1, notePath, comments: Comment[] }`, validated with zod
- `EditResult` / `PatchSession` — patch engine results

### Sidecar storage

```ts
import { MemorySidecarStore, FsSidecarStore, sidecarPathFor } from '@vaultpatch/core';

// Browser / tests:
const mem = new MemorySidecarStore();

// Node / Obsidian:
import { FsSidecarStore } from '@vaultpatch/core/sidecar-fs';
const fsStore = new FsSidecarStore('/path/to/vault');

const sidecar = await fsStore.read('notes/my-note.md');
sidecar.comments.push(/* comment */);
await fsStore.write(sidecar);
```

Sidecar files are written next to the note as `<note>.vaultpatch.yaml`.

### Patch engine

```ts
import { applyEdit, applyAll, undoPatch, undoEdit, diffLines, renderDiff } from '@vaultpatch/core';

const result = applyEdit(markdown, { original: 'foo', replacement: 'bar' }, commentId);
// result.applied, result.after, result.diff (DiffLine[])

const session = applyAll(markdown, sidecar.comments, notePath);
// session.current, session.applied, session.original

const restored = undoPatch(session); // original markdown
```

### Search & export

```ts
import { searchSidecars, filterComments, exportCleanNote } from '@vaultpatch/core';

const results = searchSidecars(sidecars, { query: 'todo', status: 'pending' });
const clean = exportCleanNote(markdown, sidecar, { applyPending: true });
```

## Packaging the core

`@vaultpatch/core` is an npm-style ESM module. Build it with `npm run build` inside `core/` (emits `dist/` with `.js` + `.d.ts` + source maps) and pack with `npm pack`. The package exposes two entry points:

- `@vaultpatch/core` — browser-safe (no Node APIs): types, sidecar, patch, search
- `@vaultpatch/core/sidecar-fs` — Node-only `FsSidecarStore` (`node:fs`)

`prepack` runs the build automatically, so `npm publish` / `npm pack` always ship fresh `dist/`.

## Wrap it as an Obsidian plugin

The core is intentionally UI-free so it can be embedded in an Obsidian plugin:

1. Add `@vaultpatch/core` as a dependency (or copy `core/src` into the plugin).
2. In the plugin's `main.ts`, instantiate `FsSidecarStore` (or a custom `SidecarStore` backed by Obsidian's `Vault` API) rooted at the vault.
3. Add a sidebar panel (`ItemView`) that lists comments per active note and exposes commands:
   - `VaultPatch: Add comment` — capture selection, create a `Comment` with `suggestedEdit`
   - `VaultPatch: Apply suggested edit` — `applyEdit` + write back to the note
   - `VaultPatch: Apply all pending` — `applyAll` + write back
   - `VaultPatch: Undo last patch` — restore `session.original`
4. Persist the sidecar via the store after every mutation; the markdown file is only rewritten on apply.
5. The web UI (`src/ui/`) doubles as a demo/dev harness for the same core.

The web UI uses `MemorySidecarStore` and the `VaultPatchAdapter` (`src/ui/adapter.ts`) as a thin layer over the core — the same pattern works for the Obsidian plugin.

## Layout

- `core/` — framework-agnostic core library (`@vaultpatch/core`, zero UI deps)
- `src/ui/` — vanilla TS web UI (Vite)
- `index.html` — web UI entry

## License

MIT
