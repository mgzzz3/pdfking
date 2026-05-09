## MODIFIED Requirements

### Requirement: Annotation toolbar

The editor SHALL display an annotation toolbar with at minimum the following tools, mutually exclusive: `select` (default), `text`, `highlight`, `draw`, `image`. The active tool SHALL be visually indicated. A color picker and (where applicable) a size/stroke control SHALL be available alongside the active tool. The `image` tool has no color or size control; selecting it instead opens a file picker for the user to choose a PNG or JPEG before placement.

#### Scenario: Selecting a tool updates the active tool

- **WHEN** the user clicks the `text` tool in the toolbar
- **THEN** `text` becomes the active tool, the previous tool's selected state is cleared, and the cursor over the page canvas reflects the text-input affordance

#### Scenario: Selecting the image tool opens a file picker

- **WHEN** the user clicks the `image` tool in the toolbar
- **THEN** `image` becomes the active tool, the previous tool's selected state is cleared, and a file picker opens accepting `image/png` and `image/jpeg`

#### Scenario: Cancelling the image-tool file picker reverts the tool

- **WHEN** the user activates the `image` tool and then dismisses the file picker without choosing a file
- **THEN** the active tool reverts to the previously selected tool (or `select` if none) and no annotation is created

## ADDED Requirements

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
