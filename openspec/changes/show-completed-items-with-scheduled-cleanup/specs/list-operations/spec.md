# List Operations — Spec Delta

## Purpose

Keep shopping list check-off aligned with Home Assistant’s native to-do UX: completed items stay visible until scheduled cleanup removes them.

## ADDED Requirements

### Requirement: Keep completed items visible by default
The card SHALL leave items on screen after a successful completion when `hide_completed` is false or omitted, updating Home Assistant status to `completed` without removing the row.

#### Scenario: Successful check-off stays visible
- **GIVEN** an incomplete item `Eggs` and default configuration
- **WHEN** the user checks it
- **THEN** Home Assistant status becomes `completed` and the item remains visible as a completed row

#### Scenario: Opt-in hide completed
- **GIVEN** configuration `hide_completed: true`
- **WHEN** the user completes an item
- **THEN** the item is hidden from the list view while its Home Assistant status is `completed`

#### Scenario: Duplicate summary
- **GIVEN** two incomplete items named `Milk` with distinct backend identifiers
- **WHEN** the second is completed
- **THEN** only the selected item is marked completed

#### Scenario: Failed completion
- **WHEN** the backend refuses a completion
- **THEN** the card does not leave a false completed presentation and displays an error

### Requirement: Uncheck restores needs_action
The card SHALL allow a completed visible item to be unchecked, calling Home Assistant to set status `needs_action` when the item still exists.

#### Scenario: Uncheck before cleanup
- **GIVEN** a visible completed item `Eggs`
- **WHEN** the user unchecks it
- **THEN** its status becomes `needs_action` and it presents as an incomplete item

#### Scenario: Item already removed
- **GIVEN** cleanup or another client removed the completed item
- **WHEN** the user attempts to uncheck or Undo
- **THEN** an explanatory error is shown and no duplicate item is silently created

### Requirement: Undo remains non-destructive
The card SHALL keep a short Undo affordance after completion for at least ten seconds without calling any removal service.

#### Scenario: Undo while item still stored
- **GIVEN** an item was just completed and remains in Home Assistant
- **WHEN** the user chooses Undo
- **THEN** status becomes `needs_action` and the item presents as incomplete

#### Scenario: Completion never deletes
- **WHEN** a user checks an item
- **THEN** the card does not invoke `todo.remove_completed_items` or any item-delete action
