## ADDED Requirements

### Requirement: Export full document

The editor SHALL provide an export action that produces a new PDF reflecting the full current document state — page order, per-page rotation, and all annotations — and triggers a browser download of that PDF. The exported file's filename SHALL default to `<original-name>-edited.pdf` (using the first imported source's filename); the user MAY override the filename in an export dialog before confirming.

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

- **WHEN** a page has text, highlight, or draw annotations
- **THEN** the corresponding page in the exported PDF visually contains those annotations as native PDF content (drawn via `pdf-lib`), at the positions shown in the editor

### Requirement: Export robustness

The export action SHALL not silently fail. If export cannot complete (e.g., a source PDF cannot be re-parsed by `pdf-lib`), the user SHALL see a non-blocking error message identifying the failure, and the in-editor document state SHALL be unchanged.

#### Scenario: Export failure shows an error

- **WHEN** export fails for any reason (e.g. an internal `pdf-lib` exception)
- **THEN** a non-blocking error message indicates that export failed, the document state is unchanged, and no download is triggered

#### Scenario: Successful export does not mutate document state

- **WHEN** export succeeds
- **THEN** the document order, rotations, annotations, and undo/redo stacks in the store are unchanged
