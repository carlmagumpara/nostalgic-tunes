import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  audioExtension,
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
  assert.equal(extensionForMimeType('video/mp4'), 'mp4');
  assert.equal(extensionForImageType('image/webp'), 'webp');
  assert.equal(extensionForImageType('unknown'), 'png');
});

test('keeps supported filename extensions for MP4 and M4A uploads', () => {
  assert.equal(audioExtension({ name: 'song.m4a', type: 'audio/mp4' }), 'm4a');
  assert.equal(audioExtension({ name: 'song.mp4', type: 'video/mp4' }), 'mp4');
  assert.equal(audioExtension({ name: 'song', type: 'audio/x-m4a' }), 'm4a');
});
