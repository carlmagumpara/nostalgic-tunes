// Need to use the React-specific entry point to import createApi
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { baseUrl } from '../../config';

// Define a service using a base URL and expected endpoints
export const eventApi = createApi({
  reducerPath: 'eventApi',
  baseQuery: fetchBaseQuery({
    baseUrl: `${baseUrl}/events`,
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
  tagTypes: ['Event'],
  endpoints: (builder) => ({    
    getEvents: builder.query({
      query: ({ filter_by = 'search', search = '', status = '', page = 1, per_page = 10 }) => `/?filter_by=${filter_by}&search=${search}&status=${status}&page=${page}&per_page=${per_page}`,
      providesTags: ['Event'],
    }),
    createEvent: builder.mutation({
      query: (body) => ({
        url: `/create`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Event'],
    }),
    updateEvent: builder.mutation({
      query: (body) => ({
        url: `/update/${body.uid}`,
        method: 'POST',
        body: body.data,
      }),
      invalidatesTags: ['Event'],
    }),
    deleteEvent: builder.mutation({
      query: (body) => ({
        url: `/delete`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Event'],
    }),
    restoreEvent: builder.mutation({
      query: (body) => ({
        url: `/restore`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
    getAttendance: builder.query({
      query: ({ 
        filter_by = 'search', 
        search = '', 
        course = '', 
        section = '', 
        subject = '',
        uid = '', 
        page = 1, 
        per_page = 10 
      }) => `/attendances/${uid}?filter_by=${filter_by}&search=${search}&course=${course}&section=${section}&subject=${subject}&page=${page}&per_page=${per_page}`,
      providesTags: ['Event'],
    }),
    attendance: builder.mutation({
      query: (body) => ({
        url: `/attendance/${body.uid}`,
        method: 'POST',
        body: body.data,
      }),
      invalidatesTags: ['Event'],
    }),
  }),
})

// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const {
  useGetEventsQuery,
  useCreateEventMutation,
  useUpdateEventMutation,
  useDeleteEventMutation,
  useRestoreEventMutation,
  useGetAttendanceQuery,
  useAttendanceMutation,
} = eventApi