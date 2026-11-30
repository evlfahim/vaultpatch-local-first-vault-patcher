# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-01

First public release.

### Added

- Core library (`@vaultpatch/core`), zero UI dependencies, ESM with `.d.ts`:
  - Zod-validated data model: `Comment`, `SuggestedEdit`, `Sidecar`
  - Sidecar storage (`.vaultpatch.yaml` per note): `MemorySidecarStore`, `FsSidecarStore`, `sidecarPathFor`, YAML parse/serialize
  - Patch engine: `applyEdit` (all occurrences by default, opt-out first-only), `applyAll`, `undoPatch`, `undoEdit`, `diffLines`, `renderDiff`, `countOccurrences`
  - Search & export: `searchSidecars`, `filterComments`, `exportCleanNote`
  - Inline `<!-- vaultpatch:applied id="..." -->` markers inserted on apply, stripped by clean-note export
- Local web UI (vanilla TS + Vite):
  - File picker, editor view, comment panel with resolve/reply
  - One-click apply with inline diff preview and undo; batch apply-all with confirmation
  - Occurrence counts on pending edits; status line after apply
  - Search/filter across the vault with clickable results (opens the note)
  - Keyboard shortcuts and hotkeys (`?` overlay)
  - Clean-note export
- Vitest suite covering sidecar round-trip, patch apply/undo, search/export, and the UI adapter
- Obsidian plugin integration path documented (core is UI-free; web UI doubles as demo/dev harness)
