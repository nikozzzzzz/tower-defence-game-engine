## Why

The existing game proved the value of data-defined campaigns. The engine needs a public repository and an API that can be used without a particular game's art, saves, or deployment.

## What Changes

- Establish a headless TypeScript runtime for compiling campaigns and simulating tower defence battles.
- Support independent enemy and tower catalogs, paths, build sites, waves, map unlocks, and campaign records.
- Add a small Phaser example that consumes the same public API as other clients.
- Use OpenSpec to describe and validate future changes.

## Capabilities

### New Capabilities

- `campaign-definition`: Author and validate independent campaigns.
- `battle-simulation`: Execute deterministic battles with an explicit command API.
- `campaign-progression`: Track best results and unlock subsequent maps.

### Modified Capabilities

None.

## Impact

The public repository has its own source, tests, and preview example. The original game can remain a separate consumer.
