## ADDED Requirements

### Requirement: Drag geometry from the grab position

Point dragging SHALL preserve the initial offset between pointer and point before applying snapping. Releasing a changed point SHALL commit one draft edit. A canceled drag or a drag that ends at its original coordinates SHALL preserve prior edit history.

#### Scenario: Cancel a point drag

- **WHEN** a point moves during a drag and the pointer is canceled
- **THEN** the editor restores the original point without adding a history entry
