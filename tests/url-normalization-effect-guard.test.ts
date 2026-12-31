#!/usr/bin/env node
// P168 批次 10 —— URL 规范化**效果级**守卫（build-dep）。
//
// 批次 9 的守卫只测「中间件里有没有调这两个函数」—— 那测的是**接线**，
// 而接线对了**效果**照样是 0：预渲染页根本不经过 Astro 中间件（实测 2026-12-29）。
// 本守卫改成测**效果**：把构建产物 `dist/_worker.js/index.js` 当 Worker 跑，
// 用 mock 的 `env.ASSETS` 断言它到底返回什么。
//
// 它守五件事：
//   1. dist 里的入口确实是 wrapper（不是 Astro 原样产物）。
//   2. dist 里的规则副本与 src 真相源**逐字节一致**（防漂移）。
//   3. **www + 无斜杠的预渲染页真的返回 301**（批次 9 的线上实测是 200）。
//   4. **规范 URL 仍然 200**（wrapper 没把正常路径打坏）。
//   5. **/blog/* 仍然一跳到位**（不能变成两跳 301）；POST 不被规范化。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');

// P23b: skip cleanly when build-dep gate not set.
if (!process.env.RUN_BUILD_TESTS) {
  process.exit(0);
}

const DIST = resolve(root, 'dist');
const WORKER_DIR = resolve(DIST, '_worker.js');
const WORKER_ENTRY = resolve(WORKER_DIR, 'index.js');
const RULES_SRC = resolve(root, 'src', 'lib', 'url-normalization.mjs');

