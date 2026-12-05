import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const execFile = promisify(execFileCallback);
const artifacts = path.join(process.cwd(), "artifacts", "system-testing");
const files: Record<string, { name: string; type: string }> = {
  json: { name: "LookUpDrone_System_Test_Report.json", type: "application/json" },
  csv: { name: "LookUpDrone_System_Test_Report.csv", type: "text/csv; charset=utf-8" },
  xlsx: { name: "LookUpDrone_System_Test_Report.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pdf: { name: "LookUpDrone_Test_Summary.pdf", type: "application/pdf" },
};

function authorized(request: Request) {
  const expected = process.env.SYSTEM_TESTING_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "System testing access is not configured or authorized." }, { status: 401 });
  const key = new URL(request.url).searchParams.get("file") || "json";
  if (key === "evidence") {
    const name = new URL(request.url).searchParams.get("name") || "";
    if (!/^(API-\d{3}|CAM-\d{3})-(health|response)\.json$/.test(name)) return Response.json({ error: "Unknown evidence file." }, { status: 400 });
    try {
      const bytes = await readFile(path.join(artifacts, "LookUpDrone_Test_Evidence", name));
      return new Response(bytes, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    } catch { return Response.json({ error: "Evidence file is not available for this run." }, { status: 404 }); }
  }
  if (key === "history") {
    try {
      const content = await readFile(path.join(artifacts, "history.jsonl"), "utf8");
      return Response.json(content.split("\n").filter(Boolean).map(line => JSON.parse(line)), { headers: { "Cache-Control": "no-store" } });
    } catch { return Response.json([], { headers: { "Cache-Control": "no-store" } }); }
  }
  const file = files[key];
  if (!file) return Response.json({ error: "Unknown report file." }, { status: 400 });
  try {
    const bytes = await readFile(path.join(artifacts, file.name));
    return new Response(bytes, { headers: { "Content-Type": file.type, "Content-Disposition": `attachment; filename="${file.name}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch { return Response.json({ error: "No report is available yet. Run the system test utility first." }, { status: 404 }); }
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "System testing access is not configured or authorized." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const testModule = typeof body.module === "string" ? body.module : "all";
  if (!["all", "image", "ml", "camera", "api", "database", "gps", "dashboard", "performance", "reliability"].includes(testModule)) {
    return Response.json({ error: "Unknown module." }, { status: 400 });
  }
  try {
    // The runner performs bounded, read-only HTTP probes and writes only local report files.
    const { stdout } = await execFile("python3", [path.join(process.cwd(), "scripts", "system_test.py")], {
      cwd: process.cwd(), timeout: 60_000, maxBuffer: 1_000_000,
      env: { ...process.env, SYSTEM_TEST_OUTPUT_DIR: artifacts, SYSTEM_TEST_MODULE: testModule },
    });
    return Response.json({ ok: true, output: stdout });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "System test run failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
