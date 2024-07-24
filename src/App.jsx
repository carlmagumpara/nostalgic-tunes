import './App.scss';

import { Routes, Route } from 'react-router-dom';

// Middleware
import PrivateRoute from 'src/pages/components/PrivateRoute';
import GuestRoute from 'src/pages/components/GuestRoute';

// Wrapper
import Wrapper from 'src/pages/components/Wrapper';

// Pages
import NotFound from 'src/pages/not-found';
import Login from 'src/pages/login';
import Dashboard from 'src/pages/dashboard';
import Albums from 'src/pages/albums';
import Artists from 'src/pages/artists';
import Genres from 'src/pages/genres';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route path='*' element={<NotFound />} />
        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
        </Route>
        <Route element={<PrivateRoute />}>
          <Route element={<Wrapper />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/albums" element={<Albums />} />
            <Route path="/artists" element={<Artists />} />
            <Route path="/genres" element={<Genres />} />
          </Route>
        </Route>
      </Routes>
    </div>
  );
}

export default App;