/** dist 没建 / 建的是旧产物（没包装）⇒ 现建一次。 */
function ensureBuilt(): void {
  const wrapped =
    existsSync(WORKER_ENTRY) && readFileSync(WORKER_ENTRY, 'utf8').includes('astro-entry.mjs');
  if (wrapped) return;
  console.log('[p168b10] dist worker 未包装 —— running pnpm build...');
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
 * ⚠️ 旧版对**任意 URL** 都返 200 ⇒ 「规范 URL 仍然 200」只能证明「wrapper 没拦」，
 *   证明不了「这个页面真的在产物里」（独立评审 F2）。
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

test('P168 批次 10：dist 里的 Worker 入口确实是 wrapper + 规则副本逐字节一致', () => {
  const entry = readFileSync(WORKER_ENTRY, 'utf8');
  assert.match(entry, /astro-entry\.mjs/, 'dist/_worker.js/index.js 不是 wrapper（构建没跑到 wrap-cf-worker 集成？）');
  assert.match(entry, /url-normalization\.mjs/, 'wrapper 没有引用规则模块');
  const astroEntry = resolve(WORKER_DIR, 'astro-entry.mjs');
  assert.ok(existsSync(astroEntry), 'astro-entry.mjs 缺失');
  assert.match(readFileSync(astroEntry, 'utf8'), /createExports\(/, 'astro-entry.mjs 不是 Astro 原产物');
  assert.deepEqual(
    readFileSync(resolve(WORKER_DIR, 'url-normalization.mjs')),
    readFileSync(RULES_SRC),
    'dist 里的规则副本与 src 真相源不一致（会漂移）',
  );
});

test('P168 批次 10：www 的预渲染页真的 301（批次 9 的线上实测是 200）', async () => {
  const worker = await loadWorker();
  const hits: string[] = [];
  const res = await worker.fetch(
    new Request('https://www.forgeflowkit.com/en/solopreneur-mrr-calculator/'),
    makeEnv(hits),
    ctx,
  );
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://forgeflowkit.com/en/solopreneur-mrr-calculator/');
  assert.equal(hits.length, 0, '301 不该走 ASSETS（走了就说明是 Astro 兜底，不是 wrapper 拦的）');
});

test('P168 批次 10：无斜杠的预渲染页真的 301，且 www+无斜杠只跳一次', async () => {
  const worker = await loadWorker();
  const env = makeEnv([]);
  const res = await worker.fetch(new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator'), env, ctx);
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://forgeflowkit.com/en/solopreneur-mrr-calculator/');

  const both = await worker.fetch(new Request('https://www.forgeflowkit.com/en/solopreneur-mrr-calculator'), env, ctx);
  assert.equal(both.status, 301);
  assert.equal(
    both.headers.get('location'),
    'https://forgeflowkit.com/en/solopreneur-mrr-calculator/',
    'host + 斜杠同时命中时必须一跳到位（两跳 = 重定向链）',
  );

  const withQuery = await worker.fetch(
    new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator?ref=hn'),
    env,
    ctx,
  );
  assert.equal(withQuery.status, 301);
  assert.equal(withQuery.headers.get('location'), 'https://forgeflowkit.com/en/solopreneur-mrr-calculator/?ref=hn');
});

test('P168 批次 10：规范 URL 仍然 200（wrapper 没打坏正常路径）', async () => {
  const worker = await loadWorker();
  const hits: string[] = [];
  const res = await worker.fetch(
    new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator/'),
    makeEnv(hits),
    ctx,
  );
  assert.equal(res.status, 200);
  assert.equal(hits.length, 1, '规范 URL 应该照常走 ASSETS 兜底');

  // 负对照：mock 必须**能** 404（否则上面的 200 证明不了任何事）。
  const probe = await makeEnv([]).ASSETS.fetch('https://forgeflowkit.com/en/__p168b10-no-such-page__/');
  assert.equal(probe.status, 404, 'mock 的 ASSETS 对不存在的页面必须 404');
});

test('P168 批次 10：apex 的 /blog/* 仍然一跳到位（不能变成两跳 301；www 下是两跳，见已知代价）', async () => {
  const worker = await loadWorker();
  const env = makeEnv([]);
  const res = await worker.fetch(
    new Request('https://forgeflowkit.com/zh/blog/best-solopreneur-mrr-calculator/'),
    env,
    ctx,
  );
  assert.equal(res.status, 301);
  const loc = res.headers.get('location');
  assert.ok(loc, '301 缺少 Location');
  assert.equal(
    new URL(loc as string, 'https://forgeflowkit.com/zh/blog/best-solopreneur-mrr-calculator/').pathname,
    '/zh/solopreneur-mrr-calculator/',
    'blog 规则应直接跳到最终 URL（斜杠规则不能插一脚）',
  );
});

test('P168 批次 10：POST 与带扩展名的路径不被规范化', async () => {
  const worker = await loadWorker();
  const env = makeEnv([]);
  // ⚠️ **不许吞异常**：旧版 catch 后 status=0 ⇒ worker 崩了也算通过（独立评审 F5）。
  const post = await worker.fetch(
    new Request('https://forgeflowkit.com/api/feedback', { method: 'POST', body: '{}' }),
    env,
    ctx,
  );
  assert.notEqual(post.status, 301, 'POST 不能被 301（请求体会丢，反馈表单会静默失败）');

  // 更强的一条：POST 一个「GET 会被补斜杠」的路径 ⇒ 若方法闸门失效就会 301。
  const postNoSlash = await worker.fetch(
    new Request('https://forgeflowkit.com/en/solopreneur-mrr-calculator', { method: 'POST', body: '{}' }),
    env,
    ctx,
  );
  // ⚠️ 本断言只覆盖**我们这一层**（Worker 入口的方法闸门）：mock 照 dist 的真实文件回答，
  //   无尾斜杠路径命中就回 200；真实 CF Assets 会不会再 301 一次，离线无法确证
  //   ⇒ **平台层不在本守卫范围内**（独立评审 I-3）。
  assert.notEqual(postNoSlash.status, 301, 'POST 不能被**我们这一层**规范化（方法闸门失效 ⇒ 请求体丢失）');

  const txt = await worker.fetch(new Request('https://forgeflowkit.com/robots.txt'), env, ctx);
  assert.notEqual(txt.status, 301, '带扩展名的路径不该被规范化');
});
