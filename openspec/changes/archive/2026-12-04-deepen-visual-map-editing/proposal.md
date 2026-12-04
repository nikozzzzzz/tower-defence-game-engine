# Proposal

## Why

Precise layouts need a closer view, reversible changes, and feedback that points to invalid geometry. Range circles alone make it hard to see which parts of a route a tower covers.

## What Changes

- Add viewport navigation, a configurable grid, and snapping for pointer edits.
- Add undo and redo for draft changes, including a complete drag as one edit.
- Highlight covered sections of routes and locate validation failures on the map.

## Capabilities

### Modified Capabilities

- `visual-map-editor` gains precision tools and map-level feedback.

## Impact

The browser editor and its tests gain editing controls. The campaign file format and gameplay rules stay compatible.
