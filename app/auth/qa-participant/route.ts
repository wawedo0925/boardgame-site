import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Disposable production UI verification entry; remove after the verification run.
const expiresAt = Date.parse("2026-12-07T12:00:00Z");
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET() {
  if (Date.now() >= expiresAt) return new Response(null, { status: 404, headers });
  return new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>검증 전용 참가자 로그인</title><body><main><h1>검증 전용 참가자 로그인</h1><p>검증 완료 후 제거되는 임시 화면입니다.</p><form method="post"><label>검증 계정 비밀번호 <input type="password" name="password" autocomplete="off" required></label><button type="submit">가상 참가자로 로그인</button></form></main></body></html>`, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(request: NextRequest) {
  if (Date.now() >= expiresAt) return new Response(null, { status: 404, headers });
  const origin = request.headers.get("origin");
  if (origin !== "https://boardlounge.kr") return new Response(null, { status: 403, headers });
  const password = (await request.formData()).get("password");
  if (typeof password !== "string" || password.length > 256) return new Response(null, { status: 400, headers });
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: "clocktower-qa-20261206@example.invalid", password });
  if (error) return new Response("로그인 실패. 검증 계정 비밀번호를 확인해 주세요.", { status: 401, headers });
  return NextResponse.redirect(new URL("/mypage", origin), 303);
}
