import { useMemo } from 'react';
import { FaHistory } from 'react-icons/fa';
import TrackListPage from 'src/components/songs/track-list-page';
import { useLibrary } from 'src/context/library';

const LIMIT = 100;

function Recent() {
  const { tracks } = useLibrary();
  const recent = useMemo(
    () => tracks
      .filter(track => track.lastPlayedAt)
      .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
      .slice(0, LIMIT),
    [tracks]
  );

  return (
    <TrackListPage
      icon={FaHistory}
      title="Recently played"
      description="Your last songs first"
      tracks={recent}
      emptyTitle="Nothing played yet"
      emptyDescription="Songs you play will show up here."
    />
  );
}

export default Recent;
