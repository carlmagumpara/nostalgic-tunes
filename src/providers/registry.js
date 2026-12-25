/** Cloud storage providers. Only `available` entries can be connected. */
export const PROVIDERS = [
  { id: 'google-drive', name: 'Google Drive', status: 'available', setupVar: 'VITE_GOOGLE_CLIENT_ID' },
  { id: 'dropbox', name: 'Dropbox', status: 'available', setupVar: 'VITE_DROPBOX_APP_KEY' },
  { id: 'onedrive', name: 'OneDrive', status: 'available', setupVar: 'VITE_ONEDRIVE_CLIENT_ID' },
];

export const providerName = id => PROVIDERS.find(provider => provider.id === id)?.name || 'Cloud';
