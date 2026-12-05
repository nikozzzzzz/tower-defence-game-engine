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

### Requirement: Precise map navigation and placement

The editor SHALL support zoom, pan, fit to map, and configurable grid snapping for pointer placement. Coordinate fields SHALL accept exact values.

#### Scenario: Place a point after zooming and panning

- **WHEN** an author zooms and pans, enables snapping, and places a build site
- **THEN** the site is saved in world coordinates on the grid

### Requirement: Undoable draft edits

The editor SHALL support undo and redo for changes to the draft. Dragging one point SHALL create one undoable edit. A new edit SHALL replace the redo branch.

#### Scenario: Undo a drag

- **WHEN** an author drags a point across multiple positions and invokes undo once
- **THEN** the point returns to its starting coordinates

### Requirement: Map geometry feedback

The editor SHALL highlight the parts of routes within the previewed tower's range. When a compiler diagnostic identifies a map field or point, the editor SHALL open that map and identify the field or point.

#### Scenario: Find a bad build site

- **WHEN** a draft has a duplicate build site on a different map and validation fails
- **THEN** the editor opens that map and selects the offending site for correction

### Requirement: Drag geometry from the grab position

Point dragging SHALL preserve the initial offset between pointer and point before applying snapping. Releasing a changed point SHALL commit one draft edit. A canceled drag or a drag that ends at its original coordinates SHALL preserve prior edit history.

#### Scenario: Cancel a point drag

- **WHEN** a point moves during a drag and the pointer is canceled
- **THEN** the editor restores the original point without adding a history entry
