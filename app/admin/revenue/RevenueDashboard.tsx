"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { calculateRevenue, REVENUE_CATEGORIES, type RevenueReport } from "@/lib/events/revenue";

const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const dateTime = (value: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
export default function RevenueDashboard({ report }: { report: RevenueReport }) {
  const router = useRouter();
  const [refreshing,startRefresh] = useTransition();
  const [month,setMonth] = useState("ALL");
  const [category,setCategory] = useState("ALL");
  const [scope,setScope] = useState("PAST");
  const rows = useMemo(() => report.events.filter(event => event.event_status !== "CANCELLED").map(calculateRevenue),[report]);
  const past = rows.filter(event => new Date(event.started_at).getTime() <= new Date(report.generated_at).getTime());
  const upcoming = rows.filter(event => new Date(event.started_at).getTime() > new Date(report.generated_at).getTime());
  const scoped = scope === "PAST" ? past : upcoming;
  const months = [...new Set(scoped.map(event => event.month))].sort().reverse();
  const filtered = scoped.filter(event => (month === "ALL" || event.month === month) && (category === "ALL" || event.category === category));
  const total = filtered.reduce((sum,event) => sum + event.amount,0);
  const paid = filtered.reduce((sum,event) => sum + event.paid,0);
  const excluded = filtered.reduce((sum,event) => sum + event.excluded,0);
  const pending = filtered.reduce((sum,event) => sum + event.pending,0);
  const monthly = months.map(key => ({ key, events: scoped.filter(event => event.month === key && (category === "ALL" || category === event.category)) }));
  const maximum = Math.max(1,...monthly.map(row => row.events.reduce((sum,event) => sum + event.amount,0)));
  return <>
    <div className="mt-7 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5 text-sm leading-6 text-zinc-300">
      <p className="font-bold text-emerald-300">참가 기록 기준 추정 수입 · 실제 입금 확인액이 아닙니다.</p>
      <p className="mt-2">한국 시간의 모임 시작일로 월을 구분합니다. 운영진(메인 관리자·관리자·룰마), GM 참여·팟 GM 혜택, GM 지정 대기, 불참·취소 일정은 제외합니다. 머미 GM 직위라도 일반 참가한 일정은 포함합니다.</p>
      <details className="mt-2"><summary className="cursor-pointer text-zinc-400">집계 기준과 과거 기록의 한계</summary><ul className="mt-2 list-disc space-y-1 pl-5">
        <li>참가 상태가 출석인 멤버만 합산합니다. 출석 미확인·참가비 미확인 기록은 별도로 표시합니다.</li>
        <li>반나잇은 모두 참여 20,000원, 1부 또는 2부만 참여 10,000원입니다.</li>
        <li>운영진 여부와 참가비는 현재 저장된 정보 기준입니다. 과거 직위·요금이 변경됐다면 당시 수입과 다를 수 있습니다.</li>
        <li>삭제된 일정·탈퇴한 참가 기록, 실제 입금·환불·별도 할인은 복원하거나 추정하지 않습니다. 비용을 뺀 순이익이 아닙니다.</li>
        <li>새로운 참가 기록은 페이지를 다시 열거나 새로고침하면 자동 반영됩니다.</li>
      </ul></details>
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400"><span>조회 기준: {dateTime(report.generated_at)}</span><button disabled={refreshing} onClick={() => startRefresh(() => router.refresh())} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm text-white disabled:opacity-50">{refreshing ? "불러오는 중…" : "최신 내역 새로고침"}</button></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5"><p className="text-sm text-zinc-400">지금까지 누적 · 시작한 모임</p><p className="mt-2 text-3xl font-black text-emerald-300">{won(past.reduce((sum,event) => sum + event.amount,0))}</p></div><div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5"><p className="text-sm text-zinc-400">예정 모임 · 현재 신청 기준 예상</p><p className="mt-2 text-3xl font-black text-sky-300">{won(upcoming.reduce((sum,event) => sum + event.amount,0))}</p></div></div>
    <div className="mt-7 grid gap-3 sm:grid-cols-3">
      <label className="text-sm text-zinc-400">집계 대상<select value={scope} onChange={event => {setScope(event.target.value);setMonth("ALL");}} className="mt-2 h-12 w-full rounded-xl border border-white/15 bg-zinc-900 px-3 text-white"><option value="PAST">지금까지 · 시작한 모임</option><option value="UPCOMING">예정 모임</option></select></label>
      <label className="text-sm text-zinc-400">월<select value={month} onChange={event => setMonth(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/15 bg-zinc-900 px-3 text-white"><option value="ALL">전체 기간</option>{months.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="text-sm text-zinc-400">모임 종류<select value={category} onChange={event => setCategory(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/15 bg-zinc-900 px-3 text-white"><option value="ALL">전체 종류</option>{REVENUE_CATEGORIES.map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    <div className="mt-5 rounded-2xl border border-emerald-500/30 p-5"><p className="text-sm text-zinc-400">선택한 조건의 {scope === "PAST" ? "추정 수입" : "예상 수입"}</p><p className="mt-2 text-3xl font-black text-emerald-300">{won(total)}</p><p className="mt-3 text-sm text-zinc-400">{filtered.length}개 일정 · 유료 참가 {paid}건 · 제외 {excluded}건 · 확인 필요 {pending}건</p><p className="mt-1 text-xs text-zinc-500">참가 건수는 일정별 누적이며 동일 멤버의 여러 번 참가를 포함합니다.</p></div>
    {pending > 0 && <p role="status" className="mt-3 text-sm text-amber-300">확인 필요 {pending}건은 합계에서 빠져 있습니다. 아래 일정별 상세에서 확인해 주세요.</p>}
    <section className="mt-8"><h2 className="text-xl font-bold">월별 수입</h2><div className="mt-4 space-y-2">{monthly.length ? monthly.map(row => {const amount = row.events.reduce((sum,event) => sum + event.amount,0);return <button key={row.key} onClick={() => setMonth(row.key)} className={`w-full rounded-xl border p-4 text-left ${month === row.key ? "border-emerald-400 bg-emerald-400/5" : "border-white/10 bg-zinc-900/50"}`}><span className="flex justify-between gap-3 text-sm"><span>{row.key} · {row.events.length}개 일정</span><strong>{won(amount)}</strong></span><span className="mt-3 block h-1.5 rounded bg-white/5"><span className="block h-full rounded bg-emerald-400" style={{width:`${amount/maximum*100}%`}} /></span></button>}) : <p className="text-zinc-500">집계할 일정이 없습니다.</p>}</div></section>
    <section className="mt-8"><h2 className="text-xl font-bold">모임 종류별 수입</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{REVENUE_CATEGORIES.map(value => {const events=filtered.filter(event => event.category === value);return <div key={value} className="rounded-xl border border-white/10 p-4"><p className="text-sm text-zinc-400">{value}</p><p className="mt-2 font-bold text-emerald-200">{won(events.reduce((sum,event) => sum+event.amount,0))}</p><p className="mt-1 text-xs text-zinc-500">{events.length}개 일정</p></div>})}</div></section>
    <section className="mt-8"><h2 className="text-xl font-bold">일정별 상세</h2><p className="mt-2 text-sm text-zinc-400">일정을 펼치면 참가자별 금액과 제외 사유가 보입니다.</p><div className="mt-4 space-y-3">{filtered.length ? filtered.map(event => <details key={event.id} className="rounded-2xl border border-white/10 bg-zinc-900/40 p-4 sm:p-5"><summary className="cursor-pointer"><span className="ml-1 font-bold">{event.title}</span><span className="mt-2 block text-sm text-zinc-400">{dateTime(event.started_at)} · {event.category}</span><span className="mt-2 block font-bold text-emerald-300">{won(event.amount)} <span className="text-xs font-normal text-zinc-400">· 유료 {event.paid}건 / 제외 {event.excluded}건 / 확인 필요 {event.pending}건</span></span></summary><Link href={`/events/${event.id}`} className="mt-4 inline-block text-sm text-sky-300 underline">이벤트 상세페이지 →</Link><div className="mt-4 divide-y divide-white/10">{event.members.length ? event.members.map(member => <div key={member.user_id} className="flex items-center justify-between gap-3 py-3 text-sm"><div className="min-w-0"><p className="break-words">{member.name}</p><p className={`mt-1 text-xs ${member.pending ? "text-amber-300" : "text-zinc-500"}`}>{member.reason}</p></div><strong className="shrink-0">{member.pending ? "확인 필요" : won(member.amount)}</strong></div>) : <p className="py-3 text-sm text-zinc-500">참가 기록이 없습니다.</p>}</div></details>) : <p className="rounded-xl border border-white/10 p-5 text-zinc-500">선택한 조건에 맞는 일정이 없습니다.</p>}</div></section>
  </>;
}
