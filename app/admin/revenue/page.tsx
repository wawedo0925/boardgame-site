import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { REVENUE_OWNER_ID, type RevenueReport } from "@/lib/events/revenue";
import RevenueDashboard from "./RevenueDashboard";

export const dynamic = "force-dynamic";
export default async function RevenuePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (user.id !== REVENUE_OWNER_ID) redirect("/");
  const { data: isMainAdmin, error: roleError } = await supabase.rpc("is_main_admin");
  if (roleError || !isMainAdmin) redirect("/");
  const { data, error } = await supabase.rpc("owner_revenue_report");
  return <main className="min-h-screen bg-[#08090b] px-5 py-12 text-white"><section className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-sm text-zinc-400">← 관리자 페이지</Link>
    <p className="mt-7 text-xs font-bold tracking-[0.25em] text-emerald-400">PRIVATE · INCOME</p>
    <h1 className="mt-2 text-3xl font-black">월별 수입 내역</h1>
    <p className="mt-3 text-sm leading-6 text-zinc-400">우영님 전용 · 홈페이지 참가 기록과 참가비를 기준으로 계산합니다.</p>
    {error || !data ? <div role="alert" className="mt-8 rounded-2xl border border-red-400/30 p-6 text-red-200">수입 내역을 불러오지 못했습니다. 잠시 후 새로고침해 주세요. 금액을 0원으로 처리하지 않았습니다.</div>
      : <RevenueDashboard report={data as RevenueReport} />}
  </section></main>;
}
