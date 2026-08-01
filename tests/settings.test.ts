import { describe, expect, it } from 'vitest';
import { createRules } from '../utils/rules';
import {
  DEFAULT_SETTINGS,
  isHostExcluded,
  normalizeHost,
  normalizeSettings,
} from '../utils/settings';

describe('settings', () => {
  it('normalizes untrusted persisted data', () => {
    const settings = normalizeSettings({
      enabled: 'yes',
      mode: 'unknown',
      excludedHosts: [' Example.COM. ', 7, 'example.com'],
      customRules: [
        {
          id: 'custom',
          source: ' 原文 ',
          replacement: ' 新文 ',
          enabled: false,
        },
        { source: '', replacement: 'ignored' },
      ],
    });

    expect(settings).toEqual({
      enabled: DEFAULT_SETTINGS.enabled,
      mode: DEFAULT_SETTINGS.mode,
      excludedHosts: ['example.com'],
      customRules: [
        {
          id: 'custom',
          source: '原文',
          replacement: '新文',
          enabled: false,
        },
      ],
    });
  });

  it('uses exact normalized host exclusions', () => {
    expect(normalizeHost('.EXAMPLE.com.')).toBe('example.com');
    expect(isHostExcluded('example.com', ['example.com'])).toBe(true);
    expect(isHostExcluded('shop.example.com', ['example.com'])).toBe(false);
  });

  it('lets enabled custom rules override built-in phrases', () => {
    const settings = normalizeSettings({
      ...DEFAULT_SETTINGS,
      customRules: [
        {
          id: 'mine',
          source: '残忍卸载',
          replacement: '现在卸载',
          enabled: true,
        },
      ],
    });
    const matching = createRules(settings.mode, settings).filter(
      (rule) => rule.source === '残忍卸载',
    );

    expect(matching[0]).toMatchObject({
      id: 'mine',
      replacement: '现在卸载',
    });
  });
});
