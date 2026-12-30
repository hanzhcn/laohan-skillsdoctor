import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scan, readSkillPreview } from "../lib/scanner.ts";
import { driftDiff } from "../lib/health.ts";
import { resolvePaths } from "../lib/paths.ts";

function makeHome() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skd-test-"));
  fs.mkdirSync(path.join(dir, ".agents", "skills"), { recursive: true });
  fs.mkdirSync(path.join(dir, ".claude", "skills"), { recursive: true });
  fs.mkdirSync(path.join(dir, ".codex", "skills"), { recursive: true });
  return dir;
}

function writeFile(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf-8");
}

test("dangling symlinks in agents, claude, codex, and openclaw are retained and flagged", () => {
  const home = makeHome();
  try {
    fs.mkdirSync(path.join(home, ".openclaw", "skills"), { recursive: true });
    fs.symlinkSync(
      path.join(home, "nonexistent", "a"),
      path.join(home, ".agents", "skills", "dead-agents"),
    );
    fs.symlinkSync(
      path.join(home, "nonexistent", "b"),
      path.join(home, ".claude", "skills", "dead-claude"),
    );
    fs.symlinkSync(
      path.join(home, "nonexistent", "c"),
      path.join(home, ".codex", "skills", "dead-codex"),
    );
    fs.symlinkSync(
      path.join(home, "nonexistent", "d"),
      path.join(home, ".openclaw", "skills", "dead-openclaw"),
    );

    const res = scan({ home, envRepos: "" });
    const byName = new Map(res.skills.map((s) => [s.name, s]));

    for (const name of ["dead-agents", "dead-claude", "dead-codex", "dead-openclaw"]) {
      const skill = byName.get(name);
      assert.ok(skill, `expected dangling skill ${name} to be included`);
      assert.equal(skill.health.dangling, true, `${name} should set health.dangling`);
    }
    assert.equal(res.summary.healthIssues.dangling, 4);
    assert.equal(byName.get("dead-agents")?.origin, "orphan");
    assert.equal(byName.get("dead-claude")?.origin, "orphan");
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("auto-detects arbitrary local git repos via .git and supports SKILLSDOCTOR_REPOS drift/brokenLink", () => {
  const home = makeHome();
  try {
    // 1. Unconfigured external git repo (discovered purely via .git upward walk)
    const externalRepo = path.join(home, "work", "my-custom-skills");
    fs.mkdirSync(path.join(externalRepo, ".git"), { recursive: true });
    writeFile(
      path.join(externalRepo, "skills", "auto-git-skill", "SKILL.md"),
      "# auto-git-skill\n",
    );
    fs.symlinkSync(
      path.join(externalRepo, "skills", "auto-git-skill"),
      path.join(home, ".agents", "skills", "auto-git-skill"),
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "auto-git-skill"),
      path.join(home, ".claude", "skills", "auto-git-skill"),
    );

    // 2. Configured repo with <repo>/<name>/SKILL.md + drifted real copy in agents
    const trackedRepo = path.join(home, "repos", "team-skills");
    fs.mkdirSync(path.join(trackedRepo, ".git"), { recursive: true });
    writeFile(
      path.join(trackedRepo, "drifted-skill", "SKILL.md"),
      "# drifted\nline from repo\n",
    );
    writeFile(
      path.join(home, ".agents", "skills", "drifted-skill", "SKILL.md"),
      "# drifted\nline from local copy\n",
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "drifted-skill"),
      path.join(home, ".claude", "skills", "drifted-skill"),
    );

    // 3. Configured repo with <repo>/skills/<name>/SKILL.md + clean symlink
    const nestedRepo = path.join(home, "repos", "devrules", "skills");
    writeFile(
      path.join(nestedRepo, "rule-skill", "SKILL.md"),
      "# rule-skill\n",
    );
    fs.symlinkSync(
      path.join(nestedRepo, "rule-skill"),
      path.join(home, ".agents", "skills", "rule-skill"),
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "rule-skill"),
      path.join(home, ".claude", "skills", "rule-skill"),
    );

    const envRepos = `~/repos/team-skills, ${nestedRepo}`;
    const res = scan({ home, envRepos });
    const byName = new Map(res.skills.map((s) => [s.name, s]));

    const autoSkill = byName.get("auto-git-skill");
    assert.equal(autoSkill?.origin, "git-repo");
    assert.equal(autoSkill?.originDetail?.repo, "my-custom-skills");
    assert.equal(autoSkill?.health.brokenLink, undefined);
    assert.equal(autoSkill?.health.drift, undefined);

    const drifted = byName.get("drifted-skill");
    assert.equal(drifted?.origin, "git-repo");
    assert.equal(drifted?.originDetail?.repo, "team-skills");
    assert.equal(drifted?.health.brokenLink, true);
    assert.ok((drifted?.health.drift?.diffLines ?? 0) > 0);

    const diffText = driftDiff("drifted-skill", resolvePaths(home, envRepos));
    assert.ok(diffText && diffText.includes("line from local copy"));
    assert.ok(diffText && diffText.includes("line from repo"));

    const ruleSkill = byName.get("rule-skill");
    assert.equal(ruleSkill?.origin, "git-repo");
    assert.equal(ruleSkill?.originDetail?.repo, "devrules");
    assert.equal(ruleSkill?.health.brokenLink, undefined);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("handles npx lockfile, plugin manifest custom skills, boundary containment, and duplicateCopy", () => {
  const home = makeHome();
  try {
    // npx skill
    writeFile(
      path.join(home, ".agents", "skills", "npx-tool", "SKILL.md"),
      "# npx-tool\n",
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "npx-tool"),
      path.join(home, ".claude", "skills", "npx-tool"),
    );
    writeFile(
      path.join(home, ".agents", ".skill-lock.json"),
      JSON.stringify({
        skills: {
          "npx-tool": {
            source: "vercel/agent-skills",
            sourceType: "github",
            sourceUrl: "https://github.com/vercel/agent-skills",
            skillPath: "skills/npx-tool/SKILL.md",
            skillFolderHash: "abc123",
            installedAt: "2026-10-01T00:00:00Z",
            updatedAt: "2026-10-02T00:00:00Z",
          },
        },
      }),
    );

    // Plugin with custom manifest skills directory + attempted path traversal escape
    const pluginRoot = path.join(home, ".claude", "plugins", "cache", "demo-plugin");
    const outsideDir = path.join(home, "outside-secret", "escape-skill");
    writeFile(path.join(outsideDir, "SKILL.md"), "# should not be read\n");
    writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ skills: ["custom-skills", "../../../../outside-secret"] }),
    );
    writeFile(
      path.join(pluginRoot, "custom-skills", "plug-only", "SKILL.md"),
      "# plug-only preview\n",
    );
    writeFile(
      path.join(pluginRoot, "custom-skills", "plug-dup", "SKILL.md"),
      "# plug-dup v1\n",
    );
    writeFile(
      path.join(pluginRoot, "custom-skills", "plug-linked", "SKILL.md"),
      "# plug-linked\n",
    );
    writeFile(
      path.join(home, ".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({
        plugins: {
          "demo@market": [{ installPath: pluginRoot, version: "1.0.0" }],
        },
      }),
    );

    // Divergent local copy of plug-dup -> should trigger duplicateCopy (identical: false)
    writeFile(
      path.join(home, ".agents", "skills", "plug-dup", "SKILL.md"),
      "# plug-dup modified locally\n",
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "plug-dup"),
      path.join(home, ".claude", "skills", "plug-dup"),
    );

    // Direct symlink to plugin original -> same real file, NOT a duplicate copy
    fs.symlinkSync(
      path.join(pluginRoot, "custom-skills", "plug-linked"),
      path.join(home, ".agents", "skills", "plug-linked"),
    );
    fs.symlinkSync(
      path.join(home, ".agents", "skills", "plug-linked"),
      path.join(home, ".claude", "skills", "plug-linked"),
    );

    const res = scan({ home, envRepos: "" });
    const byName = new Map(res.skills.map((s) => [s.name, s]));

    assert.equal(byName.get("npx-tool")?.origin, "npx");
    assert.equal(byName.get("npx-tool")?.originDetail?.source, "vercel/agent-skills");

    assert.equal(byName.get("escape-skill"), undefined, "plugin traversal escape must be ignored");

    const plugOnly = byName.get("plug-only");
    assert.equal(plugOnly?.origin, "plugin");
    assert.equal(plugOnly?.health.duplicateCopy, undefined);

    const plugDup = byName.get("plug-dup");
    assert.equal(plugDup?.origin, "plugin");
    assert.deepEqual(plugDup?.health.duplicateCopy, {
      plugin: "demo@market",
      identical: false,
    });

    const plugLinked = byName.get("plug-linked");
    assert.equal(plugLinked?.origin, "plugin");
    assert.equal(plugLinked?.health.duplicateCopy, undefined);

    // readSkillPreview works for plugin-only skills and blocks traversal names
    const paths = resolvePaths(home, "");
    assert.equal(
      readSkillPreview("plug-only", plugOnly!, paths),
      "# plug-only preview\n",
    );
    assert.equal(readSkillPreview("../etc/passwd", plugOnly!, paths), null);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("detects dualEntity, nestedDuplicate, notInCC suppression, and codex-only preview", () => {
  const home = makeHome();
  try {
    // dualEntity + nestedDuplicate
    writeFile(
      path.join(home, ".agents", "skills", "messy-skill", "SKILL.md"),
      "# messy agents\n",
    );
    writeFile(
      path.join(home, ".agents", "skills", "messy-skill", "messy-skill", "SKILL.md"),
      "# nested copy\n",
    );
    writeFile(
      path.join(home, ".claude", "skills", "messy-skill", "SKILL.md"),
      "# messy claude\n",
    );

    // notInCC: one regular, one ignored via .skd-ignore-notcc, one source-command-*
    writeFile(
      path.join(home, ".agents", "skills", "missing-cc", "SKILL.md"),
      "# missing-cc\n",
    );
    writeFile(
      path.join(home, ".agents", "skills", "ignored-cc", "SKILL.md"),
      "# ignored-cc\n",
    );
    writeFile(
      path.join(home, ".agents", "skills", "source-command-foo", "SKILL.md"),
      "# source-command-foo\n",
    );
    writeFile(
      path.join(home, ".agents", ".skd-ignore-notcc"),
      "# comment line\nignored-cc\n",
    );

    // Codex-only skill
    writeFile(
      path.join(home, ".codex", "skills", "codex-only", "SKILL.md"),
      "# codex-only preview\n",
    );

    const res = scan({ home, envRepos: "" });
    const byName = new Map(res.skills.map((s) => [s.name, s]));

    const messy = byName.get("messy-skill");
    assert.equal(messy?.origin, "local");
    assert.equal(messy?.health.dualEntity, true);
    assert.equal(messy?.health.nestedDuplicate, true);

    assert.equal(byName.get("missing-cc")?.health.notInCC, true);
    assert.equal(byName.get("ignored-cc")?.health.notInCC, undefined);
    assert.equal(byName.get("source-command-foo")?.health.notInCC, undefined);

    const codexOnly = byName.get("codex-only");
    assert.equal(codexOnly?.origin, "tool-managed");
    assert.equal(
      readSkillPreview("codex-only", codexOnly!, resolvePaths(home, "")),
      "# codex-only preview\n",
    );
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
