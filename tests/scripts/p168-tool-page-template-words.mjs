#!/usr/bin/env node
// P168 批次 8 —— 工具页「组内模板词」测量（**入库存档**）。
//
// 为什么要有这个工具
// ------------------
// AdSense 给分类页的低价值裁定里最刺眼的一条是「组内模板词占比 12.6%」
// （P155 §10.1【C】取证：19 个分类页共用同一副描述骨架）。
// ⚠️⚠️ **那条 12.6% 是分类页的数，不是工具页的通用红线** —— 本工具实测校准：
//   **同一套方法**测分类页 = en 6.82% / zh 10.29%（P155 记的 12.6% / 11.2% 是
//   另一套口径 + 那之后的 P166/P167 决策层已把分类页稀释过）⇒ 工具页与分类页
//   **不可用同一个数字互比**，工具页的线必须自己量、自己钉。
// ⇒ 本工具的作用：把工具页的口径**固定成可复算的**，并配一个「变差即红」的棘轮守卫
//   （tests/scripts/p168-template-words-check.mjs + tests/fixtures/p168-template-words/baseline.json）。
//
// ⭐⭐ **本工具的测量方法本身修过四个真 bug**（每个都让数字虚高）：
//   ① 闭合标签 `</p>` 没被剥掉 ⇒ 分词器把 `p`/`div`/`section`/`span` 当成正文词（最狠的一条）
//   ② HTML 注释没被剥掉 ⇒ 源码注释（`<ol>`、步骤说明…）被当成可见正文
//   ③ 标签剥离没处理属性值里的 `>` ⇒ `data-calc-output-raw` 的残留被当成正文
//   ④ 口径 B 曾用「各区域文本拼起来」当正文 ⇒ 造出**页面上并不存在的相邻关系**
//      （表单的「生成」按钮 ↔ HowToUse 的标题，而真页面上两者之间隔着整段正文）
//   ⇒ 修正后 zh 口径 B = **13.96%**、en = **8.63%**（本批终值，见 CHANGELOG）。
//   ⚠️ **与 2026-12-22 记录的 en 12.27% / zh 16.84% 不可直接对账**（那个数用的是有 bug 的口径）
//   ⇒ 本批已在 CHANGELOG 里显式说明，本文件即新的对账基准。
//
// 口径
// ----
//   B（对外）= 渲染页 `<main>` **整页原文**（按文档顺序）—— 与 AdSense 看到的页面文本同量级
//   A（诊断）= 正文源 `src/content/tools/*.md` —— 去掉共享外壳后还剩多少重复
//   指标     = 出现在 **≥2 个页面**里的 5-gram 占全部 5-gram 的份额
//              （5-gram：中文按字、英文按词，与 tests/category-content-uniqueness-guard.test.ts 同款）
//
// 区域归因：把渲染页切成 prose / form / howto / faq / toolbar / byline / chrome 七块，
//   逐块算「组内共用占比」⇒ **去重该改哪一块**由数据说了算，不是拍脑袋。
//   ⚠️ 归因只用于**定位**；口径 B 的正文永远是整页原文（见 measure()）。
//
// 跑法（必须从**仓库根**跑；口径 B 需要先 build）：
//   node tests/scripts/p168-tool-page-template-words.mjs
//   node tests/scripts/p168-tool-page-template-words.mjs --json
//
// ⚠️ 本脚本只**测量**，不判定 ⇒ 判定在 tests/scripts/p168-template-words-check.mjs
//    （拿它跟 tests/fixtures/p168-template-words/baseline.json 的棘轮基线比）。

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

const stripHtml = (s) =>
  s
    // ⚠️ 顺序有讲究：**先剥注释**。工具页的源码注释（`<ol>` `<li>` 之类）里带尖括号，
    //   若先剥标签，注释里的标签被吃掉、注释文字却留下来 ⇒ 变成"可见正文"。
    //   注释对读者/爬虫都不可见 ⇒ 必须整段删掉。
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    // ⚠️ 标签必须连**带引号的属性值**一起删：工具页里 `data-calc-output-raw="…"`
    //   存着结果卡模板（里面含 `>`）⇒ 朴素的 `<[^>]+>` 会在属性值中间截断
    //   ⇒ 属性值剩下的部分被当成**可见正文** ⇒ 重复量被虚高（实测 zh 口径 B 虚高 ~2pp）。
    // ⚠️ `</…>` **闭合标签也要剥**：旧正则要求 `<` 后紧跟字母 ⇒ `</p>` 整个留下
    //   ⇒ 分词器把 `p`/`div`/`section`/`span` 当成正文词 ⇒ 重复量被严重虚高
    //   （本批四项修正合计：zh 口径 B **22.79% → 13.96%**）。
    .replace(/<\/?[a-zA-Z][^>"']*(?:"[^"]*"|'[^']*'|[^>"'])*>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const stripMd = (s) =>
  s
    .replace(/^---[\s\S]*?---\n/, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\|.*\|$/gm, '')
    .replace(/\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (t) =>
  [
    ...t.matchAll(
      /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff]|[A-Za-z0-9][A-Za-z0-9'’\-]*/g,
    ),
  ].map((m) => m[0].toLowerCase());

const shingles = (t, n = 5) => {
  const ts = tokenize(t);
  const out = new Set();
  for (let i = 0; i + n <= ts.length; i++) out.add(ts.slice(i, i + n).join(' '));
  return out;
};

/** 工具 slug 列表（en 侧文件名为准；_ 开头的非工具文件排除） */
export function toolSlugs() {
  const dir = join(ROOT, 'src/content/tools');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.endsWith('.zh.md') && !f.startsWith('_'))
    .map((f) => f.replace(/\.md$/, ''));
}

