# List Operations — Spec Delta

## Purpose

Allow shoppers to clear finished items explicitly, matching Home Assistant’s native to-do control, without deleting on check-off.

## ADDED Requirements

### Requirement: Explicit remove completed items
The card SHALL expose a user-initiated action that calls Home Assistant `todo.remove_completed_items` for the configured list entity, and SHALL NOT invoke that service as a side-effect of checking off an item.

#### Scenario: Remove completed via overflow action
- **GIVEN** at least one completed item on the configured list and delete capability is available
- **WHEN** the user chooses Remove completed items from the overflow menu
- **THEN** the card calls `todo.remove_completed_items` for that entity and completed rows leave the list after a successful response or subsequent authoritative refresh

#### Scenario: Check-off still non-destructive
- **WHEN** the user marks an item completed
- **THEN** the card does not call `todo.remove_completed_items` or any item-delete service as part of that action

#### Scenario: No completed items
- **GIVEN** no completed items are present in the current list snapshot
- **WHEN** the overflow menu is shown
- **THEN** Remove completed items is disabled or omitted so it cannot be activated

#### Scenario: Capability or connectivity missing
- **GIVEN** the entity cannot delete items, or the card is offline / unauthorized
- **WHEN** the user would remove completed items
- **THEN** the action is unavailable and no remove service call is made

#### Scenario: Remove failure
- **WHEN** Home Assistant rejects or fails `todo.remove_completed_items`
- **THEN** the card shows an explanatory error and does not claim success

#### Scenario: No confirmation dialog
- **WHEN** the user activates Remove completed items from the open overflow menu
- **THEN** the card proceeds without an additional confirmation dialog
