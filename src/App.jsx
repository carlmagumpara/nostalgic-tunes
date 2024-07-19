import './App.css';

import { Routes, Route } from 'react-router-dom';

// Middleware
import PrivateRoute from 'src/pages/components/PrivateRoute';
import GuestRoute from 'src/pages/components/GuestRoute';

// Wrapper
import Wrapper from 'src/pages/components/Wrapper';

// Pages
import NotFound from 'src/pages/not-found';
import Landing from 'src/pages/landing';
import Login from 'src/pages/login';
import Dashboard from 'src/pages/dashboard';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route path='*' element={<NotFound />} />
        <Route element={<PrivateRoute />}>
          <Route element={<Wrapper />}>
            <Route path="dashboard" element={<Dashboard />} />
          </Route>
        </Route>
        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="/" element={<Landing/>} />
        </Route>
      </Routes>
    </div>
  );
}

export default App;
