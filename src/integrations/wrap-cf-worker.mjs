import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// P168 批次 10/11 —— 把重定向规则放进 **Cloudflare Worker 入口**。
//
// 为什么必须是这一层（实测 2026-12-29，依据见 src/lib/url-normalization.mjs 顶部）
// ---------------------------------------------------------------------
// · 437 个预渲染页在 SSR manifest 里没有 routeData ⇒ CF adapter 直接用
//   `env.ASSETS` 把它们 200 掉 ⇒ **Astro 中间件根本不执行**。
// · 旧结构路径（批次 11）更不是预渲染页 ⇒ `app.match` 返回 null ⇒ `env.ASSETS`
//   直接 404 ⇒ 中间件同样不会执行 ⇒ 旧结构 301 也只能落在这一层。
// · `public/_redirects` 也不行：CF Pages 只支持「路径 → 路径」规则，
//   且本站 `dist/_routes.json` 的 include 是 `["/*"]` ⇒ 所有请求都走 Pages Function。
// · CF Dashboard 的规则能配，但**没法被 CI 验证**（静默失败风险）⇒ 只能当加速层。
// ⇒ 唯一既覆盖全部页面、又能被 CI 断言「效果」的位置，就是 Worker 入口。

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RULES_SRC = path.join(REPO_ROOT, 'src', 'lib', 'url-normalization.mjs');
const LEGACY_SRC = path.join(REPO_ROOT, 'src', 'lib', 'legacy-redirects.mjs');

/**
 * 新的 Worker 入口（**生成物**）。
 *
 * ⚠️ 只规范化 GET/HEAD：POST（/api/feedback）被 301 后客户端通常改 GET
 *   ⇒ 请求体丢失 ⇒ 反馈表单静默失败。
 */
const WRAPPER = `// P168 批次 10/11 —— Worker 入口重定向（**生成物，勿手改**）。
// 由 src/integrations/wrap-cf-worker.mjs 在 astro:build:done 生成。
// 规则真相源：src/lib/url-normalization.mjs（决策出口）+ src/lib/legacy-redirects.mjs
// （旧结构路径表），两者都逐字节复制到同目录。
import astroApp from './astro-entry.mjs';
import { resolveRedirectTarget } from './url-normalization.mjs';

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'GET' || request.method === 'HEAD') {
      const target = resolveRedirectTarget(new URL(request.url));
      if (target) {
        return new Response(null, { status: 301, headers: { Location: target } });
      }
    }
    return astroApp.fetch(request, env, ctx);
  }
};

export { pageMap } from './astro-entry.mjs';
`;

export const wrapCfWorkerIntegration = {
  name: 'p168-cf-worker-url-normalization',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const distDir = resolveDistDir(dir);
      const workerDir = path.join(distDir, '_worker.js');
      const entry = path.join(workerDir, 'index.js');

      if (!fs.existsSync(entry)) {
        throw new Error(
          `[p168-cf-worker] 找不到 ${entry} —— Astro / @astrojs/cloudflare 的产物形态变了。` +
            '构建中止（不静默跳过：规范化失效 = 同一页面两个入口照旧被 Google 当备用网页）。',
        );
      }

      const original = fs.readFileSync(entry, 'utf8');
      if (!original.includes('createExports(')) {
        throw new Error(
          `[p168-cf-worker] ${entry} 里找不到锚点 createExports( —— 包装前提不成立，构建中止。`,
        );
      }

      // ① 原入口改名为 astro-entry.mjs（wrapper 以它为后端）
      fs.writeFileSync(path.join(workerDir, 'astro-entry.mjs'), original, 'utf8');
      // ② 规则逐字节复制进 dist（Worker 运行时只吃 ESM，且不能引用仓库外的路径）
      fs.copyFileSync(RULES_SRC, path.join(workerDir, 'url-normalization.mjs'));
      // ③ 旧结构路径表（批次 11）—— url-normalization.mjs 以 './legacy-redirects.mjs' 相对引用它
      fs.copyFileSync(LEGACY_SRC, path.join(workerDir, 'legacy-redirects.mjs'));
      // ④ 新入口
      fs.writeFileSync(entry, WRAPPER, 'utf8');

      console.log('[p168-cf-worker] wrapped dist/_worker.js/index.js (host + slash normalization + legacy structure redirects)');
    },
  },
};

/** Astro 4 的 build:done 传的 dir 可能是 URL 对象 / 字符串 / undefined。 */
function resolveDistDir(dir) {
  try {
    if (dir && typeof dir === 'object' && 'href' in dir) return fileURLToPath(dir.href);
    if (typeof dir === 'string') return dir;
  } catch {
    /* 落到默认 */
  }
  return path.join(REPO_ROOT, 'dist');
}
