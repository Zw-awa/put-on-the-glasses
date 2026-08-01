import type { ReplacementResult, ReplacementRule } from './types';

const MAX_RULES = 100;
const MAX_SOURCE_LENGTH = 80;
const MAX_REPLACEMENT_LENGTH = 160;

interface PreparedRule extends ReplacementRule {
  order: number;
}

export interface Matcher {
  readonly size: number;
  replace(text: string): ReplacementResult;
}

export function createMatcher(inputRules: readonly ReplacementRule[]): Matcher {
  const rules = prepareRules(inputRules);

  if (rules.length === 0) {
    return {
      size: 0,
      replace: (text) => ({ text, count: 0, ruleIds: [] }),
    };
  }

  const bySource = new Map(rules.map((rule) => [rule.source, rule]));
  const pattern = rules.map((rule) => escapeRegExp(rule.source)).join('|');
  const expression = new RegExp(pattern, 'gu');

  return {
    size: rules.length,
    replace(text) {
      let count = 0;
      const ruleIds: string[] = [];
      const replaced = text.replace(expression, (match) => {
        const rule = bySource.get(match);
        if (!rule) return match;

        count += 1;
        ruleIds.push(rule.id);
        return rule.replacement;
      });

      return { text: replaced, count, ruleIds };
    },
  };
}

function prepareRules(inputRules: readonly ReplacementRule[]): PreparedRule[] {
  const unique = new Map<string, PreparedRule>();

  inputRules.slice(0, MAX_RULES).forEach((rule, order) => {
    const normalized = normalizeRule(rule, order);
    if (!normalized) return;

    const current = unique.get(normalized.source);
    if (!current || compareRules(normalized, current) < 0) {
      unique.set(normalized.source, normalized);
    }
  });

  return [...unique.values()].sort(compareRules);
}

function normalizeRule(rule: ReplacementRule, order: number): PreparedRule | null {
  if (
    typeof rule.id !== 'string' ||
    typeof rule.source !== 'string' ||
    typeof rule.replacement !== 'string' ||
    !Number.isFinite(rule.priority)
  ) {
    return null;
  }

  const source = rule.source.trim();
  if (
    source.length === 0 ||
    source.length > MAX_SOURCE_LENGTH ||
    rule.replacement.length > MAX_REPLACEMENT_LENGTH
  ) {
    return null;
  }

  return { ...rule, source, order };
}

function compareRules(left: PreparedRule, right: PreparedRule): number {
  return (
    right.priority - left.priority ||
    right.source.length - left.source.length ||
    left.order - right.order
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}
