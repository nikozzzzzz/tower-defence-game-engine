# Tower Defence Game Engine

Tower Defence Game Engine is a **TypeScript engine for 2D tower defense games**. Define towers, enemies, maps, waves, and campaign progression in data, then render the battle with Phaser or another client. The headless simulation runs in Node.js and the browser. The included **Phaser example** has two playable maps and saves map unlocks across browser sessions.

[Run the example](#run-the-phaser-example) · [Author a campaign](#author-a-campaign) · [Find the source](#repository-map) · [Contribute](#contribute-with-openspec)

## What the engine supports

| Capability | Included behavior |
| --- | --- |
| Campaign data | Each campaign defines its own tower and enemy catalogs, world dimensions, and starting resources. Compilation validates paths, build sites, spawn references, and IDs. |
| Maps and waves | Maps have fixed routes to a shared base, predefined tower sites, and timed enemy spawn groups. |
| Battle simulation | A 60 Hz fixed tick resolves tower placement, range, fire intervals, direct damage, enemy movement, base damage, and gold rewards. Identical commands on identical ticks produce identical results. |
| Campaign progression | The best result is tracked per map. Victory unlocks the next map in order. The application chooses where to store the versioned save. |
| Rendering | The Phaser example reads battle snapshots and sends commands through the engine API. Phaser and browser storage live in the example. |

The current scope is a source-based toolkit for authored campaigns with fixed paths and direct-damage combat.

## Run the Phaser example

Clone the repository on your Docker preview host and open a shell in the matching Playwright image.

```sh
git clone https://github.com/nikozzzzzz/tower-defence-game-engine.git
cd tower-defence-game-engine
docker run --rm -it --publish 127.0.0.1:5173:5173 \
  --user "$(id -u):$(id -g)" --env HOME=/tmp --shm-size=512m \
  --mount "type=bind,source=$(pwd),target=/workspace" --workdir /workspace \
  mcr.microsoft.com/playwright:v1.65.1-noble sh
```

In the container, install the locked dependencies and start the example.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --strictPort
```

Open `http://localhost:5173` on the Docker host. For a remote host, use `ssh -L 5173:127.0.0.1:5173 <preview-host>` to open the same address on your machine. Choose a build site, place a tower, and send the first wave. Win **The Ford** to unlock **Twin Bridges**.

Use **Export campaign JSON** to download the active campaign and **Import campaign JSON** to play a campaign file. Importing starts a new battle and loads progress for the imported campaign ID. A file with an error leaves the active battle available.

## Edit maps visually

Open **Edit maps** and choose a map, or select **New map** to start with a route, a build site, and one wave. Use the map tools to add an entrance, move the shared base, insert waypoints on the selected route, and place build sites. Drag a point with **Select and move** or choose a point and enter its X and Y coordinates. Select a build site and a tower to see the tower's range. An entrance can be removed through **Remove route** if its lane is unused by the map's waves.

Select **Apply changes** to validate the draft and update the campaign. If the map is unlocked, the demo opens it. **Cancel** discards the draft. Use **Export campaign JSON** after applying to keep a copy of the updated campaign. Keep IDs stable to preserve existing play records.

Use the wheel or **Zoom in** and **Zoom out** to inspect a section. Drag with **Pan view** or the middle mouse button to move around. **Fit map** restores the overview. The grid spacing controls pointer snapping when **Snap to grid** is enabled. X and Y fields still accept exact coordinates.

Use **Undo** and **Redo** or **Ctrl/Cmd+Z** and **Ctrl/Cmd+Shift+Z** to revisit draft changes. A drag counts as one edit. When a tower is selected for a build site, highlighted route segments show the parts within range. A validation failure opens the affected map and highlights the relevant point or field when available.

## Author a campaign

Use [the two-map campaign](example/campaign.ts) as a starting point. The public entry point is [`src/index.ts`](src/index.ts).

```ts
import { Battle, compileCampaign, Progress } from './src/index';

const campaign = compileCampaign({
  id: 'harbor-patrol',
  width: 300,
  height: 180,
  rules: { startingGold: 80, baseHealth: 10, waveReward: 20 },
  towers: { bolt: { cost: 40, damage: 4, range: 90, interval: 0.25 } },
  enemies: { scout: { health: 8, speed: 55, reward: 5, breach: 1 } },
  maps: [{
    id: 'pier',
    name: 'The Pier',
    routes: [[[20, 90], [280, 90]]],
    sites: [[140, 55]],
    waves: [{
      name: 'Scouts',
      groups: [{ enemy: 'scout', lane: 0, count: 4, start: 0, interval: 0.75 }],
    }],
  }],
});

const battle = new Battle(campaign, 'pier');
battle.build(0, 'bolt');
battle.sendWave();
while (!battle.result) battle.tick();

const progress = new Progress(campaign);
progress.record(battle.result);
const saved = progress.serialize();
```

- **Coordinates and timing.** Waypoints and build sites are `[x, y]` pairs in world units. Routes on the same map end at the same base. Lane and site indices start at zero. Enemy speed is in world units per second, and spawn times and fire intervals are in seconds.
- **Game loop.** The snippet advances ticks directly for a headless run. An interactive client drives `tick()` at 60 Hz, draws `snapshot()`, and uses the boolean return values of `build()` and `sendWave()` to detect rejected commands. See how [the Phaser example](example/main.ts) uses `FixedClock` to convert frame time to simulation ticks.
- **Work budgets.** `FixedClock` processes up to 30 ticks per update. The battle processes up to 256 enemy spawns per tick and defers any remaining due spawns in order.
- **Save data.** Keep campaign and map IDs stable. Restore the serialized record with `new Progress(campaign, saved)` and call `unlocked(mapId)` when building the map menu. The client decides whether to enforce map unlocks before constructing a battle.

## Campaign JSON format

Version 1 wraps the authored [campaign definition](src/campaign.ts) in a JSON document with two fields. `version` is the number `1`. `campaign` contains `id`, `width`, `height`, `rules`, `towers`, `enemies`, and `maps`. Map order determines progression. Lane and build site order determine their zero-based indices.

```ts
import { compileCampaign, exportCampaignJson, importCampaignJson } from './src/index';

const definition = importCampaignJson(fileContents);
const playable = compileCampaign(definition);
const json = exportCampaignJson(definition);
```

Use JSON text as the import input. Both transfer functions validate the definition and throw a `CampaignFormatError` with a `path` such as `$.campaign.maps[0].waves[0].groups[0].lane`. The format rejects unknown fields and unsupported versions. Campaign files contain content only. Player records continue to use the separate `Progress` save format.

## Repository map

| Path | Start here when you need to… |
| --- | --- |
| [`src/index.ts`](src/index.ts) | Find the public TypeScript API. |
| [`src/campaign.ts`](src/campaign.ts) | Change campaign definitions or validation. |
| [`src/battle.ts`](src/battle.ts) | Change targeting, economy, wave scheduling, or battle outcomes. |
| [`src/progress.ts`](src/progress.ts) | Change save records, result ranking, or map unlocks. |
| [`example/`](example/) | Edit the sample campaign or see a Phaser integration. |
| [`tests/`](tests/) | Find headless scenarios and the Chromium smoke test. |
| [`openspec/specs/`](openspec/specs/) | Read the current requirements and acceptance scenarios. |
| [`AGENTS.md`](AGENTS.md) | Read development instructions for contributors and coding agents. |

## Contribute with OpenSpec

For behavior changes, start with the relevant [OpenSpec requirements](openspec/specs/). Create a change in `openspec/changes/` with the proposal, design, requirements, scenarios, and tasks. Keep engine rules in `src/` and integration code in `example/`. Validate the change before archiving it, then commit the implementation together with its specifications.

Run setup and checks in Docker on the designated preview host. From the container shell above, run:

```sh
npm run spec -- validate --all --strict
npm test
npm run build
```

To smoke-test the build, start `npm exec -- vite preview --host 127.0.0.1 --port 4173 --strictPort` in the container. In another shell inside the same container, run `npm run test:browser`. The smoke test builds towers, clears a map, and verifies that the next map stays unlocked after a reload.
