import { useMemo } from 'react';
import { Card, ListGroup } from 'react-bootstrap';
import { FaPlay } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';

function GroupList({ field, heading, showArtwork = true }) {
  const { tracks } = useLibrary();
  const { playAt } = useMusicPlayer();

  const groups = useMemo(() => {
    const grouped = (tracks || []).reduce((accumulator, track) => {
      const key = track[field] || 'Unknown';
      accumulator[key] = [...(accumulator[key] || []), track];
      return accumulator;
    }, {});

    return Object.keys(grouped)
      .sort((a, b) => a.localeCompare(b))
      .map(name => ({ name, items: grouped[name] }));
  }, [tracks, field]);

  return (
    <Card>
      <Card.Body>
        <h5 className="mb-3">{heading} ({groups.length})</h5>
        {groups.length ? (
          <ListGroup variant="flush">
            {groups.map(({ name, items }) => (
              <ListGroup.Item key={name} className="d-flex justify-content-between align-items-center rounded-0">
                <div className="d-flex align-items-center min-w-0">
                  {showArtwork ? (
                    <div className="flex-shrink-0">
                      <img className="nt-group-art rounded border" src={items[0]?.picture} alt="" />
                    </div>
                  ) : null}
                  <div className="ms-3 min-w-0">
                    <h6 className="mb-0 small text-truncate">
                      <Link to={`/search/${field}/${encodeURIComponent(name)}`}>{name}</Link>
                    </h6>
                    <p className="mb-0 small text-secondary">
                      {items[0]?.artist && field !== 'artist' ? `${items[0].artist} · ` : ''}
                      {items.length} song{items.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="nt-icon-button flex-shrink-0"
                  onClick={() => playAt(0, items)}
                  aria-label={`Play ${name}`}
                  title={`Play ${name}`}
                >
                  <FaPlay size={20} />
                </button>
              </ListGroup.Item>
            ))}
          </ListGroup>
        ) : (
          <p className="text-secondary mb-0">No songs yet. Upload a track to see {heading.toLowerCase()}.</p>
        )}
      </Card.Body>
    </Card>
  );
}

export default GroupList;
