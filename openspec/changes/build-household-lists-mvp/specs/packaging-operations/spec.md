# Packaging and Operations — Spec Delta

## Purpose

Make the card straightforward to deploy and undo on Home Assistant OS, with predictable release artifacts and optional native cleanup of completed entries.

## ADDED Requirements

### Requirement: Install as a dashboard resource
The project SHALL produce a self-contained ES-module JavaScript file that can be loaded as a standard Home Assistant custom card without a backend deployment.

#### Scenario: Manual installation
- **GIVEN** the build artifact exists
- **WHEN** it is copied to `/config/www/` and loaded as `/local/household-lists-card.js`
- **THEN** a dashboard can instantiate `type: custom:household-lists-card` for a specified to-do entity

#### Scenario: Version change
- **WHEN** an updated artifact is installed with a changed resource URL version query
- **THEN** a client can load the new release without relying on stale cached JavaScript

### Requirement: Permit non-destructive rollback
Removing the custom card SHALL not migrate, erase or otherwise damage Home Assistant's original to-do list.

#### Scenario: Remove custom resource
- **WHEN** the custom card and its JavaScript resource are removed
- **THEN** users can continue using their list through Home Assistant's native interfaces

### Requirement: Offer opt-in automated cleanup
The project SHALL document a Home Assistant-native automation that removes completed entries on a schedule but SHALL not create or enable this automation automatically.

#### Scenario: Cleanup enabled
- **GIVEN** the user explicitly creates the documented nightly cleanup automation
- **WHEN** its scheduled time occurs
- **THEN** it invokes Home Assistant's completed-item removal action on the selected list only

#### Scenario: Cleanup disabled
- **WHEN** the card is installed without an automation
- **THEN** completed entries remain in native list storage and can be undone

### Requirement: Provide verifiable release evidence
The project SHALL document automated test results, limitations, bundle version, checksum and a manual acceptance checklist before describing the MVP as ready for trial.

#### Scenario: Build delivered
- **WHEN** the build pipeline succeeds
- **THEN** the repository includes a deployable artifact and reproducible build and deployment instructions

#### Scenario: No live access
- **GIVEN** the agent cannot access the user's Raspberry Pi and iPhones
- **WHEN** automated checks pass
- **THEN** the agent reports an automated-ready build, not a proven household deployment
