## MODIFIED Requirements

### Requirement: Export full document

The editor SHALL provide an export action that produces a new PDF reflecting the full current document state — page order, per-page rotation, and all annotations (text including non-Latin Unicode, highlight, draw, image, and whiteout) — and triggers a browser download of that PDF. The exported file's filename SHALL default to `<original-name>-edited.pdf` (using the first imported source's filename); the user MAY override the filename in an export dialog before confirming.

#### Scenario: Export produces a downloadable PDF

- **WHEN** the user invokes the export action and confirms with the default filename
- **THEN** a browser download is triggered with the default filename and the downloaded bytes form a valid PDF that can be opened by `pdf-lib` and reports the same page count as the in-editor document

#### Scenario: Exported page order matches editor order

- **WHEN** the user reorders pages in the editor and then exports
- **THEN** the exported PDF's pages appear in the order shown in the thumbnail rail at export time

#### Scenario: Exported rotations match editor rotations

- **WHEN** a page in the editor has rotation 90°
- **THEN** the corresponding page in the exported PDF has its rotation set to 90° (additive to its original rotation, as displayed in the editor)

#### Scenario: Exported annotations are baked into the page

- **WHEN** a page has text (Latin-1 or non-Latin), highlight, draw, image, or whiteout annotations
- **THEN** the corresponding page in the exported PDF visually contains those annotations as native PDF content (drawn via `pdf-lib`), at the positions shown in the editor, and in the same z-order as in the editor (which is the per-page annotation list order)

## ADDED Requirements

### Requirement: Whiteout annotations are baked as filled rectangles

When the export step bakes annotations and one or more annotations are of kind `whiteout`, the exporter SHALL draw each whiteout as a native filled rectangle on its page using `pdf-lib`'s `drawRectangle` with the whiteout's fill color, full opacity, no border, and the whiteout's placement rectangle in PDF user-space points. Whiteouts SHALL be drawn in their position in the per-page annotation array so that an annotation later in the array renders on top of the whiteout and an earlier annotation renders underneath it.

#### Scenario: Whiteout is baked as a filled rectangle at the stored coordinates

- **WHEN** a page has one whiteout annotation with fill `#FFFFFF`, position `(x, y)`, and size `(w, h)` in PDF user-space points
- **THEN** the corresponding page in the exported PDF contains a native filled rectangle at those coordinates with that fill color, drawn on top of the source page content

#### Scenario: Fill color is preserved across export

- **WHEN** a page has one whiteout annotation with fill `#FFCC00`
- **THEN** the corresponding rectangle in the exported PDF is filled with the color `#FFCC00` (decoded to its RGB components)

#### Scenario: Whiteout array order determines z-order in export

- **WHEN** a page contains, in order, a whiteout annotation followed by a text annotation whose placement overlaps the whiteout
- **THEN** the exported PDF draws the whiteout first and then the text, so the text appears on top of the whiteout

### Requirement: Whiteout export disclosure

When the export dialog opens (or, in flows that skip the dialog, when the export succeeds) and at least one page in the document contains a whiteout annotation, the editor SHALL display a non-blocking disclosure that whiteouts visually mask content but do not remove the underlying content from the source PDF's content stream, and that users requiring true content removal should use a dedicated redaction tool. The disclosure SHALL NOT block export confirmation, and the user is not required to acknowledge it before the download proceeds.

#### Scenario: Disclosure appears when whiteouts exist

- **WHEN** the user invokes the export action on a document that contains at least one whiteout annotation on any page
- **THEN** a non-blocking disclosure is displayed (in the export dialog or, in dialog-less flows, in the success notification) stating that whiteouts visually mask content but the underlying content remains in the source PDF

#### Scenario: Disclosure does not appear when no whiteouts exist

- **WHEN** the user invokes the export action on a document with no whiteout annotations on any page
- **THEN** no whiteout disclosure is displayed

#### Scenario: Disclosure is non-blocking

- **WHEN** the export disclosure is displayed and the user confirms the export
- **THEN** the export proceeds and the download is triggered without any additional acknowledgment step
