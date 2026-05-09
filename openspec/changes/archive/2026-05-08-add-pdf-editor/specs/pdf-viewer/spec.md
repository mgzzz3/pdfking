## ADDED Requirements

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
