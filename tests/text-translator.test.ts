// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMatcher } from '../utils/matcher';
import { TextTranslator } from '../utils/text-translator';
import type { ReplacementRule } from '../utils/types';

let translator: TextTranslator | undefined;

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  translator?.stop();
  translator = undefined;
});

describe('TextTranslator', () => {
  it('translates initial text and restores it when stopped', () => {
    document.body.textContent = '真的要残忍卸载，狠心离开吗？';
    translator = createTranslator([
      rule('残忍卸载', '立即卸载'),
      rule('狠心离开', '开心离开'),
    ]);

    translator.configure(matcher([
      rule('残忍卸载', '立即卸载'),
      rule('狠心离开', '开心离开'),
    ]), true);
    translator.flushForTesting();

    expect(document.body.textContent).toBe('真的要立即卸载，开心离开吗？');
    expect(translator.getStats()).toEqual({ active: true, count: 2 });

    translator.stop();
    expect(document.body.textContent).toBe('真的要残忍卸载，狠心离开吗？');
  });

  it('switches modes from source text rather than translated text', () => {
    document.body.textContent = '立即支付';
    translator = createTranslator([rule('立即支付', '残忍支付')]);
    translator.configure(matcher([rule('立即支付', '残忍支付')]), true);
    translator.flushForTesting();
    expect(document.body.textContent).toBe('残忍支付');

    translator.configure(matcher([rule('立即支付', '确认支付')]), true);
    translator.flushForTesting();
    expect(document.body.textContent).toBe('确认支付');
  });

  it('handles added nodes and website text updates', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    translator = createTranslator([
      rule('残忍卸载', '立即卸载'),
      rule('立即支付', '残忍支付'),
    ]);
    translator.configure(
      matcher([
        rule('残忍卸载', '立即卸载'),
        rule('立即支付', '残忍支付'),
      ]),
      true,
    );
    translator.flushForTesting();

    target.textContent = '残忍卸载';
    await mutations();
    translator.flushForTesting();
    expect(target.textContent).toBe('立即卸载');

    target.firstChild!.textContent = '立即支付';
    await mutations();
    translator.flushForTesting();
    expect(target.textContent).toBe('残忍支付');

    translator.stop();
    expect(target.textContent).toBe('立即支付');
  });

  it('restores detached text before a virtualized node can be reused', async () => {
    const target = document.createElement('span');
    target.textContent = '残忍卸载';
    document.body.append(target);
    translator = createTranslator([rule('残忍卸载', '立即卸载')]);
    translator.configure(matcher([rule('残忍卸载', '立即卸载')]), true);
    translator.flushForTesting();
    expect(target.textContent).toBe('立即卸载');

    target.remove();
    await mutations();
    translator.flushForTesting();
    expect(target.textContent).toBe('残忍卸载');
    expect(translator.getStats().count).toBe(0);
  });

  it('skips code, form controls, and editable regions', () => {
    document.body.innerHTML = [
      '<code>残忍卸载</code>',
      '<textarea>残忍卸载</textarea>',
      '<div contenteditable="true">残忍卸载</div>',
      '<p>残忍卸载</p>',
    ].join('');
    translator = createTranslator([rule('残忍卸载', '立即卸载')]);
    translator.configure(matcher([rule('残忍卸载', '立即卸载')]), true);
    translator.flushForTesting();

    expect(document.querySelector('code')?.textContent).toBe('残忍卸载');
    expect(document.querySelector('textarea')?.textContent).toBe('残忍卸载');
    expect(document.querySelector('[contenteditable]')?.textContent).toBe('残忍卸载');
    expect(document.querySelector('p')?.textContent).toBe('立即卸载');
  });

  it('writes replacement values as text instead of HTML', () => {
    document.body.textContent = '开心领取';
    translator = createTranslator([rule('开心领取', '<img src=x onerror=alert(1)>')]);
    translator.configure(
      matcher([rule('开心领取', '<img src=x onerror=alert(1)>')]),
      true,
    );
    translator.flushForTesting();

    expect(document.body.querySelector('img')).toBeNull();
    expect(document.body.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('does not loop on its own MutationObserver records', async () => {
    document.body.textContent = '残忍卸载';
    translator = createTranslator([rule('残忍卸载', '立即卸载')]);
    translator.configure(matcher([rule('残忍卸载', '立即卸载')]), true);
    translator.flushForTesting();

    await mutations();
    translator.flushForTesting();

    expect(document.body.textContent).toBe('立即卸载');
    expect(translator.getStats().count).toBe(1);
  });
});

function createTranslator(rules: ReplacementRule[]): TextTranslator {
  return new TextTranslator(document, matcher(rules));
}

function matcher(rules: ReplacementRule[]) {
  return createMatcher(rules);
}

function rule(source: string, replacement: string): ReplacementRule {
  return { id: source, source, replacement, priority: 1 };
}

async function mutations(): Promise<void> {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}
