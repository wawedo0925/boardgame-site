import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

async function step(id: string, input?: unknown) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mystery_event_step", {
    p_event_id: id,
    ...(input === undefined ? {} : { p_input: input }),
  });
  return Response.json(error ? { error: error.message } : data, {
    status: error ? 400 : 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(_request: Request, { params }: Context) {
  return step((await params).id);
}

export async function POST(request: Request, { params }: Context) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "사이트 안에서 요청해 주세요." }, { status: 403 });
  }
  try {
    const body = await request.text();
    if (body.length > 250000) return Response.json({ error: "입력이 너무 큽니다." }, { status: 413 });
    return step((await params).id, JSON.parse(body));
  } catch {
    return Response.json({ error: "요청 형식을 확인하세요." }, { status: 400 });
  }
}
