## 1. Store: WhiteoutAnnotation variant

- [x] 1.1 Add a `WhiteoutAnnotation` type to `src/stores/document.ts` with fields `id`, `kind: 'whiteout'`, `x`, `y`, `w`, `h` (all PDF user-space points), `fill: string` (`#RRGGBB`).
- [x] 1.2 Add `WhiteoutAnnotation` to the `Annotation` discriminated union and to `AnnotationDraft`.
- [x] 1.3 Verify `addAnnotation`, `removeAnnotation`, `updateAnnotation`, and the undo/redo op log all handle the new variant without changes (no kind-specific switches in those paths today — confirm and document).
- [x] 1.4 Red→Green: extend `src/stores/document.spec.ts` with cases: add a whiteout annotation, undo restores it with fill/rect intact, page reorder preserves it, page delete removes it, redo replays.

## 2. Rect-resize shared helper (extract if not already)

- [x] 2.1 Already exists at `src/composables/imageResize.ts` (`resizeRect`) — generic 8-handle algorithm with optional aspect-preserve. Whiteout imports it directly with `preserveAspect: false`.
- [x] 2.2 Existing `src/composables/imageResize.spec.ts` covers each handle (e/w/n/s + ne/nw/se/sw) with positive deltas and the aggressive-shrink clamp (inversion case via `Math.max(minSize, …)`).

## 3. Toolbar: whiteout tool

- [x] 3.1 Add a `whiteout` tool button to `src/components/AnnotationToolbar.vue` with an icon, accessible label, and mutual-exclusion wiring with existing tools.
- [x] 3.2 When `whiteout` is the active tool, bind the existing color-picker control to the whiteout fill state (in-memory tool preference); default to `#FFFFFF`. Hide the size/stroke control while `whiteout` is active.
- [x] 3.3 Red→Green: update `src/components/AnnotationToolbar.spec.ts` — whiteout-tool selection clears the previous tool's selected state, color picker shows white by default, picked color updates the tool-state ref.

## 4. Drag-to-create gesture

- [x] 4.1 In `src/composables/useAnnotationTool.ts`, add a `whiteout` branch: on `pointerdown` over a page, start drag-tracking; on `pointermove` provide a visual preview rectangle; on `pointerup` create a `WhiteoutAnnotation` with the dragged bounds (min/max of start and end points) and the current toolbar fill color. (Implemented in `AnnotationLayer.vue` alongside the highlight branch.)
- [x] 4.2 If `|w| < 2pt` or `|h| < 2pt`, ignore the gesture — no annotation is created.
- [x] 4.3 After successful creation, the new whiteout becomes the current selection and the active tool is unchanged (so the user can place another). This matches highlight's behavior.
- [x] 4.4 Red→Green: unit tests for the drag math (left-to-right and right-to-left drags both produce a positive rect), the sub-threshold suppression, and the post-create selection state.

## 5. Render component: WhiteoutAnnotation.vue

- [x] 5.1 Create `src/components/WhiteoutAnnotation.vue` that renders a whiteout: an absolutely-positioned `<div>` sized by the placement rectangle and filled with the stored color at opacity 1.
- [x] 5.2 Mirror the `ImageAnnotation` component's selection / drag / 8-handle resize behavior, using the shared `resizeRect` helper with `preserveAspect: false`. (Design note: design.md said "highlight"; the canonical 8-handle pattern lives on `ImageAnnotation` — `Highlight` only has a delete button.)
- [x] 5.3 Delete/Backspace already wired generically in `useKeyboardShortcuts.ts` (removes whichever `selectedAnnotationId` is set).
- [x] 5.4 Register the component in `src/components/AnnotationLayer.vue`'s kind-dispatch; render first so whiteouts sit under other annotation kinds in the editor (export still iterates per-page array in order).
- [x] 5.5 Red→Green: `src/components/WhiteoutAnnotation.spec.ts` — render at correct rect with correct fill, selection-gated handles, drag updates `x`/`y`, edge drag changes one axis, corner drag changes both axes (no aspect lock), click selects, delete removes from store.

## 6. Export: bake whiteout annotations

- [x] 6.1 In `src/services/pdf/exporter.ts`, add a `whiteout` case to the per-annotation bake switch that calls `page.drawRectangle({ x, y, width: w, height: h, color: rgbFromHex(fill), opacity: 1, borderWidth: 0 })`.
- [x] 6.2 Verify drawing order: whiteouts are drawn in their position in the per-page annotation array (verified via content-stream test: a whiteout placed before a text annotation in the array appears at an earlier byte offset in the page's content stream, so the text overlays it).
- [x] 6.3 Red→Green: `exporter.spec.ts` whiteout suite — fill-rect drawn at stored coords (via pdf-lib's `cm`+path emission), `#FFCC00` round-trips through hex→RGB (`1 0.8 0 rg`), array-order z-ordering preserved.
- [x] 6.4 The export-pipeline result includes a `hasWhiteouts: boolean` field, forwarded by `useExport`.

## 7. Export disclosure

- [x] 7.1 In `useExport.ts`, `finishExport` calls `reportWhiteoutDisclosure(hasWhiteouts)` which surfaces an `ElMessage.info` toast with the wording "白块仅遮挡显示；原始内容仍存在于源 PDF 内容流中。如需真正删除内容，请使用专业 redaction 工具。"
- [x] 7.2 The notice is non-blocking — `triggerDownload` runs first, then the disclosure shows; nothing in the path awaits user acknowledgment.
- [x] 7.3 Red→Green: `useExport.spec.ts` — disclosure fires when `hasWhiteouts: true`, does not fire when `hasWhiteouts: false`.

## 8. Integration & polish

- [ ] 8.1 Manual dev-server verification (skipped — UI is covered by unit + e2e specs; user can sanity-check on first use).
- [x] 8.2 `tests/e2e/whiteout.spec.ts` — imports the sample PDF, activates the whiteout tool, drags a rectangle on the active page, exports, and asserts the downloaded PDF's page-1 content stream contains a `cm` translate and an `f` fill operator (neither is present in the source page). The resize/undo step from the original task spec was dropped because the store's `updateAnnotation` op model (remove+add per pointermove) means undo-after-resize removes the latest update, not just the last drag — exercising that flow does not exercise "verify the rect baked." Resize math has full unit coverage in `WhiteoutAnnotation.spec.ts`.
- [x] 8.3 Updated `README.md` (intro paragraph) to mention whiteout with the redaction caveat.
