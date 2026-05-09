# pdf-merge-split Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Merge additional PDFs

The editor SHALL provide an action to add more PDF files to the current document. The added PDFs' pages SHALL be appended to the current document order in the order the files were added; their original page rotations SHALL be preserved as the starting rotation of each added page; existing annotations on the original document SHALL not be affected.

#### Scenario: Adding a PDF appends its pages

- **WHEN** a 3-page document is loaded and the user adds a 2-page PDF via the merge action
- **THEN** the document order in the store has 5 pages, the first 3 are the originals in order, and the last 2 are the added PDF's pages in order

#### Scenario: Merge action validation matches import validation

- **WHEN** the user attempts to add a non-PDF, corrupted, password-protected, or oversized file via the merge action
- **THEN** the file is not added, the existing document state is unchanged, and a non-blocking message identifies the file and reason (matching the `pdf-import` validation rules)

### Requirement: Split out a page range

The editor SHALL provide an action to export a contiguous page range from the current document as a separate PDF without modifying the in-editor document. The user SHALL specify the range as inclusive page numbers (1-based) using the current document order. The exported file SHALL contain only those pages, in order, with all their current rotations and annotations baked in.

#### Scenario: Splitting pages 2 to 4 of a 6-page document

- **WHEN** the user opens the split dialog, enters range `2-4`, and confirms
- **THEN** a download is triggered for a PDF containing exactly 3 pages corresponding to the document's current pages 2, 3, and 4 (with their rotations and annotations baked in), and the in-editor document still contains all 6 pages

#### Scenario: Invalid range rejected before download

- **WHEN** the user enters a range that is empty (e.g. `5-3`), out of bounds (e.g. `1-99` on a 6-page document), or non-numeric
- **THEN** the dialog shows a validation error in place, no download is triggered, and the document state is unchanged

