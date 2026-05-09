## 0. Editor layout fix (root cause)

- [x] 0.1 In `src/views/EditorView.vue`, change `.editor` from `min-height: 100vh` to `height: 100vh` so the editor is bounded by the viewport and child panes can scroll independently.
- [x] 0.2 In `src/components/PageCanvas.vue`, change `.page-canvas` flex centering to `align-items: safe center; justify-content: safe center` so a tall page can be scrolled from the top instead of being clipped behind the centered viewport.

## 1. Wire up active-thumbnail tracking in the rail

- [x] 1.1 In `src/components/ThumbnailRail.vue`, register a function-ref on each `.thumbnail-rail__slot` that stores the slot element in a `Map<string, HTMLElement>` keyed by `page.id`, and clears the entry when the ref callback receives `null`.
- [x] 1.2 Import `watch`, `nextTick`, and `useDocumentStore`'s `activePageId` access into the rail's `<script setup>` if not already present.
- [x] 1.3 Add a `suppressNextScroll` ref and update the existing `@select` handler chain so that clicking a thumbnail sets the flag *before* `store.setActivePage(...)` runs.

## 2. Implement the auto-center behavior

- [x] 2.1 Add a watcher on `store.activePageId` that, after `await nextTick()`, looks up the slot from the ref Map, calls `scrollIntoView({ block: 'center', behavior: 'smooth', inline: 'nearest' })`, and short-circuits when the lookup fails (e.g. id no longer in the list).
- [x] 2.2 In the watcher, return early when `dragIndex.value !== null` to honor the in-progress drag-reorder gesture.
- [x] 2.3 In the watcher, return early when `suppressNextScroll` is true and clear the flag.
- [x] 2.4 As a secondary gate, before scrolling compute whether the target slot is already fully within the rail's `getBoundingClientRect()` viewport; if it is, skip the scroll call. This handles the "already visible" case from any source.
- [x] 2.5 At the end of `onDragEnd` and `onDrop`, after clearing `dragIndex`/`overIndex`, re-trigger one centering pass against the current `store.activePageId` so any deferred intent during the drag is honored.

## 3. Initial-load placement

- [x] 3.1 In the rail's `onMounted` hook, invoke the same centering routine once for the current `store.activePageId` (after `await nextTick()`) so a freshly loaded long document opens with the active page at the rail center on first paint.
- [x] 3.2 Use `behavior: 'auto'` (instant) for this initial placement to avoid an animated scroll on the very first frame; reserve `'smooth'` for subsequent navigation.

## 4. Tests

- [x] 4.1 In `src/components/ThumbnailRail.spec.ts`, add a test that mounts the rail with a long page list, changes `store.activePageId` to a page near the end, awaits `nextTick`, and asserts that `Element.prototype.scrollIntoView` was called on the matching slot with `block: 'center'`.
- [x] 4.2 Add a test that simulates a thumbnail click and asserts `scrollIntoView` was *not* called for that change (suppression flag path).
- [x] 4.3 Add a test that sets `dragIndex` (via the existing dragstart handler), changes `activePageId`, and asserts no scroll occurred until drag end.
- [x] 4.4 Add a test for the short-document case: a page list small enough that the rail does not overflow its viewport — assert no scroll call.
- [x] 4.5 Add a test for the initial-load path: mount with a non-default `activePageId` already set on the store, await `onMounted` + `nextTick`, assert `scrollIntoView` was called once with `behavior: 'auto'` and `block: 'center'`.

## 5. Manual verification

- [ ] 5.0 Import a 70+ page PDF and confirm the active page canvas (right pane) is fully visible on first paint without any whole-page scrolling.
- [ ] 5.1 With the same long PDF, confirm the active thumbnail is centered in the rail on first paint without manual scroll.
- [ ] 5.2 Use keyboard navigation (existing shortcuts in `useKeyboardShortcuts`) to move several pages forward and back; confirm the rail follows smoothly.
- [ ] 5.3 Click a thumbnail that is already mid-rail and confirm the rail does not jump.
- [ ] 5.4 Drag a thumbnail to reorder while glancing at the rail; confirm no auto-scroll fights the drag, and that on drop the active page is centered.
- [ ] 5.5 Delete the active page (button or keyboard shortcut, whichever exists) and confirm the new active thumbnail is auto-centered.
- [ ] 5.6 Open a PDF whose pages render taller than the canvas pane; confirm you can scroll the pane to see the top of the page (not stuck at a clipped center).

## 6. Spec sync

- [ ] 6.1 Re-run `openspec status --change "auto-center-active-thumbnail"` and confirm the change is implementation-complete before requesting `/opsx:archive`.
