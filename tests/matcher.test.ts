import { describe, expect, it } from 'vitest';
import { createMatcher } from '../utils/matcher';
import type { ReplacementRule } from '../utils/types';

function rule(
  source: string,
  replacement: string,
  priority = 1,
  id = source,
): ReplacementRule {
  return { id, source, replacement, priority };
}

describe('createMatcher', () => {
  it('replaces multiple literal phrases in one pass', () => {
    const matcher = createMatcher([
      rule('残忍卸载', '立即卸载'),
      rule('狠心离开', '开心离开'),
    ]);

    expect(matcher.replace('残忍卸载，然后狠心离开')).toEqual({
      text: '立即卸载，然后开心离开',
      count: 2,
      ruleIds: ['残忍卸载', '狠心离开'],
    });
  });

  it('does not feed replacement text back into the matcher', () => {
    const matcher = createMatcher([rule('甲', '乙'), rule('乙', '丙')]);

    expect(matcher.replace('甲').text).toBe('乙');
  });

  it('prefers higher priority duplicates and longer overlaps', () => {
    const matcher = createMatcher([
      rule('卸载', '删除', 1, 'short'),
      rule('残忍卸载', '立即卸载', 1, 'long'),
      rule('残忍卸载', '开心卸载', 10, 'priority'),
    ]);

    expect(matcher.replace('残忍卸载')).toEqual({
      text: '开心卸载',
      count: 1,
      ruleIds: ['priority'],
    });
  });

  it('treats source and replacement metacharacters literally', () => {
    const matcher = createMatcher([
      rule('a+b', '$&'),
      rule('[确认]', '<img onerror=alert(1)>'),
    ]);

    expect(matcher.replace('a+b [确认]').text).toBe('$& <img onerror=alert(1)>');
  });

  it('drops malformed, empty, and oversized rules', () => {
    const matcher = createMatcher([
      rule('   ', 'empty'),
      rule('x'.repeat(81), 'long'),
      rule('ok', 'valid'),
    ]);

    expect(matcher.size).toBe(1);
    expect(matcher.replace('ok').text).toBe('valid');
  });
});
