## ADDED Requirements

### Requirement: Editor is bounded to the viewport

The editor surface SHALL be pinned to the browser viewport height so that the thumbnail rail and page canvas each scroll within their own bounded panes. The editor MUST NOT expand its own height in response to thumbnail rail content; rails with more thumbnails than fit the viewport SHALL scroll internally rather than push the page canvas downward. The page canvas pane SHALL use safe centering for its content, so when the active page is taller than the pane the user is able to scroll from the top of the page (not be left with the top half clipped).

#### Scenario: Many-page document does not extend the editor below the viewport

- **WHEN** a document with enough pages to make the rail content overflow the viewport is loaded
- **THEN** the editor's bounding rectangle is no taller than the browser viewport, and the thumbnail rail handles its own overflow internally

#### Scenario: Active page canvas is reachable on first paint

- **WHEN** a multi-page document is freshly imported and the first page is set active
- **THEN** the active page's canvas is visible inside the page canvas pane on the first screen, with no whole-page scrolling required to find it

#### Scenario: Tall page canvas can be scrolled from the top

- **WHEN** the active page renders taller than the available page canvas pane height
- **THEN** the user can scroll within the pane to see the top of the page (the top edge is not clipped behind the viewport boundary)

### Requirement: Active thumbnail stays in view

The thumbnail rail SHALL keep the active page's thumbnail within its visible scroll area at all times. Whenever the active page id changes — including the initial load of a document, programmatic navigation (keyboard shortcuts, page deletion, page reorder, undo/redo), or any other indirect cause — the rail SHALL scroll so that the active thumbnail is fully visible. On initial load and on indirect navigation the active thumbnail SHALL be positioned approximately at the vertical center of the rail's visible area when the document is long enough for that position to be reachable; for documents shorter than the rail viewport, no scrolling is needed and the rail SHALL remain at its natural position.

#### Scenario: Initial load of a long document centers the active thumbnail

- **WHEN** a document with enough pages to overflow the rail viewport is freshly loaded and the first page is set active by default
- **THEN** the rail's scroll position places the active thumbnail at approximately the vertical center of the rail's visible area without any user input

#### Scenario: Programmatic navigation scrolls the rail to follow the active page

- **WHEN** the active page id changes via a keyboard shortcut, page deletion, page reorder, or any other source other than the user clicking a thumbnail
- **THEN** the rail scrolls so that the new active thumbnail is fully visible, centered when there is room to do so

#### Scenario: Clicking an already-visible thumbnail does not yank the rail

- **WHEN** the user clicks a thumbnail that is already at least partially visible inside the rail viewport
- **THEN** the rail does not perform any auto-scroll, leaving the user's current scroll position intact

#### Scenario: Short documents do not trigger scrolling

- **WHEN** the entire thumbnail rail content fits within the rail's visible area
- **THEN** no auto-scroll is performed regardless of which page is active

#### Scenario: Auto-scroll does not interrupt drag-reorder

- **WHEN** the user is in the middle of a thumbnail drag-reorder gesture and the active page id changes as a side effect
- **THEN** the rail does not auto-scroll until the drag gesture has ended
