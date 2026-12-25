import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addUnique, moveItem, removeId } from '../src/lib/playlists.js';

test('moves an item to a new position', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
});

test('adds ids without duplicates', () => {
  assert.deepEqual(addUnique(['a', 'b'], ['b', 'c', 'c', 'd']), ['a', 'b', 'c', 'd']);
});

test('removes an id', () => {
  assert.deepEqual(removeId(['a', 'b', 'a'], 'a'), ['b']);
});
