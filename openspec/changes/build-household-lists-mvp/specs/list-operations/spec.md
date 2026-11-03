# List Operations — Spec Delta

## Purpose

Offer dependable shopping interactions backed by Home Assistant's existing to-do entities, without risking data loss when items are completed or retried.

## ADDED Requirements

### Requirement: Use configured native list
The card SHALL display and modify only the Home Assistant `todo` entity specified in its configuration.

#### Scenario: Valid entity
- **GIVEN** configuration `entity: todo.shopping_list`
- **WHEN** the card loads
- **THEN** it displays the incomplete items from that list and no other list

#### Scenario: Invalid entity
- **GIVEN** an unavailable or non-to-do entity is configured
- **WHEN** the card loads
- **THEN** it displays an actionable error without attempting destructive operations

### Requirement: Mark items completed safely
The card SHALL mark an item completed in Home Assistant and immediately hide it from the default active-list view.

#### Scenario: Successful check-off
- **GIVEN** an incomplete item `Eggs`
- **WHEN** the user checks it
- **THEN** the item disappears from the active list immediately and its Home Assistant status is updated to completed

#### Scenario: Duplicate summary
- **GIVEN** two incomplete items named `Milk` with distinct backend identifiers
- **WHEN** the second is completed
- **THEN** only the selected item is completed

#### Scenario: Failed completion
- **WHEN** the backend refuses a completion
- **THEN** the card restores the item, displays an error and preserves authoritative list data

### Requirement: Undo an accidental completion
The card SHALL provide an accessible Undo action for a recently completed item for at least ten seconds, using a non-destructive status reversal.

#### Scenario: Undo before cleanup
- **GIVEN** an item was completed and remains in the Home Assistant list
- **WHEN** the user chooses Undo
- **THEN** its status becomes needs_action and it reappears in the active list

#### Scenario: Item already removed
- **GIVEN** another client or cleanup removed the completed item
- **WHEN** the user chooses Undo
- **THEN** an explanatory error is shown and no duplicate item is silently created

### Requirement: Respect backend permissions and features
The card SHALL prevent or clearly report unsupported or unauthorized actions instead of pretending an operation succeeded.

#### Scenario: Read allowed, write denied
- **GIVEN** a user can read but cannot update the list
- **WHEN** the user attempts an update
- **THEN** the card reports lack of access and does not leave a false completed state

#### Scenario: Create unsupported
- **GIVEN** the configured to-do provider does not allow item creation
- **WHEN** the card loads
- **THEN** add controls are disabled or produce a clear supported-feature error

### Requirement: Preserve source-of-truth list data
The card SHALL not delete an existing list or bulk-delete completed items simply because a user checks a box.

#### Scenario: Completion is reversible
- **WHEN** a user checks an item
- **THEN** the card changes its status but does not invoke any removal action

#### Scenario: Card removed
- **WHEN** a user removes the custom card from a dashboard
- **THEN** the underlying native Home Assistant list remains unchanged
