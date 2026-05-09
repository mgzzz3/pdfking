## Context

The previous change (`scaffold-vue3-framework`) deliberately deferred two big decisions: which PDF libraries to use and which UI library to adopt. This change has to make both, because the product's central feature is "edit a PDF in the browser" and "make it look 精美简洁" (polished and clean). The deferred decisions cannot be deferred further.

The repo currently contains:
- A Vue 3 + Vite + TypeScript scaffold with Pinia and Vue Router.
- A placeholder `HomeView` that this change rewrites.
- No backend, no persistence, no UI library.
- An `openspec/specs/app-shell/spec.md` and `openspec/specs/dev-tooling/spec.md`, both fresh from archive.

The product target is a single-page client-side PDF editor with these capabilities, all delivered in this change: import → view → page operations (rotate/reorder/delete) → annotations (text/highlight/draw) → merge → split → export. Six new capabilities plus a modification to `app-shell` for routing.

User constraints:
- "精美简洁" — clean, modern UI. No wall of buttons.
- TDD/SDD discipline from the workflow rules in `README.md`.
- Annotations explicitly in scope (text/highlight/draw, not "edit existing text").
- Element Plus for the UI layer.

This change is large. Design.md spends real effort on the architecture so the apply phase doesn't drown in micro-decisions.

## Goals / Non-Goals

**Goals:**
- A user can drop a PDF on `/`, land in the editor, manipulate it (rotate, reorder, delete, annotate), optionally merge another PDF or split a range, and download a new PDF whose contents reflect every operation they performed.
- All editing operations are recorded in a Pinia store as a typed list of operations + per-page annotations. The PDF bytes are immutable in memory; the operations are baked in only at export time. This makes undo/redo, preview, and "discard changes" cheap.
- Element Plus is registered globally with auto-import for tree-shaking; the visual style is overridden via CSS variables to feel "精美简洁" rather than the default Element Plus blue.
- The TDD loop continues to work end-to-end: every new behavior ships with at least one failing-then-passing test (Vitest for stores/services/components; Playwright for the export happy path).
- A user-visible error path for password-protected, corrupted, or non-PDF files: a toast + the user stays on the import page.

**Non-Goals:**
- Editing existing text inside a PDF. Font subsetting, layout reflow, and OCR are out of scope, period.
- Persistence across page reload. If you refresh, you lose your work. A follow-up change can add IndexedDB persistence.
- Server-side rendering or any backend. Everything runs in the user's browser.
- Print preview, sharing via link, cloud storage integrations.
- Mobile-first responsive design. Desktop-first; mobile is best-effort and explicitly tested only for the import landing page.
- i18n. English UI strings, hard-coded for now.
- CI / GitHub Actions. Tests run locally on the honor system.
- Accessibility certification. Reasonable defaults via Element Plus + keyboard handling on the thumbnail rail; no formal WCAG audit.

## Decisions

### PDF rendering: `pdfjs-dist`

**Choice:** `pdfjs-dist` v4.x for rendering. We render thumbnails (small canvas, ~120 px wide) and the active page (full canvas, scaled to fit) by drawing the PDF page to a `<canvas>` element via `getDocument().getPage(n).render({ canvasContext, viewport })`.

**Rationale:** `pdfjs-dist` is Mozilla's reference renderer and the de facto standard. Renders accurately, handles fonts/CJK well, and ships a Web Worker so heavy parsing doesn't block the main thread. We will use the modern ESM build (`pdfjs-dist/legacy/build/pdf.mjs` is avoided; we use the regular ESM entrypoint and rely on Vite to handle the worker via `?worker` import).

**Alternatives considered:**
- *PDFium-Wasm*: faster rendering, but bigger Wasm bundle and weaker docs. Rejected for now.
- *Render via `pdf-lib`*: pdf-lib is manipulation-only, it cannot rasterize. Rejected.

### PDF manipulation and export: `pdf-lib`

**Choice:** `pdf-lib` v1.17+. At export time, we open the original bytes with `PDFDocument.load`, build a new `PDFDocument`, copy pages in the user's chosen order with `copyPages`, apply rotations on each page (`page.setRotation`), draw annotations on top with `page.drawText`, `page.drawRectangle` (with a low-alpha fill for highlights), and `page.drawSvgPath` for freehand strokes converted from canvas paths to SVG. `await doc.save()` returns a `Uint8Array` we offer as a download via a Blob URL.

**Rationale:** Pure JS, MIT-licensed, no Wasm, runs in the browser. Has the four primitives we need: copy pages, set rotation, draw on top, save. The "operations as data, baked at export" model maps directly to pdf-lib's per-page draw API.

**Alternatives considered:**
- *PDFKit*: server-oriented, weaker browser story. Rejected.
- *jspdf*: good for "create from scratch", weaker for "modify existing". Rejected.
- *PDFium-Wasm with editing API*: heavier and the editing surface is lower-level than what we need. Rejected.

### UI library: Element Plus

**Choice:** Element Plus v2 with `unplugin-vue-components` for auto-import (tree-shakes unused components). Theme overridden via CSS variables in `src/styles/theme.css` to soften the default blue and tighten spacing.

