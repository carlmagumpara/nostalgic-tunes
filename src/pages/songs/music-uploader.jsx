import { useState } from 'react';
import { Button, ListGroup, ProgressBar, Spinner } from 'react-bootstrap';
import Dropzone from 'react-dropzone';
import jsmediatags from 'jsmediatags';
import { v4 as uuidv4 } from 'uuid';
import { uploadAsset } from 'src/api/library';
import { useLibrary } from 'src/context/library';
import { useAntMessage } from 'src/context/ant-message';
import logo from 'src/assets/logo.png';
import { extensionForImageType, extensionForMimeType, formatBytes } from 'src/utils/audio';

const ACCEPT = {
  'audio/mpeg': ['.mp3'],
  'audio/mp3': ['.mp3'],
  'audio/x-m4a': ['.m4a'],
  'audio/mp4': ['.m4a'],
  'audio/wav': ['.wav'],
  'audio/x-wav': ['.wav'],
  'audio/aac': ['.aac'],
  'audio/ogg': ['.ogg'],
};
const MAX_SIZE = 100 * 1024 * 1024;

const readTags = file => new Promise(resolve => {
  jsmediatags.read(file, {
    onSuccess: result => resolve(result.tags || {}),
    onError: () => resolve({}),
  });
});

const readDuration = file => new Promise(resolve => {
  const audio = document.createElement('audio');
  const url = URL.createObjectURL(file);
  let finished = false;

  const finish = value => {
    if (finished) return;
    finished = true;
    URL.revokeObjectURL(url);
    resolve(value);
  };

  audio.preload = 'metadata';
  audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : 0);
  audio.onerror = () => finish(0);
  audio.src = url;
  setTimeout(() => finish(0), 8000);
});

const fallbackCover = async id => {
  const response = await fetch(logo);
  const blob = await response.blob();
  return new File([blob], `${id}.png`, { type: 'image/png' });
};

const coverFromFile = async (tags, id) => {
  const picture = tags.picture;

  if (picture?.data?.length) {
    const mimeType = picture.format || 'image/jpeg';
    const bytes = new Uint8Array(Array.from(picture.data, byte => byte & 0xff));
    return new File([bytes], `${id}.${extensionForImageType(mimeType)}`, { type: mimeType });
  }

  return fallbackCover(id);
};

