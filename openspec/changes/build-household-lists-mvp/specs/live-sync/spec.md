# Live Sync — Spec Delta

## Purpose

Ensure both household members see a consistent shopping list in the Home Assistant Companion app without repeatedly reloading or losing unsent input.

## ADDED Requirements

### Requirement: Reflect remote changes promptly
The card SHALL update its visible list from authoritative Home Assistant item updates while online.

#### Scenario: Partner adds item
- **GIVEN** two connected clients display the same list
- **WHEN** the second client adds an item
- **THEN** the first client displays it automatically within three seconds of receiving the backend event

#### Scenario: Partner completes item
- **GIVEN** both clients display an incomplete item
- **WHEN** the second client completes it
- **THEN** the first hides it without a page reload

### Requirement: Preserve user input during sync
The card SHALL not reset the import field, focus, cursor position or pending preview merely because another list update arrives.

#### Scenario: Incoming update while typing
- **GIVEN** the first user has a multiline draft in the input
- **WHEN** another user updates the list
- **THEN** the first user's draft and editing position remain usable

### Requirement: Recover from connection loss
The card SHALL communicate lost connection and reconcile against Home Assistant after reconnecting, without submitting cached writes automatically.

#### Scenario: HA unreachable
- **WHEN** the Home Assistant connection becomes unavailable
- **THEN** the card shows an offline indication, preserves the current draft and prevents unsupported writes

#### Scenario: Connection restored
- **WHEN** connectivity returns
- **THEN** the card reloads authoritative items, resumes updates and allows safe user-initiated writes

### Requirement: Avoid stale results and duplicate listeners
The card SHALL ignore responses from obsolete entity configurations and SHALL release subscriptions when no longer used.

#### Scenario: Config changes during load
- **GIVEN** the card changes from one list entity to another before a read resolves
- **WHEN** the old response arrives
- **THEN** it cannot replace items belonging to the new entity

#### Scenario: Card unmounted
- **WHEN** the card is removed from the dashboard
- **THEN** it releases its backend subscription

### Requirement: Reconcile concurrent updates
The card SHALL reconcile optimistic local edits with authoritative backend item state rather than permanently overriding another client's changes.

#### Scenario: Remote removal during completion
- **GIVEN** a local completion request is pending
- **WHEN** a remote user removes the item
- **THEN** the card settles on the backend list state without recreating the item
