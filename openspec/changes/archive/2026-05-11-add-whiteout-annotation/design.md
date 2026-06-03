## Context

The annotation pipeline (`src/stores/document.ts`, `AnnotationLayer.vue`, `src/services/pdf/exporter.ts`, `useAnnotationTool.ts`) has settled into a recognizable pattern: a discriminated `Annotation` union, a per-page list keyed by stable page id, generic store actions hooked into the op log, a toolbar with mutually-exclusive tools, kind-dispatched render components, and a per-kind export-bake branch. Adding `image` followed this pattern, as did the CJK fix on top of `text`. Whiteout is the next entry in that ledger.

The only thing genuinely new is the *purpose*: whiteout exists to *visually mask* underlying content. That purpose has implications — for the disclosure at export time, for whether opacity is allowed, and for what shows up under a whiteout when the page is rotated or its source content moves. This design pins those down.

## Goals / Non-Goals

**Goals:**
- A user can pick the `whiteout` tool, drag a rectangle on the active page, and see the page contents under that rectangle covered by a solid fill in the chosen color.
- The placed whiteout is selectable, draggable, resizable, and deletable — matching the existing highlight UX so users don't have to learn new interactions.
- Whiteouts roundtrip cleanly through undo/redo, page reorder, page delete, and export.
- Exported PDFs contain whiteouts as native filled rectangles (drawn via `pdf-lib`'s `drawRectangle`), not as flattened pixels of the whole page.
- The export disclosure makes the limitation of whiteout clear without being a blocker: white blocks visually mask content, but they don't strip the underlying content stream.
- The change is additive: no existing annotation kind, store action, export behavior, or hotkey changes.

**Non-Goals:**
- True content-stream redaction. Whiteout never removes source PDF text/image operators. A future change (out of scope here) would handle real redaction.
- Variable opacity. Whiteouts are always fully opaque, because partial opacity defeats the masking purpose and overlaps semantically with highlight (which is the existing partial-opacity colored rectangle annotation).
- Stroke / border / shadow on whiteouts. A whiteout is a flat fill, full stop.
- Auto-snapping a whiteout's bounds to underlying text run boxes. That intelligence belongs in `add-edit-existing-text` and is layered on top of whiteout there; the whiteout primitive itself stays dumb.
- Persistence across page reload — the editor is in-memory today and this change doesn't introduce a storage layer.

## Decisions

### Decision 1: Whiteout is its own annotation kind, not "highlight with opacity = 1"

A `WhiteoutAnnotation` is a new variant on the `Annotation` union, with `kind: 'whiteout'`, a fill color, and a placement rectangle. It is *not* implemented as a highlight with the opacity forced to 1.

**Why over alternatives:**
- *Alternative A (reuse highlight, parameterize opacity)*: would entangle two semantically different annotations under one type. Highlight is a transparent colored marker over text; whiteout is an opaque mask. They have different export disclosure rules, different default colors, different toolbar affordances, and they will diverge further over time (e.g., the `add-edit-existing-text` change creates whiteout + text composites — coupling that to highlight would be wrong). Rejected.
- *Alternative B (generic "shape" annotation kind covering rectangles, ellipses, etc.)*: premature abstraction. We have one shape kind needed today (rect) and a clear future second one (text-edit composite, which is *not* a shape). Building a shape system before the second shape kind exists is YAGNI. Rejected.
- *Chosen*: dedicated `WhiteoutAnnotation`. Mirrors the precedent set by `image` and `highlight`.

### Decision 2: Drag-to-create gesture, exactly like highlight

When the `whiteout` tool is active, pressing on `(x1, y1)`, dragging to `(x2, y2)`, and releasing creates a whiteout with bounds `min/max` of those points (so the user can drag in any direction). Below a minimum threshold (`< 2pt` on either axis) the gesture is ignored — no annotation is created — to suppress accidental "click-with-tiny-jitter" creates.

**Why over alternatives:**
- *Alternative A (click-to-place at default size)*: feels arbitrary for a redaction tool — the user almost always wants a specific size matching the content being masked. Rejected.
- *Alternative B (click-and-resize-later)*: same as A but more steps. Rejected.
- *Chosen*: drag-to-create. Matches the highlight learning the user has already done.

### Decision 3: Color picker reused, default white, no opacity control

When the `whiteout` tool is active, the toolbar's existing color-picker control is bound to the whiteout's fill color. The default swatch is `#FFFFFF`. The size/stroke and opacity controls are hidden while `whiteout` is active. The selected color is persisted as a tool-state preference (in-memory only, not across reload) the same way the highlight tool persists its color.

**Why:** Reusing the existing color picker keeps the toolbar visually consistent and avoids a second UI element. Default white covers the 90% case (printed PDFs on white paper). The color picker handles the 10% case (colored backgrounds) without us building anything new.

### Decision 4: Z-order is array order, just like every other annotation

Whiteouts render in their position within the per-page annotation array, both in the editor and on export. So if a user creates a whiteout, then a text annotation, the text appears on top of the whiteout (which is what you want for "cover and write"). Whiteouts don't auto-sink to the bottom of the array or pull rank.

**Why:** It's the existing rule for every other annotation kind. Surprising the user with a special rule for whiteout would also surprise the `add-edit-existing-text` composite op, which creates `[whiteout, text]` in that order and relies on array order to render correctly.

### Decision 5: Export bakes whiteouts via `pdf-lib`'s `drawRectangle`

In the per-annotation bake switch in `exporter.ts`, the `whiteout` branch calls `page.drawRectangle({ x, y, width: w, height: h, color: rgbFromHex(fill), opacity: 1, borderWidth: 0 })`. No clip, no compositing trick — `drawRectangle` paints opaque pixels on top of the source page content, which is exactly the whiteout semantics. The annotation is drawn in array order along with everything else.

**Why over alternatives:**
- *Alternative A (use pdfjs to rasterize the page then overlay the whiteout flattened in)*: would destroy text selectability in the exported PDF, throw away the resolution-independence of vector content, and bloat the file. Rejected.
- *Alternative B (try to manipulate the source content stream to actually remove what's underneath)*: this is true redaction, explicitly a non-goal.
- *Chosen*: native `drawRectangle`. Matches highlight's export path exactly.

### Decision 6: Disclosure surfaces at export time, not at whiteout-creation time

When the export dialog opens (or, if export goes directly to download in some paths, when the export succeeds), a non-blocking notice is shown if the document contains at least one whiteout. The notice explains that whiteouts visually mask content but the underlying content remains in the source PDF, and points the user at a real redaction tool if that matters. There is no per-creation popup, no "are you sure" interstitial, no setting to disable the notice.

**Why over alternatives:**
- *Alternative A (popup on first whiteout creation, with "don't show again")*: interrupts the user mid-flow when they're least receptive, and "don't show again" is itself a new piece of state to manage.
- *Alternative B (silent — no disclosure)*: dangerous in legal/medical/contract contexts where the user might genuinely think the underlying text is gone.
- *Alternative C (block export with a confirmation modal)*: condescending; for casual use (covering a date you don't want to share visually) this would be friction with no payoff.
- *Chosen*: non-blocking notice at export time. Tells the truth at the moment it matters (the user is about to send the file somewhere), without nagging.

## Risks / Trade-offs

- **Users may not read the export disclosure.** Some users will treat whiteout as redaction regardless of what the notice says. → Mitigation: the wording is direct ("原始内容仍存在于源 PDF 的内容流中") rather than legalistic. Beyond that, we accept the trade-off — making it a blocking modal would create more user frustration than the marginal safety gain.
- **Color picker default of white is wrong for colored-background PDFs.** A user covering a date on a yellow form will get a white block that's visually obvious. → Mitigation: the picker is *right there* in the toolbar, and the `add-edit-existing-text` change will introduce auto-sampling for the common case. v1 is "default white, user adjusts manually," same as every other PDF editor on the market.
- **Eight-handle resize math overlap with highlight.** Highlight already has resize handles; we can share the helper. If we duplicate the math instead of extracting a shared module, we'll have two copies to keep in sync when the next rectangular annotation lands. → Mitigation: extract the rect-resize math into a small pure helper module (if not already done) and unit-test it once. Reuse from both highlight and whiteout.
- **Page rotation interaction.** Whiteout position is stored in PDF user-space points relative to the unrotated page. A page rotated 90° in the editor will rotate its whiteouts along with it on export — same as every other annotation. → Verify with an export test; no extra logic expected.
- **Empty / sub-threshold drag.** A user clicking-and-releasing without moving creates a 0×0 whiteout in a naive implementation, which is invisible but still in the store. → The 2pt-per-axis threshold (Decision 2) makes this a non-event. Add a unit test for the threshold.
