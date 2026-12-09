export const MINI_PLAYER_CHANNEL = 'nostalgic-tunes-mini-player';

export const titleCase = string => String(string)
  .replace(/_/g, ' ')
  .replace(/-/g, ' ')
  .split(' ')
  .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
  .join(' ');
