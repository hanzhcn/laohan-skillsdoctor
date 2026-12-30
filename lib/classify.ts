import fs from "node:fs";
import path from "node:path";
import type { Origin, PathInfo, LockEntry, PluginEntry } from "./types.ts";
import type { DoctorPaths } from "./paths.ts";

/**
 * 通用来源分类器（按文件形态 + 路径结构自动判定，零硬编码私人技能名单）。
 *
 * 判定顺序：
 *  0. 单宿主独有（仅 OpenClaw 或仅 Codex 存在）
 *  1. 软链目标指向：OpenClaw / 工具托管安装位 / 任意本地 Git 仓（含 SKILLSDOCTOR_REPOS）
 *  2. npx 锁文件（.skill-lock.json）或 Claude 插件清单
 *  3. 本地实体但在已配置 Git 仓存在同名 skill（归为 git-repo，由健康检查标 brokenLink/drift）
 *  4. 其余 ~/.agents/skills 实体 → local（本地实体）
 *  5. 其余（失效软链、仅游离在 ~/.claude/skills 等）→ orphan
 */

function isSubpath(child: string, parent: string): boolean {
  const rel = path.relative(
    path.resolve(/* turbopackIgnore: true */ parent),
    path.resolve(/* turbopackIgnore: true */ child),
  );
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function repoLabel(repoPath: string): string {
  const base = path.basename(repoPath);
  if (base === "skills") {
    const parent = path.basename(path.dirname(repoPath));
    return parent || base;
  }
  return base;
}

/** 向上最多 3 层探测 `.git`，自动识别任意本地 Git 仓库软链，零配置即支持外部用户自研仓 */
export function findGitRootName(targetPath: string, paths: DoctorPaths): string | null {
  const resolved = path.resolve(/* turbopackIgnore: true */ targetPath);
  // 排除运行态安装目录本身，避免误把宿主目录当成自研 Git 仓
  const runtimeDirs = [
    paths.agentsSkills,
    paths.claudeSkills,
    paths.codexSkills,
    paths.openclawSkills,
    path.join(paths.home, ".claude", "plugins"),
  ];
  if (runtimeDirs.some((d) => isSubpath(resolved, d))) return null;

  for (const repo of paths.gitRepos) {
    if (isSubpath(resolved, repo)) return repoLabel(repo);
  }

  let cur = resolved;
  for (let depth = 0; depth <= 3; depth++) {
    const gitMarker = path.join(/* turbopackIgnore: true */ cur, ".git");
    if (fs.existsSync(/* turbopackIgnore: true */ gitMarker)) {
      return path.basename(cur);
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
}

/** 在已配置/自动发现的本地 Git 仓中查找同名 SKILL.md（支持 <repo>/<name> 与 <repo>/skills/<name> 两种结构） */
export function findRepoSkillPath(
  name: string,
  gitRepos: string[],
): { repo: string; repoName: string; skillMd: string } | null {
  for (const repo of gitRepos) {
    for (const candidate of [
      path.join(/* turbopackIgnore: true */ repo, name, "SKILL.md"),
      path.join(/* turbopackIgnore: true */ repo, "skills", name, "SKILL.md"),
    ]) {
      if (fs.existsSync(/* turbopackIgnore: true */ candidate)) {
        return { repo, repoName: repoLabel(repo), skillMd: candidate };
      }
    }
  }
  return null;
}

function claudeBridgeOk(claude: PathInfo): boolean {
  return claude.state === "symlink" && claude.exists;
}

export function classify(
  name: string,
  agents: PathInfo,
  claude: PathInfo,
  paths: DoctorPaths,
  lock?: LockEntry,
  plugin?: PluginEntry,
  openclaw?: PathInfo,
  codex?: PathInfo,
): { origin: Origin; originDetail?: { source?: string; plugin?: string; repo?: string } } {
  // 0. 单宿主独有
  if (agents.state === "absent" && claude.state === "absent") {
    if (openclaw && openclaw.state !== "absent")
      return { origin: "openclaw", originDetail: { repo: "openclaw-独有" } };
    if (codex && codex.state !== "absent")
      return { origin: "tool-managed", originDetail: { repo: "codex-独有" } };
  }

  // 1. 软链目标判定（仅看有效目标，失效断链继续走后续判定或落 orphan）
  const liveTargets = [agents, claude]
    .filter((p) => p.state === "symlink" && p.exists && p.target)
    .map((p) => p.target as string);

  for (const t of liveTargets) {
    if (isSubpath(t, paths.openclawSkills) || t.includes("/.openclaw/skills/"))
      return { origin: "openclaw", originDetail: { repo: "openclaw" } };
  }

  // 反向链定式：真身在宿主/插件/独立工具安装位，~/.agents/skills 仅做软链投影
  for (const t of liveTargets) {
    if (
      /\/\.claude\/skills\//.test(t) ||
      /\/\.codex\/skills\//.test(t) ||
      t.includes("paseo-plugins") ||
      t.includes(".agents/use-family")
    ) {
      return { origin: "tool-managed", originDetail: { repo: t } };
    }
  }

  // 任意本地 Git 仓软链（优先匹配配置仓，其次自动向上探测 .git）
  for (const t of liveTargets) {
    const repoName = findGitRootName(t, paths);
    if (repoName) return { origin: "git-repo", originDetail: { repo: repoName } };
  }

  // 2. npx 锁文件 / Claude 插件清单（须在 agents 实体判定之前）
  if (lock) return { origin: "npx", originDetail: { source: lock.source } };
  if (plugin) return { origin: "plugin", originDetail: { plugin: plugin.plugin } };

  // 3. agents 实体：若本地 Git 仓存在同名 skill，归为 git-repo（将触发 brokenLink/drift 提醒）
  if (agents.state === "real") {
    const matchedRepo = findRepoSkillPath(name, paths.gitRepos);
    if (matchedRepo) {
      return { origin: "git-repo", originDetail: { repo: matchedRepo.repoName } };
    }
    const bridged = claudeBridgeOk(claude);
    return {
      origin: "local",
      originDetail: { repo: bridged ? "本地实体" : "本地实体·未桥接CC" },
    };
  }

  return { origin: "orphan" };
}