**Rationale:** User chose it. It's mature for Vue 3, has the components we need (Upload, Dialog, Message, Popover, Tooltip, Slider, ColorPicker, Drawer), and the bundle cost (~0.4 MB gzipped with tree-shaking) is acceptable for a desktop tool. Auto-import keeps the bundle honest.

**Trade-off accepted:** Element Plus's default visual identity is opinionated. We'll spend a small amount of effort on theme variables to make it feel custom rather than out-of-the-box.

### Drag-and-drop / file utilities: `@vueuse/core`

**Choice:** `useDropZone`, `useFileDialog`, `useEventListener` from `@vueuse/core`.

**Rationale:** Removes ~50 lines of imperative event-listener code per drop zone. Already idiomatic in the Vue 3 ecosystem.

### State model: operation list, baked at export

**Choice:** A single `useDocumentStore` (Pinia) holds:
```ts
type DocumentState = {
  source: { bytes: Uint8Array; pageCount: number; fileName: string }[]   // one per imported PDF, in import order
  pages: PageRef[]    // ordered list — drives the thumbnail rail and the export
  annotations: Record<string /* PageRef.id */, Annotation[]>
  activePageId: string | null
  past: Operation[]   // undo stack
  future: Operation[] // redo stack
}

type PageRef = {
  id: string                      // stable uuid, survives reorder
  sourceIndex: number             // which entry in `source`
  sourcePageIndex: number         // 0-based page within that source
  rotation: 0 | 90 | 180 | 270    // applied on top of original rotation
}

type Annotation =
  | { kind: 'text';      id: string; x: number; y: number; text: string; fontSize: number; color: string }
  | { kind: 'highlight'; id: string; x: number; y: number; w: number; h: number; color: string; opacity: number }
  | { kind: 'draw';      id: string; pathSvg: string; color: string; strokeWidth: number }
```
Coordinates are in PDF user-space (origin bottom-left, points). The viewer translates to canvas coords.

**Rationale:** "Operations as data" makes undo/redo, dirty-tracking, and "discard changes" trivial. Export is one pass over `pages` + `annotations`. No mutation of the original bytes — they stay around so the user can re-export different ranges from the same source.

**Alternatives considered:**
- *Mutate a working copy of the PDF bytes after each edit*: simpler model conceptually, but every operation costs a round-trip through `pdf-lib`'s parser/serializer. Wasteful. Rejected.

### Routing

`/` → `HomeView` (import landing). `/editor` → `EditorView`. The catch-all from `scaffold-vue3-framework` still redirects unknown routes to home. Nav guard on `/editor`: if the document store is empty, redirect to `/` with a toast (prevents bookmark-to-empty-editor confusion).

### Annotations: render strategy

**Display:** annotations are Vue components (`<TextAnnotation>`, `<HighlightAnnotation>`, `<DrawAnnotation>`) absolutely positioned in an overlay `<div>` whose dimensions match the canvas. They are interactive (drag, resize, edit text) using `pointer` events. The active-page canvas underneath is purely visual; pdfjs-dist re-renders only when the page or rotation changes.

**Export:** at export time, we map each annotation to a pdf-lib draw call:
- `text` → `page.drawText(text, { x, y, size, font, color })`. We embed `Helvetica` from `pdf-lib`'s standard fonts to avoid font subsetting.
- `highlight` → `page.drawRectangle({ x, y, width, height, color, opacity })`.
- `draw` → convert the SVG path to an array of pdf-lib path operations via `page.drawSvgPath(path, { color, borderWidth })`.

CJK/Unicode text in annotations is a known limitation of `pdf-lib`'s standard fonts. We document this and reject non-Latin annotation text with a toast; supporting CJK requires `@pdf-lib/fontkit` and a TTF, which is a future change.

### Bundle and lazy-loading strategy

- `pdfjs-dist` worker is loaded lazily via Vite's `?worker` import only when a PDF is being imported.
- `pdf-lib` is dynamically imported when the user clicks "Export" (saves first-paint).
- Element Plus components auto-imported per usage (tree-shakes the rest).
- Result: home page first load remains under ~150 kB gzipped; full editor surfaces ~1.5 MB gzipped on first import. Acceptable.

### Testing strategy

- **Unit (Vitest):** `useDocumentStore` actions (rotate/reorder/delete/addAnnotation/undo/redo), `pdf/exporter.ts` helpers (with a tiny in-memory PDF fixture loaded via `pdf-lib` in the test).
- **Component (Vitest):** `HomeView` (drag-drop emits `import` event with files; invalid file shows toast — toast checked via mocked `ElMessage`). `ThumbnailRail` (rotate button updates store; drag emits reorder; delete removes from store).
- **E2E (Playwright):** full happy path against the production build:
  1. visit `/`, drop `tests/fixtures/sample.pdf` (a 3-page PDF generated in a setup step using `pdf-lib`).
  2. assert routing to `/editor` and three thumbnails visible.
  3. rotate page 1 by clicking its rotate button; assert visual rotation.
  4. delete page 2 via context menu; assert two thumbnails remain.
  5. add a text annotation to page 1; assert overlay element renders.
  6. click "Export"; intercept the download; load the downloaded bytes via `pdf-lib` in a small Node shim and assert page count is 2.
