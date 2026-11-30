# @vaultpatch/core

Framework-agnostic core for VaultPatch — zero UI dependencies. Sidecar storage, patch engine, search/export.

## Install / consume

```bash
npm install @vaultpatch/core
```

Import the browser-safe entry (no Node APIs):

```ts
import { MemorySidecarStore, applyEdit, applyAll, undoPatch, searchSidecars, exportCleanNote } from '@vaultpatch/core';
```

In Node (or Obsidian), use the filesystem store via the `./sidecar-fs` subpath:

```ts
import { FsSidecarStore } from '@vaultpatch/core/sidecar-fs';
const store = new FsSidecarStore('/path/to/vault');
```

## API surface

- **Types** — `Comment`, `SuggestedEdit`, `Sidecar`, `CommentStatus`, zod schemas, `createSidecar`, `parseSidecar`
- **Sidecar** — `sidecarPathFor`, `parseSidecarYaml`, `serializeSidecar`, `MemorySidecarStore`, `SidecarStore` interface
- **Patch** — `applyEdit`, `applyAll`, `undoPatch`, `undoEdit`, `diffLines`, `renderDiff`
- **Search** — `searchSidecars`, `filterComments`, `exportCleanNote`
- **sidecar-fs** — `FsSidecarStore` (Node `node:fs`)

## Build

```bash
npm run build   # emits dist/ (ESM + .d.ts)
```

## Obsidian plugin integration

1. Add `@vaultpatch/core` as a dependency of the plugin (or vendor `core/src`).
2. Implement a `SidecarStore` backed by Obsidian's `Vault` API (or use `FsSidecarStore` with the vault path).
3. Add an `ItemView` sidebar panel listing comments for the active note.
4. Register commands: Add comment, Apply suggested edit, Apply all pending, Undo last patch.
5. Persist the sidecar after every mutation; rewrite the note only on apply.
