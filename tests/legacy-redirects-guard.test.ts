#!/usr/bin/env node
// P168 批次 11 —— 旧结构路径 301 守卫（源码级，不依赖 build）。
//
// 它守六件事：
//   1. 表的 from 集合 **恰好等于**「GSC 实测到的 slug 集合 × {en, zh}」（不多不少）——
//      少一条 = 漏收一条旧结构路径；多一条 = 凭空重定向。
//   2. 每条 to **逐条按注册表复算**（TOPICS + categories）—— 抄错一个字母就红。
//   3. 每条 to 指向**真实存在**的页面 —— 活页集合由**路由源码**推导
//      （[topic]-guide.astro 等三个路由各自的 getStaticPaths），
//      **不**由下面那条后缀启发式推导 ⇒ 两处不同源 ⇒ 这条断言才有牙。
//      ⚠️ 301 指向 404 比 404 更糟（把权重交给另一个 404）⇒ 必须存在。
//   4. from 不是任何活页面（不把活页重定向走）。
//   5. to 不会被二次重定向（不成链）；旧路径**一跳**到位（不带尾斜杠 / www 都一样）。
//   6. 表落在正确的层（复制进 dist + 接线在 resolveRedirectTarget；中间件里不许有）。
//
// 效果级断言（真的把 dist/_worker.js 当 Worker 跑）在
// tests/legacy-redirects-effect-guard.test.ts（build-dep）。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { tools as toolList } from '../src/data/tools';
import { categories } from '../src/data/categories';
import { TOPICS } from '../src/data/topics';

const root = resolve(import.meta.dirname, '..');
const FIXTURE = resolve(root, 'tests', 'fixtures', 'p168-gsc', 'index-url-lists-2026-12-25.json');

const stripGlyphs = (s: string): string => s.replace(/[\uE000-\uF8FF]/g, '');

/** 归一化：取 pathname + 补尾部斜杠（无斜杠形式与带斜杠版是同一个页面）。 */
function normalize(raw: string): string | null {
  let p: string;
  try {
    p = new URL(stripGlyphs(raw)).pathname;
  } catch {
    return null;
  }
  return p !== '/' && !p.endsWith('/') ? p + '/' : p;
}

/** 旧结构路径形状：/{lang}/{分类}/{旧slug}/（三段式，末段无 -guide/-benchmark/-compare 后缀）。 */
const OLD_STRUCT_RE = /^\/(en|zh)\/[a-z-]+\/[a-z0-9-]+\/$/;
const isBlog = (p: string): boolean => p.includes('/blog/');

const catSlugById = new Map(categories.map((c) => [c.id, c.slug]));
const topicById = new Map(TOPICS.map((t) => [t.id, t]));

/**
 * 主题页**期望**的后缀（只用于复算表的 to）。
 *
 * ⚠️ 这条启发式**只许用来算期望值**，不得再拿它拼「活页集合」——
 *   两者同源时，「to 指向真实存在的页面」是恒真式（独立评审 F1）：
 *   把 topicPageSuffix 改成恒返 '-guide'，期望值与活页集合会**一起**变
 *   ⇒ 守卫全绿 ⇒ 线上却是 301 指向不存在的 -guide 页（301 → 404 比 404 更糟）。
 *   ⇒ 活页集合改由**路由源码**推导（见 topicRoutesFromSource）。
 */
function topicPageSuffix(topic: { tier: number | string }): string {
  return topic.tier === 'comparison' ? '-compare' : '-guide';
}

/**
 * 主题页路由：**读路由源码**推导（不靠上面那条启发式）。
 *
 * · 后缀来自**文件名**（[topic]-guide.astro ⇒ -guide）
 * · 哪些 topic 由该路由产出，来自路由自己 getStaticPaths 里的 tier 条件
 *
 * ⇒ 与 topicPageSuffix() 解耦：某个 topic 的 tier 变了（1 → 2），
 *   期望值仍按启发式算，活页集合按路由算 ⇒ 两者不再同步 ⇒ 断言会红。
 */

