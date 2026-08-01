import { browser } from 'wxt/browser';
import { createMatcher } from '@/utils/matcher';
import { createRules } from '@/utils/rules';
import { isHostExcluded, normalizeSettings } from '@/utils/settings';
import { settingsItem } from '@/utils/settings-storage';
import { TextTranslator } from '@/utils/text-translator';
import type { PageStats, RuntimeMessage, Settings } from '@/utils/types';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  async main(ctx) {
    let settings = normalizeSettings(await settingsItem.getValue());
    const translator = new TextTranslator(
      document,
      createMatcher(createRules(settings.mode, settings)),
    );

    const applySettings = (nextSettings: Settings): void => {
      settings = nextSettings;
      const active =
        settings.enabled && !isHostExcluded(window.location.hostname, settings.excludedHosts);
      const matcher = createMatcher(createRules(settings.mode, settings));
      translator.configure(matcher, active);
    };

    applySettings(settings);

    const unwatch = settingsItem.watch((value: Settings) => {
      applySettings(normalizeSettings(value));
    });

    const onMessage = (message: unknown): PageStats | undefined => {
      if (!isRuntimeMessage(message) || message.type !== 'POTG_GET_STATS') return undefined;

      const stats = translator.getStats();
      return {
        ...stats,
        hostname: window.location.hostname,
        mode: settings.mode,
      };
    };

    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => {
      unwatch();
      browser.runtime.onMessage.removeListener(onMessage);
      translator.stop();
    });
  },
});

function isRuntimeMessage(message: unknown): message is RuntimeMessage {
  return typeof message === 'object' && message !== null && 'type' in message;
}
