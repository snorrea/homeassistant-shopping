# Packaging and Operations — Spec Delta

## Purpose

Ship a renamed intake companion card meant to sit beside Home Assistant’s native to-do list UI.

## ADDED Requirements

### Requirement: Renamed module and custom element
The project SHALL build a single ES module that registers `household-list-intake-card` and is referenced as `type: custom:household-list-intake-card`.

#### Scenario: Artifact name
- **WHEN** the production build completes
- **THEN** `dist/household-list-intake-card.js` exists and loads as an ES module without CDN dependencies

#### Scenario: Lovelace type
- **WHEN** an installer follows sample dashboard YAML
- **THEN** they use `custom:household-list-intake-card` with required `entity` and optional `title`

### Requirement: Companion dashboard documentation
Deployment documentation SHALL describe placing a native Home Assistant to-do / shopping list card on the same view as this intake card, and SHALL note that list management (complete, undo, remove completed) is owned by native UI.

#### Scenario: Docs state ownership
- **WHEN** an installer reads deployment docs
- **THEN** they find native-list + intake pairing guidance and migration notes from `household-lists-card`

### Requirement: Config without hide_completed
The intake card config SHALL require `entity` (`todo.*`) and MAY accept `title`; it SHALL NOT document or honour `hide_completed` as a card option.

#### Scenario: Stub config
- **WHEN** Lovelace requests stub config
- **THEN** the stub includes `entity` (and may include `title`) and omits `hide_completed`
