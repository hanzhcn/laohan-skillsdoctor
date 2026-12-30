# STATUS — 工程任务接续

## 当前任务

无本轮待续治理任务。PR #1 已于 2026-11-17 完成 direct 集成（见流水）；业务验收边界仍按原历史记录。

## 近期流水

**2026-12-30·开源对外体检优化与文档重写。** 针对对外公开仓库系统排查并修复：① 通用化来源分类（移除已退役私人仓 `cheat-on-content`/`dbskill` 硬编码，收敛为 7 类通用来源，支持向上探测 `.git` 零配置识别任意本地 Git 仓 + `SKILLSDOCTOR_REPOS` 自定义漂移比对仓，同步解决 `laohan-devrules` 被误归孤儿问题）；② 修复 `lib/scanner.ts` 漏过滤失效断链 bug（本机实测立现 `~/.openclaw/skills` 下 35 条真实断链）、补齐 `codex`/`openclaw` 断链检查、插件清单对齐 `.claude-plugin/plugin.json` 并加路径越界保护、多宿主/插件 `SKILL.md` 预览兜底、`duplicateCopy` 排除同真实文件软链；③ 升级前端交互（修复健康徽章固定红色 bug、来源卡片与健康标签点击联动筛选、主表实时搜索、自动隐藏为 0 的 OpenClaw、移除 `ECC` 硬编码与 5 个模板 SVG）；④ 新增 `tests/scanner-health.test.mts` 隔离单测，重写中英文 `README` 并更新 GitHub 仓库简介/官网/标签。

**2026-12-12·运行证据支持按调用与读取合计排序，区分最近场景验收失败与加载失败。** 仅调整页面展示并说明版本比对只覆盖 `SKILL.md`。保留默认顺序、采集范围和验收判定。26 项测试、lint 与构建通过。Playwright 用受控样例核实两类失败、交叉筛选、顺序恢复及窄屏布局，真实本机接口验证排序与恢复。真实日志覆盖有限，验收失败分支使用样例验证。

**2026-11-17·PR #1 运行证据功能已集成 main（direct 合同闭环）。** 收尾审计窗口执行：本地复验全过（`npm test` 26/26、lint 0、build 0）→ 独立对抗复审（GLM 满配 TOOLED 窗口，34 断言+9 项 HTTP 实测：伪装 Host×4/Next 规范化差异/跨源/origin:null/端口错配全 403、IPv6 疑点实测排除、验收绑定 12 反例全 fail-closed、正例真通过；结论 0×P0-P2、3×P3 观察项不阻塞；[复审回执](docs/handoff/review-pr1-runtime-evidence-20261117.md)）→ 本地合并（与 main 的 origin-meta/STATUS 冲突语义融合：保留 nestedDuplicate 检查项+采用 PR 的 notInCC 文案）→ push。至此该功能经 Hy3（PR 时）+GLM（本次）两轮异模型复核。PR #1 随 push 自动标记 merged，远端分支已删。

**2026-11-07·SOLO-DIRECT-20261107 已集成。** 本人单人项目main/direct合同与机器声明已落地，真实完成门通过；检查与满配独立对抗齐，任务分支/worktree/业务验证和发布边界保留。仅治理变更，无业务部署；[完整回执](docs/handoff/SOLO-DIRECT-20261107/RECEIPT.md)。

**2026-10-24·运行证据检查。** Claude/Codex 可见、调用/加载、指定场景验收分层落地，26 正反例与生产 API/UI 验证通过，不同模型复核完成；完整回执见 `docs/handoff/SKILLS_DOCTOR_RUNTIME_20261024.md`。该功能已随 2026-11-17 PR 集成收编。

**2026-10-21·image-use 归属修正（use-family 安装位形态）。** Jeffrey 澄清 image-use 是其 codex 生图唯一方法、不可删。复核链路：真身 `~/.agents/use-family/image-use`（独立 git 仓 leeguooooo/image-use），三侧桥接齐全（claude→agents→use-family 穿透 + codex 直指真身），此前 eza ls 显示误导肉眼判为实体孤儿。classify 反向链分支补 `.agents/use-family` 安装位特征（第六种真身位置，与 paseo-plugins 同性质：安装位真身原地更新）。实测 orphan 0（全生态 577 零孤儿）、tool-managed 10。链路零改动（生图功能未触碰）。

