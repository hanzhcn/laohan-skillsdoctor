import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { Health, PathInfo, Origin, PluginEntry } from "./types.ts";
import type { DoctorPaths } from "./paths.ts";
import { findRepoSkillPath } from "./classify.ts";

/**
 * notInCC 抑制名单：有意不桥接 Claude Code 的条目不报健康告警。
 * 外部名单：~/.agents/.skd-ignore-notcc（每行一个 skill 名称，支持 # 注释）。
 */
const NOTCC_BUILTIN_PREFIXES = ["source-command-"];

export function loadNotccIgnore(ignoreFile: string): Set<string> {
  const s = new Set<string>();
  try {
    const lines = fs
      .readFileSync(ignoreFile, "utf-8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    for (const l of lines) s.add(l);
  } catch {
    /* 文件不存在 = 无外部名单 */
  }
  return s;
}

function isNotccSuppressed(name: string, ignoreList: Set<string>): boolean {
  if (ignoreList.has(name)) return true;
  return NOTCC_BUILTIN_PREFIXES.some((p) => name.startsWith(p));
}

function diffLineCount(a: string, b: string): number {
  try {
    const out = execFileSync("diff", ["--", a, b], { encoding: "utf-8" });
    return out
      .split("\n")
      .filter((l) => l.startsWith("<") || l.startsWith(">")).length;
  } catch (e: unknown) {
    const out = (e as { stdout?: string }).stdout;
    if ((e as { status?: number }).status === 1 && out) {
      return out
        .split("\n")
        .filter((l) => l.startsWith("<") || l.startsWith(">")).length;
    }
    throw new Error("文件差异检查未成功完成，不能判定无漂移");
  }
}

export function checkHealth(
  name: string,
  agents: PathInfo,
  claude: PathInfo,
  codex: PathInfo,
  openclaw: PathInfo,
  origin: Origin,
  paths: DoctorPaths,
  notccIgnore: Set<string>,
  plugin?: PluginEntry,
): Health {
  const h: Health = {};

  // 1. 失效链接（覆盖 agents / claude / codex / openclaw 四层）
  if (
    (agents.state === "symlink" && !agents.exists) ||
    (claude.state === "symlink" && !claude.exists) ||
    (codex.state === "symlink" && !codex.exists) ||
    (openclaw.state === "symlink" && !openclaw.exists)
  ) {
    h.dangling = true;
  }

  // 2. 双份实体（agents + claude 均为实体目录，极易漂移）
  if (agents.state === "real" && claude.state === "real") {
    h.dualEntity = true;
  }

  // 3. 嵌套残留：<skill>/<skill>/SKILL.md（Codex 递归扫描会双重注入）
  const nestedIn = (base: string) =>
    fs.existsSync(path.join(base, name, name, "SKILL.md"));
  if (nestedIn(paths.agentsSkills) || nestedIn(paths.claudeSkills)) {
    h.nestedDuplicate = true;
  }

  // 4. CC 缺桥接入口（agents 存在但 claude 缺失）
  if (agents.state !== "absent" && claude.state === "absent") {
    if (!isNotccSuppressed(name, notccIgnore)) h.notInCC = true;
  }

  // 5. 链断副本 & 漂移：本地实体副本与已纳管 Git 仓存在同名 SKILL.md
  const matchedRepo =
    origin === "git-repo" ? findRepoSkillPath(name, paths.gitRepos) : null;
  if (matchedRepo && agents.state === "real") {
    h.brokenLink = true;
    const localSkill = path.join(paths.agentsSkills, name, "SKILL.md");
    if (fs.existsSync(localSkill)) {
      const dl = diffLineCount(localSkill, matchedRepo.skillMd);
      if (dl > 0) h.drift = { repo: matchedRepo.skillMd, diffLines: dl };
    }
  }

  // 6. 插件副本冲突检查（排除直接软链指向插件原件本身的情况）
  if (plugin) {
    const pluginSkill = path.join(plugin.skillDir, "SKILL.md");
    const agentsSkill = path.join(paths.agentsSkills, name, "SKILL.md");
    const claudeSkill = path.join(paths.claudeSkills, name, "SKILL.md");
    const localSkill = fs.existsSync(agentsSkill)
      ? agentsSkill
      : fs.existsSync(claudeSkill)
        ? claudeSkill
        : null;
    if (localSkill && fs.existsSync(pluginSkill)) {
      let sameRealFile = false;
      try {
        sameRealFile =
          fs.realpathSync(pluginSkill) === fs.realpathSync(localSkill);
      } catch {
        /* ignore */
      }
      if (!sameRealFile) {
        const identical =
          fs.readFileSync(pluginSkill, "utf-8") ===
          fs.readFileSync(localSkill, "utf-8");
        h.duplicateCopy = { plugin: plugin.plugin, identical };
      }
    }
  }

  return h;
}

/** 详情视图：返回本地实体副本与对应 Git 仓的 SKILL.md diff */
export function driftDiff(name: string, paths: DoctorPaths): string | null {
  const matchedRepo = findRepoSkillPath(name, paths.gitRepos);
  if (!matchedRepo) return null;
  const localSkill = path.join(paths.agentsSkills, name, "SKILL.md");
  if (!fs.existsSync(localSkill)) return null;
  try {
    return execFileSync("diff", ["--", localSkill, matchedRepo.skillMd], {
      encoding: "utf-8",
    });
  } catch (e: unknown) {
    if ((e as { status?: number }).status === 1) {
      return (e as { stdout?: string }).stdout ?? null;
    }
    throw new Error("文件差异详情读取失败");
  }
}
