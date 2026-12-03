# campaign-progression Specification

## Purpose

Store the best result for each map and recover the campaign's unlocked maps across play sessions.

## Requirements

### Requirement: Campaign-scoped records

Progression SHALL preserve the best known result per map and unlock each map after victory on its predecessor.

#### Scenario: Open the next map

- **WHEN** a player wins the first map
- **THEN** the second map becomes available and the result can be restored from a save for the same campaign

#### Scenario: Read another campaign's save

- **WHEN** a save belongs to a different campaign
- **THEN** progression starts with a fresh record
