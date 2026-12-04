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

### Requirement: Versioned campaign JSON

The engine SHALL import and export a JSON document with numeric version 1 and a campaign definition. A round trip SHALL retain campaign data, stable IDs, and array order.

#### Scenario: Use an exported campaign

- **WHEN** an authored campaign is exported as JSON and imported again
- **THEN** its catalogs, economy, map layouts, and wave schedules can be used to create the same battles

### Requirement: Campaign file diagnostics

The engine SHALL reject malformed JSON, unsupported versions, and invalid campaign data. Diagnostics SHALL identify the failing field or array item when the document can be parsed.

#### Scenario: Report an invalid field

- **WHEN** a wave references a lane that does not exist on its map
- **THEN** the import fails and its diagnostic identifies the spawn group's lane field

#### Scenario: Report an unsupported format version

- **WHEN** the document declares a version other than 1
- **THEN** the import fails and its diagnostic identifies the version field

### Requirement: Browser campaign file workflow

The example SHALL load a valid campaign file for play and export the active campaign definition. A rejected file SHALL leave the active campaign intact and display its diagnostic.

#### Scenario: Play the imported campaign

- **WHEN** a player imports a valid campaign file with different maps
- **THEN** the example offers those maps and exports that campaign on request
