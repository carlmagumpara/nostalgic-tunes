import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extensionForImageType,
  extensionForMimeType,
  formatBytes,
  formatTime,
} from '../src/utils/audio.js';

test('formats playback time', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65.4), '1:05');
  assert.equal(formatTime(Number.NaN), '0:00');
});

test('formats file sizes', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.0 KB');
});

test('maps MIME types to extensions', () => {
  assert.equal(extensionForMimeType('audio/mpeg'), 'mp3');
  assert.equal(extensionForMimeType('audio/x-m4a'), 'm4a');
  assert.equal(extensionForImageType('image/webp'), 'webp');
  assert.equal(extensionForImageType('unknown'), 'png');
});
