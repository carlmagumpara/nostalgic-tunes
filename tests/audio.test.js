import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatBytes, formatTime } from '../src/utils/audio.js';

test('formats playback time', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65.4), '1:05');
  assert.equal(formatTime(Number.NaN), '0:00');
});

test('formats file sizes', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(0), '0 B');
});
