import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FOLDER_MIME,
  childrenQuery,
  escapeQueryValue,
  isAudioFile,
  isFolder,
  searchQuery,
} from '../src/lib/drive-query.js';

test('recognises folders and audio files', () => {
  assert.equal(isFolder({ mimeType: FOLDER_MIME }), true);
  assert.equal(isFolder({ mimeType: 'audio/mpeg' }), false);
  assert.equal(isAudioFile({ name: 'song.mp3', mimeType: 'application/octet-stream' }), true);
  assert.equal(isAudioFile({ name: 'song.FLAC', mimeType: '' }), true);
  assert.equal(isAudioFile({ name: 'movie.mp4', mimeType: 'video/mp4' }), false);
  assert.equal(isAudioFile({ name: 'Folder', mimeType: FOLDER_MIME }), false);
  assert.equal(isAudioFile(null), false);
});

test('escapes quotes and backslashes in Drive query values', () => {
  assert.equal(escapeQueryValue("Rock 'n' Roll"), "Rock \\'n\\' Roll");
  assert.equal(escapeQueryValue('a\\b'), 'a\\\\b');
});

test('builds a children query that excludes trashed files', () => {
  const query = childrenQuery('abc123');
  assert.ok(query.startsWith("'abc123' in parents and trashed = false"));
  assert.ok(query.includes(`mimeType = '${FOLDER_MIME}'`));
  assert.ok(query.includes("mimeType contains 'audio/'"));
});

test('builds a search query with the escaped term and audio filter', () => {
  const query = searchQuery("  it's  ");
  assert.ok(query.startsWith("name contains 'it\\'s' and trashed = false"));
  assert.ok(query.includes("name contains '.flac'"));
});
