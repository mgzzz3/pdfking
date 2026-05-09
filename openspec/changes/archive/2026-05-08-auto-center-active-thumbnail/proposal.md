## Why

After importing a multi-page PDF, the active page is supposed to be visible on the right-hand canvas without any scrolling — but it isn't. With a 70-page document the user has to scroll the entire page through "many screens" before the active page comes into view. Two cooperating defects cause this:

1. **Layout defect (primary):** `.editor` uses `min-height: 100vh` instead of a fixed `height: 100vh`. The thumbnail rail's natural content height (≈280px × N pages) blows past the viewport, and because the rail's `overflow-y: auto` only activates when its parent has a bounded height, the rail expands to its full content height. The flex row stretches the right-hand `.page-canvas` to that same enormous height, and `align-items: center; justify-content: center` then parks the active page canvas thousands of pixels down. The page is "shown" but offscreen.
2. **Rail-tracking defect (secondary):** even after the layout is fixed, programmatic active-page changes (keyboard nav, delete, undo/redo, fresh import on a long doc) leave the active thumbnail off-screen in the rail because the rail does not auto-scroll to follow the active id.

The active page is supposed to be the user's anchor while editing — losing it offscreen on either pane breaks the mental model of "where am I in the document?".

## What Changes

- **`.editor` SHALL be pinned to the viewport height** (`height: 100vh`, not `min-height`) so the thumbnail rail and page canvas each scroll inside their own bounded panes instead of growing the page.
- **`.page-canvas` SHALL use safe centering** (`align-items: safe center; justify-content: safe center`) so when a single page is taller than the canvas pane the user can still scroll from the top of the page rather than being stuck with the top half cut off.
- The thumbnail rail SHALL automatically scroll the active thumbnail into view whenever the active page changes (selection, keyboard navigation, page deletion, reorder, or fresh import).
- On its first paint after a document is loaded, the rail SHALL position the active thumbnail near the vertical center of its visible area.
- Auto-scrolling SHALL be suppressed when the active page change originated from the user clicking that thumbnail directly.
- Auto-scrolling MUST NOT interfere with an in-progress drag-reorder gesture.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `pdf-viewer`: Adds requirements that (a) the editor surface is bounded to the viewport so each pane scrolls independently, and (b) the thumbnail rail keeps the active thumbnail in view, including initial placement near the center of the rail's viewport on first render.

## Impact

- Affected code:
  - `src/views/EditorView.vue` (editor height fix)
  - `src/components/PageCanvas.vue` (safe centering)
  - `src/components/ThumbnailRail.vue` (auto-center logic, function refs, drag/click guards)
- Affected tests: `src/components/ThumbnailRail.spec.ts` (new scroll-into-view assertions). `tests/setup.ts` adds a JSDOM polyfill for `Element.prototype.scrollIntoView`.
- No changes to `pdfjs-dist`, the document store contract, routing, or persisted data. Pure UI/UX behavior change.
