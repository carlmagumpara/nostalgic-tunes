// Need to use the React-specific entry point to import createApi
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { baseUrl } from '../../config';

// Define a service using a base URL and expected endpoints
export const notificationApi = createApi({
  reducerPath: 'notificationApi',
  baseQuery: fetchBaseQuery({
    baseUrl: `${baseUrl}/notifications`,
    prepareHeaders: (headers, { getState }) => {
      const token = getState()?.token?.value || '';

      // If we have a token set in state, let's assume that we should be passing it.
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      headers.set('Accept', 'application/json');

      return headers;
    },
  }),
  tagTypes: ['Notification'],
  endpoints: (builder) => ({    
    sentToAll: builder.mutation({
      query: (body) => ({
        url: `/send-to-all`,
        method: 'POST',
        body: body,
      }),
      invalidatesTags: ['Notification'],
    }),
    sentToOne: builder.mutation({
      query: (body) => ({
        url: `/send-to-one`,
        method: 'POST',
        body: body,
      }),
      invalidatesTags: ['Notification'],
    }),

  }),
})

// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const {
  useSentToAllMutation,
  useSentToOneMutation,
} = notificationApi