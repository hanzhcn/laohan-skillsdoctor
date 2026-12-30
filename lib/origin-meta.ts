import type { Origin, Health } from "./types.ts";

export const ORIGIN_META: Record<
  Origin,
  { label: string; badge: string; group: string; optionalWhenZero?: boolean }
> = {
  "git-repo": {
    label: "本地 Git 仓",
    badge:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    group: "本地 Git 仓",
  },
  npx: {
    label: "npx 安装",
    badge:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
    group: "npx",
  },
  plugin: {
    label: "插件自带/副本",
    badge:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    group: "插件",
  },
  "tool-managed": {
    label: "工具/宿主托管",
    badge:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    group: "工具托管",
  },
  local: {
    label: "本地实体",
    badge:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    group: "本地实体",
  },
  openclaw: {
    label: "OpenClaw",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
    group: "OpenClaw",
    optionalWhenZero: true,
  },
  orphan: {
    label: "⚠️ 孤儿",
    badge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
    group: "孤儿",
  },
};

export const HEALTH_META: Record<
  keyof Health,
  { label: string; badge: string }
> = {
  duplicateCopy: {
    label: "插件副本",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  drift: {
    label: "内容漂移",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  dangling: {
    label: "失效链接",
    badge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  },
  dualEntity: {
    label: "双份实体",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  nestedDuplicate: {
    label: "嵌套残留",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  notInCC: {
    label: "CC缺桥接入口",
    badge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  },
  brokenLink: {
    label: "链断副本",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
};

export function healthItems(h: Health) {
  const items: { key: keyof Health; label: string; detail?: string }[] = [];
  if (h.dangling) items.push({ key: "dangling", label: "失效链接" });
  if (h.notInCC) items.push({ key: "notInCC", label: "CC缺桥接入口" });
  if (h.duplicateCopy)
    items.push({
      key: "duplicateCopy",
      label: "插件副本",
      detail: `${h.duplicateCopy.plugin.split("@")[0]} · ${
        h.duplicateCopy.identical ? "逐字一致" : "有差异"
      }`,
    });
  if (h.drift)
    items.push({
      key: "drift",
      label: "内容漂移",
      detail: `${h.drift.diffLines} 行差异`,
    });
  if (h.dualEntity) items.push({ key: "dualEntity", label: "双份实体" });
  if (h.nestedDuplicate)
    items.push({
      key: "nestedDuplicate",
      label: "嵌套残留",
      detail: "目录内嵌同名子目录 SKILL.md，Codex 会双重注入",
    });
  if (h.brokenLink) items.push({ key: "brokenLink", label: "链断副本" });
  return items;
}
