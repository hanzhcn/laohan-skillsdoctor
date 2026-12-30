"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { RefreshCw, Stethoscope } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OriginBadge, HealthBadges } from "@/components/badges";
import { SkillDetail } from "@/components/skill-detail";
import { RuntimePanel } from "@/components/runtime-panel";
import { HEALTH_META, ORIGIN_META, healthItems } from "@/lib/origin-meta";
import type {
  Health,
  Origin,
  PathInfo,
  ScanResult,
  Skill,
} from "@/lib/types";

const ORIGIN_ORDER: Origin[] = [
  "git-repo",
  "npx",
  "plugin",
  "tool-managed",
  "local",
  "openclaw",
  "orphan",
];

const HEALTH_ORDER: (keyof Health)[] = [
  "dangling",
  "notInCC",
  "duplicateCopy",
  "drift",
  "brokenLink",
  "dualEntity",
  "nestedDuplicate",
];

export default function Home() {
  const [data, setData] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState("all");
  const [healthFilter, setHealthFilter] = useState<keyof Health | "">("");
  const [search, setSearch] = useState("");

  const load = () => {
    setLoading(true);
    setErr(null);
    setRefreshKey((v) => v + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/scan", { signal: controller.signal })
      .then(async (r) => {
        const result = await r.json();
        if (!r.ok) throw new Error(result.error ?? "文件扫描失败");
        return result as ScanResult;
      })
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setErr(String(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  const skills = useMemo(() => data?.skills ?? [], [data]);
  const summary = data?.summary;
  const issues = summary?.healthIssues;

  const visibleOrigins = useMemo(
    () =>
      ORIGIN_ORDER.filter(
        (o) => !ORIGIN_META[o].optionalWhenZero || (summary?.byOrigin[o] ?? 0) > 0,
      ),
    [summary],
  );

  const issueCnt = useMemo(
    () => skills.filter((s) => Object.keys(s.health).length > 0).length,
    [skills],
  );

  const tabs = useMemo(
    () => [
      {
        key: "all",
        label: `全部 ${skills.length}`,
        filter: () => true,
      },
      ...visibleOrigins.map((o) => ({
        key: o,
        label: `${ORIGIN_META[o].group} ${summary?.byOrigin[o] ?? 0}`,
        filter: (s: Skill) => s.origin === o,
      })),
      {
        key: "issues",
        label: `健康问题 ${issueCnt}`,
        filter: (s: Skill) => Object.keys(s.health).length > 0,
      },
    ],
    [skills.length, visibleOrigins, summary, issueCnt],
  );

  const effectiveTab = tabs.some((t) => t.key === activeTab) ? activeTab : "all";

  const matchSearch = (s: Skill, q: string) => {
    if (!q) return true;
    const hay = [
      s.name,
      ORIGIN_META[s.origin].label,
      s.originDetail?.repo,
      s.originDetail?.source,
      s.originDetail?.plugin,
      s.agents.target,
      s.claude.target,
      s.codex.target,
      ...healthItems(s.health).map((h) => `${h.label} ${h.detail ?? ""}`),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  };

  const open = (name: string) => {
    setSelected(name);
    setDetailOpen(true);
  };

  const selectOrigin = (o: Origin) => {
    setHealthFilter("");
    setActiveTab(o);
  };

  const selectHealth = (key: keyof Health) => {
    if (healthFilter === key && effectiveTab === "issues") {
      setHealthFilter("");
    } else {
      setHealthFilter(key);
      setActiveTab("issues");
    }
  };

  const q = search.trim().toLowerCase();

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Stethoscope className="h-7 w-7" />
          <div>
            <h1 className="text-2xl font-bold">laohan-skillsdoctor</h1>
            <p className="text-sm text-muted-foreground">
              文件体检 · 宿主可见 · 真实调用 · 场景验收
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw
            className={`mr-1 h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          刷新
        </Button>
      </header>

      <RuntimePanel />

      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">文件与来源体检</h2>
        {data && (
          <p
            className="text-xs text-muted-foreground"
            title={data.repos.length > 0 ? data.repos.join("\n") : undefined}
          >
            共 {data.summary.total} 项 ·{" "}
            {data.repos.length > 0
              ? `已纳管本地 Git 仓：${data.repos
                  .map((r) => r.split("/").filter(Boolean).slice(-2).join("/"))
                  .join("、")}`
              : "未显式配置本地 Git 仓（软链指向任意 Git 仓时自动识别；可用 SKILLSDOCTOR_REPOS 指定漂移比对仓）"}
          </p>
        )}
      </div>

      {err && <div className="mb-4 text-red-600">错误: {err}</div>}

      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {visibleOrigins.map((o) => {
            const active = effectiveTab === o;
            return (
              <Card
                key={o}
                role="button"
                tabIndex={0}
                onClick={() => selectOrigin(o)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectOrigin(o);
                  }
                }}
                className={`cursor-pointer transition-colors hover:bg-muted/40 ${
                  active ? "ring-2 ring-primary/50" : ""
                }`}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    {ORIGIN_META[o].label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tabular-nums">
                    {summary.byOrigin[o]}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {issues && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {issueCnt === 0 ? (
            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              未发现文件层问题；运行状态见上方证据
            </Badge>
          ) : (
            <Card className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <span className="font-medium">健康问题（点击筛选）：</span>
              {HEALTH_ORDER.map((k) => {
                const count = issues[k];
                if (!count) return null;
                const active = effectiveTab === "issues" && healthFilter === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => selectHealth(k)}
                    className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                      HEALTH_META[k].badge
                    } ${active ? "ring-2 ring-foreground/40" : "opacity-90 hover:opacity-100"}`}
                  >
                    {HEALTH_META[k].label} {count}
                  </button>
                );
              })}
              {healthFilter && (
                <button
                  type="button"
                  onClick={() => setHealthFilter("")}
                  className="text-xs text-muted-foreground underline hover:text-foreground"
                >
                  清除单项筛选
                </button>
              )}
            </Card>
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          aria-label="搜索文件体检列表"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索技能名、Git 仓库、npx 来源、软链路径或健康问题…"
          className="w-full max-w-md rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        {(search || healthFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setHealthFilter("");
            }}
          >
            重置筛选
          </Button>
        )}
      </div>

      <Tabs
        value={effectiveTab}
        onValueChange={(v) => {
          setActiveTab(v);
          if (v !== "issues") setHealthFilter("");
        }}
      >
        <TabsList className="h-auto flex-wrap">
          {tabs.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => {
          const filtered = skills.filter((s) => {
            if (!t.filter(s)) return false;
            if (t.key === "issues" && healthFilter && !s.health[healthFilter]) {
              return false;
            }
            return matchSearch(s, q);
          });
          return (
            <TabsContent key={t.key} value={t.key}>
              {t.key === "plugin" ? (
                <PluginGroups skills={filtered} onOpen={open} />
              ) : (
                <SkillTable skills={filtered} onOpen={open} />
              )}
            </TabsContent>
          );
        })}
      </Tabs>

      <SkillDetail
        name={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </main>
  );
}

