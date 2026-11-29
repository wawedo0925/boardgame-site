import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mystery_event_step", { p_event_id: id });
  return Response.json({ showControls: !error && Boolean(data?.host || data?.canOpen) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request, { params }: Context) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== new URL(request.url).origin)) {
    return new Response(null, { status: 403 });
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mystery_event_step", {
    p_event_id: id,
    p_input: { type: "open" },
  });
  return new Response(null, {
    status: !error && data?.host ? 204 : 403,
    headers: { "Cache-Control": "private, no-store" },
  });
}
