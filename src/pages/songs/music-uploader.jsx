import { useState } from 'react';
import Dropzone from 'react-dropzone';
import jsmediatags from 'jsmediatags';
import { v4 as uuidv4 } from 'uuid';
import { FaCloudUploadAlt, FaTrash } from 'react-icons/fa';
import { uploadAsset } from 'src/api/library';
import { useLibrary } from 'src/context/library';
import { useToast } from 'src/context/toast';
import Button from 'src/components/ui/Button';
import IconButton from 'src/components/ui/IconButton';
import Spinner from 'src/components/ui/Spinner';
import logo from 'src/assets/logo.png';
import { audioExtension, extensionForImageType, formatBytes } from 'src/utils/audio';

const ACCEPT = {
  'audio/mpeg': ['.mp3'],
  'audio/mp3': ['.mp3'],
  'audio/x-m4a': ['.m4a', '.mp4'],
  'audio/mp4': ['.m4a', '.mp4'],
  'audio/x-mp4': ['.m4a', '.mp4'],
  // Some browsers report .mp4 files (including audio-only ones) as video/mp4.
  'video/mp4': ['.mp4'],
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
  const { addTracks, blobAccess, ownerKey } = useLibrary();
  const toast = useToast();

  const [staged, setStaged] = useState([]);
  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({});

  const onDrop = async (acceptedFiles, fileRejections) => {
    fileRejections.forEach(({ file, errors }) => {
      toast?.error(`${file.name}: ${errors.map(error => error.message).join(', ')}`);
    });

    const valid = acceptedFiles.filter(file => {
      if (!ACCEPT[file.type]) {
        toast?.error(`${file.name} is not a supported audio file`);
        return false;
      }

      if (file.size > MAX_SIZE) {
        toast?.error(`${file.name} is larger than 100 MB`);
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
      toast?.error(error.message || 'Could not read the selected files');
    } finally {
      setPreparing(false);
    }
  };

  const clearStaged = () => {
    staged.forEach(item => URL.revokeObjectURL(item.preview));
    setStaged([]);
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

    if (!ownerKey) {
      toast?.error('Your session expired. Please sign in again.');
      return;
    }

    setUploading(true);

    try {
      const metadata = [];

      for (const item of staged) {
        setProgress(previous => ({ ...previous, [item.id]: 1 }));

        const cover = await uploadAsset(
          `covers/${ownerKey}/${item.coverFile.name}`,
          item.coverFile,
          percentage => setProgress(previous => ({ ...previous, [item.id]: Math.round(percentage / 2) })),
          blobAccess
        );

        const audio = await uploadAsset(
          `musics/${ownerKey}/${item.id}.${audioExtension(item.file)}`,
          item.file,
          percentage => setProgress(previous => ({ ...previous, [item.id]: 50 + Math.round(percentage / 2) })),
          blobAccess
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
      clearStaged();
      toast?.success(`${metadata.length} song${metadata.length === 1 ? '' : 's'} added to your library`);
      handleClose();
    } catch (error) {
      toast?.error(error.message || 'Upload failed. Please try again.');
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
            className={`cursor-pointer rounded-2xl border-2 border-dashed px-6 py-12 text-center transition duration-150 ${
              isDragActive
                ? 'border-slate-300 bg-ink-850'
                : 'border-ink-600 bg-ink-900 hover:border-slate-400 hover:bg-ink-850'
            }`}
          >
            <input {...getInputProps()} />
            {preparing ? (
              <div className="flex flex-col items-center gap-3 text-sm text-slate-300">
                <Spinner className="text-2xl text-brand-300" />
                Reading file information...
              </div>
            ) : (
              <>
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
                  <FaCloudUploadAlt size={26} />
                </div>
                <p className="text-sm font-semibold text-white">
                  {isDragActive ? 'Drop the files here' : "Drag 'n' drop your music here"}
                </p>
                <p className="mt-1 text-xs text-slate-400">or click to browse your device</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {['MP3', 'M4A', 'MP4', 'WAV', 'AAC', 'OGG'].map(type => (
                    <span key={type} className="rounded-full bg-ink-800 px-2.5 py-1 text-[10px] font-medium text-slate-300 ring-1 ring-ink-700">
                      {type}
                    </span>
                  ))}
                  <span className="rounded-full bg-ink-800 px-2.5 py-1 text-[10px] font-medium text-slate-300 ring-1 ring-ink-700">
                    up to 100 MB
                  </span>
                </div>
              </>
            )}
          </section>
        )}
      </Dropzone>

      {staged.length ? (
        <div className="mt-4 flex flex-col gap-2">
          {staged.map(item => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-ink-800 bg-ink-900 p-2.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <img className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-ink-700" src={item.preview} alt="" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{item.title}</p>
                  <p className="truncate text-xs text-slate-400">
                    {item.artist} · {item.album} · {formatBytes(item.file.size)}
                  </p>
                  {uploading ? (
                    <div className="mt-2 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-ink-700">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-200"
                        style={{ width: `${progress[item.id] || 0}%` }}
                        role="progressbar"
                        aria-label={`Uploading ${item.title}`}
                        aria-valuenow={progress[item.id] || 0}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      />
                    </div>
                  ) : null}
                </div>
              </div>
              <IconButton label={`Remove ${item.title}`} danger disabled={uploading} onClick={() => discard(item.id)}>
                <FaTrash size={15} />
              </IconButton>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" disabled={uploading || !staged.length} onClick={clearStaged}>
          Clear
        </Button>
        <Button loading={uploading} disabled={!staged.length} onClick={saveToList}>
          {uploading ? 'Uploading...' : 'Save to Library'}
        </Button>
      </div>
    </>
  );
}

export default MusicUploader;
