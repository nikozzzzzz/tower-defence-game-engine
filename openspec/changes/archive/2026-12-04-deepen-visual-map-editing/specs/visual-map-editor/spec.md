## ADDED Requirements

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
