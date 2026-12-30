import { NextResponse } from "next/server";
import { scan, readSkillPreview } from "@/lib/scanner";
import { driftDiff } from "@/lib/health";
import { resolvePaths } from "@/lib/paths";
import { isLocalRequest } from "@/lib/runtime/request";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  if (!isLocalRequest(request)) {
    return NextResponse.json({ error: "只允许本机同源访问。" }, { status: 403 });
  }
  const { name } = await params;
  if (!name || name.includes("/") || name.includes("\\") || name === "." || name === "..") {
    return NextResponse.json({ error: "invalid skill name" }, { status: 400 });
  }
  try {
    const paths = resolvePaths();
    const { skills } = scan();
    const skill = skills.find((s) => s.name === name);
    if (!skill) return NextResponse.json({ error: "not found" }, { status: 404 });
    const drift = skill.health.drift ? driftDiff(name, paths) : null;
    const preview = readSkillPreview(name, skill, paths);
    return NextResponse.json({ skill, drift, preview });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
