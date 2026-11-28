import { useMemo } from 'react';
import { Card, ListGroup } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import MusicItem from './music-item';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useAntMessage } from 'src/context/ant-message';
import { useConfirm } from 'src/shared/confirm';
import { titleCase } from 'src/utils';

function MusicList() {
  const { key, value } = useParams();
  const { tracks, removeTrack } = useLibrary();
  const { playAt } = useMusicPlayer();
  const confirm = useConfirm();
  const antMessage = useAntMessage();

  const musics = useMemo(() => {
    const filtered = key && value
      ? tracks.filter(track =>
          String(track[key] || '').toLowerCase() === String(value).toLowerCase()
        )
      : tracks;

    return [...filtered].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }, [tracks, key, value]);

  const onSelect = (item, index) => playAt(index, musics);

  const onDelete = async item => {
    const confirmed = await confirm({
      title: 'Delete song',
      confirmation: `Delete "${item.title}" from your library? This cannot be undone.`,
      confirmButtonText: 'Delete',
    });

    if (!confirmed) return;

    try {
      await removeTrack(item.id);
      antMessage?.success('Song deleted');
    } catch (error) {
      antMessage?.error(error.message || 'Could not delete the song');
    }
  };

  return (
    <Card>
      <Card.Body>
        <h5 className="mb-3">
          {key && value ? `${titleCase(key)}: ${value}` : 'All Songs'} ({musics.length})
        </h5>
        {musics.length ? (
          <ListGroup>
            {musics.map((item, index) => (
              <MusicItem
                key={item.id}
                index={index}
                item={item}
                onSelect={onSelect}
                onRemove={() => onDelete(item)}
              />
            ))}
          </ListGroup>
        ) : (
          <p className="text-secondary mb-0">No songs found. Upload a track to get started.</p>
        )}
      </Card.Body>
    </Card>
  );
}

export default MusicList;
