## ADDED Requirements

### Requirement: Release artifact

A stable version tag SHALL publish a self-contained JavaScript module named by the root HACS manifest, with a SHA-256 checksum.

#### Scenario: Version tag matches the source

- **WHEN** a stable tag matches the package version and all quality checks pass
- **THEN** its GitHub release includes the JavaScript module, checksum, and generated release notes

### Requirement: Existing dashboard configuration

The module SHALL load both dashboard card types for the configured Home Assistant to-do entity.

#### Scenario: Original card configuration is loaded

- **WHEN** a dashboard has a `custom:household-lists-card` configuration
- **THEN** the card shows the native To-do list and the bulk intake for that entity
- **AND** the native list uses the original title and `hide_completed` preference

### Requirement: Visual configuration

The dashboard editor SHALL allow selection of a to-do entity and an optional title.

#### Scenario: Household uses a differently named list

- **WHEN** a dashboard editor opens the card configuration
- **THEN** its selector lists the available `todo.*` entities
- **AND** saving the configuration preserves other dashboard settings

### Requirement: Confirm against the current list

The intake card SHALL recheck the list before adding a batch and present an updated preview if the selected items changed.

#### Scenario: Another client adds a candidate while the preview is open

- **WHEN** the user confirms an import with duplicates disallowed
- **THEN** the card shows the revised batch before making any writes
- **AND** the user can review the new batch or allow duplicates
