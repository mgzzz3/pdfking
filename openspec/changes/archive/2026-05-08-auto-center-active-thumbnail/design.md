## Context

The editor lives in `EditorView.vue` as a `min-height: 100vh` flex column: a toolbar on top and an `.editor__body` flex row beneath it containing `ThumbnailRail.vue` (left, `width: 180px`, `overflow-y: auto`) and `PageCanvas.vue` (right, `flex: 1`, `overflow: auto`, flex-centered children). With many pages, the thumbnail rail's natural content height (≈280px per slot) far exceeds the viewport. Because `.editor` uses `min-height` rather than `height`, the editor freely grows past 100vh; the body grows with it; the rail's `overflow-y: auto` never triggers because its parent imposes no upper bound; and `.page-canvas`'s `align-items: center; justify-content: center` places the active page canvas at the vertical midpoint of an enormous column — sometimes thousands of pixels below the viewport. The user perceives this as "the active page is not visible — I have to scroll many screens to find it."

`ThumbnailRail.vue` renders a vertically scrollable column of `ThumbnailItem` slots, one per page in `useDocumentStore().pages`. Active selection is purely state-driven — the rail does not currently react to active-page changes by adjusting its own scroll position. Even after the layout defect is fixed and the rail scrolls inside its own pane, the rail still won't auto-follow programmatic active-page changes (keyboard nav, delete, undo/redo) — the user has to scrub the rail to find the highlighted thumbnail.

Existing facts:
- `store.activePageId` is the single source of truth for which thumbnail is "active". It is the natural trigger to watch.
- `ThumbnailItem` already accepts an `active` prop and the rail iterates with `:key="page.id"`. The DOM element for the active thumbnail can be located via a per-slot ref or a `data-testid="thumbnail-active"` attribute.
- The rail must coexist with an in-progress drag-reorder gesture (tracked by `dragIndex`/`overIndex` refs in the rail). Auto-scrolling during a drag would visually fight the user.
- `PageCanvas.vue` is unrelated to this scroll behavior — it shows only the active page on its own canvas.

## Goals / Non-Goals

**Goals:**
- The active page canvas is visible inside the page canvas pane on first paint, regardless of how many pages the document has.
- The thumbnail rail and page canvas each scroll within their own pane; the editor itself does not scroll.
- A single page taller than the canvas pane remains scrollable from its top edge.
- Active thumbnail is always within the rail's visible viewport after the active page id changes from any source.
- On initial document load and on indirect navigation, the active thumbnail lands at approximately the vertical center of the rail.
- Behavior is silent and predictable — no unexpected scroll when the user clicks an already-visible thumbnail.
- No regression to existing drag-reorder UX.

**Non-Goals:**
- No change to `PageCanvas` layout, zoom, or page-rendering pipeline.
- No new store fields, no persisted scroll state across reloads.
- No keyboard navigation enhancements (out of scope; this change just makes the rail follow whatever the active id is).
- No animation tuning beyond the browser-native `scrollIntoView({ behavior: 'smooth' })` default; we accept whatever the platform provides.

## Decisions

### Decision 0: Pin the editor to the viewport and use safe centering for the page canvas

Two CSS-only changes in `EditorView.vue` and `PageCanvas.vue`:
- `.editor`: `min-height: 100vh` → `height: 100vh`. With a fixed parent height, `.editor__body`'s `flex: 1` resolves to a finite remaining height; the rail's `overflow-y: auto` activates inside that bound; the page canvas pane stops being stretched to the rail's natural content height.
- `.page-canvas`: `align-items: center; justify-content: center` → `align-items: safe center; justify-content: safe center`. The `safe` keyword tells the browser to fall back to `start` alignment when the content overflows, so a single tall page can be scrolled from the top instead of being centered (and thereby clipped) inside the pane.

**Why this is the root fix and not the auto-center watcher alone:** the user-reported symptom was "I scroll many screens to find the active page on the right." Auto-centering the *thumbnail rail* would not have addressed that — the active page canvas was being parked offscreen by the editor's layout, not the rail. The watcher (Decisions 1–5 below) is still valuable for keyboard-driven navigation through long documents, but it is a secondary concern. Both fixes ship together because the rail-tracking work was already complete and the layout fix is a one-line CSS change.

**Alternatives considered:**
- *Set `.editor { height: 100dvh }` (dynamic viewport)* — slightly nicer on mobile browsers with retracting URL bars, but introduces a Safari version-floor question we don't need to take on for this change. `100vh` is sufficient for a desktop editor app.
- *Wrap the canvas in a block-scroll container with `margin: auto` instead of flexbox safe-centering* — works, but rewrites more layout for the same result. `safe center` is one keyword.

