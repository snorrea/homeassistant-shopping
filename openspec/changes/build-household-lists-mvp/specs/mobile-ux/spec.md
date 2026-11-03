# Mobile UX — Spec Delta

## Purpose

Make a shared shopping list fast and understandable on iPhone-sized screens, with support for Home Assistant themes and assistive technology.

## ADDED Requirements

### Requirement: Mobile-first shopping view
The card SHALL be usable without horizontal scrolling on typical iPhone widths and SHALL provide touch-friendly item controls.

#### Scenario: Narrow phone display
- **GIVEN** a 375px viewport
- **WHEN** the list contains long item names
- **THEN** controls stay reachable, names wrap or truncate accessibly and no horizontal overflow occurs

#### Scenario: Tap targets
- **WHEN** the list is displayed on an iPhone
- **THEN** primary item controls have an effective touch target of at least approximately 44 by 44 CSS pixels

### Requirement: Explain every significant state
The card SHALL visibly distinguish loading, empty list, pending import, error, offline, partial success and completed-action feedback.

#### Scenario: Empty active list
- **WHEN** the selected list has no incomplete items
- **THEN** the card displays a useful empty state and provides the add control

#### Scenario: Partial import failure
- **WHEN** some items are confirmed saved and others are not
- **THEN** the screen communicates the distinct counts and the retryable subset

### Requirement: Respect user theme and accessibility
The card SHALL respect Home Assistant light/dark theme variables and support keyboard and screen-reader access to main interactions.

#### Scenario: Dark theme
- **WHEN** Home Assistant switches to dark theme
- **THEN** content remains legible without fixed white backgrounds

#### Scenario: Keyboard completion and undo
- **WHEN** a keyboard user tabs to an item and activates it
- **THEN** the item can be completed and Undo activated without a pointer

#### Scenario: Assistive technology
- **WHEN** an item is added, completed or fails
- **THEN** accessible labels or live announcements communicate the result

#### Scenario: Reduced motion
- **WHEN** the user requests reduced motion
- **THEN** nonessential transitions do not require animation to understand the state

### Requirement: Maintain input workflow
The card SHALL support ordinary iOS copy/paste, free-form multiline editing and deliberate confirmation without hijacking keyboard focus.

#### Scenario: Copy from ChatGPT
- **WHEN** a user copies a newline-separated shopping list from ChatGPT into the field
- **THEN** line breaks remain intact and the preview can be confirmed in one action

#### Scenario: Focus during updates
- **WHEN** another item changes during editing
- **THEN** the input retains its focus and the keyboard is not unnecessarily dismissed