function SkillTable({
  skills,
  onOpen,
}: {
  skills: Skill[];
  onOpen: (n: string) => void;
}) {
  const showOpenclaw = skills.some((s) => s.openclaw.state !== "absent");
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[24%]">name</TableHead>
            <TableHead>来源</TableHead>
            <TableHead>agents</TableHead>
            <TableHead>claude</TableHead>
            <TableHead>codex</TableHead>
            {showOpenclaw && <TableHead>openclaw</TableHead>}
            <TableHead>健康</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {skills.map((s) => {
            const subOrigin =
              s.origin === "git-repo"
                ? s.originDetail?.repo
                : s.origin === "npx"
                  ? s.originDetail?.source
                  : s.origin === "plugin"
                    ? s.originDetail?.plugin?.split("@")[0]
                    : undefined;
            return (
              <TableRow
                key={s.name}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => onOpen(s.name)}
              >
                <TableCell className="font-mono text-xs">{s.name}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <OriginBadge origin={s.origin} />
                    {subOrigin && (
                      <span
                        className="max-w-36 truncate font-mono text-[11px] text-muted-foreground"
                        title={subOrigin}
                      >
                        {subOrigin}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  <PathCell p={s.agents} />
                </TableCell>
                <TableCell className="font-mono text-xs">
                  <PathCell p={s.claude} />
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {s.codex.state === "absent" && s.agents.state !== "absent" ? (
                    <span
                      className="text-muted-foreground"
                      title="Codex 直接扫 ~/.agents/skills 全量，目录桥接非必需"
                    >
                      ✓ 经 agents
                    </span>
                  ) : (
                    <PathCell p={s.codex} />
                  )}
                </TableCell>
                {showOpenclaw && (
                  <TableCell className="font-mono text-xs">
                    <PathCell p={s.openclaw} />
                  </TableCell>
                )}
                <TableCell>
                  <HealthBadges skill={s} />
                </TableCell>
              </TableRow>
            );
          })}
          {skills.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={showOpenclaw ? 7 : 6}
                className="py-8 text-center text-muted-foreground"
              >
                无匹配项
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function PathCell({ p }: { p: PathInfo }): ReactNode {
  if (p.state === "absent")
    return <span className="text-muted-foreground">—</span>;
  if (p.state === "symlink")
    return (
      <span className={p.exists ? "text-blue-600" : "text-red-600"}>
        symlink{!p.exists ? " ⚠失效" : ""}
      </span>
    );
  return <span className="text-emerald-600">real</span>;
}

function PluginGroups({
  skills,
  onOpen,
}: {
  skills: Skill[];
  onOpen: (n: string) => void;
}) {
  const groups = useMemo(() => {
    const m = new Map<string, Skill[]>();
    for (const s of skills) {
      const k = s.originDetail?.plugin ?? "unknown";
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(s);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [skills]);
  return (
    <div className="space-y-2">
      <p className="px-1 text-xs text-muted-foreground">
        按插件分组，超过 20 项的插件默认折叠；数量按本次扫描显示
      </p>
      {groups.map(([plugin, sks]) => (
        <details
          key={plugin}
          open={sks.length <= 20}
          className="rounded-lg border"
        >
          <summary className="cursor-pointer px-4 py-2 font-mono text-sm hover:bg-muted/50">
            {plugin}{" "}
            <span className="text-muted-foreground">({sks.length})</span>
          </summary>
          <SkillTable skills={sks} onOpen={onOpen} />
        </details>
      ))}
    </div>
  );
}
