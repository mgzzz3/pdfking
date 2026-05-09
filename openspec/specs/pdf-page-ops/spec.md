# pdf-page-ops Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Rotate page

The editor SHALL allow the user to rotate any page through 0°, 90°, 180°, and 270° clockwise. Rotations SHALL be stored as the page's `rotation` field in the document store, applied additively to the original page rotation, and reflected in both the thumbnail and the active-page canvas. Rotation SHALL be reversible via undo (per `Operation history` below).

#### Scenario: Rotate increments by 90°

- **WHEN** a page's current rotation is 0° and the user invokes the rotate action on it
- **THEN** the page's rotation in the store is updated to 90°, and the thumbnail and canvas (if active) re-render rotated

#### Scenario: Rotation wraps after 270°

- **WHEN** a page's current rotation is 270° and the user invokes the rotate action on it
- **THEN** the page's rotation in the store is updated to 0°

### Requirement: Reorder pages

The editor SHALL allow the user to reorder pages by dragging a thumbnail to a new position in the rail. The drop position SHALL be visually indicated during the drag, and on release the page's position in the document order SHALL update in the store. Reordering SHALL be reversible via undo.

#### Scenario: Drag page from position 1 to position 3

- **WHEN** in a 3-page document the user drags the thumbnail at position 1 and drops it after position 3
- **THEN** the document order in the store becomes `[old-2, old-3, old-1]` and thumbnails re-order to match

#### Scenario: Drop in original position is a no-op

- **WHEN** the user starts dragging a thumbnail and releases it at its current position
- **THEN** the document order is unchanged and no operation is recorded in the undo history

### Requirement: Delete page

The editor SHALL allow the user to delete any page from the current document. Deletion SHALL remove the page from the document order and remove all annotations associated with that page from the store. Deletion SHALL be reversible via undo, restoring both the page and any annotations it had at the time of deletion.

#### Scenario: Deleting decrements page count

- **WHEN** the user invokes delete on page 2 of a 3-page document
- **THEN** the document store contains 2 pages and the thumbnail rail shows 2 thumbnails

#### Scenario: Deleting active page selects a neighbor

- **WHEN** the user deletes the currently active page
- **THEN** the next page in the order becomes active, or the previous page if the deleted page was the last

#### Scenario: Cannot delete the only remaining page

- **WHEN** the document contains exactly one page and the user invokes delete on it
- **THEN** the page is not deleted and a non-blocking message states that the document must contain at least one page

### Requirement: Operation history

The editor SHALL maintain an undo and redo stack covering rotate, reorder, delete, and annotation operations. The user SHALL be able to invoke undo and redo via toolbar buttons and keyboard shortcuts (Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z respectively). Performing a new operation after an undo SHALL discard the redo stack.

#### Scenario: Undo reverts rotate

- **WHEN** the user rotates page 1 by 90° and then invokes undo
- **THEN** page 1's rotation returns to its previous value

#### Scenario: Redo reapplies undone operation

- **WHEN** the user invokes undo and then redo on the same operation
- **THEN** the operation is re-applied and the document state matches the post-operation state

