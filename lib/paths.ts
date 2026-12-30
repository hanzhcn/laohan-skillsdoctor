import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface DoctorPaths {
  home: string;
  agentsSkills: string;
  claudeSkills: string;
  codexSkills: string;
  openclawSkills: string;
  lockFile: string;
  pluginsFile: string;
  notccIgnoreFile: string;
  gitRepos: string[];
}

function expandHome(raw: string, home: string): string {
  const trimmed = raw.trim();
  if (trimmed === "~") return home;
  if (trimmed.startsWith("~/")) return path.join(home, trimmed.slice(2));
  return path.resolve(trimmed);
}

/**
 * 解析扫描目录与自定义本地 Git 技能仓库列表。
 *
 * 外部用户可通过环境变量 `SKILLSDOCTOR_REPOS` 指定任意多个本地 Git 仓路径（逗号分隔）：
 *   SKILLSDOCTOR_REPOS=~/my-skills,~/work/team-skills/skills npm run dev
 *
 * 未显式配置时，若存在默认常见路径则自动纳管，不存在则静默跳过。
 */
export function resolvePaths(
  home = os.homedir(),
  envRepos = process.env.SKILLSDOCTOR_REPOS,
): DoctorPaths {
  const seen = new Set<string>();
  const gitRepos: string[] = [];
  const addRepo = (p: string) => {
    const abs = expandHome(p, home);
    if (!seen.has(abs) && fs.existsSync(abs)) {
      seen.add(abs);
      gitRepos.push(abs);
    }
  };

  if (envRepos !== undefined) {
    for (const part of envRepos.split(",")) {
      if (part.trim()) addRepo(part);
    }
  } else {
    // 默认常见本机路径（仅在存在时生效，零侵入外部环境）
    addRepo(path.join(home, "Documents", "laohan-skills"));
    addRepo(path.join(home, "Documents", "laohan-devrules", "skills"));
  }

  return {
    home,
    agentsSkills: path.join(home, ".agents", "skills"),
    claudeSkills: path.join(home, ".claude", "skills"),
    codexSkills: path.join(home, ".codex", "skills"),
    openclawSkills: path.join(home, ".openclaw", "skills"),
    lockFile: path.join(home, ".agents", ".skill-lock.json"),
    pluginsFile: path.join(home, ".claude", "plugins", "installed_plugins.json"),
    notccIgnoreFile: path.join(home, ".agents", ".skd-ignore-notcc"),
    gitRepos,
  };
}

export const PATHS = resolvePaths();
