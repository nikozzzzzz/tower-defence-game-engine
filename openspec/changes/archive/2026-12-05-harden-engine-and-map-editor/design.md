# Design

## Findings and priorities

1. **P0 simulation responsiveness.** A finite rate can make the clock attempt an impractical number of steps, and a valid wave with tightly spaced groups can allocate every due enemy in one tick. Limit the clock to 30 ticks per advance and the battle to 256 spawns per tick. Keep excess due spawns queued in the original chronological and tie order.
2. **P1 save integrity.** A loss with positive base health or a clear of every wave can enter the progression save. Define victory and defeat as mutually exclusive valid terminal states and copy only the defined record fields.
3. **P1 map editor accuracy.** Moving a grabbed handle can reposition its center under the pointer. Preserve the grab offset and commit history at release. Pointer cancellation reverts the movement. Returning to the starting point retains the previous history.
4. **P2 maintenance.** The editor re-enumerates points in selection and rendering and couples the render pass to controls. Compute handles once per refresh and pass a view model to the canvas renderer.

## Verification

Regression checks cover high-rate clock calls, deferred spawn order, invalid terminal records, grab offset, canceled gestures, and history. The existing browser workflow continues to exercise campaign import, combat, and map editing end to end.
