import type { BuiltinRule, Mode, ReplacementRule, Settings } from './types';

export const BUILTIN_RULES: readonly BuiltinRule[] = [
  {
    id: 'cruel-uninstall',
    source: '残忍卸载',
    replacements: {
      plain: '卸载',
      mirror: '立即卸载',
      satire: '开心卸载',
    },
    category: 'exit',
  },
  {
    id: 'heartless-uninstall',
    source: '狠心卸载',
    replacements: {
      plain: '卸载',
      mirror: '立即卸载',
      satire: '潇洒卸载',
    },
    category: 'exit',
  },
  {
    id: 'heartless-leave',
    source: '狠心离开',
    replacements: {
      plain: '离开',
      mirror: '开心离开',
      satire: '潇洒离开',
    },
    category: 'exit',
  },
  {
    id: 'cruel-refuse',
    source: '残忍拒绝',
    replacements: {
      plain: '拒绝',
      mirror: '立即拒绝',
      satire: '开心拒绝',
    },
    category: 'choice',
  },
  {
    id: 'heartless-give-up',
    source: '狠心放弃',
    replacements: {
      plain: '放弃',
      mirror: '确认放弃',
      satire: '潇洒放弃',
    },
    category: 'choice',
  },
  {
    id: 'pay-now',
    source: '立即支付',
    replacements: {
      plain: '确认支付',
      mirror: '残忍支付',
      satire: '家破人亡支付',
    },
    category: 'payment',
  },
  {
    id: 'passwordless-payment',
    source: '免密支付',
    replacements: {
      plain: '无需验证支付',
      mirror: '狠心支付',
      satire: '闭眼支付',
    },
    category: 'payment',
  },
  {
    id: 'small-payment',
    source: '小额支付',
    replacements: {
      plain: '支付',
      mirror: '郑重支付',
      satire: '倾家荡产支付',
    },
    category: 'payment',
  },
  {
    id: 'large-subsidy',
    source: '大额补贴',
    replacements: {
      plain: '补贴',
      mirror: '小额补贴',
      satire: '泼天富贵补贴',
    },
    category: 'reward',
  },
  {
    id: 'happy-claim',
    source: '开心领取',
    replacements: {
      plain: '领取',
      mirror: '谨慎领取',
      satire: '强颜欢笑领取',
    },
    category: 'reward',
  },
  {
    id: 'happy-accept',
    source: '开心收下',
    replacements: {
      plain: '收下',
      mirror: '谨慎收下',
      satire: '含泪收下',
    },
    category: 'reward',
  },
] as const;

export function createRules(mode: Mode, settings: Settings): ReplacementRule[] {
  const builtin = BUILTIN_RULES.map((rule, index) => ({
    id: rule.id,
    source: rule.source,
    replacement: rule.replacements[mode],
    priority: BUILTIN_RULES.length - index,
  }));

  const custom = settings.customRules
    .filter((rule) => rule.enabled)
    .map((rule, index) => ({
      id: rule.id,
      source: rule.source,
      replacement: rule.replacement,
      priority: 10_000 - index,
    }));

  return [...custom, ...builtin];
}