### Decision 1: Use the native `Element.scrollIntoView({ block: 'center' })` API

We watch `store.activePageId` from inside `ThumbnailRail.vue`. When it changes, we look up the corresponding slot DOM node and call `scrollIntoView({ block: 'center', behavior: 'smooth', inline: 'nearest' })`.

**Why this over alternatives:**
- *Manual `scrollTop` math* (`rail.scrollTop = item.offsetTop - rail.clientHeight / 2 + item.clientHeight / 2`) — works, but duplicates what the browser already does correctly, and we'd have to re-derive it whenever padding/margins change.
- *`IntersectionObserver` + custom scroller* — over-engineered for a single anchored target. The observer is the right tool when you need to react to *visibility*, not to *force* visibility.
- *A library like `scroll-into-view-if-needed`* — adds a dependency for a one-line built-in. The standard `scrollIntoView` is sufficient given our "center when possible, otherwise nearest edge" requirement; `block: 'center'` already degrades gracefully for short content.

`block: 'center'` covers both "initial load on long doc" and "programmatic nav" requirements with a single call. For short documents the browser is a no-op since the element is already in view.

### Decision 2: Suppress the scroll when the user just clicked the thumbnail

Direct user clicks already keep the thumbnail under the cursor; auto-scrolling on top of a click looks like a yank. We suppress the watcher action in this one case.

**Approach:** track a transient `suppressNextScroll` ref. When `ThumbnailItem` emits `select`, the rail sets `suppressNextScroll = true` *before* updating the store. The watcher reads-and-clears the flag on its next firing.

**Alternatives considered:**
- *Visibility check in the watcher* (only scroll if the active item is currently outside the viewport) — also viable and arguably cleaner because it generalizes (it would also no-op when the active page changes to a page that happens to already be in view). We pick this as a *secondary* gate in addition to the click suppression — defense in depth — because relying on the click flag alone leaves a race window if the click handler order is ever reshuffled.
- *Debouncing all scrolls* — would mask real navigation events. Rejected.

Final rule: scroll only when (`!suppressNextScroll` AND the target is not already fully visible).

### Decision 3: Wait for the next DOM tick before measuring

When the active page changes as a side effect of pages being added or removed (e.g. delete, undo/redo, fresh import), Vue may not have rendered the new slot list yet by the time the watcher fires. We use `await nextTick()` inside the watcher before querying the DOM node. Without this, the very first auto-center on initial load can target a stale or missing element.

### Decision 4: Skip auto-scroll while a drag is in progress

The rail already owns `dragIndex` (non-null when dragging). The watcher returns early if `dragIndex.value !== null`. When the drag ends (`onDragEnd` / `onDrop`), we re-trigger one centering pass against the current active id, so any pending intent is honored.

### Decision 5: Locate the slot via a Map of refs keyed by page id

Iterating `:ref="(el) => slotRefs.set(page.id, el as HTMLElement)"` (using Vue 3's function-ref form) gives O(1) lookup. We clean entries when slots unmount via the function-ref's `null` callback. This avoids querySelector-based DOM walking and is robust to reordering.

## Risks / Trade-offs

- **Smooth scrolling on rapid keyboard nav** → If a user holds the down-arrow shortcut, multiple `scrollIntoView` calls overlap. Mitigation: `behavior: 'smooth'` is best-effort; browsers coalesce. If it visibly stutters in practice we can fall back to `behavior: 'auto'` for cases where the previous active change was within the last ~150 ms. Defer until observed.
- **Test environment differences** → JSDOM does not implement layout, so `Element.scrollIntoView` is a no-op stub there. Tests must assert that the method was *called* (spy on the prototype or on the resolved element) rather than checking actual scroll offsets.
- **Initial-load timing** → The first watcher fires before the rail mounts only if `activePageId` is set synchronously by the store on import. We rely on Vue's standard lifecycle: the rail's `onMounted` plus `nextTick` in the watcher together ensure the DOM exists before we measure. If a future change moves active-page selection earlier in the import flow, this will still work because the watcher does not assume an order — it only assumes the slot eventually mounts.
- **Drag-reorder side effect** → Currently `movePage` does not change the active id, so the conflict is theoretical. We still gate on `dragIndex` because the rail's drag handlers are the natural source of "user is busy" and we want the policy to be future-proof.

## Migration Plan

Pure additive UI behavior. No data migration, no flag, no rollback procedure beyond reverting the commit. The existing `Thumbnail rail` requirement and its scenarios remain valid; the new `Active thumbnail stays in view` requirement layers on top.

## Open Questions

- Should we expose a user preference to disable auto-centering? Not for this change — wait for feedback before adding configuration surface.
