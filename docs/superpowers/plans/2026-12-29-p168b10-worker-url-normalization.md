# P168 批次 10 · 把 URL 规范化搬到真正生效的那一层（CF Worker 入口）

> **日期**: 2026-12-29 · **状态**: 已实施（待提交）· **里程碑**: AdSense 复审就绪度 · 第 3 条（索引率 35.7% 且在下滑）
> **前置**: [`2026-12-29-p168b9-index-normalization.md`](./2026-12-29-p168b9-index-normalization.md)

## 1. 为什么有这一批（批次 9 的实测翻车）

批次 9 把两条 301（www→apex、补尾部斜杠）写进了 **Astro 中间件**，源码级守卫断言「中间件真的调了这两个解析器」⇒ 全绿 ⇒ **部署后线上实测两个变体仍返回 200** ⇒ 规则一次都没执行。

**根因（实测，非推断）**：`@astrojs/cloudflare` v10.4.2 的 `createExports.fetch`（构建产物 `dist/_worker.js/chunks/astrojs_cloudflare_*.mjs`）是：

```js
const routeData = app.match(request);
if (!routeData) {
  const asset = await env.ASSETS.fetch(request.url.replace(/index\.html$/, '').replace(/\.html$/, ''));
  if (asset.status !== 404) return asset;      // ← 预渲染页在这里就被 200 掉了
}
const response = await app.render(request, { routeData, locals });  // ← 中间件只在这条路上
```

`output: 'hybrid'` 下 **437 个预渲染页在 SSR manifest 里没有 routeData** ⇒ `env.ASSETS` 直接把它们 200 掉 ⇒ **Astro 中间件一次都不会被调用**。

本地 mock `env.ASSETS` 直接跑 `dist/_worker.js/index.js` 的对照实测：

| 请求 | 结果 | 说明 |
| --- | --- | --- |
| `https://www.forgeflowkit.com/en/solopreneur-mrr-calculator/` | **200**（走 ASSETS） | 中间件**没执行** ⇒ host 规则是死代码 |
| `https://forgeflowkit.com/en/solopreneur-mrr-calculator` | **200**（走 ASSETS） | 同上 ⇒ 斜杠规则是死代码 |
| `https://forgeflowkit.com/zh/blog/best-solopreneur-mrr-calculator/` | **301** → `/zh/solopreneur-mrr-calculator/` | on-demand 路由 ⇒ 中间件**执行了** ⇒ P155 规则一直有效 |

⇒ 批次 9 的结论「301 必须落在应用层」**对，但落点错**：应用层有很多层，**只有 Worker 入口看得见预渲染页** ⇒ 批次 9 选的「与 P155 同一处」恰恰是**唯一不行**的地方。

## 2. 落点选择（四个候选，只有一个可验证）

| 候选 | 判定 | 依据 |
| --- | --- | --- |
| Astro 中间件 | ❌ | 预渲染页不经过（本批根因） |
| `public/_redirects` | ❌ | CF Pages 只支持「路径 → 路径」；`dist/_routes.json` 的 `include` 是 `["/*"]` ⇒ 所有请求都走 Pages Function ⇒ `_redirects` 对 Function 处理的请求不生效（站外检索亦确认：`_redirects` / `_headers` 只治静态资源响应） |
| CF Dashboard 规则 | ⚠️ | 能配，但 **CI 验不了** ⇒ 静默失败风险 ⇒ 降级为**可选加速层** |
| **CF Worker 入口** | ✅ | **唯一**既覆盖全部页面、又能被 CI 断言「效果」的位置 |

## 3. 实施

### 3.1 规则（唯一真相源 · 纯 ESM）

`src/lib/url-normalization.mjs` —— **为什么是 `.mjs` 而不是 `.ts`**：这份文件要**逐字节复制**进 `dist/_worker.js/`（Cloudflare Worker 运行时只吃 ESM）⇒ 源码本身就得是 Worker 可直接执行的 ESM ⇒ 留一份 TS 版迟早漂 ⇒ **TS 版 `src/lib/url-normalization.ts` 已删除**。

- `resolveHostRedirect(hostname)` —— www → apex，**精确主机名匹配**（`www.evil-forgeflowkit.com` 不动）。
- `resolveSlashRedirect(pathname)` —— 缺尾斜杠 → 补上。**不碰**：非 `/{en|zh}` 前缀（`/api/feedback` 是 POST）· 带扩展名的路径（`/robots.txt`）· 已有尾斜杠（防自指成环）· **`/{lang}/blog/*`**（交给 P155 的中间件 ⇒ 一跳到位，避免两跳 301）。
- `resolveRedirectTarget(url)` —— host + 斜杠**合并成一跳**（两跳 = 重定向链 ⇒ 权重会掉）；**query 原样带走**。

### 3.2 包装（Astro integration）

`src/integrations/wrap-cf-worker.mjs` —— `astro:build:done` 里：

1. 把 Astro 入口 `dist/_worker.js/index.js` 改名 `astro-entry.mjs`；
2. **逐字节复制**规则进 `dist/_worker.js/url-normalization.mjs`；
3. 写新的 `index.js` wrapper（先规范化、再 `astroApp.fetch`）。

