// P155 — 请求级中间件。
//
// 目前只有一件事：把已删除的 /blog/* URL 301 回对应的计算器页。
// 详见 src/lib/blog-redirects.ts 顶部的实测依据。
//
// 为什么不能靠 public/_redirects：本站跑在 @astrojs/cloudflare adapter +
// output:'hybrid' 上，构建产物的 dist/_routes.json 是 `"include": ["/*"]`
// —— 所有请求都由 Pages Function 处理，而 Cloudflare 文档明写 `_redirects`
// 的规则对 Pages Function 处理的请求不生效。

import { defineMiddleware } from 'astro:middleware';
import { resolveBlogRedirect } from './lib/blog-redirects';
import { resolveHostRedirect, resolveSlashRedirect } from './lib/url-normalization';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, hostname, search } = context.url;

  // ① www → apex（主机级重复）：实测两个 host 返回**逐字节相同**的 200，
  //    canonical 都指向 apex ⇒ www 上的每个 URL 都是「备用网页」的候选。
  const canonicalOrigin = resolveHostRedirect(hostname);
  if (canonicalOrigin) {
    return context.redirect(`${canonicalOrigin}${pathname}${search}`, 301);
  }

  // ② 旧 /blog/* → 对应计算器页（P155 已有，实测生产上 301 正常）。
  //    301：永久。旧的 blog URL 已经不存在，这是把权重搬回活页面，不是临时跳转。
  const target = resolveBlogRedirect(pathname);
  if (target) {
    return context.redirect(target, 301);
  }

  // ③ 缺尾部斜杠 → 补上（同一页面的第二个入口）：实测无斜杠版与带斜杠版
  //    内容逐字节相同、canonical 都指向带斜杠版 ⇒ 不收口就是两个可访问入口。
  const slashTarget = resolveSlashRedirect(pathname);
  if (slashTarget) {
    return context.redirect(`${slashTarget}${search}`, 301);
  }

  return next();
});
