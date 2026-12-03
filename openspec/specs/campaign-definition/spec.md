# campaign-definition Specification

## Purpose

Compile authored campaign data into routes, spawn groups, and catalogs that the battle runtime can use.

## Requirements

### Requirement: Independent campaign data

The engine SHALL compile a campaign from a stable ID, world dimensions, its own tower and enemy catalogs, battle rules, and an ordered list of maps.

#### Scenario: Compile a campaign with two lanes

- **WHEN** a map has two routes to the same base and its spawn groups reference valid lanes and enemies
- **THEN** the map provides both compiled routes, its wave definitions, and its build sites to the simulation

#### Scenario: Reject a broken spawn reference

- **WHEN** a spawn group references an unknown enemy or lane
- **THEN** compilation reports an error in the map definition before battle starts
