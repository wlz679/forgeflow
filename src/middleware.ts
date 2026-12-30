// P155 — 请求级中间件。
//
// 目前只有一件事：把已删除的 /blog/* URL 301 回对应的计算器页。
// 详见 src/lib/blog-redirects.ts 顶部的实测依据。
//
// ⚠️ P168 批次 10（实测 2026-12-29）：**本中间件只对 on-demand 路由执行。**
//   437 个预渲染页在 SSR manifest 里没有 routeData ⇒ CF adapter 直接用
//   `env.ASSETS` 把它们 200 掉 ⇒ 中间件根本不会被调用。
//   ⇒ 批次 9 放在这里的「www→apex」与「补尾部斜杠」两条规则是**死代码**
//     （线上实测两个变体都返回 200）⇒ 已迁到 **Worker 入口**
//     （src/integrations/wrap-cf-worker.mjs）。
//   而 /blog/* 恰恰是 on-demand 路由 ⇒ 这条规则仍然有效（线上实测 301 正常）。
//
// 为什么不能靠 public/_redirects：本站跑在 @astrojs/cloudflare adapter +
// output:'hybrid' 上，构建产物的 dist/_routes.json 是 `"include": ["/*"]`
// —— 所有请求都由 Pages Function 处理，而 Cloudflare 文档明写 `_redirects`
// 的规则对 Pages Function 处理的请求不生效。

import { defineMiddleware } from 'astro:middleware';
import { resolveBlogRedirect } from './lib/blog-redirects';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  // 旧 /blog/* → 对应计算器页（P155，实测生产上 301 正常）。
  // 301：永久。旧的 blog URL 已经不存在，这是把权重搬回活页面，不是临时跳转。
  const target = resolveBlogRedirect(pathname);
  if (target) {
    return context.redirect(target, 301);
  }

  return next();
});
