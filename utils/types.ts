export const MODES = ['plain', 'mirror', 'satire'] as const;

export type Mode = (typeof MODES)[number];

export interface BuiltinRule {
  id: string;
  source: string;
  replacements: Record<Mode, string>;
  category: 'exit' | 'payment' | 'reward' | 'choice';
}

export interface CustomRule {
  id: string;
  source: string;
  replacement: string;
  enabled: boolean;
}

export interface Settings {
  enabled: boolean;
  mode: Mode;
  excludedHosts: string[];
  customRules: CustomRule[];
}

export interface ReplacementRule {
  id: string;
  source: string;
  replacement: string;
  priority: number;
}

export interface ReplacementResult {
  text: string;
  count: number;
  ruleIds: string[];
}

export interface PageStats {
  active: boolean;
  count: number;
  hostname: string;
  mode: Mode;
}

export interface GetStatsMessage {
  type: 'POTG_GET_STATS';
}

export type RuntimeMessage = GetStatsMessage;
