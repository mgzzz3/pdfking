## Why

The editor today lets users add new content on top of a PDF (text, highlight, draw, image), but it has no way to *cover up* what's already on the page. A user who wants to redact a date, hide a stamp, or — most importantly — replace a piece of existing text has no primitive to work with. A "whiteout" annotation (a filled rectangle drawn on the editor layer, on top of the source page) is the missing primitive: it stands alone as a redaction tool, and it's the load-bearing piece of the upcoming `add-edit-existing-text` change, which composes a whiteout with a prefilled text annotation to make in-place text editing feel real.

This change introduces whiteout as a first-class annotation kind, with creation/manipulation parity with the existing `highlight` annotation. It does **not** modify the source PDF's content stream — whiteouts are drawn on the same overlay layer as our other annotations, and the underlying content remains in the source bytes. That distinction is surfaced to the user at export time so they can't accidentally rely on whiteout for true redaction.

## What Changes

- Add a new `whiteout` tool to the annotation toolbar, mutually exclusive with the existing `select` / `text` / `highlight` / `draw` / `image` tools.
- Activating the `whiteout` tool changes the page-canvas cursor and lets the user drag a rectangle on the active page; on release, a whiteout annotation is created with the dragged rectangle as its bounds and a configurable fill color (default `#FFFFFF`).
- Add a `WhiteoutAnnotation` variant to the annotation store: stores fill color, plus the placement rectangle (`x`, `y`, `w`, `h`) in PDF user-space points.
- Whiteout annotations are selectable, draggable, resizable via eight handles (four corners, four edges, free-resize on both axes), and deletable — consistent with the existing highlight annotation interactions.
- The toolbar's color picker is reused for whiteout fill (with white as the default swatch); whiteouts have no stroke or opacity control.
- Extend the export pipeline to bake whiteout annotations into the exported PDF via `pdf-lib`'s `drawRectangle`, drawn in the same order as the rest of the annotation list (so a whiteout placed before a text annotation in the per-page list renders underneath it, which matches the editor's z-order).
- The export dialog surfaces a non-blocking disclosure when the document contains any whiteouts: "白块仅遮挡显示；原始内容仍存在于源 PDF 的内容流中。如需真正删除内容，请使用专业 redaction 工具。" (the exact wording will be finalized in implementation; the requirement is that the disclosure is present and non-blocking).
- Per-page persistence, undo/redo, page-reorder/page-delete cleanup all work for whiteout via the existing generic annotation pathways — no new store plumbing beyond the new variant.

## Capabilities

### New Capabilities

(none — this is an extension of existing annotation and export capabilities, not a new capability area)

### Modified Capabilities

- `pdf-annotations`: add a `whiteout` tool to the toolbar, define the whiteout-annotation creation/manipulation behavior, and extend the per-page annotation list to hold whiteout annotations.
- `pdf-export`: extend the export step that bakes annotations to also bake whiteouts as filled rectangles, and surface a non-blocking disclosure when the document contains whiteouts.

## Impact

- **Code**:
  - `src/stores/document.ts` — add `WhiteoutAnnotation` to the `Annotation` union and to `AnnotationDraft`.
  - `src/components/AnnotationToolbar.vue` — add the `whiteout` tool button; reuse the existing color picker bound to whiteout fill when the tool is active.
  - `src/components/AnnotationLayer.vue` + new `WhiteoutAnnotation.vue` — render and manipulate whiteouts on the canvas (modeled on `HighlightAnnotation.vue`).
  - `src/composables/useAnnotationTool.ts` — handle the whiteout drag-to-create gesture (same drag math as highlight).
  - `src/services/pdf/exporter.ts` — bake whiteouts via `pdf-lib`'s `drawRectangle` with the stored fill color, before any later annotations in array order.
  - `src/composables/useExport.ts` — pass a `hasWhiteouts` flag into the export dialog/result so the disclosure can render.
- **Dependencies**: none new.
- **Storage**: whiteout fill is a hex string in the in-memory store; no persistence layer is added.
- **Constraints**: whiteouts are always fully opaque. No stroke. The disclosure text is non-blocking — export proceeds even if the user doesn't acknowledge it.
- **Tests**: new unit tests for the store variant, the toolbar tool, the drag-to-create composable branch, and the export step; new component spec for `WhiteoutAnnotation.vue`; a Playwright end-to-end test that places a whiteout, exports, and asserts a filled rectangle is present at the expected position in the downloaded PDF.
