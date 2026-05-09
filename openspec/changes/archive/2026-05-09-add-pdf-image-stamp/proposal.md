## Why

The PDF editor currently lets users add text, highlight, and freehand draw annotations, but there is no way to overlay an image onto a page (e.g., to add a signature scan, a logo, a stamp, or a screenshot). Users have to leave the tool, composite the image in another editor, and re-import — defeating the editor's "edit and export in one place" value. Image stamping is the most-requested missing primitive and is a small, well-bounded addition that fits the existing annotation model.

## What Changes

- Add a new `image` tool to the annotation toolbar, mutually exclusive with the existing `select`/`text`/`highlight`/`draw` tools.
- Activating the `image` tool prompts the user to pick a PNG or JPEG file (drag-and-drop or file dialog), then click on the active page to place the image at that point at its natural pixel dimensions (clamped to fit the page).
- Add a new `ImageAnnotation` variant to the annotation store: stores image bytes (or a stable blob handle), MIME type, intrinsic width/height, and a placement rectangle (`x`, `y`, `w`, `h`) in PDF user-space, plus rotation in degrees.
- Image annotations are selectable, draggable, resizable (corner handles, aspect-ratio locked by default; Shift to free-resize), and deletable — consistent with the existing highlight annotation interactions.
- Extend the export pipeline to bake image annotations into the exported PDF using `pdf-lib`'s `embedPng` / `embedJpg`, drawing them at the same position and size shown in the editor.
- Per-page persistence, undo/redo, page-reorder/page-delete cleanup all work for image annotations via the existing generic annotation pathways — no new store plumbing beyond the new variant.

## Capabilities

### New Capabilities

(none — this is an extension of existing annotation and export capabilities, not a new capability area)

### Modified Capabilities

- `pdf-annotations`: add a new `image` tool to the toolbar, define the image-annotation creation/manipulation behavior, and extend the per-page annotation list to hold image annotations.
- `pdf-export`: extend the export step that bakes annotations into the PDF to also bake image annotations as embedded raster content.

## Impact

- **Code**:
  - `src/stores/document.ts` — add `ImageAnnotation` to the `Annotation` union.
  - `src/components/AnnotationToolbar.vue` — add the `image` tool button and file-picker handoff.
  - `src/components/AnnotationLayer.vue` + new `ImageAnnotation.vue` component — render and manipulate image annotations on the canvas.
  - `src/composables/useAnnotationTool.ts` — handle the image-tool placement gesture.
  - `src/composables/useExport.ts` — embed and draw images via `pdf-lib`.
- **Dependencies**: none new — `pdf-lib` already ships `embedPng`/`embedJpg`.
- **Storage**: image bytes are kept in memory only (alongside existing in-memory PDF sources); no persistence layer is added.
- **Constraints**: PNG and JPEG only (matches `pdf-lib` raster support). Per-image size cap (e.g., 10 MB) to keep the in-memory document state and the exported file reasonable.
- **Tests**: new unit tests for the store variant, the toolbar tool, the placement composable, and the export step; new component spec for `ImageAnnotation.vue`.
