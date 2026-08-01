import { storage } from 'wxt/utils/storage';
import { DEFAULT_SETTINGS } from './settings';
import type { Settings } from './types';

export const settingsItem = storage.defineItem<Settings>('local:settings', {
  fallback: DEFAULT_SETTINGS,
});
