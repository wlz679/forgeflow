// P168 批次 10 —— Worker 入口的**重定向决策**（唯一真相源 · 纯 ESM）。
//
// 本文件负责三件事（批次 10 加两条，批次 11 加一条）：
//   ① 旧结构路径 301（批次 11：`/{lang}/{分类}/{旧slug}/` → 对应主题页）
//   ② www → apex（**精确主机名匹配**）
//   ③ 缺尾斜杠 → 补上
//
// 为什么落在这一层（实测，非推断）
// ------------------------------
//   本站跑 @astrojs/cloudflare adapter + output:'hybrid'，
//   `dist/_worker.js/chunks/astrojs_cloudflare_*.mjs` 的 createExports.fetch 是：
//
//       const routeData = app.match(request);
//       if (!routeData) {
//         const asset = await env.ASSETS.fetch(request.url.replace(/index\.html$/, '').replace(/\.html$/, ''));
//         if (asset.status !== 404) return asset;      // ← 预渲染页在这里就被 200 掉了
//       }
//       const response = await app.render(request, { routeData, locals });  // ← 中间件只在这条路上
//
//   437 个预渲染页在 SSR manifest 里**没有 routeData** ⇒ Astro 中间件根本不执行
//   ⇒ 批次 9 写在中间件里的两条 301 从未生效（线上实测：www 变体与无斜杠变体都返回 200）。
//   ⇒ 重定向必须落在 **Worker 入口**（`dist/_worker.js/index.js`）
//     —— 那是唯一能看见预渲染请求的一层（包装见 src/integrations/wrap-cf-worker.mjs）。
//   ⚠️ 旧结构路径**不是**预渲染页 ⇒ `app.match` 返回 null ⇒ `env.ASSETS` 直接 404
//     ⇒ 中间件同样不会执行 ⇒ 批次 11 的旧结构 301 也只能落在这一层。
//
// 为什么是 .mjs 而不是 .ts
// -----------------------
// 本文件要**逐字节复制**进 `dist/_worker.js/`（Cloudflare Worker 运行时只吃 ESM，
// 不吃 TS）⇒ 源码本身就得是 Worker 可直接执行的 ESM ⇒ 用 .mjs 保持「一份真相源」。
// 同理，`./legacy-redirects.mjs` 也被逐字节复制到同目录（相对 import 在 dist 里成立）。
//
// 实测依据（GSC「网页索引编制」快照 2026-12-25，未编入索引的 622 条 URL 逐条归类）
// ---------------------------------------------------------------------------
// · 355 条「去掉 www / 补上尾部斜杠后就是一个活着的页面」⇒ 同一页面两个可访问 URL
//   ⇒ Google 只能挑一个当规范，另一个进「备用网页」桶。
// · 两个变体都返回 200 且内容与规范页**逐字节相同**
//   （www vs apex 61,833 B；无斜杠 vs 带斜杠 159,912 B）。
// · 未找到(404) 桶 181 条里，旧结构 **25** 条 ⇒ 批次 11 的旧结构 301（表见 legacy-redirects.mjs）。
//
// 已知代价（接受）：不存在的 `/en/xxx` 也会被 301 到 `/en/xxx/` 再 404。
//   与「同一页两个入口」相比这是更小的代价。
//   shortcut: 无存在性检查；若将来 GSC 出现大量「重定向到 404」，再改成按目标存在性放行。
// ⚠️ 第二条已知代价（实测 2026-12-30 线上）：**www + /{lang}/blog/* 是两跳**
//   （Worker 跳 apex ⇒ 中间件再跳目标）⇒ 同性质，登记不改。
//   shortcut: www + blog 两跳；收口要动 P155 的中间件。

import { resolveLegacyRedirect } from './legacy-redirects.mjs';

/** canonical 主机（页面上的 canonical 与 sitemap 都用它） */
export const CANONICAL_HOST = 'forgeflowkit.com';
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

/** 只有内容语言前缀下的路径才参与「补尾部斜杠」规范化 */
const CONTENT_PATH_RE = /^\/(en|zh)(\/|$)/;

/**
 * /{lang}/blog/* —— 交给 Astro 中间件的 P155 规则一手处理（apex 下一跳到位）。
 *
 * ⚠️ **www 下的 /blog/* 仍是两跳**（实测 2026-12-30 线上）：
 *   Worker 先把 www→apex（跳 1）⇒ apex 的 /blog/* 再由中间件的 P155 规则跳到目标（跳 2）。
 *   收成一跳要改 P155 的中间件（让它直接吐绝对规范 URL）⇒ 属另一个子系统，本批不动。
 *   shortcut: www + /{lang}/blog/* 两跳；影响面 = GSC 清单里 www 的 blog 变体。
 */
const BLOG_PATH_RE = /^\/(en|zh)\/blog(\/|$)/;

/**
 * www → apex 的目标 origin；不是那个 www 主机就返回 null。
 *
 * ⚠️ **精确匹配**而不是「以 www. 开头」：后者会把 `www.evil-forgeflowkit.com`
 *   也当成自己人重定向过去 ⇒ 只认这一个主机名。
 *
 * @param {string} hostname 请求主机（内部转小写比较）
 * @returns {string | null} `https://forgeflowkit.com`，或 null（不需要重定向）
 */
export function resolveHostRedirect(hostname) {
  return hostname.toLowerCase() === `www.${CANONICAL_HOST}` ? CANONICAL_ORIGIN : null;
}

/**
 * 缺尾部斜杠 → 补上（站内内容路径）。
 *
 * ⛔ 不碰这些路径（否则会打坏功能）：
 *   - `/{lang}/blog/*`（P155 的中间件规则处理 ⇒ apex 下一跳到位；www 下仍是两跳，见 BLOG_PATH_RE）
 *   - 非 `/{en|zh}` 前缀的路径（`/api/feedback` 是 POST，被重定向就收不到请求体）
 *   - 带扩展名的路径（`/robots.txt`、`/sitemap-index.xml` …）
 *   - 已经有尾部斜杠的路径（否则会 301 到自己，成环）
 *
 * @param {string} pathname 请求路径
 * @returns {string | null} 规范化后的路径，或 null（不需要重定向）
 */
export function resolveSlashRedirect(pathname) {
  if (!CONTENT_PATH_RE.test(pathname)) return null;
  if (BLOG_PATH_RE.test(pathname)) return null;
  if (pathname.endsWith('/')) return null;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (lastSegment.includes('.')) return null;
  return `${pathname}/`;
}

/**
 * 重定向目标：**一跳**到位（host 与斜杠规则合并，避免重定向链）。
 *
 * 优先级：① 旧结构路径（批次 11）② host → apex ③ 补尾斜杠。
 *
 * ⚠️ 旧结构**必须先判**：旧路径 `/{lang}/{分类}/{slug}`（无尾斜杠）同时命中
 *   斜杠规则 ⇒ 若先补斜杠就会「301 到加了斜杠的旧路径」再 301 到目标 = 两跳链。
 *
 * @param {URL} url 请求 URL（Worker 运行时与 Node 都有）
 * @returns {string | null} 绝对 URL 字符串；null 表示这个请求不该被重定向
 */
export function resolveRedirectTarget(url) {
  const host = resolveHostRedirect(url.hostname);
  const legacy = resolveLegacyRedirect(url.pathname);
  if (legacy) {
    // host 也要归一（www 一步到位) ⇒ 只跳一次
    return (host ?? url.origin) + legacy + url.search;
  }
  const slash = resolveSlashRedirect(url.pathname);
  if (host) return host + (slash ?? url.pathname) + url.search;
  if (slash) return url.origin + slash + url.search;
  return null;
}
