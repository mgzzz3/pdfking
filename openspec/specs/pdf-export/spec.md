# pdf-export Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Export full document

The editor SHALL provide an export action that produces a new PDF reflecting the full current document state — page order, per-page rotation, and all annotations (text including non-Latin Unicode, highlight, draw, and image) — and triggers a browser download of that PDF. The exported file's filename SHALL default to `<original-name>-edited.pdf` (using the first imported source's filename); the user MAY override the filename in an export dialog before confirming.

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

- **WHEN** a page has text (Latin-1 or non-Latin), highlight, draw, or image annotations
- **THEN** the corresponding page in the exported PDF visually contains those annotations as native PDF content (drawn via `pdf-lib`), at the positions shown in the editor

### Requirement: Export robustness

The export action SHALL not silently fail. If export cannot complete (e.g., a source PDF cannot be re-parsed by `pdf-lib`), the user SHALL see a non-blocking error message identifying the failure, and the in-editor document state SHALL be unchanged.

#### Scenario: Export failure shows an error

- **WHEN** export fails for any reason (e.g. an internal `pdf-lib` exception)
- **THEN** a non-blocking error message indicates that export failed, the document state is unchanged, and no download is triggered

#### Scenario: Successful export does not mutate document state

- **WHEN** export succeeds
- **THEN** the document order, rotations, annotations, and undo/redo stacks in the store are unchanged

### Requirement: Image embed failure is isolated per annotation

If `pdf-lib` cannot embed an image annotation's bytes (e.g., an unsupported PNG chroma/bit-depth combination), the export action SHALL skip that single image annotation, continue exporting the rest of the document, and surface a non-blocking error message that identifies the failure and the affected image (e.g., by page number and annotation index). The exported PDF SHALL still be produced and downloaded; the in-editor document state SHALL be unchanged.

#### Scenario: Unsupported image is skipped, export continues

- **WHEN** a page contains one image annotation whose bytes `pdf-lib` cannot embed and other annotations that embed successfully
- **THEN** the exported PDF contains the page with the other annotations baked in but without the failed image, a non-blocking error message identifies the failed image, and a download of the resulting PDF is still triggered

#### Scenario: Failed embed does not mutate document state

- **WHEN** export encounters an image embed failure
- **THEN** the document order, rotations, annotations (including the image annotation that failed to embed), and undo/redo stacks in the store are unchanged

### Requirement: Non-Latin text annotations are baked with a CJK Unicode font

When the export step bakes text annotations and one or more annotations contain characters outside the Latin-1 range, the exporter SHALL lazily fetch a CJK Unicode TTF (Noto Sans SC, regular weight) from a CDN, embed it into the exported PDF via `pdf-lib` with subsetting enabled, and use it to draw those annotations. Text annotations whose content is fully Latin-1 SHALL continue to be drawn with the existing built-in Helvetica font (no font fetch performed). The fetched font bytes SHALL be cached for the lifetime of the editor session so subsequent exports do not re-fetch.

#### Scenario: CJK text annotation is rendered as native PDF text

- **WHEN** the user creates a text annotation containing 中文 and exports
- **THEN** the corresponding page in the exported PDF contains the literal characters 中文 as native PDF text (selectable, searchable) drawn at the annotation's position

#### Scenario: Latin-1-only export does not fetch the CJK font

- **WHEN** the user exports a document whose text annotations are all Latin-1
- **THEN** no CDN fetch for the CJK font is performed and the export completes using only the built-in Helvetica font

#### Scenario: Mixed-script annotation uses the CJK font for the entire string

- **WHEN** a single text annotation contains both Latin (`Hello`) and CJK (`世界`) characters
- **THEN** the annotation is drawn in the exported PDF using the CJK Unicode font for the entire string (not split per-character)

#### Scenario: CJK font is fetched at most once per session

- **WHEN** the user performs two exports in the same editor session, each containing CJK text annotations
- **THEN** the CDN fetch for the CJK font occurs at most once across both exports

### Requirement: CJK font fetch failure is isolated per affected annotation

If the CJK font cannot be fetched or embedded (e.g., the user is offline, the CDN is blocked, or the response is malformed), the export action SHALL skip every text annotation that requires it, continue exporting the rest of the document (Latin-1 text, highlights, draws, images, page rotations), surface a non-blocking error message identifying the affected annotations (by page number and annotation id), still trigger a browser download of the resulting PDF, and leave the in-editor document state unchanged.

#### Scenario: Font fetch failure skips affected annotations and still downloads

- **WHEN** the CJK font fetch fails (e.g., the network is offline) and the document contains one CJK text annotation and one Latin-1 text annotation
- **THEN** the exported PDF contains the Latin-1 annotation baked in but not the CJK one, a non-blocking error message identifies the skipped CJK annotation by page number and annotation id, and a download of the resulting PDF is still triggered

#### Scenario: Font fetch failure does not mutate document state

- **WHEN** the CJK font fetch fails during export
- **THEN** the document order, rotations, annotations (including the CJK ones that were skipped), and undo/redo stacks in the store are unchanged

