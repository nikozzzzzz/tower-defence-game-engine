import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coveredSegment, mapViewport } from '../example/map-viewport';

test('panned and scaled map coordinates can be converted back to world units', () => {
  const view = mapViewport([920, 440], [856, 376], 2, [30, -10]);
  assert.deepEqual(view.unproject(view.project([210, 80])), [210, 80]);
});

test('coverage clips both ends of a route segment to the tower circle', () => {
  assert.deepEqual(coveredSegment([0, 0], [100, 0], [40, 0], 20), [[20, 0], [60, 0]]);
  assert.deepEqual(coveredSegment([0, 0], [100, 0], [0, 0], 20), [[0, 0], [20, 0]]);
  assert.equal(coveredSegment([0, 0], [100, 0], [45, 21], 20), undefined);
  assert.equal(coveredSegment([0, 0], [0, 0], [0, 0], 20), undefined);
});
