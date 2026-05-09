## MODIFIED Requirements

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

