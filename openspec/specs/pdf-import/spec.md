# pdf-import Specification

## Purpose
TBD - created by archiving change add-pdf-editor. Update Purpose after archive.
## Requirements
### Requirement: Drop-zone import

The home page SHALL provide a drop zone that accepts one or more files dragged from the OS file manager. When files are dropped, only files whose MIME type is `application/pdf` or whose name ends in `.pdf` (case-insensitive) SHALL be accepted; other files SHALL be rejected with a non-blocking message that names each rejected file and the reason.

#### Scenario: Single PDF dropped

- **WHEN** a user drops one valid `.pdf` file on the drop zone
- **THEN** the file is loaded into the document store as the sole source, the application navigates to `/editor`, and no error message is shown

#### Scenario: Multiple PDFs dropped

- **WHEN** a user drops two or more valid `.pdf` files at once
- **THEN** the files are loaded into the document store in the order they were dropped, their pages are appended to the document in that order, and the application navigates to `/editor`

#### Scenario: Non-PDF file dropped

- **WHEN** a user drops a file that is not a PDF (e.g. `.docx`, `.png`)
- **THEN** the rejected file is not loaded, a non-blocking message names the file and states the reason, and any valid PDFs in the same drop are still loaded

### Requirement: File-picker import

The home page SHALL provide a clickable button that opens the OS file picker restricted to PDF files. The picker SHALL allow multi-selection. Files chosen through the picker follow the same validation and loading rules as drop-zone imports.

#### Scenario: User chooses a PDF from the picker

- **WHEN** a user clicks the import button and selects a single valid PDF
- **THEN** the file is loaded into the document store and the application navigates to `/editor`

### Requirement: Import validation

The application SHALL validate each PDF before loading it: parse it with `pdfjs-dist` and verify the document opens. Files that fail to parse, are encrypted/password-protected, or exceed a soft size limit of 50 MB per file SHALL be rejected with a clear, file-named, non-blocking error message.

#### Scenario: Corrupted PDF is rejected

- **WHEN** a user selects a file whose contents are not a valid PDF (despite a `.pdf` extension)
- **THEN** the file is not loaded, the document store is unchanged, and a message identifies the file and states that it could not be opened

#### Scenario: Password-protected PDF is rejected

- **WHEN** a user selects a PDF that requires a password
- **THEN** the file is not loaded and a message states that password-protected PDFs are not supported in this version

#### Scenario: File above 50 MB is rejected

- **WHEN** a user selects a PDF larger than 50 MB
- **THEN** the file is not loaded and a message identifies the file and states the size limit

