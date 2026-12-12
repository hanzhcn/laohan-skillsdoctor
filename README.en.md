# laohan-skillsdoctor

## Runtime evidence

The dashboard separates filesystem health, host visibility, structured invocation records, and scenario validation. Codex visibility comes from the local app-server `initialize` / `skills/list` protocol without starting a model turn. Claude's current global entry configuration and historical injected skill bodies are reported separately; configuration reachability is not proof of current model visibility.

Claude `Skill` calls and structured file reads are correlated with results and deduplicated per host/session/call ID. Ordinary mentions, implicit use and shell-embedded reads are not counted. Missing, malformed, oversized or budget-truncated logs remain explicitly unverified. Runtime support currently covers Claude Code and Codex; other hosts retain filesystem checks only.

Sort by invocation and read count to find frequently used entries. Counts include failed and pending attempts that the available logs can attribute to each host and skill. Filter separately for any load error or for a failed or timed-out latest scenario check.

An effective-execution indicator requires a local scenario-validation receipt tied to the current `SKILL.md` hash and a successfully loaded matching skill body. Run `npm run verify:skill -- --help` after using a skill, then supply the observed session/call IDs and your chosen validation program. The Web API never executes commands. Receipts retain the scenario, timestamps, exit status and hashes. Command arguments and output stay out of the receipt. Changes to `SKILL.md` invalidate previous receipts. Changes to scripts or reference files alone leave receipts unchanged, so rerun the affected scenarios. A passing result only covers the scenario tested.

The app binds to `127.0.0.1` by default. Runtime scanning is read-only and does not call models, change host configuration, or install hooks. Tests: `npm test`, `npm run lint`, `npm run build`.

> Formerly `skill-doctor`, renamed to `laohan-skillsdoctor` in October 2026.

> A **skill health dashboard** for Claude Code / Codex / OpenClaw — see at a glance where your skills come from and whether any are polluted, drifting, or orphaned.

[中文](./README.md) · English

## Why

After using Claude Code / OpenClaw for a while, `~/.agents/skills` and `~/.claude/skills` accumulate hundreds of skills from all directions: ones you wrote yourself, ones installed via `npx skills add`, ones bundled with plugins like ECC, ones shipped with OpenClaw… Some operation may also dump a batch of **plugin skill copies** into them (pollution), or a self-built skill's local copy may **drift both ways** against its git repo (you changed local but never pushed; the repo changed but you never pulled, so CC keeps reading the stale version).

Existing skill managers (jiweiyeah/Skills-Manager and friends) are all about "publishing to a registry" or "tagging by hand". **None of them automatically classify by source or detect pollution, drift, and orphans.** laohan-skillsdoctor turns that audit logic into a product.

## Features

- **Automatic source classification**: self-built (laohan/cheat) / dbskill / tool-managed / governance entity / npx / plugin copy / OpenClaw / orphan — clear at a glance
- **Health checks**:
  - 🔴 Dangling symlink
  - 🔴 Invisible to CC (exists under agents but missing under claude; `source-command-*` and a custom ignore list are exempt)
  - 🟡 Plugin copy (same name as a plugin skill, SKILL.md flagged as identical or different)
  - 🟡 Duplicate entity (real entities under both agents and claude — a breeding ground for drift)
  - 🟡 Drift (SKILL.md diff between a self-built skill's local copy and its git repo)
  - 🟡 Unlinked copy (a self-built skill exists as a real copy instead of a symlink to its git repo; flagged only when the git repo has a same-named skill — governance entities are not flagged)
- **Detail view**: agents / claude / codex path status, npx lockfile metadata, original plugin path, drift diff, SKILL.md preview

## Install

```bash
git clone https://github.com/hanzhcn/laohan-skillsdoctor.git
cd laohan-skillsdoctor
npm install
npm run dev
# open http://localhost:3000
```

Runs entirely locally. It scans your skills directories read-only and never modifies any file.

## Data Sources

| Source | Path |
|--------|------|
| agents real files | `~/.agents/skills/` |
| CC bridge layer | `~/.claude/skills/` |
| npx lockfile | `~/.agents/.skill-lock.json` |
| Plugin manifest | `~/.claude/plugins/installed_plugins.json` |
| Self-built git | `~/Documents/laohan-skills/` |
| cheat git | `~/Documents/cheat-on-content/skills/` |
| dbskill git | `~/Documents/dbskill/skills/` |
| Codex | `~/.codex/skills/` |
| OpenClaw | `~/.openclaw/skills/` |

> The three self-built repo paths mirror the author's local layout; edit them in `lib/paths.ts` if yours differ. When a directory is missing, the related classification, drift, and unlinked-copy checks are skipped silently.

## Classification Rules

1. Present only in the OpenClaw / Codex layer → shipped with OpenClaw / tool-managed (Codex install location)
2. symlink points to `Documents/laohan-skills` → self-built laohan
3. symlink points to `cheat-on-content` → self-built cheat
4. symlink points to `.openclaw/skills` → OpenClaw
5. symlink points to `.claude/skills`, `.codex/skills`, or `paseo-plugins` → tool-managed
6. `dbs*` and a same-named skill exists in the dbskill repo → dbskill
7. Recorded in `.skill-lock.json` → npx
8. Same name as some plugin's `skills/` → plugin copy
9. agents real entity: `laohan-*` → self-built laohan (governance entity), `cheat-*` → self-built cheat, everything else → governance entity
10. None of the above → orphan ⚠️

## Tech Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · shadcn/ui

## Roadmap

- [x] Read-only health check (scan / classify / health check / details)
- [ ] Write operations (delete copies / convert to symlink / sync repo, with double confirmation)
- [ ] Update detection (git fetch / skillFolderHash comparison)
- [ ] Tauri desktop packaging

## License

MIT
