## Context

The editor (Vue 3 + Pinia + `pdf.js` for rendering, `pdf-lib` for export) already has an annotation pipeline: a discriminated `Annotation` union in `src/stores/document.ts` (`text` | `highlight` | `draw`), a per-page list keyed by stable page id, generic `addAnnotation` / `removeAnnotation` / `updateAnnotation` actions wired into the undo/redo op log, an annotation toolbar with mutually-exclusive tool modes, an `AnnotationLayer` that delegates to per-kind Vue components, and an export step in `useExport.ts` that bakes each annotation kind into the page via `pdf-lib`.

Image stamping fits this same shape — it's another `kind` on the union with its own creation gesture, its own per-kind Vue component, and its own export-baking branch. The interesting design questions are about how image bytes flow through the system (where they live, how they're embedded once vs. per-export), the placement gesture, and the resize UX. There is no architectural pattern change — this design just nails down those questions before code is written.

## Goals / Non-Goals

**Goals:**
- A user can pick a PNG or JPEG, click on a page, and see the image rendered in place at a sensible default size.
- The placed image is selectable, draggable, resizable (corner handles, aspect-ratio preserved by default), and deletable — matching the existing highlight UX so users don't have to learn new interactions.
- Image annotations roundtrip cleanly through undo/redo, page reorder, page delete, and export.
- Exported PDFs contain the image as native PDF embedded raster content (not flattened pixels of the whole page), so file size stays reasonable and the image stays crisp at any zoom.
- The change is additive: no existing annotation kind, store action, or export behavior changes.

**Non-Goals:**
- Vector image formats (SVG, PDF-as-image) — out of scope; PNG and JPEG only, which is what `pdf-lib` natively embeds. Adding SVG would require rasterization at export time and is its own design.
- Image editing (crop, rotate-by-arbitrary-angle, color adjustments). Only translate + uniform/free resize + 90° rotation snaps are in scope. Free rotation can come later.
- Persistence of image bytes across page reload or to disk — the editor is in-memory today and this change doesn't introduce a storage layer.
- A separate "image library" or "recently used stamps" panel — every placement starts from a fresh file pick. This is a deliberate v1 simplification.
- Animated GIFs / multi-frame images — only the first frame, treated as a static raster. We will reject GIF entirely in v1 to avoid surprise.

## Decisions

### Decision 1: Image bytes live in the store, not in the DOM/blob URLs only

The `ImageAnnotation` variant carries the raw `Uint8Array` of the image plus its MIME type, intrinsic width, and intrinsic height. The on-screen render uses an `ObjectURL` derived from that buffer (created lazily and cached on the annotation instance), and the same buffer is handed to `pdf-lib`'s `embedPng` / `embedJpg` at export time.

