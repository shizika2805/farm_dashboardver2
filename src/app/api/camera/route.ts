import { apiError, requireUser } from "@/lib/auth";
import { logDiagnostic } from "@/lib/logger";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Raspberry Pi camera, built into the dashboard.
 * The browser asks this website for the video (/api/camera). The server reads the camera stream
 * from PI_CAMERA_URL and passes it on. If the camera backend needs a video session
 * (PI_CAMERA_SESSION_URL + PI_CAMERA_TOKEN), the server opens it, so farmers never see the token.
 */
let cachedSession = "";

async function openSession(): Promise<string> {
  const url = process.env.PI_CAMERA_SESSION_URL;
  if (!url) return "";
  const headers: Record<string, string> = {};
  if (process.env.PI_CAMERA_TOKEN) headers["X-Control-Token"] = process.env.PI_CAMERA_TOKEN;
  const response = await fetch(url, { method: "POST", headers, cache: "no-store" });
  if (!response.ok) throw new Error("SESSION_REFUSED");
  const list = (response.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [response.headers.get("set-cookie") || ""];
  for (const line of list) {
    const match = /(?:^|[,\s])video_session=([^;,\s]+)/.exec(line);
    if (match) return match[1];
  }
  return "";
}

function openStream(source: string, signal: AbortSignal, session: string) {
  return fetch(source, { signal, cache: "no-store", headers: session ? { Cookie: `video_session=${session}` } : {} });
}

export async function GET(request: Request) {
  try {
    await requireUser();
    const source = process.env.PI_CAMERA_URL;
    if (!source) return Response.json({ error: "PI_CAMERA_URL is not set." }, { status: 404 });
    let upstream: Response;
    try {
      if (!cachedSession) cachedSession = await openSession();
      upstream = await openStream(source, request.signal, cachedSession);
      if (upstream.status === 401 && process.env.PI_CAMERA_SESSION_URL) {
        cachedSession = await openSession();
        upstream = await openStream(source, request.signal, cachedSession);
      }
    } catch {
      logDiagnostic("warn", "camera", "stream_connection_failed");
      return Response.json({ error: "The Raspberry Pi camera is not reachable." }, { status: 502 });
    }
    if (!upstream.ok || !upstream.body) {
      logDiagnostic("warn", "camera", "stream_rejected", { status: upstream.status });
      return Response.json({ error: "The Raspberry Pi camera did not answer." }, { status: 502 });
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "multipart/x-mixed-replace; boundary=frame",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) { return apiError(e); }
}
