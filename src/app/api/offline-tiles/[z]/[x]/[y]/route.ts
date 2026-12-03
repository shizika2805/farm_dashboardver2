export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ z: string; x: string; y: string }>;
  }
) {
  const { z, x, y } = await context.params;

  if (![z, x, y].every((v) => /^\d+$/.test(v))) {
    return new Response("Invalid tile coordinates", {
      status: 400,
    });
  }

  const zoom = Number(z);
  const tx = Number(x);
  const ty = Number(y);

  if (
    zoom < 0 || zoom > 19 ||
    tx < 0 || ty < 0 ||
    tx >= 2 ** zoom ||
    ty >= 2 ** zoom
  ) {
    return new Response("Tile out of range", {
      status: 400,
    });
  }

  try {
    const response = await fetch(
      `http://127.0.0.1:8081/${zoom}/${tx}/${ty}.pbf`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) }
    );

    if (!response.ok) {
      return new Response("Tile unavailable", {
        status: response.status,
      });
    }

    return new Response(await response.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": "application/x-protobuf",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new Response("Offline map server unavailable", {
      status: 503,
    });
  }
}