function MusicUploader({ handleClose }) {
  const { addTracks } = useLibrary();
  const antMessage = useAntMessage();

  const [staged, setStaged] = useState([]);
  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({});

  const onDrop = async (acceptedFiles, fileRejections) => {
    fileRejections.forEach(({ file, errors }) => {
      antMessage?.error(`${file.name}: ${errors.map(error => error.message).join(', ')}`);
    });

    const valid = acceptedFiles.filter(file => {
      if (!ACCEPT[file.type]) {
        antMessage?.error(`${file.name} is not a supported audio file`);
        return false;
      }

      if (file.size > MAX_SIZE) {
        antMessage?.error(`${file.name} is larger than 100 MB`);
        return false;
      }

      return true;
    });

    if (!valid.length) return;

    setPreparing(true);

    try {
      const prepared = await Promise.all(valid.map(async file => {
        const id = uuidv4();
        const tags = await readTags(file);
        const duration = await readDuration(file);
        const coverFile = await coverFromFile(tags, id);

        return {
          id,
          file,
          coverFile,
          preview: URL.createObjectURL(coverFile),
          title: tags.title || file.name.replace(/\.[^.]+$/, ''),
          album: tags.album || 'Unknown Album',
          artist: tags.artist || 'Unknown Artist',
          genre: tags.genre || 'Unknown Genre',
          lyrics: tags.lyrics || '',
          year: tags.year || '',
          duration,
        };
      }));

      setStaged(previous => [...previous, ...prepared]);
    } catch (error) {
      antMessage?.error(error.message || 'Could not read the selected files');
    } finally {
      setPreparing(false);
    }
  };

  const discard = id => {
    setStaged(previous => {
      const item = previous.find(entry => entry.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return previous.filter(entry => entry.id !== id);
    });
  };

  const saveToList = async () => {
    if (!staged.length || uploading) return;

    setUploading(true);

    try {
      const metadata = [];

      for (const item of staged) {
        setProgress(previous => ({ ...previous, [item.id]: 1 }));

        const cover = await uploadAsset(
          `covers/${item.coverFile.name}`,
          item.coverFile,
          percentage => setProgress(previous => ({ ...previous, [item.id]: Math.round(percentage / 2) }))
        );

        const audio = await uploadAsset(
          `musics/${item.id}.${extensionForMimeType(item.file.type)}`,
          item.file,
          percentage => setProgress(previous => ({ ...previous, [item.id]: 50 + Math.round(percentage / 2) }))
        );

        const now = Date.now();

        metadata.push({
          id: item.id,
          title: item.title,
          album: item.album,
          artist: item.artist,
          genre: item.genre,
          lyrics: item.lyrics,
          year: item.year,
          duration: item.duration,
          picture: cover.url,
          picturePath: cover.pathname,
          fileUrl: audio.url,
          audioPath: audio.pathname,
          fileName: item.file.name,
          fileSize: item.file.size,
          mimeType: item.file.type,
          created_at: now,
          updated_at: now,
        });
      }

      await addTracks(metadata);
      staged.forEach(item => URL.revokeObjectURL(item.preview));
      setStaged([]);
      antMessage?.success(`${metadata.length} song${metadata.length === 1 ? '' : 's'} added to your library`);
      handleClose();
    } catch (error) {
      antMessage?.error(error.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProgress({});
    }
  };

  return (
    <>
      <Dropzone onDrop={onDrop} accept={ACCEPT} maxSize={MAX_SIZE} multiple disabled={uploading}>
        {({ getRootProps, getInputProps, isDragActive }) => (
          <section
            {...getRootProps()}
            className={`nt-dropzone text-center ${isDragActive ? 'nt-dropzone--active' : ''}`}
          >
            <input {...getInputProps()} />
            {preparing ? (
              <div className="d-flex align-items-center justify-content-center gap-2">
                <Spinner animation="border" size="sm" /> Reading file information...
              </div>
            ) : (
              <>
                <p className="mb-1 fw-semibold">
                  {isDragActive ? 'Drop the files here' : "Drag 'n' drop files here, or click to select"}
                </p>
                <p className="mb-0 text-secondary small">MP3, M4A, WAV, AAC or OGG · up to 100 MB each</p>
              </>
            )}
          </section>
        )}
      </Dropzone>

      {staged.length ? (
        <ListGroup className="mt-3">
          {staged.map(item => (
            <ListGroup.Item key={item.id} className="d-flex justify-content-between align-items-center gap-3">
              <div className="d-flex align-items-center min-w-0">
                <img className="nt-track__art rounded border flex-shrink-0" src={item.preview} alt="" />
                <div className="ms-3 min-w-0">
                  <h6 className="mb-0 small text-truncate">{item.title}</h6>
                  <p className="mb-0 small text-secondary text-truncate">
                    {item.artist} · {item.album} · {formatBytes(item.file.size)}
                  </p>
                  {uploading ? (
                    <ProgressBar
                      className="mt-2"
                      now={progress[item.id] || 0}
                      animated
                      aria-label={`Uploading ${item.title}`}
                    />
                  ) : null}
                </div>
              </div>
              <Button
                variant="outline-danger"
                size="sm"
                disabled={uploading}
                onClick={() => discard(item.id)}
              >
                Remove
              </Button>
            </ListGroup.Item>
          ))}
        </ListGroup>
      ) : null}

      <div className="d-flex justify-content-end align-items-center gap-2 mt-3">
        <Button variant="secondary" disabled={uploading || !staged.length} onClick={() => {
          staged.forEach(item => URL.revokeObjectURL(item.preview));
          setStaged([]);
        }}>
          Clear
        </Button>
        <Button disabled={!staged.length || uploading} onClick={saveToList}>
          {uploading ? (
            <>
              <Spinner animation="border" size="sm" className="me-2" /> Uploading...
            </>
          ) : (
            'Save to Library'
          )}
        </Button>
      </div>
    </>
  );
}

export default MusicUploader;
