# laohan-skillsdoctor

> A local, read-only **health & runtime-evidence dashboard for AI Agent Skills** — inspect where every skill in your Claude Code / Codex / Antigravity / Paseo (`~/.agents/skills`) setup comes from, catch dangling symlinks, repo drift, and plugin copy pollution, and verify what hosts actually see and invoke.

[简体中文](./README.md) · **English** · [laohan-skills](https://github.com/hanzhcn/laohan-skills) · [Website (laohan.ai)](https://laohan.ai) · [Prompt Cheat Sheet](https://prompt.hanzhenhua.com) · [Digital Human Studio](https://a.hanzhenhua.com)

> Formerly `skill-doctor`, renamed to `laohan-skillsdoctor` in October 2026.

---

## Why

After a few weeks with Claude Code, Codex, `npx skills add`, and marketplace plugins, `~/.agents/skills` and `~/.claude/skills` quickly accumulate dozens or hundreds of skills from mixed origins — along with silent failure modes:

- **Dangling symlinks**: uninstalled or renamed skills leaving broken bridges behind
- **Drift & broken links**: local copies that were meant to be symlinked to your Git skill repo silently diverging from upstream
- **Plugin copy pollution**: copies of plugin-bundled skills dumped into global directories (identical or silently modified)
- **Dual entities & nested duplicates**: real directories duplicated in both `agents` and `claude`, or `<name>/<name>/SKILL.md` causing double injection in Codex
- **Installed ≠ visible ≠ invoked ≠ effective**: files on disk prove nothing about whether a host actually loads a skill or whether it succeeds in real tasks

Most skill managers focus on publishing or tagging. `laohan-skillsdoctor` focuses purely on **read-only diagnostics and evidence-based runtime verification**.

---

## 30-Second Quick Start

```bash
git clone https://github.com/hanzhcn/laohan-skillsdoctor.git
cd laohan-skillsdoctor
npm install
npm run dev
# Open http://127.0.0.1:3000
```

### Optional Configuration (Works Out of the Box)

- **Zero-config Git repo detection**: Any skill symlink pointing inside a local Git repository (auto-detected by walking up to `.git`) is automatically classified as `git-repo` with the repository name.
- **Drift & unlinked-copy tracking (`SKILLSDOCTOR_REPOS`)**: Pass a comma-separated list of local Git skill repositories to detect real local copies that should have been symlinked (`brokenLink`) and inspect live `SKILL.md` diffs (`drift`). Both `<repo>/<name>/SKILL.md` and `<repo>/skills/<name>/SKILL.md` layouts are supported:
  ```bash
  SKILLSDOCTOR_REPOS=~/my-skills,~/work/team-skills/skills npm run dev
  ```
- **Suppress intentional `notInCC` alerts**: Put one skill name per line (`#` comments supported) in `~/.agents/.skd-ignore-notcc`.

> **Security boundary**: Binds to `127.0.0.1` by default. All API endpoints validate `Host`, port, `Origin`, and cross-site headers. The web UI is strictly read-only — it never modifies files or host configs, never calls models, never executes skills, and never exposes chat content, chain-of-thought, or command output.

---

## Features

### 1. Filesystem & Origin Health Check

- **7 universal origin categories**:
  - **Local Git Repo (`git-repo`)**: symlinked into any local Git repo or matching a `SKILLSDOCTOR_REPOS` repo
  - **npx (`npx`)**: tracked in `~/.agents/.skill-lock.json`
  - **Plugin (`plugin`)**: declared by plugins in `~/.claude/plugins/installed_plugins.json` (respects custom `.claude-plugin/plugin.json` `skills` paths with path-containment checks; plugins with >20 skills collapse by default)
  - **Tool-Managed (`tool-managed`)**: managed by Codex, Paseo plugins, or standalone tool install locations
  - **Local Entity (`local`)**: standalone real directories under `~/.agents/skills/`
  - **OpenClaw (`openclaw`)**: skills from `~/.openclaw/skills/` (hidden automatically when count is 0)
  - **Orphan (`orphan`)**: dangling links or unowned stray directories
- **7 health checks**:
  - `dangling` — broken symlinks across `agents`, `claude`, `codex`, and `openclaw`
  - `notInCC` — present in `~/.agents/skills` but missing a bridge in `~/.claude/skills` (filesystem check only; exempts `source-command-*` and `~/.agents/.skd-ignore-notcc`)
  - `duplicateCopy` — real local copy colliding with a plugin skill (reports whether `SKILL.md` is byte-identical or diverged)
  - `drift` — line diff between a local copy and its matching configured Git repo
  - `brokenLink` — real local copy instead of a symlink for a skill present in a configured Git repo
  - `dualEntity` — real directories in both `agents` and `claude`
  - `nestedDuplicate` — nested `<name>/<name>/SKILL.md` causing duplicate injection in Codex
- **Interactive UI**: clickable origin cards and health-issue filter pills, real-time search across names/repos/paths/issues, and a detail dialog with path status, npx lock metadata, drift diffs, and cross-host `SKILL.md` previews.

### 2. Runtime Evidence & Scenario Verification

The top panel separates filesystem presence from runtime proof across three independent layers:

| Layer | Evidence Source | Explicit Non-Claims |
|-------|-----------------|---------------------|
| **Host Visibility** | Codex native `app-server` `initialize` / `skills/list` protocol (listed, disabled, not-listed, probe error) plus historical injected skill records | Reachable on disk ≠ injected into the active session; one directory's catalog ≠ other projects |
| **Real Invocations** | Claude `Skill` calls and structured `Read` tool calls correlated with tool results, deduplicated per host/session/call ID | Chat mentions and shell/`exec` reads are not guessed as invocations; ambiguous multi-version names are not split |
| **Effective Execution** | Local verification receipts bound to real invocation, loaded body hash, current `SKILL.md` SHA-256, scenario, and check exit status | Covers only the tested scenario; editing scripts/references without changing `SKILL.md` requires re-verifying |

Sort by invocation/read count, filter by load errors or failed/stale scenario checks, and inspect 7 / 30 / 90-day windows. Scan budgets (20s / 1 GiB / 3000 log files / 8 MiB per line; 3s / 10,000 dirs / 64 levels; 30s merge cache) always disclose partial coverage instead of treating missing logs as non-use.

#### Recording a Scenario Verification Receipt (CLI)

After using a skill in your host, run your chosen validation command with the observed session ID, call ID, and absolute `SKILL.md` path:

```bash
npm run verify:skill -- --help
npm run verify:skill -- \
  --skill /absolute/path/to/SKILL.md \
  --host claude --session SESSION_ID --call CALL_ID \
  --scenario "Concrete acceptance condition verified for this output" \
  --check-name "Regression check" \
  --timeout-seconds 60 \
  -- npm test
```

The Web API never runs commands. `verify:skill` runs directly without shell expansion, requires an exact match between the loaded body and current `SKILL.md`, enforces timeout + process-group cleanup, and writes receipts to `~/.agents/skillsdoctor/evidence/` without storing command arguments or stdout/stderr.

---

## Development & Verification

```bash
npm test         # 30 unit tests (scanner/health + runtime security/logs/validation)
npm run lint     # ESLint
npm run build    # Next.js 16 production build
```

**Tech stack**: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · shadcn/ui

---

## More Public Projects by 老韩AI

| Project | Description | Link |
|---------|-------------|------|
| **laohan-skills** | 9 curated, standalone Agent Skills distilled from daily workflows (multi-platform media/text acquisition, spoken-script creation, compliance check, B-roll sourcing, voice assets, scoring, technical verification) | [github.com/hanzhcn/laohan-skills](https://github.com/hanzhcn/laohan-skills) |
| **laohan.ai** | Official website — AI growth & automated acquisition/conversion workflows | [laohan.ai](https://laohan.ai) |
| **Digital Human Video Agent** | AI spoken-video production tool for creators and teams | [a.hanzhenhua.com](https://a.hanzhenhua.com) |
| **laohan-prompts** | 38 production-tested structured prompts with live search & one-click copy | [prompt.hanzhenhua.com](https://prompt.hanzhenhua.com) · [GitHub](https://github.com/hanzhcn/laohan-prompts) |

---

## License

MIT
