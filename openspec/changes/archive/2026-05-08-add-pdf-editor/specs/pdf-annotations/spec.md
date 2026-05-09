## ADDED Requirements

### Requirement: Annotation toolbar

The editor SHALL display an annotation toolbar with at minimum the following tools, mutually exclusive: `select` (default), `text`, `highlight`, `draw`. The active tool SHALL be visually indicated. A color picker and (where applicable) a size/stroke control SHALL be available alongside the active tool.

#### Scenario: Selecting a tool updates the active tool

- **WHEN** the user clicks the `text` tool in the toolbar
- **THEN** `text` becomes the active tool, the previous tool's selected state is cleared, and the cursor over the page canvas reflects the text-input affordance

### Requirement: Text annotation

When the `text` tool is active, the editor SHALL allow the user to click anywhere on the active page to create a text annotation at that position. The annotation SHALL be editable in place, draggable to a new position, and deletable. Each annotation is stored on the active page in the document store with its position in PDF user-space coordinates, font size, and color.

#### Scenario: Click-to-create text annotation

- **WHEN** the `text` tool is active and the user clicks at position (x, y) on the active page
- **THEN** a new text annotation is created on that page at the equivalent PDF user-space coordinates and an editable input is focused for the user to type

#### Scenario: Empty text annotation is discarded on blur

- **WHEN** the user creates a text annotation but blurs the input without entering any characters
- **THEN** the empty annotation is removed from the store

#### Scenario: Non-Latin text rejected with message

- **WHEN** the user attempts to commit text containing characters outside the Latin-1 range (e.g. CJK)
- **THEN** the text is not committed, the input remains focused with the entered text preserved, and a non-blocking message states that non-Latin annotation text is not yet supported

### Requirement: Highlight annotation

When the `highlight` tool is active, the editor SHALL allow the user to drag a rectangle on the active page; on release a highlight annotation SHALL be created with the dragged rectangle as its bounds, the toolbar's selected color, and a fixed opacity (default 0.4). Highlights SHALL be selectable, draggable, resizable, and deletable.

#### Scenario: Drag-to-create highlight

- **WHEN** the `highlight` tool is active and the user presses on (x1, y1), drags to (x2, y2), and releases
- **THEN** a highlight annotation with bounds spanning those points is created on the active page in the store

### Requirement: Draw annotation

When the `draw` tool is active, the editor SHALL allow the user to draw freehand strokes on the active page. Each completed stroke (pointer-down to pointer-up) SHALL produce a draw annotation whose path is recorded as an SVG path string in the store, in PDF user-space coordinates, with the toolbar's selected color and stroke width.

#### Scenario: Freehand stroke creates draw annotation

- **WHEN** the `draw` tool is active and the user presses, moves the pointer through multiple points, and releases
- **THEN** a draw annotation containing an SVG path through those points is added to the active page in the store

### Requirement: Per-page annotation list

The document store SHALL keep annotations in a map keyed by the page's stable id, so that reordering or rotating a page preserves its annotations.

#### Scenario: Reordering preserves annotations

- **WHEN** a page with annotations is dragged to a new position in the order
- **THEN** the annotations remain associated with that page (unchanged in the store) and render on the same page after the reorder

#### Scenario: Deleting a page removes its annotations

- **WHEN** a page with annotations is deleted
- **THEN** that page's annotation list is removed from the store