- **Fixture generation:** `tests/fixtures/build-sample-pdf.mjs` runs once at `pretest:e2e` and writes `sample.pdf`. Generated files are gitignored.

### Component layout

```
src/views/
  HomeView.vue            # import landing (drop zone + Element Plus Upload)
  EditorView.vue          # toolbar + thumbnail rail + page canvas + annotation toolbar
src/components/
  ImportDropZone.vue
  ThumbnailRail.vue
  ThumbnailItem.vue
  PageCanvas.vue
  AnnotationLayer.vue
  TextAnnotation.vue
  HighlightAnnotation.vue
  DrawAnnotation.vue
  AnnotationToolbar.vue
  SplitDialog.vue
  ExportButton.vue
src/composables/
  useFileImport.ts
  usePdfRenderer.ts       # wraps pdfjs-dist, lazy-loads worker
  useAnnotations.ts
  useUndoRedo.ts
  useKeyboardShortcuts.ts # Ctrl+Z/Y, Delete, R for rotate
src/services/pdf/
  loader.ts               # File → Uint8Array → pdfjs document
  renderer.ts             # pdfjs page → canvas
  exporter.ts             # state + bytes → output Uint8Array
src/stores/
  document.ts             # the operation log + annotations
src/styles/
  theme.css               # Element Plus variable overrides
```

## Risks / Trade-offs

- **[Scope creep]** Six new capabilities + annotations is a lot for one change. **Mitigation:** if `pdf-annotations` work in apply phase looks like it'll exceed roughly two sessions, extract it into a follow-up change `add-pdf-annotations`. Document this exit criterion in `tasks.md` so future-me actually does it.
- **[Bundle size]** `pdfjs-dist` adds ~1 MB; `pdf-lib` ~0.5 MB; Element Plus ~0.4 MB. **Mitigation:** lazy-load each per the strategy above; document numbers in README.
- **[Annotation-baking fidelity]** Annotations rendered in HTML/SVG won't pixel-match what `pdf-lib` draws in the output PDF — different rasterizers, different font metrics. **Mitigation:** document this; the e2e test asserts presence/count, not pixel parity. If users complain, we add a "preview baked output" mode in a future change.
- **[CJK / non-Latin text in annotations]** pdf-lib's standard fonts are Latin-1 only. **Mitigation:** validate annotation input on submit; show a clear error for non-Latin chars; track a future change to add fontkit + a CJK TTF.
- **[Worker-loading edge cases in dev vs prod]** `pdfjs-dist` worker often breaks between Vite dev and production builds. **Mitigation:** the e2e test runs against `vite preview` (production-like), not `vite dev`, so prod regressions are caught. Document this in the testing section of the README addendum.
- **[Element Plus theming drift]** If we override too many variables, future Element Plus upgrades may visually regress. **Mitigation:** keep `theme.css` minimal (≤20 variables, all listed and commented). Anything bigger should be a custom component, not a theme override.
- **[Memory with very large PDFs]** Holding original `Uint8Array` + multiple sources + annotation state + canvases is fine for ~50 MB PDFs. Beyond that, browsers will OOM. **Mitigation:** a soft import-size limit of 50 MB per file with a clear toast above that. Documented in the import spec.
- **[Password-protected PDFs]** `pdfjs-dist` can prompt for a password; `pdf-lib` cannot decrypt. **Mitigation:** for this change, password-protected PDFs are rejected with a toast at import. Future change can add password support via pdfjs's password-callback then re-saving the decrypted bytes.

## Migration Plan

Not a deployed product — no migration. Rollback is `git revert`. The previous `HomeView.vue` and its test will be replaced; no data is at risk.

Steps to land:
1. Merge this change.
2. `npm install` (adds runtime deps).
3. `npm run test` and `npm run test:e2e` — both green.
4. Manual smoke: drop a real PDF on `/`, do every operation, export, open the downloaded file in a real PDF viewer.

## Open Questions

- **Persistence:** should in-progress edits survive a refresh? Out of scope here; tracked as a follow-up `add-edit-persistence` change.
- **Undo depth:** infinite or capped (e.g., 50 ops)? Defaulting to uncapped — operations are tiny structs. Revisit if memory profiling says otherwise.
- **Annotation default color palette:** how many presets, what palette? Defaulting to a small set (red/yellow/green/blue/black) and a custom picker via Element Plus `<el-color-picker>`. Open to revision based on first usage.
- **Splitting UX:** range picker (e.g. "5–8") vs multi-select thumbnails? Going with **range picker** in this change for simplicity; multi-select is a future improvement.
- **What happens to annotations on a deleted page?** They are dropped from `annotations` when the page is removed and not restored on undo of the delete. Revisit if users complain — the alternative is to retain orphaned annotations indexed by `PageRef.id` and re-attach on undo.
