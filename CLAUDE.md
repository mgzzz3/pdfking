# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Workflow rules (non-negotiable)

This repo enforces two workflows by team discipline (no commit hooks).

1. **SDD — Spec-Driven Development.** Any user-visible behavior change MUST start as an OpenSpec proposal under `openspec/changes/<name>/` (`proposal.md`, optional `design.md`, `specs/**/*.md`, `tasks.md`). Use `/opsx:propose` to scaffold, `openspec validate <name> --strict` to validate, `/opsx:apply <name>` to implement, and `/opsx:archive <name>` to finalize. Refactors and bug fixes that don't change a documented scenario do not need a proposal. The canonical specs live in `openspec/specs/<capability>/spec.md` (capabilities: `app-shell`, `dev-tooling`, `pdf-import`, `pdf-viewer`, `pdf-page-ops`, `pdf-annotations`, `pdf-merge-split`, `pdf-export`).
2. **TDD — Test-Driven Development.** Every code change MUST start with a failing test (Red → Green → Refactor). Use Vitest (`*.spec.ts` colocated with source) for units/components; Playwright (`tests/e2e/*.spec.ts`) for behaviors that require a real browser (file upload/download, canvas pixels, real navigation). `src/views/HomeView.spec.ts` is a canary — don't delete it without a replacement.

## Commands

- `npm run dev` — Vite dev server (HMR) at `http://localhost:5173`.
- `npm run build` — `vue-tsc --noEmit` then `vite build` into `dist/`.
- `npm run preview` — serve the prod build at `http://localhost:4173` (Playwright targets this).
- `npm test` / `npm run test:watch` — Vitest (CI / watch). Run a single spec: `npx vitest run src/path/file.spec.ts`. Run by name: `npx vitest run -t "<pattern>"`.
- `npm run test:e2e` — Playwright. The `pretest:e2e` hook runs `node tests/fixtures/build-sample-pdf.mjs` to regenerate `tests/fixtures/sample.pdf`. First-time setup also needs `npm run e2e:install` (or `npx playwright install`).
- `npm run lint` / `npm run format` / `npm run typecheck`.

Prereqs: Node ≥ 20.19, npm ≥ 10.

## Architecture

Single-page browser PDF editor — no backend. Drop PDFs → reorder/rotate/delete pages → annotate (text/highlight/draw/image stamp) → merge in more PDFs or split a range → download. Files never leave the browser.

**Stack.** Vue 3 + Vite + strict TypeScript (`@/` → `src/`, `noUncheckedIndexedAccess` on). Pinia for state, Vue Router 4 for navigation, Element Plus auto-imported via `unplugin-vue-components`. `pdfjs-dist` renders (in a Web Worker); `pdf-lib` writes/exports.

**Two-library split — load this mental model first.**
- `src/services/pdf/loader.ts` wraps `pdfjs-dist` for *rendering* (thumbnails + main canvas).
- `src/services/pdf/exporter.ts` wraps `pdf-lib` for *manipulation and export* (rotation, page reorder, annotation baking, range slicing).
- Original PDF bytes live in `store.sources[i].bytes`. **Always copy before passing to pdfjs** — pdfjs transfers the `ArrayBuffer` to its Worker, detaching the caller's view; the loader does this with `new Uint8Array(bytes)`. New code that hands raw bytes to pdfjs must do the same or it will silently corrupt subsequent renders/exports.

**State model — `src/stores/document.ts` is the source of truth.**
- `sources: PdfSource[]` — original byte buffers, never mutated after import.
- `pages: PageRef[]` — flat page list with `(sourceIndex, sourcePageIndex, rotation)`. Reorder/rotate/delete mutate this list; the source bytes stay pristine. Export resolves each `PageRef` back to the source on the way out.
- `annotations: Record<pageId, Annotation[]>` — keyed by `PageRef.id`. Four kinds: `text`, `highlight`, `draw`, `image` (PNG/JPEG bytes embedded into the store).
- **Undo/redo is op-log based**, not snapshot-based: every mutating action pushes an `Op` to `past`; `undo` pops and runs `revertOp`; `redo` runs `applyOp` and pushes to `past`. New mutations clear `future`. `updateAnnotation` is implemented as `removeAnnotation + addAnnotation` for undo simplicity — if granular annotation-edit undo becomes important, add a dedicated op kind rather than refactoring this in place.

**Routing.** `/` (HomeView, drop zone) → `/editor` (EditorView). The `/editor` `beforeEnter` guard redirects to `/` when `store.isEmpty` — flashing an Element Plus warning. Catch-all redirects to `/`.

**Annotations rendering.** Editor draws annotations as HTML/SVG layers over the page canvas (`src/components/AnnotationLayer.vue` + `TextAnnotation.vue` / `HighlightAnnotation.vue` / `DrawAnnotation.vue` / `ImageAnnotation.vue`). Export re-draws them via `pdf-lib`. Editor and exported PDF differ slightly (different rasterizers/font metrics) — positions match, pixels don't. Don't try to reach pixel parity.

**CJK / non-Latin text in annotations.** `pdf-lib`'s standard fonts are Latin-1 only. The exporter detects non-Latin-1 chars (`charCodeAt > 0xff`) and lazy-loads a Noto Sans SC subset OTF from jsDelivr (`src/services/pdf/cjkFont.ts`), embedding it via `@pdf-lib/fontkit`. The font is cached in-module for the session; failed fetches clear the cache so the next attempt retries. Failures are reported as `cjkFontFetchErrors` in the export result — they don't abort the export.

**Image stamps.** Drag/drop or paste PNG/JPEG, position/resize on the page (corners preserve aspect ratio; Shift = free resize). On export, raster bytes are embedded natively into the PDF. Composables: `imagePlacement.ts` (drop position math), `imageResize.ts` (handle math), `useImageFile.ts` (file → bytes + dimensions).

**Auto-imported APIs.** Element Plus components and composables are auto-registered (see `vite.config.ts` + `auto-imports.d.ts` + `components.d.ts`). You do not need to import `<el-button>` etc. — but you DO need to import `ElMessage` / `ElMessageBox` because those are imperative APIs.

## Testing notes

- Vitest runs in jsdom. `tests/setup.ts` polyfills `scrollIntoView`, `Blob.arrayBuffer`, `URL.createObjectURL/revokeObjectURL`, and **mocks `pdfjs-dist`** at the module level. Anything that needs real PDF rendering or worker behavior must be a Playwright e2e test, not a unit test.
- Vitest `globals: true` is on — `describe`/`it`/`expect`/`vi` need no import. Files matched: `src/**/*.spec.ts` only; `tests/e2e/**` is excluded.
- Playwright runs only `chromium` against `npm run preview` (port 4173). `webServer.reuseExistingServer` is true outside CI — if the run hangs, an old preview may be holding the port.
- Test fixtures (`tests/fixtures/sample.pdf`, `cjk-test.ttf`, `sample.png`) are regenerated by the `pretest:e2e` script. If e2e fails on a stale fixture, run `node tests/fixtures/build-sample-pdf.mjs` directly.

## Known limits to respect (don't "fix" without a proposal)

- 50 MB per-file import cap (`useFileImport.ts`) — guards against browser OOM.
- Password-protected PDFs are rejected at import. Wiring pdfjs's password callback is a future change.
- No persistence across page reload — everything is in memory. IndexedDB persistence is a tracked future change (`add-edit-persistence`).
- No CI yet — `typecheck`/`lint`/`test`/`test:e2e` run on the honor system locally.
