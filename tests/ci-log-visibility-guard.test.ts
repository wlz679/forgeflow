// P168 批次 4（2026-12-21）：CI 红灯**可见性**守卫。
//
// 为什么需要它：GitHub Actions 把**每一步**的日志硬截断在 ~121KB（实测 12-21 与 11-30
// 两次运行都切在同一行「ok 155 - Boundary fails excellent (」，连**绿色**那次都丢了
// batch 2–11）⇒ 失败批次与 runner 打出的 `::error::` 注解全在截断线之后
// ⇒ 红灯只剩一句「Process completed with exit code 1」，**看不到任何原因**
// ⇒ 定价 bot 的 PR 因此连红 3 周没人查出来。
//
// 本守卫守住压缩器的三条性质（**不是**守住「压缩得多小」，是守住「原因不丢 + 有上限」）：
//   ① 失败行与其详情**必须保留**（红灯要看得见原因）；
//   ② 通过行**必须丢弃**（压缩的意义）；
//   ③ 两个上限**必须生效**（否则一个巨大的失败输出能把压缩结果重新顶过截断线 ⇒ 红灯又变瞎）。
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { compactTAP, compactStderr, MAX_LINES_PER_FAILURE, MAX_STDERR_LINES, MAX_STDERR_CHARS, MAX_CHARS } from './helpers/compact-tap.mjs';

const root = resolve(import.meta.dirname, '..');

test('ci-log-visibility: 失败行与失败详情被保留（红灯看得见原因）', () => {
  const tap = [
    'TAP version 13',
    'ok 1 - passes fine',
    'not ok 2 - boom happens',
    '  ---',
    '  error: |-',
    '    expected 1 to equal 2',
    '  code: ERR_ASSERTION',
    '# tests 2',
    '# pass 1',
    '# fail 1'
  ].join('\n');
  const out = compactTAP(tap);
  assert.ok(out.includes('not ok 2 - boom happens'), '失败行丢了');
  assert.ok(out.includes('expected 1 to equal 2'), '失败详情丢了');
  assert.ok(out.includes('# fail 1'), '计数摘要丢了');
});

test('ci-log-visibility: 通过行与噪音被丢弃（压缩的意义）', () => {
  const tap = ['TAP version 13', 'ok 1 - passes fine', '# Subtest: x', '  duration_ms: 0.1', '# tests 1', '# pass 1', '# fail 0'].join('\n');
  const out = compactTAP(tap);
  assert.ok(!out.includes('ok 1 - passes fine'), '通过行没被丢弃');
  assert.ok(!out.includes('# Subtest: x'), '子测试标题没被丢弃');
  assert.ok(out.includes('# pass 1'), '计数摘要被误删');
});

test('ci-log-visibility: 单个失败用例的详情行数被上限截断', () => {
  const huge = Array.from({ length: 500 }, (_, i) => '    detail line ' + i).join('\n');
  const out = compactTAP(['not ok 1 - huge', '  ---', huge, '# fail 1'].join('\n'));
  assert.ok(out.includes('已截断'), '超长失败详情没有截断标记');
  assert.ok(out.length < 20_000, '截断后仍然过大：' + out.length);
  assert.ok(out.split('\n').filter((l) => l.includes('detail line')).length <= MAX_LINES_PER_FAILURE, '保留的详情行数超过上限');
});

test('ci-log-visibility: 整体输出有字符上限（压缩结果不得重新顶过 CI 截断线）', () => {
  const many = Array.from({ length: 500 }, (_, i) => 'not ok ' + (i + 1) + ' - case ' + i).join('\n');
  const out = compactTAP(many);
  assert.ok(out.length <= MAX_CHARS + 40, '压缩结果超过字符上限：' + out.length);
});

test('ci-log-visibility: 失败块里的空行不终止详情（真实 TAP 会在块里留空行）', () => {
  const tap = ['not ok 1 - boom', '  ---', '  error: |-', '    first detail', '', '    second detail', '  ...', '# fail 1'].join('\n');
  const out = compactTAP(tap);
  assert.ok(out.includes('first detail'), '空行前的详情丢了');
  assert.ok(out.includes('second detail'), '空行后的详情丢了');
});

test('ci-log-visibility: stderr 也有上限（刷屏的构建输出不能把日志顶过截断线）', () => {
  const err = Array.from({ length: 2000 }, (_, i) => 'noise line ' + i).join('\n');
  const out = compactStderr(err);
  assert.ok(out.includes('已省略'), 'stderr 没有省略标记');
  assert.ok(out.split('\n').length <= MAX_STDERR_LINES + 1, 'stderr 行数超过上限：' + out.split('\n').length);
  assert.ok(out.includes('noise line 0'), 'stderr 头部丢了');
  assert.ok(out.includes('noise line 1999'), 'stderr 尾部丢了');
});

test('ci-log-visibility: stderr 单行超长也按字符截断（行数上限不够）', () => {
  const err = 'x'.repeat(200_000);
  const out = compactStderr(err);
  assert.ok(out.length <= MAX_STDERR_CHARS + 40, '单行 stderr 没被字符上限截断：' + out.length);
});

test('ci-log-visibility: stderr 未超上限时原样保留', () => {
  const err = 'one line\n';
  assert.equal(compactStderr(err), err);
});

test('ci-log-visibility: tests/run.mjs 在 CI=true 时使用压缩器', () => {
  const src = readFileSync(resolve(root, 'tests', 'run.mjs'), 'utf8');
  assert.ok(src.includes("process.env.CI ? compactTAP(out) : out"), 'run.mjs 没有在 CI 分支使用 compactTAP');
  assert.ok(src.includes("from './helpers/compact-tap.mjs'"), 'run.mjs 没有引用共享压缩器');
  assert.ok(src.includes('process.env.CI ? compactStderr(err) : err'), 'run.mjs 没有压缩 stderr');
});
