/** Cloud storage providers. Only `available` entries can be connected. */
export const PROVIDERS = [
  { id: 'google-drive', name: 'Google Drive', status: 'available' },
  { id: 'dropbox', name: 'Dropbox', status: 'coming-soon' },
  { id: 'onedrive', name: 'OneDrive', status: 'coming-soon' },
];

export const providerName = id => PROVIDERS.find(provider => provider.id === id)?.name || 'Cloud';
