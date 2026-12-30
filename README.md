# laohan-skillsdoctor

> 本地只读的 **AI Agent Skills 体检与运行证据仪表盘** —— 面向 Claude Code / Codex / Antigravity / Paseo 等兼容 `~/.agents/skills` 的生态，一眼看清你的 skills 来自哪里、有没有断链/漂移/副本污染，以及到底有没有被宿主真实看到、调用并跑通。

**简体中文** · [English](./README.en.md) · [laohan-skills 技能包](https://github.com/hanzhcn/laohan-skills) · [官网 laohan.ai](https://laohan.ai) · [提示词速查](https://prompt.hanzhenhua.com) · [数字人智能体](https://a.hanzhenhua.com) · 抖音「**老韩AI**」

> 原名 `skill-doctor`，2026-10 起更名为 `laohan-skillsdoctor`。

---

## 为什么做这个工具？

用 Claude Code、Codex 或各类 Agent 宿主一段时间后，`~/.agents/skills` 和 `~/.claude/skills` 很容易堆出几十甚至上百个 skill，来源混杂：自己用 Git 维护的、`npx skills add` 装的、插件市场自带的、某个宿主自动托管的……很快就会踩到一堆隐蔽问题：

- **失效断链（dangling symlink）**：旧 skill 删了或改名了，桥接目录里还留着死链接，平时肉眼根本发现不了
- **内容漂移与链断副本（drift / brokenLink）**：本应软链到 Git 仓的 skill 变成了实体副本——你改了本地没提交，或拉了仓库但宿主一直在读旧副本
- **插件副本污染（duplicateCopy）**：插件本身已提供某 skill，全局目录又被塞进一份同名副本（甚至已被改得和插件原件不一致）
- **双份实体与嵌套残留（dualEntity / nestedDuplicate）**：`agents` 和 `claude` 各存一份实体，或者目录里套了一层 `<name>/<name>/SKILL.md` 导致 Codex 递归扫描双重注入
- **“装了 ≠ 模型看见 ≠ 真用上 ≠ 真有效”**：目录里有文件不代表宿主当前加载了它，更不代表它在实际任务里真的调用成功并产出合格结果

现成的 skill 管理器大多侧重“入库分发”或“手动打标签”。`laohan-skillsdoctor` 只做一件事：**本地只读体检 + 基于证据的运行态核验**。

---

## 30 秒本地启动

```bash
git clone https://github.com/hanzhcn/laohan-skillsdoctor.git
cd laohan-skillsdoctor
npm install
npm run dev
# 浏览器打开 http://127.0.0.1:3000
```

### 可选配置（零配置也可直接用）

- **自动识别任意本地 Git 仓**：只要你的 skill 是软链指向任意本地 Git 仓库（向上自动探测 `.git`），无需任何配置即可归类为「本地 Git 仓」并显示仓库名。
- **指定漂移比对仓（`SKILLSDOCTOR_REPOS`）**：如果你希望进一步检测「本地实体副本忘记软链回某几个 Git 仓（`brokenLink`）」并生成 `SKILL.md` 差异 diff（`drift`），启动时传入逗号分隔路径即可（支持 `<repo>/<name>/SKILL.md` 与 `<repo>/skills/<name>/SKILL.md` 两种目录结构）：
  ```bash
  SKILLSDOCTOR_REPOS=~/my-skills,~/work/team-skills/skills npm run dev
  ```
- **忽略有意不桥接 CC 的条目**：在 `~/.agents/.skd-ignore-notcc` 中每行写一个 skill 名（支持 `#` 注释），即可抑制对应的 `CC缺桥接入口` 提醒。

> **安全边界**：默认仅绑定 `127.0.0.1`，所有 API 严格校验 `Host`、端口、`Origin` 与跨站标记；网页全程**只读扫描**，不改任何文件、不改宿主配置、不调模型、不自动执行任何技能脚本，也不向前端返回聊天正文、思维链或命令输出。

---

## 核心能力

### 1. 文件与来源体检

#### 自动来源分类（7 类通用归属）

| 来源 | 说明 |
|------|------|
| **本地 Git 仓** (`git-repo`) | 软链指向任意本地 Git 仓，或与 `SKILLSDOCTOR_REPOS` 配置仓同名的本地副本（附带仓库名标签） |
| **npx 安装** (`npx`) | 在 `~/.agents/.skill-lock.json` 有登记记录，详情可查来源仓与安装/更新时间 |
| **插件自带/副本** (`plugin`) | 在 `~/.claude/plugins/installed_plugins.json` 的插件目录中声明的 skill（兼容 `.claude-plugin/plugin.json` 自定义 `skills` 路径），按插件分组且 >20 项默认折叠 |
| **工具/宿主托管** (`tool-managed`) | 由 Codex、Paseo 插件或独立工具安装位托管的反向软链 / 单宿主条目 |
| **本地实体** (`local`) | 直接存放在 `~/.agents/skills/` 的本地自建实体目录 |
| **OpenClaw** (`openclaw`) | 来自 `~/.openclaw/skills/` 的条目（本机无 OpenClaw 条目时自动隐藏，不占界面） |
| **孤儿** (`orphan`) | 失效断链、仅游离在单层目录等无法归属的异常条目 |

#### 7 项文件层健康检查

- **失效链接 (`dangling`)**：覆盖 `agents` / `claude` / `codex` / `openclaw` 四层，断链不再被静默漏扫
- **CC 缺桥接入口 (`notInCC`)**：`~/.agents/skills` 存在但 `~/.claude/skills` 缺失（支持 `source-command-*` 内置豁免与 `.skd-ignore-notcc` 自定义名单；仅文件层提示，不据此推断模型不可见）
- **插件副本 (`duplicateCopy`)**：与已装插件自带 skill 同名且非同一真实文件，自动比对 `SKILL.md` 是「逐字一致」还是「有差异」
- **内容漂移 (`drift`)**：本地实体副本与已配置 Git 仓的 `SKILL.md` 存在行数差异，详情弹窗可直接查看 diff
- **链断副本 (`brokenLink`)**：已配置 Git 仓存在同名 skill，但本地以实体副本存放而非软链
- **双份实体 (`dualEntity`)**：`agents` 与 `claude` 两处都是实体目录，极易双向漂移
- **嵌套残留 (`nestedDuplicate`)**：目录内嵌 `<name>/<name>/SKILL.md`，会导致 Codex 递归扫描双重注入

#### 交互体验

- 点击任意**来源汇总卡片**或**健康问题标签**可直接联动筛选列表
- 支持按技能名、Git 仓库名、npx 来源、软链路径、健康问题关键字**实时搜索**
- 点击任意行打开**详情弹窗**：展示各层路径与断链状态、`npx` 锁文件元数据、插件原件路径、漂移 diff，以及跨 `agents / claude / codex / openclaw / plugin` 的 `SKILL.md` 预览

---

### 2. 技能运行证据（宿主可见 · 真实调用 · 场景验收）

文件存在、甚至加载成功，都不能单独证明技能在真实任务里有效。仪表盘顶部将运行态证据拆成三层独立核验：

| 层级 | 证据来源与状态 | 明确不做的推断 |
|------|----------------|----------------|
| **宿主可见** | Codex 原生 `app-server` 的 `initialize` / `skills/list` 目录协议（区分列出、关闭、未列出、探测失败）；Claude / Codex 历史日志中的注入记录另列时间 | 目录可达 ≠ 当前会话已注入；单目录探测不代表其他项目一致 |
| **实际调用** | Claude `Skill` 调用、结构化 `Read` 调用与对应 tool result；按宿主/会话/调用 ID 去重，区分加载成功、失败、待确认与无结果 | 聊天提及不算调用；Codex Shell/`exec` 内读取不猜作调用；同名多版本不强行分摊 |
| **有效执行** | 绑定真实调用、加载正文、当前 `SKILL.md` SHA-256、具体场景与本地验收程序结果的验收回执 | 一次验收只覆盖对应场景；版本校验仅覆盖 `SKILL.md`，修改脚本/参考资料需重验 |

- 支持按**调用与读取次数从多到少**排序，支持筛选「有加载失败」「最近场景验收失败」「旧验收已过期」等状态，支持最近 `7 / 30 / 90` 天窗口。
- 扫描受严格预算保护（日志 20 秒 / 1 GiB / 3000 文件 / 单行 8 MiB；目录遍历 3 秒 / 10000 目录 / 64 层；刷新缓存 30 秒），超限或坏行会明确标示“部分覆盖”，绝不把零记录误判成未使用。

#### 记录一次场景验收（CLI）

先在宿主真实使用技能，在详情中复制会话 ID、调用 ID 与技能绝对路径，再运行你选择的验收命令：

```bash
npm run verify:skill -- --help
npm run verify:skill -- \
  --skill /absolute/path/to/SKILL.md \
  --host claude --session SESSION_ID --call CALL_ID \
  --scenario "本次任务产物满足的具体验收条件" \
  --check-name "项目回归检查" \
  --timeout-seconds 60 \
  -- npm test
```

> Web API 绝不执行命令；该 CLI 仅在终端手动运行时直接执行指定程序（不经 shell 展开），校验加载正文与当前 `SKILL.md` 完全一致后才记录，结果保存到 `~/.agents/skillsdoctor/evidence/`（只存场景、时间戳、退出状态与哈希，不保存命令参数或输出正文）。

---

## 数据源与分类规则

| 数据源 | 默认路径 |
|--------|----------|
| agents 真身层 | `~/.agents/skills/` |
| Claude Code 桥接层 | `~/.claude/skills/` |
| Codex 目录 | `~/.codex/skills/` |
| OpenClaw 目录（可选） | `~/.openclaw/skills/` |
| npx 锁文件 | `~/.agents/.skill-lock.json` |
| Claude 插件清单 | `~/.claude/plugins/installed_plugins.json` |
| CC 忽略名单（可选） | `~/.agents/.skd-ignore-notcc` |
| 本地 Git 漂移比对仓（可选） | 环境变量 `SKILLSDOCTOR_REPOS`（逗号分隔） |

分类优先级：
1. 单宿主独有（仅 OpenClaw 或仅 Codex 存在）→ `openclaw` / `tool-managed`
2. 有效软链指向 OpenClaw / 宿主及工具托管安装位（`.claude/skills`、`.codex/skills`、`paseo-plugins`、`.agents/use-family`）/ 任意本地 Git 仓（配置仓或向上自动探测 `.git`）→ `openclaw` / `tool-managed` / `git-repo`
3. 命中 `.skill-lock.json` 或插件清单 → `npx` / `plugin`
4. `agents` 实体目录：若在配置 Git 仓存在同名 `SKILL.md` → `git-repo`（并标 `brokenLink` / `drift`）；否则 → `local`
5. 以上均不满足（如失效软链、游离目录）→ `orphan`

---

## 开发与自验

```bash
npm test         # 30 项单测（文件扫描/健康检查 + 运行态安全/日志解析/验收回执）
npm run lint     # ESLint 检查
npm run build    # Next.js 16 生产构建验证
```

**技术栈**：Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · shadcn/ui

---

## 更多老韩AI 开源与公开项目

如果你也在折腾 AI Agent、内容自动化或获客增长，欢迎顺手看看我在持续公开维护的其他项目：

| 项目 | 简介 | 入口 |
|------|------|------|
| **laohan-skills** | 我自己高频在用的 9 个独立 Agent Skills：全平台内容下载与离线转录、口播创作引擎、抖音合规审查、B-roll 素材供应、数字人音色资产、爆款盲评校准、技术三路核验等，拆箱即用 | [github.com/hanzhcn/laohan-skills](https://github.com/hanzhcn/laohan-skills) |
| **老韩AI 官网** | 「一个 BOT 获客，一个 BOT 成交」—— AI 自动化获客与成交增长方法论与产品矩阵 | [laohan.ai](https://laohan.ai) |
| **数字人口播智能体** | 「少一点重复拍摄，多一点爆款复刻」—— 面向创作者与团队的数字人口播短视频生产工具 | [a.hanzhenhua.com](https://a.hanzhenhua.com) |
| **老韩提示词库** | 38 份真实业务打磨出的结构化提示词，支持在线分类检索与一键复制 | [prompt.hanzhenhua.com](https://prompt.hanzhenhua.com) · [GitHub](https://github.com/hanzhcn/laohan-prompts) |

更多实战演示欢迎在抖音 / B站搜索「**老韩AI**」，或访问我的 [GitHub 主页](https://github.com/hanzhcn)。

---

## License

MIT
