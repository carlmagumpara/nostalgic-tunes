import { combineReducers } from 'redux';
import { actionTypes, firebaseReducer } from 'react-redux-firebase';
import { firestoreReducer } from 'redux-firestore';
import { userApi } from './services/users';
import { eventApi } from './services/events';
import { adminApi } from './services/admin';
import { courseApi } from './services/courses';
import { subjectApi } from './services/subjects';
import { notificationApi } from './services/notifications';

const appReducer = combineReducers({
  firebase: firebaseReducer,
  firestore: firestoreReducer,
  [userApi.reducerPath]: userApi.reducer,
  [eventApi.reducerPath]: eventApi.reducer,
  [adminApi.reducerPath]: adminApi.reducer,
  [courseApi.reducerPath]: courseApi.reducer,
  [subjectApi.reducerPath]: subjectApi.reducer,
  [notificationApi.reducerPath]: notificationApi.reducer,
});

export const servicesMiddlware = [
  userApi.middleware,
  eventApi.middleware,
  adminApi.middleware,
  courseApi.middleware,
  subjectApi.middleware,
  notificationApi.middleware
];

export default appReducer;