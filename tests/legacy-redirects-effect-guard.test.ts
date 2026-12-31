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
//   4. 目标页在**产物里真的存在**且仍 200（301 指向 404 比 404 更糟）。
//      ⭐ mock 的 env.ASSETS 必须**照 dist 的真实文件**回答（有 ⇒ 200，无 ⇒ 404）
//        —— 旧版对任意 URL 都返 200 ⇒ 这条断言是空断言（独立评审 F2）。
//   5. POST 不被 301（请求体会丢 ⇒ 反馈表单静默失败）。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync, statSync } from 'node:fs';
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

const DIST = resolve(root, 'dist');
const WORKER_DIR = resolve(DIST, '_worker.js');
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

/**
 * mock 的 env.ASSETS：**照 dist 的真实文件**回答（有 ⇒ 200，无 ⇒ 404）。
 *
 * ⚠️ 旧版对**任意 URL** 都返 200 ⇒ 「目标页仍 200」只能证明「wrapper 没拦」，
 *   证明不了「目标存在」⇒ 301 指向 404 时守卫照样绿（独立评审 F2）。
 *   现在 mock 真的会 404 ⇒ 那条断言才有牙（并配一条负对照证明 mock 确实能 404）。
 */
function makeEnv(hits: string[]): MockEnv {
  return {
    ASSETS: {
      async fetch(input: unknown) {
        const url = typeof input === 'string' ? input : String((input as { url: string }).url);
        hits.push(url);
        const rel = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, '');
        const candidates = [
          resolve(DIST, rel, 'index.html'),
          resolve(DIST, `${rel}.html`),
          resolve(DIST, rel),
        ];
        const hit = candidates.find((f) => {
          try {
            return statSync(f).isFile();
          } catch {
            return false;
          }
        });
        if (!hit) return new Response('Not found', { status: 404 });
        return new Response('ASSET', { status: 200, headers: { 'content-type': 'text/html' } });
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

test('P168 批次 11：dist 里的 Worker 入口确实是 wrapper + 旧结构表副本逐字节一致', async () => {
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

  // ⚠️ adapter 改版若不再导出 pageMap ⇒ wrapper 的 re-export 失败
  //   ⇒ **整个 Worker 模块加载失败 ⇒ 全站 500**（构建期不报错）⇒ 这里显式断言。
  await loadWorker();
  const mod = (await import(pathToFileURL(WORKER_ENTRY).href)) as {
    default?: { fetch?: unknown };
    pageMap?: unknown;
  };
  assert.equal(typeof mod.default?.fetch, 'function', 'Worker 入口没有 default.fetch');
  assert.ok(mod.pageMap, 'Worker 入口没有导出 pageMap（adapter 改版 ⇒ 整站 500）');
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

test('P168 批次 11：目标页在产物里**真的存在**且仍 200（301 指向 404 比 404 更糟）', async () => {
  const worker = await loadWorker();
  const rows = await loadLegacyRows();

  // 负对照：mock 必须**能** 404，否则下面那些 200 证明不了任何事。
  const probe = await makeEnv([]).ASSETS.fetch('https://forgeflowkit.com/en/__p168b11-no-such-page__/');
  assert.equal(probe.status, 404, 'mock 的 ASSETS 对不存在的页面必须 404（否则「目标页 200」是空断言）');

  for (const { from } of rows) {
    const target = deriveTarget(from);
    const file = resolve(DIST, target.replace(/^\//, ''), 'index.html');
    assert.ok(existsSync(file), `${target} 在产物里不存在 ⇒ 这条 301 会指向 404`);
    const hits: string[] = [];
    const res = await worker.fetch(new Request(`https://forgeflowkit.com${target}`), makeEnv(hits), ctx);
    assert.equal(res.status, 200, `${target} 应该照常走 ASSETS 兜底`);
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

  // ⚠️ **不许吞异常**：旧版 catch 后 status=0 ⇒ worker 崩了也算通过（独立评审 F5）。
  //   抛出来 = 测试红 = 真的坏了。
  const old = await worker.fetch(
    new Request(`https://forgeflowkit.com${from}`, { method: 'POST', body: '{}' }),
    makeEnv([]),
    ctx,
  );
  assert.notEqual(old.status, 301, 'POST 不能被 301');

  // 更强的一条：POST 一个「GET 会被补斜杠」的路径 ⇒ 若方法闸门失效就会 301。
  const noSlash = await worker.fetch(
    new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator', { method: 'POST', body: '{}' }),
    makeEnv([]),
    ctx,
  );
  // ⚠️ 本断言只覆盖**我们这一层**（Worker 入口的方法闸门）：mock 照 dist 的真实文件回答，
  //   无尾斜杠路径命中就回 200；而真实 CF Assets 会不会对无尾斜杠路径**再 301 一次**，
  //   离线无法确证 ⇒ **平台层不在本守卫范围内**（独立评审 I-3）。
  //   站内唯一的 POST 端点 /api/feedback 不走资产层 ⇒ 不受该风险影响。
  assert.notEqual(noSlash.status, 301, 'POST 不能被**我们这一层**规范化（方法闸门失效 ⇒ 请求体丢失）');

  // 反馈接口：绑定缺失时它返 500（不是 301）⇒ 请求体没被重定向吞掉。
  const api = await worker.fetch(
    new Request('https://forgeflowkit.com/api/feedback', { method: 'POST', body: '{}' }),
    makeEnv([]),
    ctx,
  );
  assert.notEqual(api.status, 301, '/api/feedback 的 POST 不能被 301');
});
