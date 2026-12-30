#!/usr/bin/env node
// P168 批次 11 —— 旧结构路径 301 **效果级**守卫（build-dep）。
//
// 批次 9/10 的教训：只测「代码被调用了」是假绿 —— 预渲染页根本不经过 Astro 中间件。
// 本守卫**把构建产物当 Worker 跑**（mock `env.ASSETS`），断言它到底返回什么。
//
// 它守五件事：
//   1. dist 里的 Worker 入口确实是 wrapper，且旧结构表副本与 src **逐字节一致**。
//   2. **全部 48 条旧路径真的 301**，且 Location = 按注册表**独立复算**出来的目标
//      （不读表里的 to ⇒ 表写错了也会红）。
//   3. 无尾斜杠 / www 变体**一跳**到位（不能两跳）。
//   4. 目标页仍 200（wrapper 没把正常路径打坏）。
//   5. POST 不被 301（请求体会丢 ⇒ 反馈表单静默失败）。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { TOPICS } from '../src/data/topics';
import { categories } from '../src/data/categories';

const root = resolve(import.meta.dirname, '..');

// P23b: skip cleanly when build-dep gate not set.
if (!process.env.RUN_BUILD_TESTS) {
  process.exit(0);
}

const WORKER_DIR = resolve(root, 'dist', '_worker.js');
const WORKER_ENTRY = resolve(WORKER_DIR, 'index.js');
const LEGACY_SRC = resolve(root, 'src', 'lib', 'legacy-redirects.mjs');

/**
 * dist 没建 / 建的是旧产物（没包装）⇒ 现建一次。
 *
 * ⚠️ **表副本过期时本守卫不会自动重建** —— 第 1 条（逐字节一致）会红。
 *   那是**真的**漂移（dist 里的表确实不是 src 那份）⇒ 重跑 `pnpm build` 即绿，
 *   不是假红。CI 里 Build 在 test 之前 ⇒ dist 恒为新 ✓。
 */
