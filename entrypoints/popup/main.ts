import { browser } from 'wxt/browser';
import { normalizeSettings } from '@/utils/settings';
import { settingsItem } from '@/utils/settings-storage';
import type { Mode, PageStats, Settings } from '@/utils/types';
import './style.css';

const enabledInput = getElement<HTMLInputElement>('#enabled');
const siteEnabledInput = getElement<HTMLInputElement>('#site-enabled');
const hostnameElement = getElement<HTMLElement>('#hostname');
const statusDot = getElement<HTMLElement>('#status-dot');
const statusText = getElement<HTMLElement>('#status-text');
const countElement = getElement<HTMLElement>('#count');
const siteState = getElement<HTMLElement>('#site-state');
const optionsButton = getElement<HTMLButtonElement>('#open-options');
const modeInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="mode"]')];

let settings = normalizeSettings(await settingsItem.getValue());
let pageStats: PageStats | null = null;

renderSettings();
await refreshPageStats();

enabledInput.addEventListener('change', () => {
  void saveSettings({ ...settings, enabled: enabledInput.checked });
});

for (const input of modeInputs) {
  input.addEventListener('change', () => {
    if (input.checked) void saveSettings({ ...settings, mode: input.value as Mode });
  });
}

siteEnabledInput.addEventListener('change', () => {
  if (!pageStats) return;

  const excludedHosts = siteEnabledInput.checked
    ? settings.excludedHosts.filter((host) => host !== pageStats?.hostname)
    : [...new Set([...settings.excludedHosts, pageStats.hostname])];

  void saveSettings({ ...settings, excludedHosts });
});

optionsButton.addEventListener('click', () => {
  void browser.runtime.openOptionsPage();
});

const unwatch = settingsItem.watch((value: Settings) => {
  settings = normalizeSettings(value);
  renderSettings();
  window.setTimeout(() => void refreshPageStats(), 60);
});

window.addEventListener('unload', unwatch, { once: true });

async function saveSettings(nextSettings: Settings): Promise<void> {
  settings = normalizeSettings(nextSettings);
  renderSettings();
  await settingsItem.setValue(settings);
}

async function refreshPageStats(): Promise<void> {
  const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });

  if (!activeTab?.id) {
    pageStats = null;
    renderPageStats();
    return;
  }

  try {
    pageStats = (await browser.tabs.sendMessage(activeTab.id, {
      type: 'POTG_GET_STATS',
    })) as PageStats;
  } catch {
    pageStats = null;
  }

  renderPageStats();
}

function renderSettings(): void {
  enabledInput.checked = settings.enabled;
  for (const input of modeInputs) input.checked = input.value === settings.mode;
  renderPageStats();
}

function renderPageStats(): void {
  const supported = pageStats !== null;
  siteEnabledInput.disabled = !supported;

  if (!pageStats) {
    hostnameElement.textContent = '浏览器内部页面';
    statusText.textContent = '此页面不可用';
    countElement.textContent = '0 处';
    statusDot.dataset.active = 'false';
    siteState.textContent = '无法注入内容脚本';
    siteEnabledInput.checked = false;
    return;
  }

  const siteEnabled = !settings.excludedHosts.includes(pageStats.hostname);
  hostnameElement.textContent = pageStats.hostname;
  siteEnabledInput.checked = siteEnabled;
  siteState.textContent = siteEnabled ? '单站已启用' : '单站已暂停';
  countElement.textContent = pageStats.count + ' 处';
  statusDot.dataset.active = String(pageStats.active);

  if (!settings.enabled) {
    statusText.textContent = '扩展已暂停';
  } else if (!siteEnabled) {
    statusText.textContent = '此网站已暂停';
  } else if (pageStats.count > 0) {
    statusText.textContent = '已翻译';
  } else {
    statusText.textContent = '未发现匹配文案';
  }
}

function getElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error('Missing element: ' + selector);
  return element;
}
