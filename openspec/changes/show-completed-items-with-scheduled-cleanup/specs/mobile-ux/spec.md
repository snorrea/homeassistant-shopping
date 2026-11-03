# Mobile UX — Spec Delta

## Purpose

Make completed shopping rows obvious and usable on iPhone and desktop without relying on colour alone.

## ADDED Requirements

### Requirement: Distinct completed presentation
The card SHALL present completed items as checked or struck-through (or equivalent) using theme-aware styles so incomplete and completed rows are distinguishable.

#### Scenario: Completed row appearance
- **GIVEN** a completed item is visible
- **WHEN** the list renders
- **THEN** the row shows a completed affordance (checked control and/or struck text) and remains legible in light and dark themes

#### Scenario: Assistive technology
- **WHEN** an item is completed or restored
- **THEN** accessible names or live announcements communicate the new state without requiring colour perception

### Requirement: Touch-friendly toggle for completed rows
Primary complete/uncomplete controls SHALL remain at least approximately 44 by 44 CSS pixels on phone layouts.

#### Scenario: Tap targets on narrow viewport
- **GIVEN** a 375px-wide viewport with mixed incomplete and completed items
- **WHEN** the list is displayed
- **THEN** toggle controls stay reachable without horizontal overflow