/**
 * 路由的 tier 条件必须是**整条** filter 参数 = 单条 tier 等值。
 *
 * ⚠️ 独立评审 I-1：只取「等值那部分」会把
 *   `t.tier === 1 && t.letterId === 'O'` 读成「tier === 1」
 *   ⇒ 活页集合被**高估**（多出一批路由其实不产出的页）⇒ 断言假绿。
 * ⇒ 任何对不上的写法都**抛错**（守卫红），不许「尽量解析」。
 */
const TIER_FILTER_RE = /TOPICS\.filter\(\s*\(\s*\w+\s*\)\s*=>\s*\w+\.tier\s*===\s*(1|'[^']*')\s*\)/g;

/**
 * 路由的分类映射必须是 `categories.find((c) => c.id === topic.letterId)`。
 *
 * ⚠️ 独立评审 I-2：活页集合里的**分类段**若只取自注册表，路由自己的 letter 映射
 *   改坏了也照样绿 ⇒ 源级守卫对**分类维度**仍然是同源的。
 * ⇒ 这里把「路由确实按 topic.letterId 找分类」也钉住。
 */
const CAT_FIND_RE = /categories\.find\(\s*\(\s*\w+\s*\)\s*=>\s*\w+\.id\s*===\s*topic\.letterId\s*\)/g;

function topicRoutesFromSource(): Array<{ suffix: string; tier: number | string }> {
  const dir = resolve(root, 'src', 'pages', '[lang]', '[letter]');
  return ['[topic]-guide.astro', '[topic]-benchmark.astro', '[topic]-compare.astro'].map((file) => {
    const src = readFileSync(resolve(dir, file), 'utf8');

    // ① tier 条件：整条 filter 必须是单条 tier 等值（合取/析取 ⇒ 抛错）
    const rawFilters = [...src.matchAll(/TOPICS\.filter\(/g)].length;
    const tierFilters = [...src.matchAll(TIER_FILTER_RE)];
    assert.equal(tierFilters.length, 1, `${file} 里的 TOPICS.filter 应恰好 1 条且是「单条 tier 等值」（实得 ${tierFilters.length}）⇒ 守卫要跟着改`);
    assert.equal(rawFilters, tierFilters.length, `${file} 里有 TOPICS.filter 没被严格模式覆盖（合取/析取/其它条件）⇒ 活页集合会被高估 ⇒ 守卫要跟着改`);

    // ② 分类映射：必须是 c.id === topic.letterId（否则 letter 映射变了守卫照样绿）
    const rawFinds = [...src.matchAll(/categories\.find\(/g)].length;
    const catFinds = [...src.matchAll(CAT_FIND_RE)];
    assert.ok(catFinds.length > 0, `${file} 里没有 categories.find ⇒ 分类映射解析不出来 ⇒ 守卫要跟着改`);
    assert.equal(catFinds.length, rawFinds, `${file} 里的 categories.find 不全是「c.id === topic.letterId」⇒ letter 映射可能已改 ⇒ 守卫要跟着改`);

    const raw = tierFilters[0]![1]!;
    const tier: number | string = raw.startsWith("'") ? raw.slice(1, -1) : Number(raw);
    return { suffix: file.slice('[topic]'.length, -'.astro'.length), tier };
  });
}

/** 注册表推导出来的活页面集合（工具页 / 分类页 / 主题页）。 */
function registryLivePaths(): Set<string> {
  const out = new Set<string>();
  const routes = topicRoutesFromSource();
  for (const lang of ['en', 'zh']) {
    for (const t of toolList) out.add(`/${lang}/${t.slug}/`);
    for (const c of categories) out.add(`/${lang}/${c.slug}/`);
    for (const topic of TOPICS) {
      const cs = catSlugById.get(topic.letterId);
      if (!cs) continue;
      for (const route of routes) {
        if (route.tier !== topic.tier) continue;
        out.add(`/${lang}/${cs}/${topic.id}${route.suffix}/`);
      }
    }
  }
  return out;
}

/** GSC 清单里的「旧结构路径」集合（三段式 + 非 blog + 不是活页面）。 */
function fixtureLegacyPaths(): Set<string> {
  const fx = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const live = registryLivePaths();
  const out = new Set<string>();
  for (const bucket of ['alternate', 'crawledNotIndexed', 'notFound'] as const) {
    for (const raw of fx.lists[bucket]) {
      const p = normalize(raw);
      if (!p) continue;
      if (isBlog(p)) continue;
      if (!OLD_STRUCT_RE.test(p)) continue;
      if (live.has(p)) continue;
      out.add(p);
    }
  }
  return out;
}

/**
 * 表的**期望**集合 = GSC 实测到的 slug 集合 × {en, zh}。
 *
 * ⚠️ 为什么不是「恰好等于 GSC 那 25 条」（实测更正 2026-12-30）：
 *   旧结构在**两种语言下都存在** —— 清单里 knowledge-base-coverage 就同时报了
 *   en 与 zh 两条 404 ⇒ 旧站是双语并行的 ⇒ Google 只是**恰好**报出了其中一部分。
 *   只收 25 条 ⇒ 留下 23 条同 slug 的另一语言仍是硬 404（实测线上全 404，
 *   而对应目标页全 200）⇒ **范围声明不等于事实**。
 *   ⇒ 期望集合 = 每个实测 slug 的 en/zh 两种形式（48 条）。
 */
function expectedLegacyPaths(): Set<string> {
  const measured = fixtureLegacyPaths();
  const slugs = new Set<string>();
  for (const p of measured) {
    const m = /^\/(en|zh)\/[a-z-]+\/([a-z0-9-]+)\/$/.exec(p);
    assert.ok(m, `${p} 不是旧结构路径形状`);
    slugs.add(m[2]!);
  }
  const out = new Set<string>();
  for (const slug of slugs) {
    const topic = topicById.get(slug);
    assert.ok(topic, `TOPICS 里没有 topic id=${slug}`);
    const cs = catSlugById.get(topic.letterId);
    assert.ok(cs, `topic ${slug} 的 letterId=${topic.letterId} 在 categories 里没有对应分类`);
    for (const lang of ['en', 'zh']) {
      out.add(`/${lang}/${cs}/${slug}/`);
    }
  }
  return out;
}

/** 载入旧结构表（模块还不存在时抛错 ⇒ 守卫红）。 */
async function loadLegacyModule(): Promise<{
  LEGACY_REDIRECTS: ReadonlyArray<{ from: string; to: string }>;
  resolveLegacyRedirect: (pathname: string) => string | null;
}> {
  const mod = (await import('../src/lib/legacy-redirects.mjs')) as {
    LEGACY_REDIRECTS: ReadonlyArray<{ from: string; to: string }>;
    resolveLegacyRedirect: (pathname: string) => string | null;
  };
  return mod;
}

test('P168 批次 11：表的 from 集合 = GSC 实测 slug 集合 × {en, zh}', async () => {
  const { LEGACY_REDIRECTS } = await loadLegacyModule();
  const measured = fixtureLegacyPaths();
  const expected = expectedLegacyPaths();
  const actual = new Set(LEGACY_REDIRECTS.map((r) => r.from));
  assert.equal(measured.size, 25, `清单里的旧结构路径数不是 25（实得 ${measured.size}）⇒ 清单变了，需要重新推导并更新本表`);
  assert.equal(expected.size, 48, `期望集合应为 48 条（实得 ${expected.size}）⇒ 实测 slug 数变了`);
  assert.deepEqual(
    [...actual].sort(),
    [...expected].sort(),
    '表与期望集合对不上（多了 / 少了 / 拼错）',
  );
});

test('P168 批次 11：每条 to 都能按注册表复算出来（旧 slug 空间 = topic id 空间）', async () => {
  const { LEGACY_REDIRECTS } = await loadLegacyModule();
  for (const { from, to } of LEGACY_REDIRECTS) {
    const m = /^\/(en|zh)\/([a-z-]+)\/([a-z0-9-]+)\/$/.exec(from);
    assert.ok(m, `${from} 不是旧结构路径形状`);
    const lang = m[1];
    const cat = m[2];
    const slug = m[3];
    const topic = topicById.get(slug);
    assert.ok(topic, `TOPICS 里没有 topic id=${slug} ⇒ 旧 slug 与 topic id 不是同一空间`);
    const cs = catSlugById.get(topic.letterId);
    assert.ok(cs, `topic ${slug} 的 letterId=${topic.letterId} 在 categories 里没有对应分类`);
    assert.equal(cat, cs, `${from} 的分类段与 topic.letterId=${topic.letterId} 的分类 ${cs} 不一致`);
    assert.equal(
      to,
      `/${lang}/${cs}/${slug}${topicPageSuffix(topic)}/`,
      `${from} 的目标与注册表推导不一致`,
    );
  }
});

test('P168 批次 11：to 指向注册表里真实存在的页面，且不与 from 集合交叉', async () => {
  const { LEGACY_REDIRECTS } = await loadLegacyModule();
  const live = registryLivePaths();
  const froms = new Set(LEGACY_REDIRECTS.map((r) => r.from));
  for (const { from, to } of LEGACY_REDIRECTS) {
    assert.ok(live.has(to), `${to} 不是活页面 ⇒ 301 指向 404 比 404 更糟`);
    assert.ok(!froms.has(to), `${to} 本身也是一条旧结构路径 ⇒ 会成链`);
    assert.ok(!live.has(from), `${from} 是活页面 ⇒ 不该把它重定向走`);
  }
});

test('P168 批次 11：旧结构路径一跳到位，目标不会被二次重定向', async () => {
  const { LEGACY_REDIRECTS } = await loadLegacyModule();
  const { resolveRedirectTarget } = (await import('../src/lib/url-normalization.mjs')) as {
    resolveRedirectTarget: (url: URL) => string | null;
  };
  for (const { from, to } of LEGACY_REDIRECTS) {
    assert.equal(
      resolveRedirectTarget(new URL(`https://forgeflowkit.com${from}`)),
      `https://forgeflowkit.com${to}`,
      `${from} 的 301 目标不对`,
    );
    assert.equal(
      resolveRedirectTarget(new URL(`https://forgeflowkit.com${to}`)),
      null,
      `${to} 会被再次重定向（成链）`,
    );
    assert.equal(
      resolveRedirectTarget(new URL(`https://www.forgeflowkit.com${from}`)),
      `https://forgeflowkit.com${to}`,
      'www + 旧结构必须一跳到位（两跳 = 重定向链，权重会掉）',
    );
    assert.equal(
      resolveRedirectTarget(new URL(`https://forgeflowkit.com${from.slice(0, -1)}`)),
      `https://forgeflowkit.com${to}`,
      '旧路径的无尾斜杠形式也必须直接跳到目标（不能先补斜杠再跳 = 两跳）',
    );
  }
});

test('P168 批次 11：表被复制进 dist，且接线在 resolveRedirectTarget（不在中间件）', async () => {
  const integration = readFileSync(resolve(root, 'src', 'integrations', 'wrap-cf-worker.mjs'), 'utf8');
  assert.match(integration, /legacy-redirects\.mjs/, '集成没有把旧结构表复制进 dist');
  assert.match(integration, /copyFileSync/, '集成没有用逐字节复制（会漂移）');

  const norm = readFileSync(resolve(root, 'src', 'lib', 'url-normalization.mjs'), 'utf8');
  assert.match(norm, /resolveLegacyRedirect/, '重定向决策出口没有消费旧结构表');

  const mw = readFileSync(resolve(root, 'src', 'middleware.ts'), 'utf8');
  assert.doesNotMatch(mw, /legacy/i, '中间件里不该有旧结构规则（预渲染页上它是死代码）');
});
