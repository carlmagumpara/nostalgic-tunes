import './App.scss';

import { Routes, Route } from 'react-router-dom';
import Wrapper from 'src/pages/components/Wrapper';
import NotFound from 'src/pages/not-found';
import Songs from 'src/pages/songs';
import Albums from 'src/pages/albums';
import Artists from 'src/pages/artists';
import Genres from 'src/pages/genres';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route element={<Wrapper />}>
          <Route path="/" element={<Songs />} />
          <Route path="/search/:key/:value" element={<Songs />} />
          <Route path="/albums" element={<Albums />} />
          <Route path="/artists" element={<Artists />} />
          <Route path="/genres" element={<Genres />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default App;
