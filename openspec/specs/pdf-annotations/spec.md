# pdf-annotations Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Annotation toolbar

The editor SHALL display an annotation toolbar with at minimum the following tools, mutually exclusive: `select` (default), `text`, `highlight`, `draw`, `image`, `whiteout`. The active tool SHALL be visually indicated. A color picker and (where applicable) a size/stroke control SHALL be available alongside the active tool. The `image` tool has no color or size control; selecting it instead opens a file picker for the user to choose a PNG or JPEG before placement. The `whiteout` tool has a color picker (default `#FFFFFF`) but no size, stroke, or opacity control.

#### Scenario: Selecting a tool updates the active tool

- **WHEN** the user clicks the `text` tool in the toolbar
- **THEN** `text` becomes the active tool, the previous tool's selected state is cleared, and the cursor over the page canvas reflects the text-input affordance

#### Scenario: Selecting the image tool opens a file picker

- **WHEN** the user clicks the `image` tool in the toolbar
- **THEN** `image` becomes the active tool, the previous tool's selected state is cleared, and a file picker opens accepting `image/png` and `image/jpeg`

#### Scenario: Cancelling the image-tool file picker reverts the tool

- **WHEN** the user activates the `image` tool and then dismisses the file picker without choosing a file
- **THEN** the active tool reverts to the previously selected tool (or `select` if none) and no annotation is created

#### Scenario: Selecting the whiteout tool exposes a color picker defaulted to white

- **WHEN** the user clicks the `whiteout` tool in the toolbar
- **THEN** `whiteout` becomes the active tool, the previous tool's selected state is cleared, the toolbar's color picker is bound to the whiteout fill (showing `#FFFFFF` as the default), and the size/stroke and opacity controls are hidden

### Requirement: Text annotation

When the `text` tool is active, the editor SHALL allow the user to click anywhere on the active page to create a text annotation at that position. The annotation SHALL be editable in place, draggable to a new position, and deletable. Each annotation is stored on the active page in the document store with its position in PDF user-space coordinates, font size, and color. The annotation MAY contain any Unicode text — including CJK, Cyrillic, and other non-Latin scripts.

#### Scenario: Click-to-create text annotation

- **WHEN** the `text` tool is active and the user clicks at position (x, y) on the active page
- **THEN** a new text annotation is created on that page at the equivalent PDF user-space coordinates and an editable input is focused for the user to type

#### Scenario: Empty text annotation is discarded on blur

- **WHEN** the user creates a text annotation but blurs the input without entering any characters
- **THEN** the empty annotation is removed from the store

#### Scenario: Non-Latin text commits without rejection

- **WHEN** the user enters non-Latin text (e.g. 中文) into a text annotation and blurs the input
- **THEN** the text is committed to the store unchanged, the input is no longer focused, and no error message is shown

<!-- The previous "Non-Latin text rejected with message" scenario lived inside the Text annotation
     requirement, not as a separate requirement, so it is replaced by the MODIFIED Text annotation
     above (which now contains the "Non-Latin text commits without rejection" scenario). No REMOVED
     Requirements block is needed. -->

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

### Requirement: Image annotation placement

When the `image` tool is active and the user has chosen a valid PNG or JPEG file, the editor SHALL change the cursor over the page canvas to a placement cursor and, on the next click on a page, SHALL create an image annotation on that page. The image SHALL be placed at its intrinsic pixel dimensions converted to PDF user-space points, clamped so its longer edge does not exceed 50% of the page's longer edge, and centered on the click point. After placement the active tool SHALL revert to `select` with the new image annotation selected.

#### Scenario: Click-to-place creates an image annotation centered on the click

- **WHEN** the `image` tool is active with a chosen 200×100 px PNG and the user clicks at point (cx, cy) on the active page
- **THEN** a new image annotation is created on that page whose placement rectangle is centered at (cx, cy) in PDF user-space coordinates, with width and height derived from the image's intrinsic dimensions (clamped to fit the page)

#### Scenario: Oversized image is clamped to fit the page

- **WHEN** the user places an image whose intrinsic dimensions exceed 50% of the page's longer edge
- **THEN** the placed image's longer edge is set to 50% of the page's longer edge and its shorter edge is scaled to preserve the intrinsic aspect ratio

