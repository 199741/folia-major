import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
// dev/coven/typecheck.mjs
// 在合并基点和当前 worktree 上分别跑全部 TypeScript 项目，只阻止本次改动新增的诊断。

const PROJECTS = [
    { name: '根项目', args: ['node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false'] },
    { name: '音源项目', args: ['dev/sources/typecheck.mjs'] },
];

const diagnosticCount = diagnostics => [...diagnostics.values()].reduce((sum, count) => sum + count, 0);

/** 解析 tsc --pretty false 的错误行；同一错误按文件、代码和消息计数，不依赖行号。 */
export function parseTypecheckDiagnostics(output) {
    const counts = new Map();
    const unparsed = [];
    for (const line of output.split(/\r?\n/)) {
        const match = line.match(/^(.+?)(?:\(\d+,\d+\))?: error (TS\d+): (.*)$/);
        if (match) {
            const file = match[1].replace(/\\/g, '/');
            const key = `${file}| ${match[2]}| ${match[3].trim()}`.replace('| ', '|');
            counts.set(key, (counts.get(key) ?? 0) + 1);
        } else if (/\berror TS\d+\b/.test(line)) {
            unparsed.push(line.trim());
        }
    }
    return { counts, unparsed };
}

/** 对比两次诊断的多重集合，允许历史错误移动行号，但不允许同类错误在同一文件里增加。 */
export function compareTypecheckDiagnostics(base, head) {
    const introduced = [];
    let resolved = 0;
    for (const [key, count] of head.counts) {
        const previous = base.counts.get(key) ?? 0;
        if (count > previous) introduced.push({ key, count: count - previous });
        if (previous > count) resolved += previous - count;
    }
    for (const [key, count] of base.counts) {
        const current = head.counts.get(key) ?? 0;
        if (count > current) resolved += 0; // 已在上面的 head 遍历中统计，避免重复计算。
    }
    return {
        introduced,
        resolved,
        baselineCount: diagnosticCount(base.counts),
        currentCount: diagnosticCount(head.counts),
    };
}

function runProjects(ctx, cwd) {
    const counts = new Map();
    const unparsed = [];
    const failures = [];
    for (const project of PROJECTS) {
        const result = ctx.runAt(cwd, process.execPath, project.args);
        const parsed = parseTypecheckDiagnostics(result.output);
        for (const [key, count] of parsed.counts) counts.set(key, (counts.get(key) ?? 0) + count);
        unparsed.push(...parsed.unparsed.map(line => `${project.name}：${line}`));
        if (!result.ok && diagnosticCount(parsed.counts) === 0 && parsed.unparsed.length === 0) {
            failures.push(`${project.name} 检查命令失败（退出码 ${result.status}）：${result.output.split(/\r?\n/).slice(-8).join('；')}`);
        }
    }
    return { counts, unparsed, failures };
}

/** 基线与当前版本使用同一份 node_modules，避免依赖漂移造成诊断差异。 */
export function runTypecheckWithBaseline(ctx) {
    if (typeof ctx.runAt !== 'function') return { ok: false, summary: 'Coven 没有提供 runAt，无法在合并基点执行类型检查' };
    const nodeModules = path.join(ctx.worktree, 'node_modules');
    if (!fs.existsSync(nodeModules)) return { ok: false, summary: '工作 worktree 缺少 node_modules；先运行 npm run coven:setup' };

    const head = runProjects(ctx, ctx.worktree);
    const baselineWorktree = path.join(os.tmpdir(), `folia-coven-typecheck-${process.pid}-${randomUUID()}`);
    const added = ctx.run('git', ['worktree', 'add', '--detach', baselineWorktree, ctx.mergeBase]);
    if (!added.ok) return { ok: false, summary: `无法准备合并基点类型检查 worktree：${added.output.trim()}` };

    try {
        fs.symlinkSync(nodeModules, path.join(baselineWorktree, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
        const base = runProjects(ctx, baselineWorktree);
        if (base.failures.length > 0 || base.unparsed.length > 0) {
            return { ok: false, summary: `合并基点类型检查无法可靠完成：${[...base.failures, ...base.unparsed].slice(0, 5).join('；')}` };
        }
        if (head.failures.length > 0 || head.unparsed.length > 0) {
            return { ok: false, summary: `当前版本类型检查无法可靠完成：${[...head.failures, ...head.unparsed].slice(0, 5).join('；')}` };
        }

        const comparison = compareTypecheckDiagnostics(base, head);
        const details = comparison.introduced.slice(0, 5).map(entry => {
            const [file, code, message] = entry.key.split('|');
            return `${file} ${code}: ${message}${entry.count > 1 ? `（新增 ${entry.count} 处）` : ''}`;
        });
        if (comparison.introduced.length > 0) {
            return {
                ok: false,
                summary: `发现新增 TypeScript 错误 ${comparison.introduced.reduce((sum, entry) => sum + entry.count, 0)} 条（基线 ${comparison.baselineCount}，当前 ${comparison.currentCount}）：${details.join('；')}`,
            };
        }
        return {
            ok: true,
            summary: `基线对比通过：没有新增 TypeScript 错误（基线 ${comparison.baselineCount} 条，当前 ${comparison.currentCount} 条，修复 ${comparison.resolved} 条；根项目与音源项目均已检查）`,
        };
    } catch (error) {
        return { ok: false, summary: `基线类型检查失败：${error?.message ?? error}` };
    } finally {
        const removed = ctx.run('git', ['worktree', 'remove', '--force', baselineWorktree]);
        if (!removed.ok) {
            fs.rmSync(baselineWorktree, { recursive: true, force: true });
            ctx.run('git', ['worktree', 'prune']);
        }
    }
}
