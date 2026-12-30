import fs from "node:fs";
import path from "node:path";
import { resolvePaths, type DoctorPaths } from "./paths.ts";
import type {
  Skill,
  LockEntry,
  PluginEntry,
  PathInfo,
  ScanResult,
  Origin,
} from "./types.ts";
import { classify } from "./classify.ts";
import { checkHealth, loadNotccIgnore } from "./health.ts";

function readJSON<T>(p: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
  } catch {
    return null;
  }
}

function pathInfo(p: string): PathInfo {
  let lstat: fs.Stats | null = null;
  try {
    lstat = fs.lstatSync(p);
  } catch {
    /* not present */
  }
  if (!lstat) return { state: "absent", exists: false };
  if (lstat.isSymbolicLink()) {
    let target: string | undefined;
    try {
      target = fs.readlinkSync(p);
    } catch {
      /* ignore */
    }
    const abs = target ? path.resolve(path.dirname(p), target) : undefined;
    return {
      state: "symlink",
      target: abs,
      exists: abs ? fs.existsSync(abs) : false,
    };
  }
  return { state: "real", exists: true };
}

function readLock(lockFile: string): Map<string, LockEntry> {
  const m = new Map<string, LockEntry>();
  const d = readJSON<{ skills: Record<string, LockEntry> }>(lockFile);
  if (d?.skills) for (const [k, v] of Object.entries(d.skills)) m.set(k, v);
  return m;
}

function isInside(child: string, root: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(child));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function readPlugins(pluginsFile: string): Map<string, PluginEntry> {
  const m = new Map<string, PluginEntry>();
  const d = readJSON<{
    plugins: Record<
      string,
      Array<{ installPath: string; version: string; gitCommitSha?: string }>
    >;
  }>(pluginsFile);
  if (!d?.plugins) return m;

  for (const [key, entries] of Object.entries(d.plugins)) {
    if (!Array.isArray(entries)) continue;
    for (const e of entries) {
      if (!e?.installPath || !fs.existsSync(e.installPath)) continue;
      const manifest = readJSON<{ skills?: string | string[] }>(
        path.join(e.installPath, ".claude-plugin", "plugin.json"),
      );
      const rawRoots =
        manifest?.skills === undefined
          ? ["skills"]
          : Array.isArray(manifest.skills)
            ? manifest.skills
            : [manifest.skills];

      for (const relRoot of rawRoots) {
        if (typeof relRoot !== "string") continue;
        const absRoot = path.resolve(e.installPath, relRoot);
        if (!isInside(absRoot, e.installPath) || !fs.existsSync(absRoot)) continue;

        // 支持直接指向 SKILL.md 或包含子目录的 skills/ 根目录
        if (path.basename(absRoot).toLowerCase() === "skill.md") {
          const dir = path.dirname(absRoot);
          const n = path.basename(dir);
          if (!m.has(n)) {
            m.set(n, {
              plugin: key,
              installPath: e.installPath,
              skillDir: dir,
              version: e.version,
              gitCommitSha: e.gitCommitSha,
            });
          }
          continue;
        }

        let names: string[] = [];
        try {
          names = fs.readdirSync(absRoot);
        } catch {
          continue;
        }
        for (const n of names) {
          if (n.startsWith(".")) continue;
          const dir = path.join(absRoot, n);
          try {
            if (fs.statSync(dir).isDirectory() && fs.existsSync(path.join(dir, "SKILL.md")) && !m.has(n)) {
              m.set(n, {
                plugin: key,
                installPath: e.installPath,
                skillDir: dir,
                version: e.version,
                gitCommitSha: e.gitCommitSha,
              });
            }
          } catch {
            /* ignore */
          }
        }
      }
    }
  }
  return m;
}

function listDir(p: string): string[] {
  try {
    return fs
      .readdirSync(p, { withFileTypes: true })
      .filter((d) => d.isDirectory() || d.isSymbolicLink())
      .map((d) => d.name)
      .filter((n) => !n.startsWith("."));
  } catch {
    return [];
  }
}

