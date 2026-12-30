// P168 批次 10 —— URL 规范化 301（把「同一个页面的第二个入口」收掉）。
//
// ⭐ 批次 9 把这两条规则写在了 Astro 中间件里 —— **那是死代码**（实测 2026-12-29）。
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
//   ⇒ 批次 9 的两条规则从未生效（线上实测：www 变体与无斜杠变体都返回 200）。
//   ⇒ 规范化必须落在 **Worker 入口**（`dist/_worker.js/index.js`）——
//     那是唯一能看见预渲染请求的一层（包装见 src/integrations/wrap-cf-worker.mjs）。
//
// 为什么是 .mjs 而不是 .ts
// -----------------------
// 本文件要**逐字节复制**进 `dist/_worker.js/`（Cloudflare Worker 运行时只吃 ESM，
// 不吃 TS）⇒ 源码本身就得是 Worker 可直接执行的 ESM ⇒ 用 .mjs 保持「一份真相源」。
//
// 实测依据（GSC「网页索引编制」快照 2026-12-25，未编入索引的 622 条 URL 逐条归类）
// ---------------------------------------------------------------------------
// · 355 条「去掉 www / 补上尾部斜杠后就是一个活着的页面」⇒ 同一页面两个可访问 URL
//   ⇒ Google 只能挑一个当规范，另一个进「备用网页」桶。
// · 两个变体都返回 200 且内容与规范页**逐字节相同**
//   （www vs apex 61,833 B；无斜杠 vs 带斜杠 159,912 B）。
//
// 已知代价（接受）：不存在的 `/en/xxx` 也会被 301 到 `/en/xxx/` 再 404。
//   与「同一页两个入口」相比这是更小的代价。
//   shortcut: 无存在性检查；若将来 GSC 出现大量「重定向到 404」，再改成按目标存在性放行。

/** canonical 主机（页面上的 canonical 与 sitemap 都用它） */
export const CANONICAL_HOST = 'forgeflowkit.com';
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

/** 只有内容语言前缀下的路径才参与「补尾部斜杠」规范化 */
const CONTENT_PATH_RE = /^\/(en|zh)(\/|$)/;

/** /{lang}/blog/* —— 交给 Astro 中间件的 P155 规则一手处理（避免两跳 301） */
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
 *   - `/{lang}/blog/*`（P155 的中间件规则处理 ⇒ 一跳到位，不要两跳）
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
 * 规范化目标：**一跳**到位（host 与斜杠规则合并，避免重定向链）。
 *
 * @param {URL} url 请求 URL（Worker 运行时与 Node 都有）
 * @returns {string | null} 绝对 URL 字符串；null 表示这个请求不该被重定向
 */
export function resolveRedirectTarget(url) {
  const host = resolveHostRedirect(url.hostname);
  const slash = resolveSlashRedirect(url.pathname);
  if (host) return host + (slash ?? url.pathname) + url.search;
  if (slash) return url.origin + slash + url.search;
  return null;
}
