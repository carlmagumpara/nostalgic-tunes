import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { isLoaded } from 'react-redux-firebase';
import LogoLoader from 'src/shared/logo-loader';

const PrivateRoute = () => {
  const auth = useSelector(state => state.firebase.auth);

  if (!isLoaded(auth)) return <LogoLoader />;

  return !auth.isEmpty ? <Outlet /> : <Navigate to="/login" />;
};

export default PrivateRoute;