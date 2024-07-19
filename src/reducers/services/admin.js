// Need to use the React-specific entry point to import createApi
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { baseUrl } from '../../config';

// Define a service using a base URL and expected endpoints
export const adminApi = createApi({
  reducerPath: 'adminApi',
  baseQuery: fetchBaseQuery({ 
    baseUrl: `${baseUrl}/admin`,
    prepareHeaders: (headers, { getState }) => {
      const token = getState()?.firebase?.auth?.stsTokenManager?.accessToken || '';

      // If we have a token set in state, let's assume that we should be passing it.
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      headers.set('Accept', 'application/json');

      return headers;
    },
  }),
  tagTypes: ['Admin'],
  endpoints: (builder) => ({    
    getDashboardData: builder.query({
      query: () => `/dashboard`,
      providesTags: ['Admin'],
    }),
  }),
})

// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const {
  useGetDashboardDataQuery,
} = adminApi