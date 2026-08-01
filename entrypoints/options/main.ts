import { BUILTIN_RULES } from '@/utils/rules';
import {
  createCustomRule,
  DEFAULT_SETTINGS,
  normalizeHost,
  normalizeSettings,
} from '@/utils/settings';
import { settingsItem } from '@/utils/settings-storage';
import type { CustomRule, Mode, Settings } from '@/utils/types';
import './style.css';

const modeInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="mode"]')];
const builtinList = getElement<HTMLTableSectionElement>('#builtin-list');
const builtinCount = getElement<HTMLElement>('#builtin-count');
const customCount = getElement<HTMLElement>('#custom-count');
const customForm = getElement<HTMLFormElement>('#custom-form');
const customSource = getElement<HTMLInputElement>('#custom-source');
const customReplacement = getElement<HTMLInputElement>('#custom-replacement');
const customList = getElement<HTMLElement>('#custom-list');
const siteCount = getElement<HTMLElement>('#site-count');
const siteForm = getElement<HTMLFormElement>('#site-form');
const siteHostname = getElement<HTMLInputElement>('#site-hostname');
const siteList = getElement<HTMLElement>('#site-list');
const exportButton = getElement<HTMLButtonElement>('#export-settings');
const importButton = getElement<HTMLButtonElement>('#import-settings');
const importFile = getElement<HTMLInputElement>('#import-file');
const resetButton = getElement<HTMLButtonElement>('#reset-settings');
const toast = getElement<HTMLElement>('#toast');

let settings = normalizeSettings(await settingsItem.getValue());
let toastTimer: number | undefined;

render();

for (const input of modeInputs) {
  input.addEventListener('change', () => {
    if (input.checked) void saveSettings({ ...settings, mode: input.value as Mode });
  });
}

customForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const source = customSource.value.trim();
  const replacement = customReplacement.value.trim();

  if (!source) {
    showToast('请填写网页原文');
    return;
  }

  if (settings.customRules.some((rule) => rule.source === source)) {
    showToast('这条网页原文已经存在');
    return;
  }

  void saveSettings({
    ...settings,
    customRules: [...settings.customRules, createCustomRule(source, replacement)],
  });
  customForm.reset();
  customSource.focus();
  showToast('已添加自定义翻译');
});

siteForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const hostname = parseHostname(siteHostname.value);

  if (!hostname) {
    showToast('请输入有效域名');
    return;
  }

  void saveSettings({
    ...settings,
    excludedHosts: [...new Set([...settings.excludedHosts, hostname])],
  });
  siteForm.reset();
  showToast('已停用该网站');
});

exportButton.addEventListener('click', exportSettings);
importButton.addEventListener('click', () => importFile.click());
importFile.addEventListener('change', () => void importSettings());

resetButton.addEventListener('click', () => {
  if (!window.confirm('恢复全部默认设置？')) return;
  void saveSettings(normalizeSettings(DEFAULT_SETTINGS));
  showToast('已恢复默认设置');
});

const unwatch = settingsItem.watch((value: Settings) => {
  settings = normalizeSettings(value);
  render();
});

window.addEventListener('unload', unwatch, { once: true });

async function saveSettings(nextSettings: Settings): Promise<void> {
  settings = normalizeSettings(nextSettings);
  render();
  await settingsItem.setValue(settings);
}

function render(): void {
  for (const input of modeInputs) input.checked = input.value === settings.mode;
  renderBuiltinRules();
  renderCustomRules();
  renderExcludedSites();
}

function renderBuiltinRules(): void {
  builtinList.replaceChildren();
  builtinCount.textContent = BUILTIN_RULES.length + ' 条';

  for (const rule of BUILTIN_RULES) {
    const row = document.createElement('tr');
    const source = document.createElement('td');
    const replacement = document.createElement('td');
    source.textContent = rule.source;
    replacement.textContent = rule.replacements[settings.mode];
    row.append(source, replacement);
    builtinList.append(row);
  }
}

function renderCustomRules(): void {
  customList.replaceChildren();
  customCount.textContent = settings.customRules.length + ' 条';

  if (settings.customRules.length === 0) {
    customList.append(createEmptyState('还没有自定义翻译'));
    return;
  }

  for (const rule of settings.customRules) customList.append(createCustomRuleRow(rule));
}

