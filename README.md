# Tower Defence Game Engine

A TypeScript runtime for building 2D tower defence games. Each campaign defines its own enemy and tower catalogs, economy, world, paths, build sites and waves. The included Phaser example contains two maps.

## Create a campaign

Start with [the example campaign](example/campaign.ts). Use a stable campaign ID and stable map IDs so saved results remain attached to the right content. Lanes are zero-indexed. End every lane at the map's base and place tower sites in world coordinates. Specify enemy speed in world units per second and wave timing in seconds.

1. Compile the definition with `compileCampaign`.
2. Create a `Battle` for the selected map. Send player actions through `build` and `sendWave`.
3. Drive `tick` at 60 Hz. Draw `snapshot()` in the renderer. The example uses `FixedClock` with Phaser's frame delta.
4. Record the terminal result through `Progress`. Save `serialize()` in the application's storage and use `unlocked` to build the campaign menu.

The runtime has no renderer or storage dependency. The starter scope is fixed routes, preplaced tower sites, direct damage, and sequential campaign unlocks. See [the specifications](openspec/specs) for supported behavior.

## Develop with OpenSpec

Use [OpenSpec](https://github.com/Fission-AI/OpenSpec) for changes to supported behavior. Capture the proposal, design, requirements, scenarios and tasks in `openspec/changes`. Implement the change against those scenarios, then validate, archive, commit and push it.

Run checks in Docker on the preview host. In a Playwright image matching the package version, install and verify the project with:

```sh
npm ci
npm run spec -- validate --all --strict
npm test
npm run build
```

Serve the built example with `npx vite preview --host 0.0.0.0` and run `npm run test:browser` in Docker with `PREVIEW_URL` pointing to that preview.