⭐ **锚点（`createExports(`）找不到就抛错** —— 静默跳过 = 规范化悄悄失效 = 又一次假绿。
⭐ **只规范化 GET/HEAD** —— POST（`/api/feedback`）被 301 后客户端通常改 GET ⇒ 请求体丢失 ⇒ 反馈表单静默失败。

**顺序安全性（读源码确认，不靠推断）**：Astro 4.16 的 `runHookBuildDone` 遍历 `config.integrations`，而 `@astrojs/cloudflare` 的 `astro:build:done` 在 `runHookConfigSetup` 里被 **push 到数组末尾**（`astro/dist/integrations/hooks.js:92`）⇒ adapter 的 hook 在我们的之后跑；实测 adapter 的 hook **只写 `_routes.json` / `_redirects` / `_headers` 并删除 vite 产物 chunk**（`NonServerChunkDetector` 只认 vite chunk 名 ⇒ 不会碰我们新增的两个文件）⇒ **实测构建后 `index.js` 确实是 wrapper**（772 B）+ `astro-entry.mjs` 是 Astro 原产物（5,146 B）。

## 4. 守卫：从「测接线」改成「测效果」

批次 9 的守卫断言「中间件里有没有这两个函数的名字」⇒ **规则写在任何地方都能过**（哪怕放在一个永远不会被调用的模块里）⇒ 本批拆成两层：

| 守卫 | 类型 | 守什么 |
| --- | --- | --- |
| `tests/url-normalization-guard.test.ts` | source-only · 6 条 | 规则语义 · 不成环 · **一跳** · 注册表里每个活页面的无斜杠形式都被收口 · **落点**（astro.config 注册了集成 / 集成有锚点抛错 / **中间件里不得再有 host/slash 规则** / TS 版已删） |
| `tests/url-normalization-effect-guard.test.ts` | build-dep · 6 条 | ⭐ **把 `dist/_worker.js/index.js` 当 Worker 跑**（mock `env.ASSETS`）⇒ 断言**它到底返回什么** |

效果级的 6 条：入口确实是 wrapper · **dist 里的规则副本与 src 真相源逐字节一致** · **www / 无斜杠的预渲染页真的 301** · 规范 URL 仍然 200 · `/blog/*` 仍然一跳 · POST 与带扩展名路径不被规范化。

## 5. 验收（实测）

见 CHANGELOG「P168 — 批次 10」段的「验收（实测）」小节。

## 6. 维度 3 scan（Proactive Co-Pilot）

**scan: 基于信号 X / Y / Z**

- **X = 平台行为（Cloudflare Pages）** —— 站外检索确认：`_redirects` / `_headers` **只治理静态资源响应，不自动治理 Pages Function 的响应** ⇒ 与本仓库实测一致 ⇒ 佐证「`_redirects` 不是候选落点」。
- **Y = 关键库版本（Astro）** —— ⚠️ **站外证据：Astro 5 起 `output: 'hybrid'` 已被移除**（本仓库仍在 **Astro 4.16.19** ⇒ 当下无影响）⇒ **升级到 Astro 5 之前必须重做本批的落点判断**（hybrid 消失后预渲染路由的 manifest 形态会变 ⇒ 中间件是否仍不执行要重新实测）⇒ **登记为欠账**。
- **Z = 搜索判据（GSC「备用网页」）** —— 站外通行做法 = 把重复变体 **301 到规范 URL**（而不是只加 canonical）⇒ 与本批做法一致 ⇒ 做法无需改。

⚠️ **scan 范围声明**：本批只扫了与「预渲染 URL 规范化」直接相关的三类信号（平台规则 / 关键库版本 / 搜索判据）；**未**扫 AI 模型发布、搜索算法变更、法规、竞品动态 ⇒ 这四类与本批的落点判断无关 ⇒ **不在本批范围内**（不是「暂时没看到」）。

## 7. 欠账（登记，不在本批做）

- **25 条旧结构路径**（旧分类前缀 + 旧 slug）—— 需历史 slug→新 slug 映射，注册表推导不出 ⇒ 要做 git 内容文件改名史考古。
- **23 条垃圾外链** —— 站外产生，无解。
- **CF Dashboard 的 www→apex 规则** —— Worker 入口已覆盖 ⇒ 仍是**可选加速层**（省一次 Worker 往返）。
- **升级 Astro 5 之前重做本批落点判断**（见维度 3 scan 的 Y）。
- **AdSense 复审提交** —— 等本批上线 + Google 重新抓取（2–4 周滞后）后收录率回稳再提。
- ⚠️ **已知代价**：不存在的 `/en/xxx` 也会被 301 到 `/en/xxx/` 再 404 ⇒ `shortcut: 无存在性检查`；若将来 GSC 出现大量「重定向到 404」，再改成按目标存在性放行。

## 8. 不动的东西

- `src/engines/**` 的**语义**（需 user 拍板）· Roadmap/Phase · `bing-block-urls.csv`（永不入库）。
