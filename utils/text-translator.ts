import type { Matcher } from './matcher';

const MAX_TEXT_LENGTH = 1_000;
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const MAX_NODES_PER_BATCH = 400;
const MAX_BATCH_DURATION_MS = 7;
const REWRITE_WINDOW_MS = 2_000;
const MAX_EXTERNAL_REWRITES = 5;
const BLOCK_DURATION_MS = 10_000;

const SKIPPED_ELEMENTS = new Set([
  'code',
  'input',
  'kbd',
  'math',
  'noscript',
  'option',
  'pre',
  'samp',
  'script',
  'select',
  'style',
  'svg',
  'template',
  'textarea',
  'title',
]);

interface TrackedText {
  source: string;
  rendered: string;
  count: number;
  externalRewrites: number[];
}

interface QueueItem {
  node: Node;
  removal: boolean;
}

export class TextTranslator {
  private matcher: Matcher;
  private active = false;
  private generation = 0;
  private timerId: number | undefined;
  private queue: QueueItem[] = [];
  private queueCursor = 0;
  private readonly queuedScans = new Set<Node>();
  private readonly queuedRemovals = new Set<Node>();
  private readonly records = new WeakMap<Text, TrackedText>();
  private readonly tracked = new Set<Text>();
  private readonly blockedUntil = new WeakMap<Text, number>();
  private readonly observer: MutationObserver;
  private readonly view: Window;

  constructor(
    private readonly document: Document,
    matcher: Matcher,
    private readonly onStatsChanged: () => void = () => undefined,
  ) {
    this.matcher = matcher;
    const view = document.defaultView;
    if (!view) throw new Error('TextTranslator requires a document with a window');

    this.view = view;
    this.observer = new view.MutationObserver((mutations) => this.handleMutations(mutations));
  }

  configure(matcher: Matcher, active: boolean): void {
    this.pauseAndRestore();
    this.matcher = matcher;
    this.active = active;

    if (active) {
      this.observe(this.document);
      this.enqueue(this.document.documentElement, false);
    }

    this.onStatsChanged();
  }

  stop(): void {
    this.pauseAndRestore();
    this.active = false;
    this.onStatsChanged();
  }

  getStats(): { active: boolean; count: number } {
    let count = 0;

    for (const node of this.tracked) {
      const record = this.records.get(node);
      if (!record) {
        this.tracked.delete(node);
        continue;
      }

      if (!node.isConnected) {
        this.restoreNode(node);
        continue;
      }

      if (node.data === record.rendered) count += record.count;
    }

    return { active: this.active, count };
  }

  flushForTesting(): void {
    this.cancelScheduledWork();
    const generation = this.generation;

    while (this.queueCursor < this.queue.length && generation === this.generation) {
      this.processNext();
    }

    this.compactQueue();
    this.onStatsChanged();
  }

  private pauseAndRestore(): void {
    this.observer.disconnect();
    this.generation += 1;
    this.cancelScheduledWork();
    this.queue = [];
    this.queueCursor = 0;
    this.queuedScans.clear();
    this.queuedRemovals.clear();

    for (const node of [...this.tracked]) this.restoreNode(node);
  }

