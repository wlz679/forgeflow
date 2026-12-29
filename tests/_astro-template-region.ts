// P168 批次 9 —— 「.astro 的模板区」共享实现。
//
// 为什么需要它：
//   .astro 文件 = frontmatter（JS/TS，**不进产物**）+ 模板（**进产物**）。
//   判「模板里有没有 X」时若不先摘掉 frontmatter ⇒ frontmatter 里 `//` 注释里的
//   **字面量**会造成假红/假绿。
//   ⚠️ 本批就踩到了：把 `<!-- ... -->` 注释搬进 frontmatter 之后，
//   `tests/a11y-scattered.test.ts` 的 `/<a[^>]*>[^<]*<button/` 判据
//   匹配到了 frontmatter 注释里「`<a>` 嵌套 `<button>`」那几个字 ⇒ 精确报红。
//   ⇒ 判据必须落在「**浏览器能看到的那部分**」上。
//
// 一份实现、两处调用（照抄 `tests/_doc-freshness-checks.ts` 的做法）：
//   · tests/a11y-scattered.test.ts
//   · tests/template-comment-output-guard.test.ts
//
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。

/**
 * .astro 的模板区 = frontmatter 之后的部分。
 *
 * Astro 自己就是按「第一行 `---` 之后的第一个 `---` 行」收尾 frontmatter 的
 * ⇒ 同一套判据，不另立规则。
 *
 * @param src .astro 源文件全文
 * @returns 模板区文本（没有 frontmatter 时返回全文）
 */
export function templateRegion(src: string): string {
  const lines = src.split(/\r?\n/);
  if (lines[0]?.trim() !== '---') return src;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i]!.trim() === '---') return lines.slice(i + 1).join('\n');
  }
  return src;
}