**2026-10-21·形态判定重构 + 双生态盲区补强（commit 641c8f3 + 本批）。** 主会话 Claude（Jeffrey 指派）。① 前批 GOVERNED_SKILLS 硬编码名单（仅 3 项）+ 名字前缀法不完备，glm-chat/deepseek-chat 等治理 skill 仍掉 orphan 被当清理候选——重构为按形态判定：agents 实体+非 lock/plugin → governed（治理·正常）或自研治理仓实体（laohan-/cheat- 前缀）；lock/plugin 判定提前修掉 npx 真身被前缀分支误吞的顺序 bug；brokenLink 收紧为"agents 实体+git 仓同名并存"（真双份漂移源），治理真身不报。实测 orphan 91→1（仅 image-use 独立 git clone 真孤儿）。② 生态操作：按体检结果补桥 4 个（dbs-content-value/laohan-duopingtai/laohan-jiaozhun/ui-sketcher，claude→agents 相对链，系统确认即时生效）；source-command-*×51 拍板不桥（自述宿主能力未验证+ECC 命令重复，桥接徒增污染）。③ 盲区补强：scanner names 收集增 openclawSkills/codexSkills（README 承诺 OpenClaw 双生态但 33 个 openclaw 独有 + 1 个 codex 独有 playwright 原不可见），classify 增单宿主独有分支（openclaw-独有/codex-独有），types/scanner 增 openclaw PathInfo；notInCC 抑制机制落地（内置 source-command- 前缀 + 外部名单 ~/.agents/.skd-ignore-notcc）。验证：tsc 零错误；dev 实测总数 544→577、openclaw 15→47、tool-managed 8→9、notInCC 51→0（全量=source-command×51 正确抑制，算术闭合 56=1adapters+4已桥+51）；handoff duplicateCopy（claude-mem 插件副本内容不一致）持续检出。dev 已停。遗留观察：image-use（独立 git clone v0.34.0）归 orphan 属知情提示，是否纳入登记体系由 owner 定。

**2026-10-21·分类模型修复（classify 三新形态 + codex 数据源 + brokenLink）。** 主会话 Claude（S8169 评估续接）。修复背景：规则基线停留 skills.md v1.3，不认识反向链/治理仓实体/dbskill 三种 6 月后新形态，91 个孤儿中大半误报。改动 9 文件：types（Origin 增 dbskill/tool-managed，Health 增 brokenLink，Skill 增 codex PathInfo）、paths（增 dbsRepo/codexSkills）、classify（重构判定链：repo 链接→工具管理反向链（含 paseo-plugins/codex 真身路径）→dbskill（dbs 前缀+repo 存在）→治理仓实体白名单→链断自研副本（前缀+agents real）→lock/plugin→orphan；导出 GOVERNED_SKILLS/repoForOrigin）、health（isBrokenLink：自研 agents 实体=链断（治理仓白名单豁免）；drift 重构为仅实体副本 vs repo diff，扩展覆盖 cheat-on-content；driftDiff 签名增 origin）、scanner（codex PathInfo 采集 + summarize 新 origin/health 计数）、origin-meta（新 origin/brokenLink 标签）、page.tsx（8 卡片/3 新 tab/codex 列/链断副本统计）、skill-detail（codex 状态格）、API skill route（driftDiff 新签名）。验证：tsc --noEmit 零错误；npm run build 全过（lint 预存 2 个 react-hooks/set-state-in-effect 错误与本次无关未动）；dev 实测 /api/scan：orphan 91→60（残留全部为 source-command-*×52 真野生副本 + 8 个 agents real/claude symlink 野生形态），新增 dbskill 34/tool-managed 8（paseo×6+ui-sketcher+paseo-progress）/brokenLink 9（治理系列实体副本，与 84378 定性一致——真实卫生问题非误报）；详情 API codex 字段正常；Paseo 浏览器 DOM 快照验证 8 卡片/新 tab/codex 列/健康徽章全部渲染。dev 已停，恢复按 skill-doctor.md 规则启动。已知未做（原方案 ④）：notInCC 白名单机制（Codex 专用 skill 甄别）——当前 notInCC 55 中 52 个是 source-command 孤儿的伴生告警，先修孤儿归属即可大幅收敛，未单独建白名单。

**2026-10-21·治理入口补齐。** 保留 Next.js 注意事项和 CLAUDE.md 指针，追加 STATUS 接续及项目合同 TODO；未改产品代码或声明业务构建/部署通过。

## 历史索引

无；后续详细回执按需写 docs/handoff/。