  private handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') {
        this.enqueue(mutation.target, false);
        continue;
      }

      for (const node of mutation.addedNodes) this.enqueue(node, false);
      for (const node of mutation.removedNodes) this.enqueue(node, true);
    }
  }

  private observe(root: Node): void {
    this.observer.observe(root, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }

  private enqueue(node: Node | null, removal: boolean): void {
    if (!node) return;

    const queued = removal ? this.queuedRemovals : this.queuedScans;
    if (queued.has(node)) return;

    queued.add(node);
    this.queue.push({ node, removal });
    this.schedule();
  }

  private schedule(): void {
    if (this.timerId !== undefined || !this.active) return;

    const generation = this.generation;
    this.timerId = this.view.setTimeout(() => {
      this.timerId = undefined;
      this.drain(generation);
    }, 0);
  }

  private drain(generation: number): void {
    if (!this.active || generation !== this.generation) return;

    const startedAt = this.now();
    let processed = 0;

    while (
      this.queueCursor < this.queue.length &&
      processed < MAX_NODES_PER_BATCH &&
      this.now() - startedAt < MAX_BATCH_DURATION_MS
    ) {
      this.processNext();
      processed += 1;
    }

    this.compactQueue();
    this.onStatsChanged();

    if (this.queueCursor < this.queue.length) this.schedule();
  }

  private processNext(): void {
    const item = this.queue[this.queueCursor];
    this.queueCursor += 1;
    if (!item) return;

    const queued = item.removal ? this.queuedRemovals : this.queuedScans;
    queued.delete(item.node);

    if (item.removal) {
      if (!item.node.isConnected) this.processRemovedNode(item.node);
      return;
    }

    if (!this.active || !item.node.isConnected) return;

    if (item.node.nodeType === TEXT_NODE) {
      this.processText(item.node as Text);
      return;
    }

    if (item.node.nodeType === ELEMENT_NODE) {
      const element = item.node as Element;
      if (shouldSkipElement(element)) {
        this.restoreTrackedSubtree(element);
        return;
      }

      if (element.shadowRoot) {
        this.observe(element.shadowRoot);
        this.enqueue(element.shadowRoot, false);
      }
    }

    for (let child = item.node.lastChild; child; child = child.previousSibling) {
      this.enqueue(child, false);
    }
  }

  private processRemovedNode(node: Node): void {
    if (node.nodeType === TEXT_NODE) {
      this.restoreNode(node as Text);
      return;
    }

    for (let child = node.lastChild; child; child = child.previousSibling) {
      this.enqueue(child, true);
    }
  }

  private processText(node: Text): void {
    const existing = this.records.get(node);
    if (existing && node.data === existing.rendered) return;

    if (shouldSkipText(node) || node.data.length > MAX_TEXT_LENGTH || !node.data.trim()) {
      if (existing) this.restoreNode(node);
      return;
    }

    const now = this.now();
    const blockedUntil = this.blockedUntil.get(node) ?? 0;
    if (blockedUntil > now) return;

    const source = node.data;
    const externalRewrites = existing
      ? [...existing.externalRewrites.filter((timestamp) => now - timestamp < REWRITE_WINDOW_MS), now]
      : [];

    if (externalRewrites.length > MAX_EXTERNAL_REWRITES) {
      this.records.delete(node);
      this.tracked.delete(node);
      this.blockedUntil.set(node, now + BLOCK_DURATION_MS);
      return;
    }

    const result = this.matcher.replace(source);
    if (result.count === 0 || result.text === source) {
      this.records.delete(node);
      this.tracked.delete(node);
      return;
    }

    node.data = result.text;
    this.records.set(node, {
      source,
      rendered: result.text,
      count: result.count,
      externalRewrites,
    });
    this.tracked.add(node);
  }

  private restoreTrackedSubtree(root: Node): void {
    for (const node of [...this.tracked]) {
      if (root === node || root.contains(node)) this.restoreNode(node);
    }
  }

  private restoreNode(node: Text): void {
    const record = this.records.get(node);
    if (record && node.data === record.rendered) node.data = record.source;

    this.records.delete(node);
    this.tracked.delete(node);
  }

  private compactQueue(): void {
    if (this.queueCursor === 0) return;

    if (this.queueCursor >= this.queue.length) {
      this.queue = [];
      this.queueCursor = 0;
      return;
    }

    if (this.queueCursor >= 1_000) {
      this.queue = this.queue.slice(this.queueCursor);
      this.queueCursor = 0;
    }
  }

  private cancelScheduledWork(): void {
    if (this.timerId === undefined) return;
    this.view.clearTimeout(this.timerId);
    this.timerId = undefined;
  }

  private now(): number {
    return this.view.performance?.now() ?? Date.now();
  }
}

function shouldSkipText(node: Text): boolean {
  let element = node.parentElement;

  while (element) {
    if (shouldSkipElement(element)) return true;
    element = element.parentElement;
  }

  return false;
}

function shouldSkipElement(element: Element): boolean {
  if (SKIPPED_ELEMENTS.has(element.localName)) return true;

  const contentEditable = element.getAttribute('contenteditable');
  return contentEditable !== null && contentEditable.toLowerCase() !== 'false';
}
