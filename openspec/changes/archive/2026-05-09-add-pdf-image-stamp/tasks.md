## 1. Store: ImageAnnotation variant

- [x] 1.1 Add an `ImageAnnotation` type to `src/stores/document.ts` with fields `id`, `kind: 'image'`, `bytes: Uint8Array`, `mimeType: 'image/png' | 'image/jpeg'`, `naturalWidth: number`, `naturalHeight: number`, `x`, `y`, `w`, `h`, `rotation: number` (default 0).
- [x] 1.2 Add `ImageAnnotation` to the `Annotation` discriminated union and to `AnnotationDraft`.
- [x] 1.3 Verify `addAnnotation`, `removeAnnotation`, `updateAnnotation`, and the undo/redo op log all handle the new variant without changes (no kind-specific switches in those paths today — confirm and document).
- [x] 1.4 Extend `src/stores/document.spec.ts` with cases: add an image annotation, undo restores it with bytes/MIME/rect intact, page reorder preserves it, page delete removes it.

## 2. File validation utility

- [x] 2.1 Add `src/composables/useImageFile.ts` (or similar) with a function that takes a `File`, magic-number-sniffs PNG (`89 50 4E 47 0D 0A 1A 0A`) and JPEG (`FF D8 FF`), enforces ≤ 10 MB, decodes intrinsic width/height via `createImageBitmap` or `<img>` probe, enforces ≤ 4096 px per axis, and returns `{ bytes, mimeType, naturalWidth, naturalHeight }` or a typed error.
- [x] 2.2 Reject GIF / non-PNG-JPEG bytes with a specific error variant; reject oversized file with another; reject oversized pixel dimensions with a third.
- [x] 2.3 Add unit tests covering each rejection path and the happy path for both PNG and JPEG.

## 3. Toolbar: image tool

- [x] 3.1 Add an `image` tool button to `src/components/AnnotationToolbar.vue` (icon, accessible label, mutual-exclusion with existing tools).
- [x] 3.2 On activation, open a file picker (`<input type="file" accept="image/png,image/jpeg">`); on file pick, run the validation utility from §2 and store the validated payload as the pending image in a tool-state ref.
- [x] 3.3 On file-picker cancel or validation rejection, revert the active tool to the previous selection; show a non-blocking error message for validation rejections.
- [x] 3.4 Hide color/size controls while the `image` tool is active.
- [x] 3.5 Update `src/components/AnnotationToolbar.spec.ts` with: image-tool selection opens picker, cancel reverts, invalid file emits error and reverts, valid file activates pending-placement state.

## 4. Placement gesture

- [x] 4.1 In `src/composables/useAnnotationTool.ts`, add an `image` tool branch: when active and a pending image payload exists, set the page-canvas cursor to a placement cursor; on a click on a page, compute the placement rectangle (centered on the click; longer edge clamped to 50% of the page's longer edge in PDF user-space points; aspect ratio preserved) and call `addAnnotation` with an `ImageAnnotation` draft.
- [x] 4.2 After successful placement, clear the pending image, set the active tool to `select`, and select the newly created annotation.
- [x] 4.3 Convert the click point from screen coordinates to PDF user-space using the existing helper used by other annotation kinds.
- [x] 4.4 Add unit tests for the clamp math and for the post-placement state transition.

## 5. Render component: ImageAnnotation.vue

- [x] 5.1 Create `src/components/ImageAnnotation.vue` that renders an image annotation: lazily creates and caches a blob `ObjectURL` from the bytes (revoked on unmount or bytes change) and renders an `<img>` positioned/sized by the placement rectangle, with rotation applied via CSS transform.
- [x] 5.2 Mirror the highlight component's selection / drag / 8-handle resize behavior. Extract the resize math into a pure helper module so it can be unit-tested.
- [x] 5.3 Implement aspect-ratio-locked corner resize by default; `Shift` modifier breaks the lock; edge handles always free-resize one axis.
- [x] 5.4 Add a "reset to natural size" affordance to the selected-state floating toolbar (recompute dimensions from `naturalWidth`/`naturalHeight`, clamped to page, preserve center).
- [x] 5.5 Wire up Delete/Backspace to remove the annotation when selected (via existing keyboard-shortcut composable).
- [x] 5.6 Register the component in `src/components/AnnotationLayer.vue`'s kind-dispatch.
- [x] 5.7 Add `src/components/ImageAnnotation.spec.ts` with: render at correct rect, drag updates `x`/`y`, corner drag preserves aspect, Shift-corner drag breaks lock, edge drag changes one axis, reset button restores natural dimensions, delete removes from store.

## 6. Export: bake image annotations

- [x] 6.1 In `src/composables/useExport.ts`, add an image-annotation branch to the per-annotation baking switch that uses `pdfDoc.embedPng` for `image/png` and `pdfDoc.embedJpg` for `image/jpeg`, then calls `page.drawImage(embedded, { x, y, width: w, height: h, rotate: degrees(rotation) })`.
- [x] 6.2 Maintain a `Map<Uint8Array, PDFImage>` for the export run keyed by buffer reference identity; reuse the embedded handle for repeat references on any page.
- [x] 6.3 Wrap each per-annotation embed in a try/catch; on failure, push an entry into a per-export errors list (page number, annotation id) and continue with the next annotation.
- [x] 6.4 After the export finishes, if any embed failures occurred, surface a non-blocking error message listing them; the download still proceeds with the rest of the document baked in.
- [x] 6.5 Update `src/composables/useExport.spec.ts` with: single image bakes via `embedPng`, JPEG bakes via `embedJpg`, repeated-buffer reference yields one embed call, simulated `embedPng` failure isolates the bad image and still produces a downloadable PDF, page rotation correctly composes with image rotation.

## 7. Integration & polish

- [x] 7.1 Verify drag-and-drop of image files onto the page is still handled by `ImportDropZone` (rejected as non-PDF) and confirm the user gets a clear message — no silent swallow.
- [x] 7.2 Add a Playwright end-to-end test in `tests/` that imports a PDF, picks an image, places it on page 1, drags it, resizes it via a corner handle, undoes the resize, exports, and asserts the downloaded PDF contains an embedded image.
- [ ] 7.3 Manually verify in the dev server: tool button looks right, cursor changes correctly, placement feels natural at different page zoom levels, exported PDF opens correctly in Preview / Chrome / Adobe Reader.
- [x] 7.4 Update `README.md`'s feature list to mention image stamping (PNG/JPEG, drag/resize/rotate, baked into export).
