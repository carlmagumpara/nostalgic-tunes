import { Routes, Route } from 'react-router-dom';
import ExternalMiniPlayer from 'src/components/player/mini-player';
import Wrapper from 'src/pages/components/Wrapper';
import NotFound from 'src/pages/not-found';
import Songs from 'src/pages/songs';
import Albums from 'src/pages/albums';
import Artists from 'src/pages/artists';
import Genres from 'src/pages/genres';

function App() {
  return (
    <Routes>
      <Route path="/mini-player" element={<ExternalMiniPlayer />} />
      <Route element={<Wrapper />}>
        <Route path="/" element={<Songs />} />
        <Route path="/search/:key/:value" element={<Songs />} />
        <Route path="/albums" element={<Albums />} />
        <Route path="/artists" element={<Artists />} />
        <Route path="/genres" element={<Genres />} />
      </Route>
      {/* Auth0 Universal Login returns here; handled by onRedirectCallback. */}
      <Route path="/auth/callback" element={null} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
