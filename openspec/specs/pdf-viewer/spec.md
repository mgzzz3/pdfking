# pdf-viewer Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Thumbnail rail

The editor SHALL render a vertical rail of page thumbnails along the left side of the viewport. Thumbnails SHALL appear in the current document order (as held in the document store), reflect each page's current rotation, and indicate which thumbnail represents the active page with a visible selected state. The rail SHALL be scrollable when there are more thumbnails than fit on screen.

#### Scenario: Thumbnail count matches page count

- **WHEN** a document with N pages is loaded into the store
- **THEN** the thumbnail rail renders exactly N thumbnails

#### Scenario: Active thumbnail is visually distinct

- **WHEN** the user has selected a page as active
- **THEN** that page's thumbnail in the rail has a selected state visibly different from the unselected thumbnails

#### Scenario: Rotation reflected in thumbnails

- **WHEN** a page's rotation is changed in the store
- **THEN** the corresponding thumbnail re-renders with the new rotation applied

### Requirement: Active page canvas

The editor SHALL render the currently active page on a main canvas using `pdfjs-dist`. The canvas SHALL be sized to fit the available editor area while preserving the page aspect ratio, and SHALL re-render whenever the active page or its rotation changes. Rendering SHALL run inside `pdfjs-dist`'s Web Worker so the main thread remains responsive.

#### Scenario: Selecting a thumbnail updates the active page

- **WHEN** the user clicks a thumbnail in the rail
- **THEN** that page's id becomes the active page id in the store, and the main canvas re-renders that page

#### Scenario: First page is active by default

- **WHEN** a document is freshly imported
- **THEN** the first page in the current order is the active page and is rendered on the main canvas

### Requirement: Empty-document handling

If the document store is empty, the editor route SHALL not render an empty viewer; instead it SHALL be impossible to reach the editor route in that state (per the `app-shell` redirect requirement).

#### Scenario: Editor never renders empty

- **WHEN** a navigation event would otherwise render `EditorView` with no source documents loaded
- **THEN** the user is redirected to `/` before the empty viewer renders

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

