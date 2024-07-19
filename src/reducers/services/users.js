// Need to use the React-specific entry point to import createApi
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { baseUrl } from '../../config';

// Define a service using a base URL and expected endpoints
export const userApi = createApi({
  reducerPath: 'userApi',
  baseQuery: fetchBaseQuery({ 
    baseUrl: `${baseUrl}/users`,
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
  tagTypes: ['User'],
  endpoints: (builder) => ({    
    getUsers: builder.query({
      query: ({ filter_by = 'search', search = '', status = '', course = '',  page = 1, per_page = 10, role = '' }) => `/?filter_by=${filter_by}&search=${search}&status=${status}&course=${course}&role=${role}&page=${page}&per_page=${per_page}`,
      providesTags: ['User'],
    }),
    createUser: builder.mutation({
      query: (body) => ({
        url: `/create`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
    updateUser: builder.mutation({
      query: (body) => ({
        url: `/update/${body.uid}`,
        method: 'POST',
        body: body.data,
      }),
      invalidatesTags: ['User'],
    }),
    deleteUser: builder.mutation({
      query: (body) => ({
        url: `/delete`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
    restoreUser: builder.mutation({
      query: (body) => ({
        url: `/restore`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
  }),
})

// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const {
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useRestoreUserMutation,
} = userApi