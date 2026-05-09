## Why

The framework is in place but the product does nothing yet. To turn `pdf-king-web` into something a user could actually try, we need the canonical PDF-editor MVP: import a PDF, see its pages, rearrange/rotate/delete pages, annotate (text/highlight/draw), merge other PDFs in, split a range out, and export the result as a new PDF. Without this, the scaffold has no reason to exist; with this, we have a shippable client-side tool and a foundation for every future feature.

## What Changes

- Add a landing page at `/` that accepts PDFs via drag-and-drop or a file picker (one or many files), validates them, and routes to the editor.
- Add an editor page at `/editor` with a thumbnail rail (pages in current order) and a main canvas that renders the active page using `pdfjs-dist`.
- Page operations on thumbnails: rotate (0/90/180/270), drag-to-reorder, delete. Operations are recorded in a Pinia store and only baked into the output on export.
- Annotation overlay on the active page: free-text boxes, highlight rectangles, freehand draw. Annotations are stored per-page in app state.
- Merge: drop additional PDFs into the editor; their pages are appended to the current document order.
- Split: select a contiguous page range and export only that range as a separate PDF.
- Export: produce a new PDF that bakes in all page operations and annotations using `pdf-lib`, then trigger a browser download.
- Adopt **Element Plus** as the UI component library (buttons, dialogs, drag-drop, message toasts, popovers). Adds `element-plus` runtime dep and registers its CSS reset.
- Adopt **`pdfjs-dist`** for rendering and **`pdf-lib`** for manipulation/export. (Resolves the deferred PDF-library decision from the previous change.)
- Modify `app-shell`: the home route is now an import-landing page (not a placeholder), and a new `/editor` route is added.
- **BREAKING (UI only):** `HomeView.vue` no longer renders the literal "Edit, modify, and merge PDFs in your browser." tagline as its primary content — it becomes the import drop zone. The text `PDF King` and `document.title` invariant are preserved. Existing scaffolding tests are updated, not removed.

## Capabilities

### New Capabilities
- `pdf-import`: Loading PDFs into the app — drop zone, file picker, multi-file, validation, parse-on-import using `pdfjs-dist`.
- `pdf-viewer`: Rendering — thumbnail rail and active-page canvas backed by `pdfjs-dist`. Read-only display layer.
- `pdf-page-ops`: Structural page edits — rotate, drag-to-reorder, delete. State-only (no PDF bytes are touched until export).
- `pdf-annotations`: Overlay edits on a page — text boxes, highlight rectangles, freehand draw. Per-page annotation list in app state.
- `pdf-merge-split`: Document-level restructuring — append additional imported PDFs to the current document, and export a contiguous page range as a separate file.
- `pdf-export`: Bake all in-memory operations and annotations into a new PDF using `pdf-lib` and trigger a browser download.

### Modified Capabilities
- `app-shell`: The placeholder home route becomes a real import-landing route, and the router gains an `/editor` route. The `Application title` requirement is preserved; the `Placeholder home route` requirement is replaced with a `Home (import landing) route` requirement that keeps the `PDF King` literal but updates the tagline content.

## Impact

- **Affected code**: `src/router/index.ts` (add `/editor`, update `/`), `src/views/HomeView.vue` (rewrite as import landing), `src/views/HomeView.spec.ts` (update assertions to match new content while keeping `PDF King` invariants), new `src/views/EditorView.vue`, new `src/components/{ImportDropZone,ThumbnailRail,PageCanvas,AnnotationLayer,AnnotationToolbar,SplitDialog,ExportDialog}.vue`, new `src/stores/document.ts`, new `src/services/pdf/{loader,renderer,exporter}.ts`, new `src/composables/{useFileImport,usePdfDocument,useAnnotations,useUndoRedo}.ts`, new `src/main.ts` registers Element Plus.
- **New dependencies (runtime)**: `pdfjs-dist`, `pdf-lib`, `element-plus`, `@vueuse/core` (for drag-drop and file utilities).
- **New dependencies (dev)**: none — Vitest, Playwright, ESLint already cover the testing surface.
- **Bundle size**: meaningful jump. `pdfjs-dist` adds a ~1 MB worker bundle (lazy-loaded), `pdf-lib` ~0.5 MB, Element Plus ~0.4 MB gzipped (with auto-import). Acceptable for a tool that does PDF work in the browser; documented in design.md.
- **Test surface**: unit tests for the document store and pure helpers; component tests for `HomeView`, `ThumbnailRail`, and the annotation toolbar; Playwright e2e for the full happy path (drop a fixture PDF, rotate page 1, delete page 2, draw an annotation, export, verify the downloaded file is a valid PDF with the expected page count). A small fixture PDF is added at `tests/fixtures/sample.pdf`.
- **Specs created**: 6 new capability specs.
- **Out of scope**: editing existing text inside the PDF (genuinely hard — font subsetting, layout reflow); persistence across reload (deferred to its own change); OCR; password-protected PDFs (rejected with a clear error); print and share-link export targets; i18n; CI.
- **Risk**: this change is on the larger end. Design.md explicitly calls out an "early split point" — if the apply phase reveals annotations are too involved, we extract `pdf-annotations` into its own follow-up change rather than letting this one drag.
