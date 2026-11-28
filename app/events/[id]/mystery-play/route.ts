import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.redirect(new URL("/login", request.url));
  const { data, error } = await supabase.rpc("mystery_event_step", { p_event_id: id });
  if (error) return new Response(error.message, { status: error.code === "P0001" ? 403 : 503 });
  const html = await readFile(path.join(process.cwd(), "scripts/mystery-room.html"), "utf8");
  const prefix = "/events/" + encodeURIComponent(id) + "/mystery-play";
  return new Response(html
    .replace("<h1>미스터리 진행실</h1>", `<a style="color:inherit" href="/events/${encodeURIComponent(id)}">일정으로 돌아가기</a><h1>늑대인간 마을의 축제</h1>`)
    .replace("null; // EVENT_ROOM_CONFIG", JSON.stringify({ host: Boolean(data?.host), path: prefix }) + ";"),
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
