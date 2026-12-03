## Context

Game-specific rendering, assets, storage, and co-op belong in consumers. The existing fixed clock and route interpolation can be reused in a standalone package.

## Goals / Non-Goals

- Provide a renderer-free API with configurable catalogs and deterministic combat.
- Demonstrate the integration with a Phaser example.
- Defer graphical authoring, network synchronization, branching unlock trees, upgrade trees, and publishing to npm.

## Decisions

- Campaign definitions own stable IDs. Compilation checks uniqueness and references before a battle can be created.
- Battles run on fixed simulation steps. Commands are applied in caller order. Targeting prefers the shortest remaining distance to the base, with spawn order breaking ties.
- Wave groups spawn in chronological order. A campaign map shares one base across all its lanes.
- Progress is a versioned record scoped to a campaign ID. The application owns storage and can keep a separate record per campaign.
- The Phaser example reads snapshots and sends commands through the engine API.

## Risks / Trade-offs

- A shared base and fixed build sites limit the first version to authored paths.
- The starter runtime models direct damage and fixed fire intervals. Future combat effects need their own specifications.
