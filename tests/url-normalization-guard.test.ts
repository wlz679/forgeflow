#!/usr/bin/env node
// P168 批次 9 —— URL 规范化守卫（源码级，不依赖 build）。
//
// 它守四件事：
//   1. 规则本身：www→apex、缺斜杠→补斜杠；且**不碰** /api/* 与带扩展名的路径
//      （反馈接口是 POST；robots.txt / sitemap-index.xml 缺斜杠就不该被改写）。
//   2. **不成环**：规范化后的目标本身不能再被规范化 ⇒ 否则会 301 到自己。
//   3. **覆盖到位**：注册表里每个活着的工具页 / 分类页，其「无尾部斜杠形式」都必须
//      被规范化 ⇒ 漏一条就是 GSC 那 355 条「备用网页」的成因（同一页两个入口）。
//      （主题页走的是同一套路径形状 ⇒ 同样被覆盖；这里断言的是工具页与分类页。）
//   4. **接线**：中间件必须真的调用这两个解析器 ⇒ 否则规则会退化成死代码。
//
// 实测依据见 src/lib/url-normalization.ts 顶部。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { tools } from '../src/data/tools';
import { categories } from '../src/data/categories';
import {
  resolveHostRedirect,
  resolveSlashRedirect,
  CANONICAL_ORIGIN,
} from '../src/lib/url-normalization';

const root = resolve(import.meta.dirname, '..');

test('P168 批次 9：host 规范化只认 www.forgeflowkit.com 一个主机', () => {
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

test('P168 批次 9：斜杠规范化只动站内内容路径', () => {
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
});

test('P168 批次 9：规范化不成环（目标本身不会再被规范化）', () => {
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

test('P168 批次 9：注册表里每个活页面都有「无斜杠形式」被收口', () => {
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

test('P168 批次 9：中间件真的接上了这两个解析器（防死代码）', () => {
  const mw = readFileSync(resolve(root, 'src', 'middleware.ts'), 'utf8');
  assert.match(mw, /resolveHostRedirect/, '中间件未调用 resolveHostRedirect');
  assert.match(mw, /resolveSlashRedirect/, '中间件未调用 resolveSlashRedirect');
  assert.match(mw, /resolveBlogRedirect/, '中间件丢了 P155 的 /blog/* 规则');
  // 三条规则都必须是 301（永久）
  const redirects = mw.match(/context\.redirect\([^)]*,\s*301\)/g) ?? [];
  assert.ok(redirects.length >= 3, `301 分支数异常（${redirects.length}）`);
});