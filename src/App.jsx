import { Routes, Route } from 'react-router-dom';
import Wrapper from 'src/pages/components/Wrapper';
import NotFound from 'src/pages/not-found';
import Home from 'src/pages/home';
import Songs from 'src/pages/songs';
import Albums from 'src/pages/albums';
import Artists from 'src/pages/artists';
import Genres from 'src/pages/genres';
import Playlists from 'src/pages/playlists';
import PlaylistDetail from 'src/pages/playlists/detail';
import Favorites from 'src/pages/favorites';
import Recent from 'src/pages/recent';
import CloudStorage from 'src/pages/cloud';
import Settings from 'src/pages/settings';

function App() {
  return (
    <Routes>
      <Route element={<Wrapper />}>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Songs />} />
        <Route path="/search/:key/:value" element={<Songs />} />
        <Route path="/albums" element={<Albums />} />
        <Route path="/artists" element={<Artists />} />
        <Route path="/genres" element={<Genres />} />
        <Route path="/playlists" element={<Playlists />} />
        <Route path="/playlists/:id" element={<PlaylistDetail />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/recent" element={<Recent />} />
        <Route path="/cloud" element={<CloudStorage />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