#### Scenario: Tool reverts to select after placement

- **WHEN** the user successfully places an image annotation
- **THEN** the active tool reverts to `select` and the newly placed image annotation is the current selection

### Requirement: Image annotation file validation

The editor SHALL accept only PNG and JPEG files for image annotations, identified by magic-number byte sniffing rather than the file's MIME type or extension alone. The editor SHALL reject files larger than 10 MB or whose intrinsic dimensions exceed 4096 px on either axis. Rejected files SHALL produce a non-blocking error message identifying the reason, and no annotation SHALL be created.

#### Scenario: Non-PNG/JPEG file is rejected

- **WHEN** the user picks a file whose magic-number bytes are not those of PNG or JPEG (e.g., a GIF or a renamed text file)
- **THEN** no annotation is created, a non-blocking error message states that only PNG and JPEG files are supported, and the active tool reverts to the previously selected tool

#### Scenario: Oversized file is rejected

- **WHEN** the user picks a PNG larger than 10 MB
- **THEN** no annotation is created, a non-blocking error message states the file size limit, and the active tool reverts

#### Scenario: Pixel-dimension cap is enforced

- **WHEN** the user picks a PNG whose intrinsic width is 5000 px
- **THEN** no annotation is created, a non-blocking error message states the pixel-dimension limit, and the active tool reverts

### Requirement: Image annotation manipulation

Image annotations SHALL be selectable, draggable, resizable via eight handles (four corners, four edges), and deletable. Corner-handle drag SHALL preserve the image's aspect ratio by default; the user MAY hold `Shift` during a corner drag to free-resize. Edge-handle drag SHALL resize one axis only. The selection-state floating toolbar SHALL include a "reset to natural size" affordance that returns the image to its intrinsic dimensions (still clamped to the page).

#### Scenario: Corner drag preserves aspect ratio

- **WHEN** an image annotation is selected and the user drags its bottom-right corner handle
- **THEN** the image's width and height update together so the original aspect ratio is preserved, and the position of the opposite corner is unchanged

#### Scenario: Shift-corner drag breaks aspect lock

- **WHEN** an image annotation is selected and the user holds `Shift` while dragging a corner handle
- **THEN** width and height update independently from the cursor position with no aspect-ratio constraint

#### Scenario: Edge drag resizes one axis

- **WHEN** an image annotation is selected and the user drags the right edge handle
- **THEN** only the image's width changes; height is unchanged

#### Scenario: Reset to natural size

- **WHEN** an image annotation is selected and the user invokes "reset to natural size"
- **THEN** the image's width and height are reset to the intrinsic pixel dimensions converted to PDF user-space points (clamped to fit the page), and its center point is preserved

#### Scenario: Delete removes the annotation

- **WHEN** an image annotation is selected and the user presses Delete or Backspace (or invokes the delete control)
- **THEN** the annotation is removed from the page's annotation list in the store

### Requirement: Image annotation persistence

Image annotations SHALL be stored on the active page in the document store keyed by the page's stable id, in PDF user-space coordinates, with the image bytes (`Uint8Array`), MIME type (`image/png` or `image/jpeg`), intrinsic width and height (px), placement rectangle (`x`, `y`, `w`, `h` in points, with `(x, y)` as the bottom-left corner), and rotation in degrees (0 by default). They SHALL participate in undo/redo, page reorder, and page deletion the same way other annotation kinds do.

#### Scenario: Undo restores a deleted image annotation with its bytes

- **WHEN** the user creates an image annotation, deletes it, and then invokes undo
- **THEN** the image annotation is restored on the same page with the same bytes, MIME type, and placement rectangle

#### Scenario: Reordering preserves image annotations

- **WHEN** a page with image annotations is dragged to a new position in the order
- **THEN** the image annotations remain associated with that page (unchanged in the store) and render on the same page after the reorder

#### Scenario: Deleting a page removes its image annotations

- **WHEN** a page with image annotations is deleted
- **THEN** that page's annotation list (including the image annotations) is removed from the store

### Requirement: Whiteout annotation placement

