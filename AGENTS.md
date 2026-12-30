<!-- BEGIN:nextjs-agent-rules -->

全局开发准则与复核分级见 `~/.agents/AGENTS.md`。
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## 项目说明与接续

- **定位**：本地只读 AI Agent Skills 文件体检与运行证据仪表盘（Next.js 16 + React 19 + TypeScript + Tailwind 4 + shadcn/ui）。
- **接续**：先读 `~/.agents/AGENTS.md` 与 `STATUS.md`；进度写 `STATUS.md`，详细审计回执放 `docs/handoff/`。
- **一键自验**：`npm test && npm run lint && npm run build`。
- **集成策略（D-SOLO-DIRECT-20261107）**：`canonical=main`，`integration=direct`（机器声明见 `.governance/project.json`）。单人项目通过完整自验后直接合入/提交 `main` 并推送已授权远端；安全门禁以本机启用的 `.githooks/*` 为准。决策回执见 [RECEIPT.md](docs/handoff/SOLO-DIRECT-20261107/RECEIPT.md)。
