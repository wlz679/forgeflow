#!/usr/bin/env node
// P168 批次 10 —— URL 规范化守卫（源码级，不依赖 build）。
//
// 它守五件事：
//   1. 规则本身：www→apex 只认 `www.forgeflowkit.com` 一个主机；缺斜杠→补斜杠；
//      且**不碰** /api/*（POST 收不到请求体）、带扩展名的路径、/blog/*
//      （后者交给 P155 的中间件规则，避免两跳 301）。
//   2. **不成环**：规范化后的目标本身不能再被规范化 ⇒ 否则会 301 到自己。
//   3. **一跳到位**：www + 无斜杠 同时命中时只跳一次（两跳 = 重定向链，权重会掉）。
//   4. **覆盖到位**：注册表里每个活着的工具页 / 分类页，其「无尾部斜杠形式」都必须
//      被规范化 ⇒ 漏一条就是 GSC 那 355 条「备用网页」的成因（同一页两个入口）。
//   5. **接线在正确的层**：规范化必须落在 **Worker 入口**，不是 Astro 中间件 ——
//      预渲染页不经过中间件（实测 2026-12-29），放在中间件里就是死代码。
//
// 效果级断言（真的把 dist/_worker.js 当 Worker 跑）在
// tests/url-normalization-effect-guard.test.ts（build-dep）。
//
// 实测依据见 src/lib/url-normalization.mjs 顶部。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

import { tools } from '../src/data/tools';
import { categories } from '../src/data/categories';
import {
  resolveHostRedirect,
  resolveSlashRedirect,
  resolveRedirectTarget,
  CANONICAL_ORIGIN,
} from '../src/lib/url-normalization.mjs';

const root = resolve(import.meta.dirname, '..');

/**
 * 剥掉注释（**在 AST 层**，不是正则）。
 *
 * ⚠️ 断言不该被**注释里的字样**满足 —— 旧版用 /GET/、/HEAD/ 直接匹配源码，
 *   而集成文件里恰好有一行中文注释写着「只规范化 GET/HEAD」⇒ 删掉方法判断也照样绿
 *   （独立评审 F4）。同理 middleware 的 301 条数也会被注释凑数。
 *
 * ⚠️ 手写正则剥注释会**删掉真代码**（独立评审 M-1）：
 *   ① `// note /* start` 里的 `/*` 会把后面几行真代码一起吞掉；
 *   ② 字符串里的 `//` 会把整行截断。
 *   ⇒ 两者都能让「301 条数」这类**计数断言假绿**。
 *   ⇒ 改用已装的 typescript 在 AST 层剥（removeComments）。
 */
function stripComments(src: string, kind: ts.ScriptKind = ts.ScriptKind.TS): string {
  const sf = ts.createSourceFile('guard-target', src, ts.ScriptTarget.Latest, true, kind);
  return ts.createPrinter({ removeComments: true }).printFile(sf);
}

test('P168 批次 10：host 规范化只认 www.forgeflowkit.com 一个主机', () => {
  assert.equal(resolveHostRedirect('www.forgeflowkit.com'), CANONICAL_ORIGIN);
  // 已经是规范主机 ⇒ 不动
  assert.equal(resolveHostRedirect('forgeflowkit.com'), null);
  // 本地预览 / 其它主机 ⇒ 不动
  assert.equal(resolveHostRedirect('localhost'), null);
  assert.equal(resolveHostRedirect('www.forgeflowkit.com.evil.com'), null);
  assert.equal(resolveHostRedirect('www.evil-forgeflowkit.com'), null);
  // 大小写不敏感
  assert.equal(resolveHostRedirect('WWW.ForgeFlowKit.com'), CANONICAL_ORIGIN);
});

test('P168 批次 10：斜杠规范化只动站内内容路径', () => {
  assert.equal(resolveSlashRedirect('/en/solopreneur-mrr-calculator'), '/en/solopreneur-mrr-calculator/');
  assert.equal(resolveSlashRedirect('/zh/solopreneur-mrr-calculator'), '/zh/solopreneur-mrr-calculator/');
  assert.equal(resolveSlashRedirect('/en'), '/en/');
  // 已经有斜杠 ⇒ 不动（防自指成环）
  assert.equal(resolveSlashRedirect('/en/solopreneur-mrr-calculator/'), null);
  assert.equal(resolveSlashRedirect('/en/'), null);
  // API 是 POST 接口，重定向会把请求体弄丢
  assert.equal(resolveSlashRedirect('/api/feedback'), null);
  // 带扩展名的不是页面
  assert.equal(resolveSlashRedirect('/robots.txt'), null);
  assert.equal(resolveSlashRedirect('/sitemap-index.xml'), null);
  // 非内容路径（根 / 由 CF 单独处理）
  assert.equal(resolveSlashRedirect('/'), null);
  // /blog/* 归 P155 的中间件规则（P155 目标是一跳到位，不要两跳）
  assert.equal(resolveSlashRedirect('/en/blog'), null);
  assert.equal(resolveSlashRedirect('/en/blog/best-solopreneur-mrr-calculator'), null);
});

test('P168 批次 10：规范化不成环（目标本身不会再被规范化）', () => {
  const samples = [
    '/en/solopreneur-mrr-calculator',
    '/zh/solopreneur-burn-rate-calculator',
    '/en/saas-metrics',
    '/en',
  ];
  for (const p of samples) {
    const target = resolveSlashRedirect(p);
    assert.ok(target, `${p} 应当被规范化`);
    assert.equal(resolveSlashRedirect(target as string), null, `${target} 不应再被规范化（会成环）`);
  }
});

