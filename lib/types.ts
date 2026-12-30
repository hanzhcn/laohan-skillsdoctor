export type Origin =
  | "git-repo"
  | "npx"
  | "plugin"
  | "tool-managed"
  | "local"
  | "openclaw"
  | "orphan";

export type PathState = "real" | "symlink" | "absent";

export interface LockEntry {
  source: string;
  sourceType: string;
  sourceUrl: string;
  skillPath: string;
  skillFolderHash: string;
  installedAt: string;
  updatedAt: string;
}

export interface PluginEntry {
  plugin: string; // key in installed_plugins.json, e.g. "claude-hud@claude-hud"
  installPath: string;
  skillDir: string; // directory containing SKILL.md inside installPath
  version: string;
  gitCommitSha?: string;
}

export interface PathInfo {
  state: PathState;
  target?: string; // resolved absolute symlink target
  exists: boolean; // false when dangling symlink
}

export interface Health {
  duplicateCopy?: { plugin: string; identical: boolean };
  drift?: { repo: string; diffLines: number };
  dangling?: boolean;
  dualEntity?: boolean;
  nestedDuplicate?: boolean; // skill 目录内嵌同名子目录含 SKILL.md（Codex 递归扫描会双重注入）
  notInCC?: boolean;
  brokenLink?: boolean; // 本地以实体副本存在，未按规范 symlink 到对应本地 Git 仓
}

export interface Skill {
  name: string;
  agents: PathInfo;
  claude: PathInfo;
  codex: PathInfo;
  openclaw: PathInfo;
  origin: Origin;
  originDetail?: { source?: string; plugin?: string; repo?: string };
  lock?: LockEntry;
  plugin?: PluginEntry;
  health: Health;
}

export interface ScanSummary {
  byOrigin: Record<Origin, number>;
  healthIssues: {
    duplicateCopy: number;
    drift: number;
    dangling: number;
    dualEntity: number;
    nestedDuplicate: number;
    notInCC: number;
    brokenLink: number;
  };
  total: number;
}

export interface ScanResult {
  skills: Skill[];
  summary: ScanSummary;
  repos: string[];
}