When the `whiteout` tool is active, the editor SHALL allow the user to drag a rectangle on the active page; on release a whiteout annotation SHALL be created with the dragged rectangle as its bounds (min/max of start and end points so drags in any direction produce a positive rectangle) and the toolbar's current fill color. If the resulting rectangle has either dimension smaller than 2 points, no annotation SHALL be created. After successful creation the newly placed whiteout SHALL be the current selection and the active tool SHALL remain `whiteout` so the user can place another.

#### Scenario: Drag-to-create whiteout

- **WHEN** the `whiteout` tool is active with fill `#FFFFFF` and the user presses on `(x1, y1)`, drags to `(x2, y2)`, and releases
- **THEN** a whiteout annotation with bounds spanning those points and fill `#FFFFFF` is created on the active page in the store, and it is the current selection

#### Scenario: Right-to-left drag produces a positive rectangle

- **WHEN** the `whiteout` tool is active and the user presses on `(100, 200)` and drags to `(50, 150)`
- **THEN** a whiteout annotation with bounds at `(50, 150)` size `(50, 50)` is created (not a negative-width rectangle)

#### Scenario: Sub-threshold drag is ignored

- **WHEN** the `whiteout` tool is active and the user presses and releases with a movement of less than 2 points on either axis
- **THEN** no annotation is created and the store is unchanged

### Requirement: Whiteout annotation manipulation

Whiteout annotations SHALL be selectable, draggable, resizable via eight handles (four corners, four edges, all free-resize on both axes for corners and one axis for edges), and deletable. The selection visual SHALL distinguish a selected whiteout from an unselected one without obscuring the fill.

#### Scenario: Drag updates position

- **WHEN** a whiteout annotation is selected and the user drags its body
- **THEN** its `(x, y)` updates by the drag delta and its size is unchanged

#### Scenario: Corner-handle drag resizes both axes

- **WHEN** a whiteout annotation is selected and the user drags its bottom-right corner handle to `(dx, dy)`
- **THEN** its `w` and `h` update by `dx` and `dy` respectively and the position of the opposite corner is unchanged

#### Scenario: Edge-handle drag resizes one axis

- **WHEN** a whiteout annotation is selected and the user drags the right edge handle
- **THEN** only the whiteout's `w` changes; `y` and `h` are unchanged

#### Scenario: Delete removes the annotation

- **WHEN** a whiteout annotation is selected and the user presses Delete or Backspace (or invokes the delete control)
- **THEN** the annotation is removed from the page's annotation list in the store

#### Scenario: Color change updates fill on the selected whiteout

- **WHEN** a whiteout annotation is selected and the user picks a new color in the toolbar's color picker
- **THEN** the selected whiteout's `fill` updates to the picked color and the change is recorded in the undo/redo history

### Requirement: Whiteout annotation persistence

Whiteout annotations SHALL be stored on the active page in the document store keyed by the page's stable id, in PDF user-space coordinates, with the placement rectangle (`x`, `y`, `w`, `h` in points, with `(x, y)` as the bottom-left corner) and fill color (`#RRGGBB`). They SHALL participate in undo/redo, page reorder, and page deletion the same way other annotation kinds do. Their position in the per-page annotation list SHALL determine z-order: an annotation later in the list renders above an earlier annotation.

#### Scenario: Undo restores a deleted whiteout with its fill and rect

- **WHEN** the user creates a whiteout annotation, deletes it, and then invokes undo
- **THEN** the whiteout annotation is restored on the same page with the same fill color and placement rectangle

#### Scenario: Reordering preserves whiteout annotations

- **WHEN** a page with whiteout annotations is dragged to a new position in the order
- **THEN** the whiteout annotations remain associated with that page (unchanged in the store) and render on the same page after the reorder

#### Scenario: Deleting a page removes its whiteout annotations

- **WHEN** a page with whiteout annotations is deleted
- **THEN** that page's annotation list (including the whiteout annotations) is removed from the store

#### Scenario: Array order determines z-order

- **WHEN** a page contains, in order, a whiteout annotation followed by a text annotation whose placement overlaps the whiteout
- **THEN** the text annotation renders on top of the whiteout in the editor and in the exported PDF

