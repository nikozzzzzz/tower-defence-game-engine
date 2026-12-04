# Design

## Context

The editor owns a campaign draft and renders a world-to-canvas transform. The engine compiler supplies field paths for invalid data.

## Decisions

- Share one viewport transform across drawing, picking and dragging. Store pan in canvas units and zoom about the pointer or view center.
- Keep grid controls outside the campaign draft. Apply snapping to pointer edits and preserve exact numeric input.
- Save immutable draft snapshots and active map selections for undo and redo. Group each captured pointer drag into one history entry.
- Compute route coverage with line and circle intersections. Use compiler paths to select an offending route point, site or map field.

## Risks / Trade-offs

Viewport navigation is temporary. It has no effect on campaign data or simulated targeting.
