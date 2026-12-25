import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapLimit } from '../src/lib/concurrency.js';

test('maps every item and keeps the input order', async () => {
  const result = await mapLimit([1, 2, 3, 4], 2, async value => value * 10);
  assert.deepEqual(result, [10, 20, 30, 40]);
});

test('never runs more than the limit at once', async () => {
  let active = 0;
  let peak = 0;

  await mapLimit([1, 2, 3, 4, 5, 6], 3, async () => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active -= 1;
  });

  assert.equal(peak, 3);
});
