## MODIFIED Requirements

### Requirement: Export full document

The editor SHALL provide an export action that produces a new PDF reflecting the full current document state — page order, per-page rotation, and all annotations (text, highlight, draw, and image) — and triggers a browser download of that PDF. The exported file's filename SHALL default to `<original-name>-edited.pdf` (using the first imported source's filename); the user MAY override the filename in an export dialog before confirming.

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

- **WHEN** a page has text, highlight, draw, or image annotations
- **THEN** the corresponding page in the exported PDF visually contains those annotations as native PDF content (drawn via `pdf-lib`), at the positions shown in the editor

#### Scenario: Image annotations are embedded as native raster content

- **WHEN** a page has an image annotation backed by PNG bytes at placement rectangle `(x, y, w, h)` with rotation `r`
- **THEN** the corresponding page in the exported PDF contains that image as a `pdf-lib`-embedded PNG drawn at `(x, y)` with width `w`, height `h`, and rotation `r`, and the file size reflects native raster embedding rather than a flattened page raster

#### Scenario: Repeated image annotations embed the underlying buffer once

- **WHEN** the same image buffer is referenced by multiple image annotations across one or more pages
- **THEN** the exported PDF embeds the underlying raster object once and references it from each page where it appears

## ADDED Requirements

### Requirement: Image embed failure is isolated per annotation

If `pdf-lib` cannot embed an image annotation's bytes (e.g., an unsupported PNG chroma/bit-depth combination), the export action SHALL skip that single image annotation, continue exporting the rest of the document, and surface a non-blocking error message that identifies the failure and the affected image (e.g., by page number and annotation index). The exported PDF SHALL still be produced and downloaded; the in-editor document state SHALL be unchanged.

#### Scenario: Unsupported image is skipped, export continues

- **WHEN** a page contains one image annotation whose bytes `pdf-lib` cannot embed and other annotations that embed successfully
- **THEN** the exported PDF contains the page with the other annotations baked in but without the failed image, a non-blocking error message identifies the failed image, and a download of the resulting PDF is still triggered

#### Scenario: Failed embed does not mutate document state

- **WHEN** export encounters an image embed failure
- **THEN** the document order, rotations, annotations (including the image annotation that failed to embed), and undo/redo stacks in the store are unchanged