test('P168 批次 10：host 与斜杠合并成**一跳**（不许重定向链）', () => {
  // www + 无斜杠 同时命中 ⇒ 一次跳到最终 URL
  assert.equal(
    resolveRedirectTarget(new URL('https://www.forgeflowkit.com/en/foo')),
    'https://forgeflowkit.com/en/foo/',
  );
  // query 原样带走
  assert.equal(
    resolveRedirectTarget(new URL('https://www.forgeflowkit.com/en/foo?ref=hn')),
    'https://forgeflowkit.com/en/foo/?ref=hn',
  );
  // 只有 host 命中
  assert.equal(
    resolveRedirectTarget(new URL('https://www.forgeflowkit.com/en/foo/')),
    'https://forgeflowkit.com/en/foo/',
  );
  // 只有斜杠命中
  assert.equal(
    resolveRedirectTarget(new URL('https://forgeflowkit.com/en/foo')),
    'https://forgeflowkit.com/en/foo/',
  );
  // 已经规范 ⇒ 不重定向
  assert.equal(resolveRedirectTarget(new URL('https://forgeflowkit.com/en/foo/')), null);
  // /blog/* 不由这一层处理（中间件规则接手）
  assert.equal(resolveRedirectTarget(new URL('https://forgeflowkit.com/en/blog/best-x')), null);
});

test('P168 批次 10：注册表里每个活页面都有「无斜杠形式」被收口', () => {
  const livePaths: string[] = [];
  for (const lang of ['en', 'zh']) {
    for (const t of tools) livePaths.push(`/${lang}/${t.slug}/`);
    for (const c of categories) livePaths.push(`/${lang}/${c.slug}/`);
  }
  assert.ok(livePaths.length >= 200, `活页面样本过少（${livePaths.length}）`);
  for (const p of livePaths) {
    const noSlash = p.slice(0, -1);
    assert.equal(
      resolveSlashRedirect(noSlash),
      p,
      `${noSlash} 没有被规范化 ⇒ 该页存在第二个入口（备用网页）`,
    );
    assert.equal(resolveSlashRedirect(p), null, `${p} 不应被再次规范化`);
  }
});

test('P168 批次 10：规范化接在 **Worker 入口**，不在 Astro 中间件', () => {
  // ① astro.config.mjs 必须注册包装集成
  const config = readFileSync(resolve(root, 'astro.config.mjs'), 'utf8');
  assert.match(config, /wrapCfWorkerIntegration/, 'astro.config.mjs 未注册 wrap-cf-worker 集成');
  assert.match(config, /src\/integrations\/wrap-cf-worker\.mjs/, 'wrap-cf-worker 集成没被 import');

  // ② 集成本体：改名 + 复制规则 + 写 wrapper；锚点找不到必须抛错
  const integration = readFileSync(resolve(root, 'src', 'integrations', 'wrap-cf-worker.mjs'), 'utf8');
  assert.match(integration, /astro-entry\.mjs/, '集成没有把 Astro 入口改名');
  assert.match(integration, /url-normalization\.mjs/, '集成没有把规则复制进 dist');
  assert.match(integration, /createExports\(/, '集成没有校验锚点');
  assert.match(integration, /throw new Error\(/, '锚点找不到必须抛错（不许静默跳过）');
  // 只规范化 GET/HEAD：POST 被 301 后请求体会丢
  // ⚠️ 先剥注释：集成文件里有一行中文注释写着「只规范化 GET/HEAD」——
  //   不剥掉的话，删掉真正的方法判断这条断言照样绿（独立评审 F4）。
  const integrationCode = stripComments(integration, ts.ScriptKind.JS);
  assert.match(integrationCode, /method\s*===\s*'GET'/, 'wrapper 没有限定 GET');
  assert.match(integrationCode, /method\s*===\s*'HEAD'/, 'wrapper 没有限定 HEAD');

  // ③ 中间件里**不得**再有 host / slash 规则（预渲染页上它们是死代码）
  const mw = readFileSync(resolve(root, 'src', 'middleware.ts'), 'utf8');
  assert.doesNotMatch(mw, /resolveHostRedirect/, '中间件还留着 host 规则（与 Worker 入口重复）');
  assert.doesNotMatch(mw, /resolveSlashRedirect/, '中间件还留着斜杠规则（与 Worker 入口重复）');
  assert.match(mw, /resolveBlogRedirect/, '中间件丢了 P155 的 /blog/* 规则');
  const redirects = stripComments(mw).match(/context\.redirect\([^)]*,\s*301\)/g) ?? [];
  assert.equal(redirects.length, 1, `中间件应只剩 1 条 301 规则（实得 ${redirects.length}）`);

  // ④ TS 版已被删除（Worker 运行时只吃 ESM，留着两份实现迟早漂）
  assert.equal(existsSync(resolve(root, 'src', 'lib', 'url-normalization.ts')), false, 'TS 版 url-normalization.ts 未删除');
  assert.ok(existsSync(resolve(root, 'src', 'lib', 'url-normalization.mjs')), 'ESM 版 url-normalization.mjs 缺失');
});
