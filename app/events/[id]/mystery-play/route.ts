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
  if (!data?.host && !data?.canOpen) return new Response("GM만 진행실을 열 수 있습니다.", { status: 403 });
  const html = await readFile(path.join(process.cwd(), "scripts/mystery-gm.html"), "utf8");
  const prefix = "/events/" + encodeURIComponent(id) + "/mystery-play";
  return new Response(html
    .replace('href="../"', 'href="' + "/events/" + encodeURIComponent(id) + '"')
    .replace("null; // GM_MEDIA_CONFIG", JSON.stringify({ host: Boolean(data?.host), path: prefix }) + ";"),
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
