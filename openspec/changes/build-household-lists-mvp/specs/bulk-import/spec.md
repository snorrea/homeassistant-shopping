# Bulk Import — Spec Delta

## Purpose

Allow household members to convert pasted shopping lists from ChatGPT and websites into distinct Home Assistant to-do items with minimal effort and predictable outcomes.

## ADDED Requirements

### Requirement: Accept multiline grocery input
The card SHALL accept plain text containing one candidate shopping item per line without requiring separate item dialogs.

#### Scenario: Plain text paste
- **GIVEN** a blank input
- **WHEN** a user pastes `Milk\nEggs\nBread`
- **THEN** three candidates named Milk, Eggs and Bread are shown for addition

#### Scenario: Single item entry
- **WHEN** a user types `Milk` into the input
- **THEN** the card offers a straightforward action to add exactly one item

### Requirement: Parse common Markdown lists
The card SHALL remove common leading list formatting while retaining meaningful ingredient text.

#### Scenario: Bullets and checklist items
- **WHEN** input lines are `- [ ] 2 liters milk`, `* Eggs`, `• Apples` and `- [x] Bread`
- **THEN** candidates are `2 liters milk`, `Eggs`, `Apples` and `Bread`

#### Scenario: Numbered list
- **WHEN** input lines are `1. Olive oil` and `2) 400 g beans`
- **THEN** candidates are `Olive oil` and `400 g beans`

#### Scenario: Headings and fences
- **WHEN** a copied list includes `## Groceries`, blank lines and code fence markers
- **THEN** only actual item lines appear as candidates

#### Scenario: Quantity punctuation
- **WHEN** the text contains `1 tin tomatoes, chopped` and `Salt and pepper`
- **THEN** each entire line remains one item

### Requirement: Normalize input defensively
The card SHALL trim insignificant whitespace and ignore empty lines without silently rewriting display text or reinterpreting quantities.

#### Scenario: Mixed newlines
- **WHEN** the pasted text contains CRLF and LF line endings, tabs and blank lines
- **THEN** items appear in original line order with surrounding whitespace trimmed

#### Scenario: Retain display spelling
- **WHEN** the user pastes `Crème fraîche`
- **THEN** the displayed candidate retains the original spelling and accents

### Requirement: Detect duplicates before import
The card SHALL identify duplicate candidates against the pending paste and existing incomplete items, defaulting to exclude duplicates while offering explicit override.

#### Scenario: Existing duplicate
- **GIVEN** incomplete item `Tomatoes` is already on the list
- **WHEN** `tomatoes` is pasted
- **THEN** it is marked as duplicate and excluded by default

#### Scenario: Repeated incoming items
- **WHEN** `Milk`, ` milk ` and `MILK` are pasted
- **THEN** one candidate is selected by default and the preview communicates the skipped count

#### Scenario: Buy again after completion
- **GIVEN** the list has a previously completed `Milk` item and no incomplete `Milk`
- **WHEN** `Milk` is pasted
- **THEN** the item is not classified as an existing active-list duplicate

#### Scenario: Intentional duplicate
- **WHEN** the user enables Allow duplicates before confirming
- **THEN** the skipped duplicate candidates may be included intentionally

### Requirement: Preview imported items
The card SHALL show the number and names of items to import when two or more items are pasted, allowing users to cancel or correct input before writing to Home Assistant.

#### Scenario: Paste multiple items
- **WHEN** ten lines result in eight unique candidates
- **THEN** the preview indicates eight items to add and two duplicates skipped

#### Scenario: Cancel import
- **WHEN** a user closes the preview
- **THEN** no Home Assistant items are created and the original text remains editable

### Requirement: Reject excessive input visibly
The card SHALL enforce defined input limits and show explicit validation messages rather than silently truncating content.

#### Scenario: Too many lines
- **WHEN** more than 100 valid candidate items are pasted
- **THEN** the card prevents import and explains the 100-item limit

#### Scenario: Long item
- **WHEN** a candidate item exceeds 200 characters
- **THEN** it is flagged and the user can edit it before importing

#### Scenario: Excessive clipboard text
- **WHEN** more than 20,000 characters are pasted
- **THEN** the card explains the size limit and does not begin creating items

### Requirement: Report partial imports accurately
The card SHALL add items to Home Assistant with visible progress and SHALL preserve unresolved items on partial failure.

#### Scenario: Full success
- **WHEN** all ten add operations succeed
- **THEN** the card reports ten added and clears successfully imported text

#### Scenario: Mid-import failure
- **GIVEN** three additions have succeeded
- **WHEN** the fourth operation fails
- **THEN** the card reports exactly three confirmed additions, refreshes list state and retains remaining candidates for explicit retry

#### Scenario: Double submission
- **WHEN** the user taps Add repeatedly during an active import
- **THEN** only one import is executed

#### Scenario: Ambiguous network result
- **WHEN** an add request loses its acknowledgement
- **THEN** the card refreshes authoritative items and does not blindly retry an operation that may have succeeded
