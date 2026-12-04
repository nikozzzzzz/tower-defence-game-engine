# Design

## Context

Version 1 already models fixed routes as ordered coordinate pairs and requires all routes to share a destination. Waves reference lanes by index.

## Goals / Non-Goals

Edit the map layout and apply it to the campaign. Wave and catalog editing are later authoring steps.

## Decisions

- Open an isolated campaign draft in a modal editor and pause the demo while it is open. Run the regular campaign compiler before applying.
- Draw a fitted overview for pointer editing and expose coordinates as number inputs for precise placement.
- Move all terminal route points together when relocating the base. Append entrances as new lanes so existing lane indices retain their meaning.
- Create new maps with a starter route, site, and wave using the current campaign's dimensions and enemy catalog.
- Applying changes rebuilds the active campaign and selects the edited map if it is unlocked. Existing map selection and progress rules continue to govern gameplay.

## Risks / Trade-offs

An author can create invalid geometry while editing. A compiler diagnostic identifies the affected field and keeps the draft open for repair.