function summarize(skills: Skill[]): ScanResult["summary"] {
  const byOrigin: Record<Origin, number> = {
    "git-repo": 0,
    npx: 0,
    plugin: 0,
    "tool-managed": 0,
    local: 0,
    openclaw: 0,
    orphan: 0,
  };
  const healthIssues = {
    duplicateCopy: 0,
    drift: 0,
    dangling: 0,
    dualEntity: 0,
    nestedDuplicate: 0,
    notInCC: 0,
    brokenLink: 0,
  };
  for (const s of skills) {
    byOrigin[s.origin]++;
    if (s.health.duplicateCopy) healthIssues.duplicateCopy++;
    if (s.health.drift) healthIssues.drift++;
    if (s.health.dangling) healthIssues.dangling++;
    if (s.health.dualEntity) healthIssues.dualEntity++;
    if (s.health.nestedDuplicate) healthIssues.nestedDuplicate++;
    if (s.health.notInCC) healthIssues.notInCC++;
    if (s.health.brokenLink) healthIssues.brokenLink++;
  }
  return { byOrigin, healthIssues, total: skills.length };
}

/** 按优先级查找并读取任意宿主/插件中真实存在的 SKILL.md 预览（修复单宿主/插件预览为空的问题） */
export function readSkillPreview(
  name: string,
  skill: Skill,
  paths: DoctorPaths,
  maxChars = 2000,
): string | null {
  if (!name || name.includes("/") || name.includes("\\") || name === "." || name === "..") {
    return null;
  }
  const candidates = [
    path.join(paths.agentsSkills, name, "SKILL.md"),
    path.join(paths.claudeSkills, name, "SKILL.md"),
    path.join(paths.codexSkills, name, "SKILL.md"),
    path.join(paths.openclawSkills, name, "SKILL.md"),
    ...(skill.plugin ? [path.join(skill.plugin.skillDir, "SKILL.md")] : []),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        return fs.readFileSync(file, "utf-8").slice(0, maxChars);
      }
    } catch {
      /* continue */
    }
  }
  return null;
}

export function scan(options?: { home?: string; envRepos?: string }): ScanResult {
  const paths = resolvePaths(options?.home, options?.envRepos);
  const lock = readLock(paths.lockFile);
  const plugins = readPlugins(paths.pluginsFile);
  const notccIgnore = loadNotccIgnore(paths.notccIgnoreFile);

  const names = new Set<string>([
    ...listDir(paths.agentsSkills),
    ...listDir(paths.claudeSkills),
    ...listDir(paths.codexSkills),
    ...listDir(paths.openclawSkills),
    ...lock.keys(),
    ...plugins.keys(),
  ]);

  const skills: Skill[] = [];
  for (const name of names) {
    const agents = pathInfo(path.join(paths.agentsSkills, name));
    const claude = pathInfo(path.join(paths.claudeSkills, name));
    const codex = pathInfo(path.join(paths.codexSkills, name));
    const openclaw = pathInfo(path.join(paths.openclawSkills, name));

    // 任意一层出现失效软链时也必须收入结果，防止 dangling symlink 被 hasSkill 漏过滤
    const hasDangling =
      (agents.state === "symlink" && !agents.exists) ||
      (claude.state === "symlink" && !claude.exists) ||
      (codex.state === "symlink" && !codex.exists) ||
      (openclaw.state === "symlink" && !openclaw.exists);

    const hasSkill =
      hasDangling ||
      fs.existsSync(path.join(paths.agentsSkills, name, "SKILL.md")) ||
      fs.existsSync(path.join(paths.claudeSkills, name, "SKILL.md")) ||
      fs.existsSync(path.join(paths.codexSkills, name, "SKILL.md")) ||
      fs.existsSync(path.join(paths.openclawSkills, name, "SKILL.md")) ||
      plugins.has(name);
    if (!hasSkill) continue;

    const lockEntry = lock.get(name);
    const pluginEntry = plugins.get(name);
    const { origin, originDetail } = classify(
      name,
      agents,
      claude,
      paths,
      lockEntry,
      pluginEntry,
      openclaw,
      codex,
    );
    const health = checkHealth(
      name,
      agents,
      claude,
      codex,
      openclaw,
      origin,
      paths,
      notccIgnore,
      pluginEntry,
    );
    skills.push({
      name,
      agents,
      claude,
      codex,
      openclaw,
      origin,
      originDetail,
      lock: lockEntry,
      plugin: pluginEntry,
      health,
    });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return { skills, summary: summarize(skills), repos: paths.gitRepos };
}
