# VaultPatch: local-first vault patcher that turns review comm

> VaultPatch is a local-first Obsidian-style review tool that keeps comments in sidecar files and applies suggested edits to markdown with one click, with a clean diff preview and undo.

Task: VaultPatch: local-first vault patcher that turns review comments into one-click markdown edits; better than comments by applying changes #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Sidemark-style sidecars: VaultPatch not only stores comments but also applies suggested edits as real, reviewable patches with a diff view
- Annotation-marker-style highlights: VaultPatch focuses on actionable review (edits) rather than passive highlights
- Reading-comments-style panels: VaultPatch adds a batch 'apply all' flow and undo history instead of per-comment navigation
- Margin-comments-style hidden storage: VaultPatch keeps the vault clean while making every comment resolvable into a patch

## Features
- Select text and attach a comment with a suggested replacement (or free-text note)
- Sidecar storage (.vaultpatch.yaml per note) so the markdown stays clean
- One-click apply of a suggested edit with inline diff preview and undo
- Batch apply all pending patches with a single confirmation
- Comment panel listing all review threads per file with resolve/reply
- Search and filter comments across the vault
- Local-first: no network, no accounts, plain files you can git-track
- Keyboard-first workflow with hotkeys
- Optional export of a clean note with comments stripped

## Stack
TypeScript + Node (core logic as a framework-agnostic library) with a small local web UI (vanilla TS + Vite) for review; core has zero UI dependencies

## Becoming a plugin
Wrap the core as an Obsidian plugin (TypeScript, same core library) with a sidebar panel and editor commands; the web UI doubles as a demo/dev harness

## Steps
- [x] 1. Scaffold project: npm init, TypeScript, Vite, Vitest; add a core/ package with zero UI deps
- [x] 2. Define the data model: Comment, SuggestedEdit, Sidecar types in core/types.ts with zod validation
- [x] 3. Implement sidecar read/write in core/sidecar.ts (.vaultpatch.yaml per note, create if missing)
- [x] 4. Implement patch engine in core/patch.ts: apply suggested edits to markdown, produce diffs, support undo
- [x] 5. Write unit tests for sidecar round-trip and patch apply/undo (npm test)
- [x] 6. Build the local web UI: file picker, editor view, comment panel, apply/undo buttons
- [x] 7. Wire UI to core via a thin adapter; add batch apply-all with confirmation
- [x] 8. Add search/filter across vault sidecars and a clean-note export
- [x] 9. Add keyboard shortcuts and hotkeys for add-comment, apply, undo
- [x] 10. Add README: how to run the web app, how to use the core library, and how to wrap it as an Obsidian plugin
- [x] 11. Package core as an npm-style module and document the plugin integration path
- [x] 12. Fix core ESM imports: switch tsconfig to moduleResolution NodeNext and add .js extensions to relative imports in core/src
- [ ] 13. Make applyEdit replace all occurrences (or report/require disambiguation) and surface occurrence count in the UI
- [ ] 14. Insert vaultpatch markers into markdown on apply (or make exportCleanNote strip applied edits) so clean-note export actually works
- [ ] 15. Make search results openable (click to load the note) and normalize path separators in FsSidecarStore.list()
