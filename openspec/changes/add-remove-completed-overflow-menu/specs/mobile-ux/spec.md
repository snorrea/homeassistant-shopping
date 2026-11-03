# Mobile UX — Spec Delta

## Purpose

Present remove-completed the way shoppers already know from the native to-do list: a compact overflow control, usable on phone and desktop.

## ADDED Requirements

### Requirement: Overflow menu for list maintenance
The card SHALL provide a three-dot (⋮) overflow control in the card header that reveals list maintenance actions including Remove completed items.

#### Scenario: Open and choose remove
- **GIVEN** the card is showing a shopping list
- **WHEN** the user activates the overflow control and then Remove completed items (when enabled)
- **THEN** both targets are reachable with touch-friendly sizing (~44px) and the menu does not require horizontal scrolling on a ~375px-wide layout

#### Scenario: Menu dismiss
- **WHEN** the overflow menu is open and the user activates outside it or chooses an action
- **THEN** the menu closes

#### Scenario: Accessible naming
- **WHEN** assistive technology focuses the overflow control or the remove action
- **THEN** accessible names identify the control (e.g. More options) and the remove action (Remove completed items)
