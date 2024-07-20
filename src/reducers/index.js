import { combineReducers } from 'redux';
import { actionTypes, firebaseReducer } from 'react-redux-firebase';
import { firestoreReducer } from 'redux-firestore';
import { userApi } from './services/users';

const appReducer = combineReducers({
  firebase: firebaseReducer,
  firestore: firestoreReducer,
  [userApi.reducerPath]: userApi.reducer,
});

export const servicesMiddlware = [
  userApi.middleware,
];

export default appReducer;