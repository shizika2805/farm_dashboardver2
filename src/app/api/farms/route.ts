import { and, asc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { farms, fields, scans, settings } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, requireUser } from "@/lib/auth";
import { validateFarmSetup } from "@/lib/farm-setup";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await requireUser();
    const [current, list] = await Promise.all([getFarm(user.id), db.select({ id: farms.id, name: farms.name }).from(farms).where(eq(farms.userId, user.id)).orderBy(asc(farms.createdAt), asc(farms.id))]);
    return Response.json({ farms: list, selectedFarmId: current.id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!user.setupComplete) return Response.json({ error: "Complete your first farm setup first." }, { status: 409 });
    const result = validateFarmSetup(await request.json());
    if (!result.data) return Response.json({ error: result.error }, { status: 400 });
    const { farmName, location, boundary, crops } = result.data;
    const farm = await db.transaction(async tx => {
      const [created] = await tx.insert(farms).values({ userId: user.id, name: farmName, location, boundary, crops }).returning();
      await tx.update(settings).set({ selectedFarmId: created.id }).where(eq(settings.userId, user.id));
      return created;
    });
    return Response.json({ id: farm.id }, { status: 201 });
  } catch (error) { return apiError(error); }
}
export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const farm = await getFarm(user.id, body.farmId);
    if (typeof body.farmId !== "string") return Response.json({ error: "Choose a farm." }, { status: 400 });
    await db.update(settings).set({ selectedFarmId: farm.id }).where(and(eq(settings.userId, user.id)));
    return Response.json({ id: farm.id });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const farmId = searchParams.get("farmId");
    if (!farmId) return Response.json({ error: "Farm ID required." }, { status: 400 });

    const [farm] = await db.select().from(farms).where(and(eq(farms.id, farmId), eq(farms.userId, user.id))).limit(1);
    if (!farm) return Response.json({ error: "Farm not found." }, { status: 404 });

    // Check if farm has scans - prevent deletion if it would compromise monitoring records
    const [farmScans] = await db.select({ count: scans.id }).from(scans).where(eq(scans.farmId, farmId)).limit(1);
    if (farmScans) {
      return Response.json({ error: "Cannot delete this farm. It has existing monitoring records." }, { status: 409 });
    }

    await db.delete(fields).where(eq(fields.farmId, farmId));
    await db.delete(farms).where(eq(farms.id, farmId));
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
