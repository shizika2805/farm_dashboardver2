import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { users, farms } from "@/data/db/schema";
import { apiError, requireUser } from "@/lib/auth";
import { validateFarmSetup } from "@/lib/farm-setup";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (user.isDemo || user.setupComplete) return Response.json({ error: "Farm setup is already complete." }, { status: 409 });
    const result = validateFarmSetup(await request.json());
    if (!result.data) return Response.json({ error: result.error }, { status: 400 });
    const { farmName, location, boundary, crops } = result.data;
    await db.transaction(async tx => {
      await tx.update(users).set({ farmName, farmLocation: location, farmBoundary: boundary, farmCrops: crops, setupComplete: true }).where(eq(users.id, user.id));
      await tx.update(farms).set({ name: farmName, location, boundary, crops }).where(eq(farms.id, user.id));
    });
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
