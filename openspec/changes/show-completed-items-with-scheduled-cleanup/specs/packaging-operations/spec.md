# Packaging and Operations — Spec Delta

## Purpose

Keep regular clearing of completed groceries as a Home Assistant–owned schedule, separate from check-off, with clear install documentation.

## ADDED Requirements

### Requirement: Recommend scheduled completed cleanup
The project SHALL document enabling a Home Assistant automation that periodically calls `todo.remove_completed_items` on the configured list as the supported way to clear completed items regularly.

#### Scenario: Cleanup documentation present
- **WHEN** an installer follows deployment documentation
- **THEN** they find sample automation YAML, entity-id guidance, and a warning that cleanup removes Undo history for deleted completed items

#### Scenario: Card does not enable cleanup
- **WHEN** the custom card is installed without any automation
- **THEN** completed items remain in native list storage until the user creates and enables cleanup themselves

### Requirement: Non-destructive card rollback with cleanup optional
Removing or rolling back the card SHALL leave the native to-do list intact; any cleanup automation remains independently disableable.

#### Scenario: Rollback leaves list data
- **WHEN** the dashboard resource and card are removed
- **THEN** users can still use the list in native Home Assistant UI and may disable the cleanup automation separately
