# Bulk Import — Spec Delta

## Purpose

Provide multi-item grocery intake into an existing Home Assistant to-do entity, without rendering or managing the list itself.

## ADDED Requirements

### Requirement: Intake-only surface
The custom card SHALL present paste/add intake UI (draft field, primary add action, preview when needed, import progress) and SHALL NOT render shopping-list rows or complete/uncomplete controls.

#### Scenario: No list rows
- **GIVEN** the configured entity has incomplete and completed items
- **WHEN** the intake card renders
- **THEN** no item rows, Undo bar, or remove-completed overflow are shown

#### Scenario: Add still works
- **GIVEN** a valid multi-line paste and create capability
- **WHEN** the user confirms import
- **THEN** items are created on the Home Assistant entity via `todo.add_item`

### Requirement: Dedupe uses silent incomplete snapshot
The card SHALL obtain incomplete item summaries from Home Assistant (subscribe and/or list/`get_items`) for duplicate detection without displaying those items in the card.

#### Scenario: Skip duplicates against incomplete only
- **GIVEN** `Milk` is incomplete on the entity
- **WHEN** the user pastes `Milk` and `Eggs`
- **THEN** preview skips `Milk` as a duplicate and can still offer Allow duplicates

#### Scenario: Completed does not block buy-again
- **GIVEN** only a completed `Milk` exists
- **WHEN** the user pastes `Milk`
- **THEN** `Milk` is eligible to add (not treated as an incomplete duplicate)
