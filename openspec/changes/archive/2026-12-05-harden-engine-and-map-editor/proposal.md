# Proposal

## Why

The code review found unbounded synchronous work in the simulation, inconsistent terminal results accepted as progress, and map points that jump when dragged from the edge of a handle. The editor also mixes rendering with draft transitions, which makes gestures harder to verify.

## What Changes

- Bound the steps per frame and the enemy spawns per tick while preserving spawn order.
- Validate terminal results consistently in direct writes and saved records.
- Preserve the grab offset and treat point movement as a draft transaction.
- Move canvas drawing into a renderer that reads the draft without changing it.

## Capabilities

### Modified Capabilities

- `battle-simulation` defines catch-up and spawn budgets.
- `campaign-progression` defines acceptable terminal records.
- `visual-map-editor` defines precise and cancelable dragging.

## Impact

Existing campaign and save formats remain version 1. Typical waves run on their authored schedule. Excess due spawns are processed on following ticks.