**Why over alternatives:**
- *Alternative A (blob URL only, no bytes)*: would mean the editor can't survive a tab reload-style state restore, can't hand bytes to `pdf-lib` without re-fetching the blob URL, and ties annotation lifetime to URL revocation discipline. Rejected.
- *Alternative B (separate image-store keyed by id, annotations hold only the id)*: cleaner deduplication if the same image is placed many times, but adds a second lifecycle to manage (when does an entry get GC'd?) and complicates undo/redo. The marginal memory savings are not worth the complexity for v1. Revisit if usage shows duplicate placements are common.
- *Chosen*: bytes-on-the-annotation. Simple, undo/redo trivially correct (the op log already deep-references annotation objects), exports straightforward.

### Decision 2: Placement gesture is "pick file first, then click to place"

When the user activates the `image` tool, the toolbar opens a file picker immediately. After a valid file is chosen, the cursor over the page canvas changes to a placement cursor and the next click on a page places the image at its intrinsic size (clamped so the longer edge ≤ 50% of the page's longer edge), centered on the click point. If the user cancels the file picker, the tool reverts to `select`.

**Why over alternatives:**
- *Alternative A (drag-and-drop file directly onto the page)*: nicer for power users, but conflicts with the existing `ImportDropZone` (which imports new PDF sources) and would require disambiguating drop intent. Defer; can be added later as an additive enhancement.
- *Alternative B (click first, then file picker)*: requires holding pending placement coordinates across an async dialog, which is brittle if the user navigates pages or clicks elsewhere mid-dialog. Rejected.
- *Chosen*: file first, click second. Straightforward state machine, no cross-tool conflict.

### Decision 3: Resize handles match the highlight component, with aspect-ratio lock by default

Image annotations get the same eight-handle resize affordance as highlights, but dragging a corner preserves aspect ratio by default. Holding `Shift` during drag breaks the lock and allows free resize. Edge handles always free-resize one axis (consistent with highlight). A small "reset to natural size" affordance is shown in the selected-state floating toolbar.

**Why:** Aspect-ratio lock is the overwhelmingly common case for placed images (signatures, logos, screenshots). Forcing users to hold a modifier to *preserve* aspect would be backwards. The `Shift`-to-free convention is widely understood from Figma / Photoshop.

### Decision 4: Export uses `pdf-lib`'s native raster embedding, deduped per export

For each image annotation in the document, the export step embeds the image once per *unique byte buffer* per export run (using a `Map<Uint8Array, PDFImage>` keyed by reference identity, since duplicates within a session share the same buffer reference) and then draws it on each page where it appears via `page.drawImage(embedded, { x, y, width, height, rotate })`.

**Why:** Multiple placements of the same picked file (e.g., a signature on every page) embed once and reference many times — `pdf-lib`'s standard pattern. Dedupe by reference rather than by content hash because hashing every image on every export is wasteful and the in-session reference equality already catches the realistic duplication path (the user picking the same file twice in one session would currently produce two separate buffers, which is fine — that's a rare case).

### Decision 5: Coordinate system reuses the existing PDF-user-space convention

Image position (`x`, `y`) and size (`w`, `h`) are stored in PDF user-space points, with `(x, y)` being the *bottom-left* corner of the image (matching `pdf-lib`'s `drawImage` origin and the convention already used by highlight). The render layer converts to screen coordinates the same way it does for highlight.

**Why:** Zero new coordinate plumbing, zero risk of off-by-rotation bugs in export, zero divergence from the existing annotation kinds.

### Decision 6: File constraints — PNG/JPEG only, ≤ 10 MB per image, max 4096 px on the longer edge

The toolbar's file picker accepts `image/png,image/jpeg`. On selection we sniff the bytes (magic-number check) rather than trusting the MIME — wrong-extension files are rejected with a non-blocking message. Images larger than 10 MB or with intrinsic dimensions > 4096 px on either axis are rejected with the same message.

**Why:** `pdf-lib` only embeds PNG/JPEG natively; supporting other formats requires conversion. The size cap protects the in-memory document state and the exported file (10 MB raster + a 100-page document = a 1 GB PDF that the browser tab can't realistically download). The pixel cap matches typical "high-res signature scan" needs without inviting "I dragged in a 50-megapixel camera RAW" surprises.

## Risks / Trade-offs

- **In-memory image bytes inflate document state.** A user placing several large images can push the editor's memory use past comfortable browser limits, especially with undo/redo retaining old buffers. → Mitigation: per-image 10 MB cap, plus we display a non-blocking "document size: X MB" indicator if total image bytes exceed 50 MB. No hard cap — better to let the user proceed at their own risk than block legitimate work.
- **Undo/redo retains image bytes after a remove.** The `removeAnnotation` op carries the annotation by value, so an undo brings the image back. This is the intended UX, but it means "delete image then create more" doesn't free memory until the op falls out of the past stack. → Acceptable; the past stack is bounded in practice by user actions per session.
- **Resize handle math is harder than highlight because of aspect-lock.** Bug-prone if not factored carefully. → Mitigation: extract the aspect-locked resize logic into a small pure function with its own unit tests.
- **`pdf-lib` `embedPng` rejects PNGs with unsupported chroma/bit-depth combinations.** Some legitimately-PNG files will fail at export. → Mitigation: catch the embed error per-image, fall back to logging the image annotation id in the error message so the user knows which image failed, and continue exporting the rest of the document. Existing "export robustness" requirement covers the user-facing message.
- **Rotation interaction with page rotation.** Image rotation is stored in degrees relative to the page's user space, so a page rotated 90° in the editor will rotate its images along with it on export — same as highlights and text. → Verify with an export test; no extra logic expected.
- **Drag-and-drop of an image file onto the page** would currently be intercepted by `ImportDropZone` and treated as a PDF import (and rejected). → Acceptable for v1; document in the proposal's non-goals (drag-drop placement is a future enhancement).
