// P168 批次 9 —— URL 规范化 301（把「同一个页面的第二个入口」收掉）。
//
// 为什么需要（全部实测，2026-12-29）
// ------------------------------------
// 1. GSC「网页索引编制」快照（数据更新于 2026-12-25）里未编入索引的 622 条 URL
//    逐条分类后：
//    - **355 条**「去掉 www / 补上尾部斜杠后就是一个活着的页面」⇒ 同一个页面有两个
//      可访问 URL ⇒ Google 只能挑一个当规范，另一个进「备用网页（有适当的规范标记）」
//      桶（备用网页 297 + 已抓取-尚未编入索引 58）。
//    - 219 条 `/{lang}/blog/*`（含 2 条裸 `/{lang}/blog/`）⇒ P155 的中间件规则已覆盖
//      （实测生产上 301 正常；GSC 快照里那批是旧抓取结果）。
//    - 25 条旧结构路径（旧的分类前缀 + 旧 slug）⇒ 需要历史 slug→新 slug 映射，
//      本批不做 ⇒ 登记为欠账。
//    - 23 条垃圾外链（/img、/image) …）⇒ 站外垃圾链接，修不了。
// 2. 两个变体都返回 **200 且内容与规范页逐字节相同**：
//    - `www.forgeflowkit.com/en/saas-metrics/` 与 apex：61,833 B，完全相同；
//      两边的 canonical 都是 `https://forgeflowkit.com/en/saas-metrics/`。
//    - `forgeflowkit.com/en/solopreneur-mrr-calculator`（无尾部斜杠）与带斜杠版：
//      159,912 B，完全相同；两边的 canonical 都指向带斜杠版。
//    ⇒ 这两类 URL 就是「同一个页面的第二个入口」。
//
// 为什么落在中间件而不是 public/_redirects
// ---------------------------------------
// 本站跑在 @astrojs/cloudflare adapter + output:'hybrid' 上，构建产物的
// `dist/_routes.json` 是 `"include": ["/*"]` —— **所有页面请求都由 Pages Function
// 处理**（只有 /、/_astro/*、/og/*、/ads.txt、/favicon.svg、/llms.txt 排除在外）。
// Cloudflare 文档明写：`_redirects` 的规则对 Pages Function 处理的请求**不生效**
// ⇒ 规范化 301 必须落在应用层。

/** canonical 主机（页面上的 canonical 与 sitemap 都用它） */
export const CANONICAL_HOST = 'forgeflowkit.com';
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

/** 只有内容语言前缀下的路径才参与「补尾部斜杠」规范化 */
const CONTENT_PATH_RE = /^\/(en|zh)(\/|$)/;

/**
 * www → apex 的目标 origin；不是那个 www 主机就返回 null。
 *
 * ⚠️ **精确匹配**而不是「以 www. 开头」：后者会把 `www.evil-forgeflowkit.com`
 *   也当成自己人重定向过去 ⇒ 只认这一个主机名。
 *
 * @param hostname 请求主机（内部转小写比较）
 * @returns `https://forgeflowkit.com`，或 null（不需要重定向）
 */
export function resolveHostRedirect(hostname: string): string | null {
  return hostname.toLowerCase() === `www.${CANONICAL_HOST}` ? CANONICAL_ORIGIN : null;
}

/**
 * 缺尾部斜杠 → 补上（站内内容路径）。
 *
 * ⛔ 不碰这些路径（否则会打坏功能）：
 *   - `/api/*`（反馈接口是 POST，被重定向就收不到请求体）
 *   - 带扩展名的路径（`/robots.txt`、`/sitemap-index.xml` …）
 *   - 已经有尾部斜杠的路径（否则会 301 到自己，成环）
 *
 * @param pathname 请求路径
 * @returns 规范化后的路径，或 null（不需要重定向）
 */
export function resolveSlashRedirect(pathname: string): string | null {
  if (!CONTENT_PATH_RE.test(pathname)) return null;
  if (pathname.endsWith('/')) return null;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (lastSegment.includes('.')) return null;
  return `${pathname}/`;
}