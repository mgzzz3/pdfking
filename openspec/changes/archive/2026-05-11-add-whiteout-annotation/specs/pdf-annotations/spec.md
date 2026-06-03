## MODIFIED Requirements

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

## ADDED Requirements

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
