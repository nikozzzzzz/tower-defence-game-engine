# battle-simulation Specification

## Purpose

Provide a deterministic battle runtime that clients drive with commands and render from snapshots.

## Requirements

### Requirement: Fixed-step battle

The simulation SHALL advance on fixed ticks, apply valid player commands, and expose snapshots independently of rendering.

#### Scenario: Construct a tower

- **WHEN** a build command references an empty build site and an affordable tower in the campaign catalog
- **THEN** the simulation spends the tower price and occupies the site

#### Scenario: Defend the base

- **WHEN** all enemies in the final wave are defeated or have left the field and the base is still standing
- **THEN** the battle reports victory and the number of waves cleared

#### Scenario: Repeat a battle

- **WHEN** two battles receive the same campaign, commands in the same order, and fixed ticks
- **THEN** they produce the same snapshots and result
