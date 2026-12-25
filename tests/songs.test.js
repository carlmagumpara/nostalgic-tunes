import assert from 'node:assert/strict';
import { test } from 'node:test';
import { songFromDriveFile, stripExtension } from '../src/lib/songs.js';

const file = {
  id: 'file-1',
  name: 'Golden Hour.mp3',
  mimeType: 'audio/mpeg',
  size: '4096',
  modifiedTime: '2025-01-02T00:00:00Z',
};

test('strips the file extension for titles', () => {
  assert.equal(stripExtension('Golden Hour.mp3'), 'Golden Hour');
  assert.equal(stripExtension('noext'), 'noext');
});

test('creates a reference to the Drive file without audio data', () => {
  const song = songFromDriveFile(file, { accountEmail: 'me@example.com', importedAt: 1000 });

  assert.equal(song.id, 'google-drive:file-1');
  assert.equal(song.provider, 'google-drive');
  assert.equal(song.providerFileId, 'file-1');
  assert.equal(song.accountEmail, 'me@example.com');
  assert.equal(song.fileSize, 4096);
  assert.equal(song.title, 'Golden Hour');
  assert.equal(song.artist, 'Unknown Artist');
  assert.equal(song.dateAdded, 1000);
  assert.equal(song.favorite, false);
  assert.equal(song.streamUrl, undefined);
  assert.equal(song.fileUrl, undefined);
});

test('prefers Drive metadata, then embedded tags, then the file name', () => {
  const song = songFromDriveFile(
    {
      ...file,
      audioMediaMetadata: { title: 'Drive Title', durationMillis: '185000' },
    },
    { tags: { title: 'Tag Title', artist: 'Tag Artist', artwork: 'data:image/jpeg;base64,xx' } }
  );

  assert.equal(song.title, 'Drive Title');
  assert.equal(song.artist, 'Tag Artist');
  assert.equal(song.duration, 185);
  assert.equal(song.artwork, 'data:image/jpeg;base64,xx');
});

test('tags a song with the provider it came from', () => {
  const song = songFromDriveFile(file, { providerId: 'dropbox' });

  assert.equal(song.id, 'dropbox:file-1');
  assert.equal(song.provider, 'dropbox');
  assert.equal(song.providerFileId, 'file-1');
});