/**
 * 把渲染页 <main> 切成七个区域（去重时才知道该改哪一块）。
 *
 * ⚠️ 这里**只用于归因**（哪一块的 5-gram 在组内共用），
 *    **口径 B 的正文永远是整页原文**（见 measure() 里的 page.rendered）——
 *    早前把各区域的文本用空格拼起来当正文 ⇒ 造出**页面上并不存在的相邻关系**
 *    （实测「generate how to use the」：表单的「生成」按钮紧挨着 HowToUse 的标题，
 *      而真页面上两者之间隔着整段正文）⇒ 重复量被虚高。
 */
const REGION_DEFS = [
  // ⚠️ 锚点用 `data-prose-section`（语言无关的原始 key），**不是** aria-label ——
  //   aria-label 已本地化（P168 批次 8）⇒ 按英文 aria-label 匹配会静默变成
  //   「prose 区为空」⇒ 重复量被**低估**（假绿）。
  ['prose', /<section[^>]*data-prose-section="[^"]*"[\s\S]*?<\/section>/g],
  ['form', /<form[^>]*id="tool-form"[\s\S]*?<\/form>/g],
  // ⚠️ HowToUse 渲染的是 `<div class="mt-8">…</div>`（**不是** section）⇒
  //   早先用 `bg-gradient-to-br` 匹配 section ⇒ 命中的是步骤条里的**渐变小方块**
  //   ⇒ 「howto」这一区归因失真（把别人的内容算进来 / 该算的没算）。
  //   ⇒ 锚点改成组件自己的根容器（见 src/components/HowToUse.astro）。
  ['howto', /<div class="mt-8">[\s\S]*?<\/ol>/g],
  ['faq', /<details[\s\S]*?<\/details>/g],
  ['toolbar', /<aside[^>]*id="enterprise-toolbar"[\s\S]*?<\/aside>/g],
  ['byline', /<aside[^>]*class="mt-12[\s\S]*?<\/aside>/g],
];

function splitRegions(main) {
  const regions = {};
  for (const [name] of REGION_DEFS) regions[name] = '';
  // 按**下标区间**切（不能用 rest.replace(b) —— 同样的块文本可能在更早的位置先被替换掉）
  const spans = [];
  for (const [name, re] of REGION_DEFS) {
    for (const m of main.matchAll(re)) {
      spans.push({ name, start: m.index, end: m.index + m[0].length });
    }
  }
  spans.sort((a, b) => a.start - b.start);
  const chromeParts = [];
  let cursor = 0;
  for (const s of spans) {
    if (s.start < cursor) continue; // 与前一区间重叠 ⇒ 跳过（不让同一段被两个区域认领）
    chromeParts.push(main.slice(cursor, s.start));
    regions[s.name] += main.slice(s.start, s.end) + ' ';
    cursor = s.end;
  }
  chromeParts.push(main.slice(cursor));
  regions.chrome = chromeParts.join(' ');
  return regions;
}

/**
 * 测一次。
 * @returns {{langs: Record<string, any>}}
 */
export function measure() {
  const langs = {};
  for (const lang of ['en', 'zh']) {
    const pages = [];
    for (const slug of toolSlugs()) {
      const md = join(ROOT, 'src/content/tools', lang === 'zh' ? `${slug}.zh.md` : `${slug}.md`);
      const html = join(ROOT, 'dist', lang, slug, 'index.html');
      const page = { slug };
      if (existsSync(md)) page.prose = stripMd(readFileSync(md, 'utf8'));
      if (existsSync(html)) {
        const h = readFileSync(html, 'utf8');
        const main = h.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? h;
        page.regions = splitRegions(main);
        // ⚠️ 口径 B 的正文 = **整页原文**（按文档顺序）⇒ 5-gram 只统计页面上
        //   **真实相邻**的词。不能用「各区域文本拼起来」—— 那会造出页面上
        //   并不存在的相邻关系（表单按钮 ↔ HowToUse 标题）⇒ 重复量虚高。
        page.rendered = stripHtml(main);
      }
      pages.push(page);
    }

    // 口径 B 的组级 5-gram 频次（整页文本为宇宙）
    const count = new Map();
    for (const p of pages) {
      if (!p.rendered) continue;
      for (const g of shingles(p.rendered)) count.set(g, (count.get(g) ?? 0) + 1);
    }

    /**
     * 每个口径**各自**的宇宙：口径 A 的「组内共用」必须按正文源自己判定
     * （拿渲染页的频次去判正文 ⇒ 量的是「正文里也出现在页面上」的词，不是重复度）。
     */
    // ⚠️ 参数是**页面对象**而不是文本数组：早前传 `texts`（已过滤掉缺产物的页）
    //   却用同一个下标去 `pages`（未过滤）里取 slug ⇒ **缺一页就让后面所有 slug 错位**
    //   ⇒ per-page 最差值报到别的工具上。⇒ 这里直接传页面对象，下标必然对齐。
    const scopeStats = (pageList, key) => {
      const texts = pageList.map((p) => p[key]);
      const shs = texts.map((t) => shingles(t));
      const universe = new Map();
      for (const sh of shs) for (const g of sh) universe.set(g, (universe.get(g) ?? 0) + 1);
      const count = universe;
      let total = 0;
      let shared = 0;
      const per = [];
      texts.forEach((text, i) => {
        let t = 0;
        let s = 0;
        for (const g of shs[i]) {
          t++;
          if ((count.get(g) ?? 0) > 1) s++;
        }
        total += t;
        shared += s;
        per.push({ slug: pageList[i].slug, pct: t ? (s / t) * 100 : 0 });
      });
      per.sort((a, b) => b.pct - a.pct);
      return {
        groupRatio: total ? (shared / total) * 100 : 0,
        perPageMax: per.length ? per[0].pct : 0,
        over5: per.filter((p) => p.pct > 5).length,
        perPage: per,
      };
    };

    const renderedPages = pages.filter((p) => p.rendered);
    const prosePages = pages.filter((p) => p.prose);

    // 区域归因（口径 B 的宇宙下，逐块算组内共用占比）
    const regionNames = renderedPages.length ? Object.keys(renderedPages[0].regions) : [];
    const regions = {};
    for (const rn of regionNames) {
      let total = 0;
      let shared = 0;
      for (const p of renderedPages) {
        const uniq = shingles(stripHtml(p.regions[rn] ?? ''));
        for (const g of uniq) {
          total++;
          if ((count.get(g) ?? 0) > 1) shared++;
        }
      }
      regions[rn] = {
        ratio: total ? (shared / total) * 100 : 0,
        grams: total,
        sharedGrams: shared,
      };
    }

    const topRepeated = [...count.entries()]
      .filter(([, c]) => c > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([gram, n]) => ({ gram, n }));

    langs[lang] = {
      pageCount: renderedPages.length,
      // ⚠️ 缺页必须**显式报出来** —— measure() 对不存在的 dist 页是**静默跳过**的
      //   ⇒ 只看比例的话，「产物只有 3 页」会和「100 页」算出同一个分母量级
      //   ⇒ 守卫会以为一切正常。检查脚本据此断言 pageCount（见 p168-template-words-check.mjs）。
      missingPages: toolSlugs().filter((s) => !existsSync(join(ROOT, 'dist', lang, s, 'index.html'))),
      A: prosePages.length ? scopeStats(prosePages, 'prose') : null,
      B: renderedPages.length ? scopeStats(renderedPages, 'rendered') : null,
      regions,
      topRepeated,
    };
  }
  return { langs };
}

// ---- CLI ----
if (process.argv[1] && process.argv[1].endsWith('p168-tool-page-template-words.mjs')) {
  const out = measure();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    for (const [lang, d] of Object.entries(out.langs)) {
      console.log(`\n=== ${lang} · ${d.pageCount} 页 ===`);
      console.log(
        `  组内模板词  口径B(渲染页) ${d.B.groupRatio.toFixed(2)}%  ·  口径A(正文源) ${d.A.groupRatio.toFixed(2)}%`,
      );
      console.log(
        `  per-page 最差  口径B ${d.B.perPageMax.toFixed(1)}%  ·  口径A ${d.A.perPageMax.toFixed(1)}%   (>5% 的页：B ${d.B.over5} · A ${d.A.over5})`,
      );
      console.log('  区域归因（口径B · 组内共用占比 / 占该区 5-gram 数）：');
      for (const [rn, r] of Object.entries(d.regions)) {
        console.log(`    ${rn.padEnd(8)} ${r.ratio.toFixed(2).padStart(6)}%   (${r.grams} grams, ${r.sharedGrams} 重复)`);
      }
      console.log('  最频繁重复 5-gram：');
      for (const t of d.topRepeated.slice(0, 8)) console.log(`    ${String(t.n).padStart(3)}x  ${t.gram}`);
    }
  }
}