function ensureBuilt(): void {
  const wrapped =
    existsSync(WORKER_ENTRY) && readFileSync(WORKER_ENTRY, 'utf8').includes('astro-entry.mjs');
  if (wrapped) return;
  console.log('[p168b11] dist worker 未包装 —— running pnpm build...');
  const r = spawnSync('pnpm', ['build'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  assert.equal(r.status, 0, `pnpm build failed with status ${r.status}`);
}
ensureBuilt();

interface MockEnv {
  ASSETS: { fetch(input: unknown): Promise<Response> };
}

interface Worker {
  fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
}

/** mock 的 env.ASSETS：记录被取过的 URL，返回 200（模拟静态页命中）。 */
function makeEnv(hits: string[]): MockEnv {
  return {
    ASSETS: {
      async fetch(input: unknown) {
        const url = typeof input === 'string' ? input : String((input as { url: string }).url);
        hits.push(url);
        return new Response('ASSET', { status: 200, headers: { 'content-type': 'text/plain' } });
      },
    },
  };
}

const ctx = { waitUntil() {}, passThroughOnException() {} };

/**
 * 载入构建产物里的 Worker 入口。
 *
 * ⚠️ CF adapter 的 locals 里引用了全局 `caches`（Node 里没有）⇒ 先补上。
 * ⚠️ 本仓库的 .ts 套件走 tsx 的 **CommonJS** 通道 ⇒ 不能用顶层 await ⇒ 这里惰性载入。
 */
async function loadWorker(): Promise<Worker> {
  (globalThis as unknown as { caches?: unknown }).caches ??= {};
  const mod = (await import(pathToFileURL(WORKER_ENTRY).href)) as { default: Worker };
  return mod.default;
}

const catSlugById = new Map(categories.map((c) => [c.id, c.slug]));
const topicById = new Map(TOPICS.map((t) => [t.id, t]));

/**
 * 按注册表**独立复算**旧路径的目标（不读表里的 to ⇒ 表错了这里也会红）。
 */
function deriveTarget(from: string): string {
  const m = /^\/(en|zh)\/([a-z-]+)\/([a-z0-9-]+)\/$/.exec(from);
  assert.ok(m, `${from} 不是旧结构路径形状`);
  const lang = m[1];
  const slug = m[3];
  const topic = topicById.get(slug);
  assert.ok(topic, `TOPICS 里没有 topic id=${slug}`);
  const cs = catSlugById.get(topic.letterId);
  assert.ok(cs, `topic ${slug} 的 letterId=${topic.letterId} 没有对应分类`);
  const suffix = topic.tier === 'comparison' ? '-compare' : '-guide';
  return `/${lang}/${cs}/${slug}${suffix}/`;
}

async function loadLegacyRows(): Promise<ReadonlyArray<{ from: string; to: string }>> {
  const mod = (await import('../src/lib/legacy-redirects.mjs')) as {
    LEGACY_REDIRECTS: ReadonlyArray<{ from: string; to: string }>;
  };
  return mod.LEGACY_REDIRECTS;
}

test('P168 批次 11：dist 里的 Worker 入口确实是 wrapper + 旧结构表副本逐字节一致', () => {
  const entry = readFileSync(WORKER_ENTRY, 'utf8');
  assert.match(entry, /astro-entry\.mjs/, 'dist/_worker.js/index.js 不是 wrapper（构建没跑到 wrap-cf-worker 集成？）');
  assert.match(entry, /url-normalization\.mjs/, 'wrapper 没有引用规则模块');
  const astroEntry = resolve(WORKER_DIR, 'astro-entry.mjs');
  assert.ok(existsSync(astroEntry), 'astro-entry.mjs 缺失');
  assert.match(readFileSync(astroEntry, 'utf8'), /createExports\(/, 'astro-entry.mjs 不是 Astro 原产物');
  const distLegacy = resolve(WORKER_DIR, 'legacy-redirects.mjs');
  assert.ok(existsSync(distLegacy), 'dist/_worker.js/legacy-redirects.mjs 缺失（集成没复制表）');
  assert.deepEqual(
    readFileSync(distLegacy),
    readFileSync(LEGACY_SRC),
    'dist 里的旧结构表副本与 src 真相源不一致（会漂移）',
  );
});

test('P168 批次 11：全部旧路径真的 301，且目标是按注册表复算出来的那一个', async () => {
  const worker = await loadWorker();
  const rows = await loadLegacyRows();
  assert.equal(rows.length, 48, `旧结构表应有 48 条（24 slug × 2 语言；实得 ${rows.length}）`);
  for (const { from } of rows) {
    const hits: string[] = [];
    const res = await worker.fetch(
      new Request(`https://forgeflowkit.com${from}`),
      makeEnv(hits),
      ctx,
    );
    assert.equal(res.status, 301, `${from} 没有 301（实得 ${res.status}）`);
    assert.equal(
      res.headers.get('location'),
      `https://forgeflowkit.com${deriveTarget(from)}`,
      `${from} 的 301 目标与注册表复算结果不一致`,
    );
    assert.equal(hits.length, 0, `${from} 的 301 不该走 ASSETS（走了就说明不是 wrapper 拦的）`);
  }
});

test('P168 批次 11：无尾斜杠 / www 变体都一跳到位（不能两跳）', async () => {
  const worker = await loadWorker();
  const rows = await loadLegacyRows();
  for (const { from } of rows) {
    const target = `https://forgeflowkit.com${deriveTarget(from)}`;
    const noSlash = await worker.fetch(
      new Request(`https://forgeflowkit.com${from.slice(0, -1)}`),
      makeEnv([]),
      ctx,
    );
    assert.equal(noSlash.status, 301, `${from}（无尾斜杠）没有 301`);
    assert.equal(noSlash.headers.get('location'), target, `${from}（无尾斜杠）没有直接跳到目标`);

    const www = await worker.fetch(
      new Request(`https://www.forgeflowkit.com${from}`),
      makeEnv([]),
      ctx,
    );
    assert.equal(www.status, 301, `${from}（www）没有 301`);
    assert.equal(www.headers.get('location'), target, `${from}（www）没有一步到位（两跳 = 权重掉）`);
  }
});

test('P168 批次 11：目标页仍然 200（wrapper 没把正常路径打坏）', async () => {
  const worker = await loadWorker();
  const rows = await loadLegacyRows();
  for (const { from } of rows.slice(0, 5)) {
    const hits: string[] = [];
    const res = await worker.fetch(
      new Request(`https://forgeflowkit.com${deriveTarget(from)}`),
      makeEnv(hits),
      ctx,
    );
    assert.equal(res.status, 200, `${deriveTarget(from)} 应该照常走 ASSETS 兜底`);
    assert.equal(hits.length, 1, '目标页应该走一次 ASSETS');
  }
  // 普通工具页也不能被影响
  const tool = await worker.fetch(
    new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator/'),
    makeEnv([]),
    ctx,
  );
  assert.equal(tool.status, 200, '普通工具页被改坏了');
});

test('P168 批次 11：POST 不被 301（请求体会丢 ⇒ 反馈表单静默失败）', async () => {
  const worker = await loadWorker();
  const rows = await loadLegacyRows();
  const from = rows[0].from;
  let status = 0;
  try {
    const res = await worker.fetch(
      new Request(`https://forgeflowkit.com${from}`, { method: 'POST', body: '{}' }),
      makeEnv([]),
      ctx,
    );
    status = res.status;
  } catch {
    status = 0;
  }
  assert.notEqual(status, 301, 'POST 不能被 301');
});
