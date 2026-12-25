import { useMemo } from 'react';
import { FaHeart } from 'react-icons/fa';
import TrackListPage from 'src/components/songs/track-list-page';
import { useLibrary } from 'src/context/library';

function Favorites() {
  const { tracks } = useLibrary();
  const favorites = useMemo(() => tracks.filter(track => track.favorite), [tracks]);

  return (
    <TrackListPage
      icon={FaHeart}
      title="Favorites"
      description="Songs you have liked"
      tracks={favorites}
      emptyTitle="No favorites yet"
      emptyDescription="Tap the heart on any song to add it here."
    />
  );
}

export default Favorites;
