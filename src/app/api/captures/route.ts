import { and, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { captures, scans } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, requireUser } from "@/lib/auth";
import { cleanDetections } from "@/lib/model";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (Number(request.headers.get("content-length") || 0) > 6000000) return Response.json({ error: "Keep recordings under 4 MB." }, { status: 413 });
    const body = await request.json();
    const farm = await getFarm(user.id, body.farmId);
    if (!["capture", "recording"].includes(body.type) || typeof body.dataUrl !== "string" || body.dataUrl.length > 5500000 || !/^data:(image\/(jpeg|png)|video\/webm);base64,[A-Za-z0-9+/=\r\n]+$/.test(body.dataUrl)) return Response.json({ error: "Use a JPEG/PNG image or WebM video under 4 MB." }, { status: 400 });
    if (body.type === "capture" && !body.dataUrl.startsWith("data:image/")) return Response.json({ error: "Invalid image." }, { status: 400 });
    if (body.type === "recording" && !body.dataUrl.startsWith("data:video/")) return Response.json({ error: "Invalid recording." }, { status: 400 });
    const clientId = body.clientId;
    if (clientId !== undefined && (typeof clientId !== "string" || !/^[0-9a-f-]{36}$/i.test(clientId))) return Response.json({ error: "Invalid upload identifier." }, { status: 400 });
    if (body.detections !== undefined && (!Array.isArray(body.detections) || body.detections.length > 100)) return Response.json({ error: "Invalid detections." }, { status: 400 });
    const detections = body.type === "capture" && Array.isArray(body.detections)
      ? cleanDetections(body.detections, 0, "all").filter(d => d.crop !== "unknown" && d.status !== "unknown")
      : [];

    const result = await db.transaction(async tx => {
      let captureId: string | undefined;
      let created = false;
      if (clientId) {
        const [existing] = await tx.select({ id: captures.id }).from(captures)
          .where(and(eq(captures.userId, user.id), eq(captures.farmId, farm.id), eq(captures.clientId, clientId))).limit(1);
        captureId = existing?.id;
      }
      if (!captureId) {
        const [capture] = await tx.insert(captures).values({ userId: user.id, farmId: farm.id, type: body.type, dataUrl: body.dataUrl, clientId: clientId || null, isDemo: user.isDemo }).onConflictDoNothing().returning({ id: captures.id });
        captureId = capture?.id;
        created = !!capture;
        if (!captureId && clientId) {
          const [retry] = await tx.select({ id: captures.id }).from(captures)
            .where(and(eq(captures.userId, user.id), eq(captures.farmId, farm.id), eq(captures.clientId, clientId))).limit(1);
          if (!retry) throw new Error("UPLOAD_CONFLICT");
          captureId = retry.id;
        }
      }

      if (!captureId) throw new Error("UPLOAD_CONFLICT");
      // Claim association in the same transaction as scan insertion. A retry
      // with the same clientId cannot add a second set of linked detections.
      if (detections.length) {
        const claimed = await tx.update(captures).set({ scansSaved: true })
          .where(and(eq(captures.id, captureId), eq(captures.userId, user.id), eq(captures.scansSaved, false)))
          .returning({ id: captures.id });
        if (claimed.length) await tx.insert(scans).values(detections.map(d => ({
          userId: user.id,
          farmId: farm.id,
          captureId,
          crop: d.crop,
          status: d.status,
          confidence: d.confidence,
          disease: d.disease || null,
          latitude: null,
          longitude: null,
          count: 1,
          source: "camera",
        })));
      }
      return { id: captureId, created };
    });
    return Response.json({ id: result.id }, { status: result.created ? 201 : 200 });
  } catch (e) {
    if (e instanceof Error && e.message === "UPLOAD_CONFLICT") return Response.json({ error: "Upload identifier belongs to another farm." }, { status: 409 });
    return apiError(e);
  }
}
export async function GET(request: Request) {
  try {
    const user = await requireUser(); const id = new URL(request.url).searchParams.get("id");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Invalid capture." }, { status: 400 });
    const [capture] = await db.select().from(captures).where(and(eq(captures.id, id), eq(captures.userId, user.id)));
    if (!capture) return Response.json({ error: "Capture not found." }, { status: 404 });
    const [header, data] = capture.dataUrl.split(","); const mime = header.slice(5).split(";")[0];
    return new Response(Buffer.from(data, "base64"), { headers: { "Content-Type": mime, "Cache-Control": "private, max-age=3600", "Content-Disposition": `inline; filename="look-updrone-${id}.${capture.type === "recording" ? "webm" : "jpg"}"`, "X-Content-Type-Options": "nosniff" } });
  } catch (e) { return apiError(e); }
}
export async function DELETE(request: Request) {
  try {
    const user = await requireUser(); const id = new URL(request.url).searchParams.get("id");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Invalid capture." }, { status: 400 });
    const deleted = await db.delete(captures).where(and(eq(captures.id, id), eq(captures.userId, user.id))).returning({ id: captures.id });
    if (!deleted.length) return Response.json({ error: "Capture not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}
