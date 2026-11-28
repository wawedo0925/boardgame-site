import { createClient as createStorageClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const endings = {
  A: "ending-A.mp4",
  B: "ending-B.mp4",
  X: "ending-X.mp4",
  Y1: "ending-Y1-v4.mp4",
  Y1H: "ending-Y1-with-herbalist-v7.mp4",
  Y2: "ending-Y2-v2.mp4",
  Y3: "ending-Y3.mp4",
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; key: string }> }) {
  const { id, key } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mystery_event_step", { p_event_id: id });
  if (error || !data?.host) return new Response(null, { status: 404 });
  const opening = key === "opening" && data.phase === 1;
  const ending = data.phase === 9 && Array.isArray(data.ending) && data.ending.includes(key) && Object.hasOwn(endings, key);
  if (!opening && !ending) return new Response(null, { status: 404 });
  const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const storageKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!storageUrl || !storageKey) return new Response(null, { status: 503 });
  const storage = createStorageClient(storageUrl, storageKey, { auth: { persistSession: false } }).storage;
  const name = opening ? "opening.mp4" : endings[key as keyof typeof endings];
  const { data: signed, error: signingError } = await storage.from("mystery-event-videos").createSignedUrl(name, 900);
  if (signingError || !signed?.signedUrl) return new Response(null, { status: 503 });
  return new Response(null, { status: 307, headers: { Location: signed.signedUrl, "Cache-Control": "private, no-store" } });
}
