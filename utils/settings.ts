import { MODES, type CustomRule, type Mode, type Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  mode: 'mirror',
  excludedHosts: [],
  customRules: [],
};

export function normalizeSettings(value: unknown): Settings {
  if (!isRecord(value)) return cloneDefaults();

  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_SETTINGS.enabled,
    mode: isMode(value.mode) ? value.mode : DEFAULT_SETTINGS.mode,
    excludedHosts: normalizeHosts(value.excludedHosts),
    customRules: normalizeCustomRules(value.customRules),
  };
}

export function isHostExcluded(hostname: string, excludedHosts: readonly string[]): boolean {
  const normalized = normalizeHost(hostname);
  return excludedHosts.some((host) => normalized === host);
}

export function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^\.+|\.+$/g, '');
}

export function createCustomRule(source: string, replacement: string): CustomRule {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? 'custom-' + Date.now() + '-' + Math.random(),
    source: source.trim(),
    replacement: replacement.trim(),
    enabled: true,
  };
}

function cloneDefaults(): Settings {
  return {
    ...DEFAULT_SETTINGS,
    excludedHosts: [],
    customRules: [],
  };
}

function normalizeHosts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return [...new Set(value.filter((host): host is string => typeof host === 'string').map(normalizeHost))]
    .filter(Boolean)
    .slice(0, 100);
}

function normalizeCustomRules(value: unknown): CustomRule[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((rule, index) => ({
      id: typeof rule.id === 'string' ? rule.id.slice(0, 100) : 'custom-' + index,
      source: typeof rule.source === 'string' ? rule.source.trim().slice(0, 80) : '',
      replacement:
        typeof rule.replacement === 'string' ? rule.replacement.trim().slice(0, 160) : '',
      enabled: typeof rule.enabled === 'boolean' ? rule.enabled : true,
    }))
    .filter((rule) => rule.source.length > 0)
    .slice(0, 50);
}

function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
