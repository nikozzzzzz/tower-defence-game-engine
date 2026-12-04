# visual-map-editor Specification

## Purpose

Let campaign authors build and validate tower defence map layouts visually against their existing campaign data.

## Requirements

### Requirement: Visual map layout

The editor SHALL let authors create or select a map and place its entrances, shared base, route waypoints, and build sites. It SHALL show the routes and the selected tower's range from a selected build site.

#### Scenario: Add an entrance and move the base

- **WHEN** an author adds an entrance and then relocates the base
- **THEN** the added lane and every previous lane end at the new base and previous lane indices are retained

#### Scenario: Preview a build site

- **WHEN** an author selects a site and a tower
- **THEN** the overview draws that tower's range from the site

### Requirement: Apply an editable draft

Map edits SHALL become active only after validation succeeds. A valid edited campaign SHALL be available to the demo and its JSON export.

#### Scenario: Apply and export a valid map

- **WHEN** an author creates or edits a map and applies a valid draft
- **THEN** the demo and its campaign export use the updated layout

#### Scenario: Retain a rejected draft

- **WHEN** an author tries to apply invalid geometry
- **THEN** the editor shows the diagnostic and allows corrections while the active campaign remains intact