function createCustomRuleRow(rule: CustomRule): HTMLElement {
  const row = document.createElement('div');
  row.className = 'rule-row';

  const toggle = document.createElement('label');
  toggle.className = 'switch';
  toggle.title = '启用这条规则';

  const enabled = document.createElement('input');
  enabled.type = 'checkbox';
  enabled.checked = rule.enabled;
  enabled.setAttribute('aria-label', '启用“' + rule.source + '”');
  enabled.addEventListener('change', () => {
    void updateCustomRule(rule.id, { enabled: enabled.checked });
  });
  toggle.append(enabled);

  const source = document.createElement('input');
  source.value = rule.source;
  source.maxLength = 80;
  source.setAttribute('aria-label', '网页原文');
  source.addEventListener('change', () => {
    const value = source.value.trim();
    if (!value) {
      source.value = rule.source;
      showToast('网页原文不能为空');
      return;
    }
    void updateCustomRule(rule.id, { source: value });
  });

  const arrow = document.createElement('span');
  arrow.className = 'rule-arrow';
  arrow.textContent = '→';
  arrow.setAttribute('aria-hidden', 'true');

  const replacement = document.createElement('input');
  replacement.value = rule.replacement;
  replacement.maxLength = 160;
  replacement.setAttribute('aria-label', '替换为');
  replacement.addEventListener('change', () => {
    void updateCustomRule(rule.id, { replacement: replacement.value.trim() });
  });

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove-button';
  remove.title = '删除';
  remove.setAttribute('aria-label', '删除“' + rule.source + '”');
  remove.textContent = '×';
  remove.addEventListener('click', () => {
    void saveSettings({
      ...settings,
      customRules: settings.customRules.filter((item) => item.id !== rule.id),
    });
    showToast('已删除自定义翻译');
  });

  row.append(toggle, source, arrow, replacement, remove);
  return row;
}

async function updateCustomRule(id: string, patch: Partial<CustomRule>): Promise<void> {
  await saveSettings({
    ...settings,
    customRules: settings.customRules.map((rule) =>
      rule.id === id ? { ...rule, ...patch } : rule,
    ),
  });
}

function renderExcludedSites(): void {
  siteList.replaceChildren();
  siteCount.textContent = settings.excludedHosts.length + ' 个';

  if (settings.excludedHosts.length === 0) {
    siteList.append(createEmptyState('没有停用的网站'));
    return;
  }

  for (const hostname of settings.excludedHosts) {
    const row = document.createElement('div');
    row.className = 'site-item';

    const text = document.createElement('span');
    text.textContent = hostname;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-button';
    remove.title = '移除';
    remove.setAttribute('aria-label', '移除 ' + hostname);
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      void saveSettings({
        ...settings,
        excludedHosts: settings.excludedHosts.filter((host) => host !== hostname),
      });
      showToast('该网站已重新启用');
    });

    row.append(text, remove);
    siteList.append(row);
  }
}

function exportSettings(): void {
  const data = JSON.stringify({ schemaVersion: 1, settings }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'put-on-the-glasses-settings.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('设置已导出');
}

async function importSettings(): Promise<void> {
  const file = importFile.files?.[0];
  importFile.value = '';
  if (!file) return;

  if (file.size > 100_000) {
    showToast('文件过大');
    return;
  }

  try {
    const payload = JSON.parse(await file.text()) as unknown;
    const candidate =
      isRecord(payload) && 'settings' in payload ? payload.settings : payload;
    if (!isRecord(candidate)) throw new Error('Invalid settings');

    await saveSettings(normalizeSettings(candidate));
    showToast('设置已导入');
  } catch {
    showToast('无法读取这个设置文件');
  }
}

function parseHostname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';

  try {
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
      ? trimmed
      : 'https://' + trimmed;
    return normalizeHost(new URL(candidate).hostname);
  } catch {
    return '';
  }
}

function createEmptyState(text: string): HTMLElement {
  const element = document.createElement('p');
  element.className = 'empty-state';
  element.textContent = text;
  return element;
}

function showToast(message: string): void {
  toast.textContent = message;
  toast.dataset.visible = 'true';
  if (toastTimer !== undefined) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.dataset.visible = 'false';
  }, 2_000);
}

function getElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error('Missing element: ' + selector);
  return element;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
