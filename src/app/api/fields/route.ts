import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import { fields, farms, scans } from "@/data/db/schema";
import { apiError, requireUser } from "@/lib/auth";
import { z } from "zod";

const fieldSchema = z.object({
  farmId: z.string().uuid(),
  name: z.string().min(2, "Field name must be at least 2 characters.").max(40),
  cropType: z.string().optional(),
  boundary: z.array(z.array(z.number()).length(2)).optional(),
});

const fieldUpdateSchema = z.object({
  fieldId: z.string().uuid(),
  name: z.string().min(2, "Field name must be at least 2 characters.").max(40).optional(),
  cropType: z.string().optional(),
  boundary: z.array(z.array(z.number()).length(2)).optional(),
});

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const farmId = searchParams.get("farmId");
    const userFarms = await db
      .select({ id: farms.id })
      .from(farms)
      .where(eq(farms.userId, user.id));
    const ownedFarmIds = userFarms.map(f => f.id);

    let allFields: any[] = [];
    if (ownedFarmIds.length > 0) {
      if (farmId) {
        // Only return fields for a specific owned farm
        if (!ownedFarmIds.includes(farmId)) {
          return Response.json({ fields: [] }, { headers: { "Cache-Control": "no-store" } });
        }
        allFields = await db.select().from(fields).where(eq(fields.farmId, farmId)).orderBy(asc(fields.createdAt), asc(fields.id));
      } else {
        allFields = await db.select().from(fields).where(inArray(fields.farmId, ownedFarmIds)).orderBy(asc(fields.createdAt), asc(fields.id));
      }
    }
    return Response.json({ fields: allFields }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const result = fieldSchema.safeParse(body);
    if (!result.success) return Response.json({ error: result.error.issues[0].message }, { status: 400 });
    const { farmId, name, cropType, boundary } = result.data;

    const [farm] = await db.select().from(farms).where(and(eq(farms.id, farmId), eq(farms.userId, user.id))).limit(1);
    if (!farm) return Response.json({ error: "Farm not found." }, { status: 404 });

    const [created] = await db.insert(fields).values({ farmId, name, cropType: cropType || null, boundary: boundary as [number, number][] | null }).returning();
    return Response.json({ id: created.id }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const result = fieldUpdateSchema.safeParse(body);
    if (!result.success) return Response.json({ error: result.error.issues[0].message }, { status: 400 });
    const { fieldId, name, cropType, boundary } = result.data;

    const [field] = await db
      .select({ fieldId: fields.id, farmId: fields.farmId })
      .from(fields)
      .innerJoin(farms, eq(fields.farmId, farms.id))
      .where(and(eq(fields.id, fieldId), eq(farms.userId, user.id)))
      .limit(1);
    if (!field) return Response.json({ error: "Field not found." }, { status: 404 });

    // Prevent changes if the farm already has monitoring records tied to it,
    // since scans reference farmId and we cannot determine which field they belonged to.
    const [farmScans] = await db.select({ count: scans.id }).from(scans).where(eq(scans.farmId, field.farmId)).limit(1);
    if (farmScans && (name !== undefined || boundary !== undefined)) {
      return Response.json({ error: "Cannot change name or boundary. This farm already has monitoring records." }, { status: 409 });
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (cropType !== undefined) updateData.cropType = cropType;
    if (boundary !== undefined) updateData.boundary = boundary;

    await db.update(fields).set(updateData).where(eq(fields.id, fieldId));
    return Response.json({ id: fieldId });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const fieldId = searchParams.get("fieldId");
    if (!fieldId) return Response.json({ error: "Field ID required." }, { status: 400 });

    const [field] = await db
      .select({ fieldId: fields.id, farmId: fields.farmId })
      .from(fields)
      .innerJoin(farms, eq(fields.farmId, farms.id))
      .where(and(eq(fields.id, fieldId), eq(farms.userId, user.id)))
      .limit(1);
    if (!field) return Response.json({ error: "Field not found." }, { status: 404 });

    const [farmScans] = await db.select({ count: scans.id }).from(scans).where(eq(scans.farmId, field.farmId)).limit(1);
    if (farmScans) {
      return Response.json({ error: "Cannot delete this field. The farm has existing monitoring records." }, { status: 409 });
    }

    await db.delete(fields).where(eq(fields.id, fieldId));
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
