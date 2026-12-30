"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Status = { birthday: string | null; experienced: boolean; used: boolean };

export default function BirthdaySettings() {
  const [status, setStatus] = useState<Status | null>(null);
  const [month, setMonth] = useState(0);
  const [day, setDay] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const confirmation = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    void createClient().rpc("my_birthday_benefit").then(({ data, error }) => {
      if (!active) return;
      if (error?.code === "PGRST202") return;
      if (error || !data) return setMessage("생일 정보를 불러오지 못했어요. 새로고침해 주세요.");
      setStatus(data);
    });
    return () => { active = false; };
  }, []);

  async function save() {
    if (!status || status.birthday || saving || !month || !day) return;
    confirmation.current?.close();
    setSaving(true);
    setMessage("");
    try {
      const client = createClient();
      const { error } = await client.rpc("save_my_birthday", { p_month: month, p_day: day });
      if (error?.message === "BIRTHDAY_ALREADY_SAVED") {
        setStatus(null);
        setMessage("이미 저장한 생일은 변경할 수 없어요. 새로고침해 주세요.");
        const { data } = await client.rpc("my_birthday_benefit");
        if (data?.birthday) {
          setStatus(data);
          setMessage("");
        }
        return;
      }
      if (error) throw error;
      setStatus({ ...status, birthday: `${month}-${day}` });
      setMessage("생일을 저장했어요.");
    } catch {
      setMessage("저장 여부를 확인하지 못했어요. 새로고침해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  const birthday = status?.birthday?.split("-").map(Number);
  if (!status && !message) return null;
  return <section className="mt-8 rounded-3xl border border-amber-400/25 bg-amber-400/5 p-6 sm:p-8">
    <h2 className="text-xl font-bold">🎂 생일 정기모임 혜택</h2>
    <p className="mt-2 text-sm leading-6 text-zinc-300">2027년 1월부터 출석 이력이 있는 회원은 매년 생일인 달에 열리는 화·목·일 정기모임에 한 번 무료로 참가할 수 있어요. 생일인 달에 신청해 주세요.</p>
    <p className="mt-2 text-sm text-zinc-400">생일은 월·일만 저장해요. 무료참여를 이용하면 해당 모임 명단에서 보드라운지 대표만 생일을 확인할 수 있어요.</p>
    {status && <>
      {birthday ? <div className="mt-4">
        <p className="font-bold text-amber-300">내 생일 · {birthday[0]}월 {birthday[1]}일</p>
        <p className="mt-1 text-sm text-zinc-400">저장한 생일은 변경할 수 없어요.</p>
      </div> : <div className="mt-4 flex flex-wrap gap-2">
        <select aria-label="생일 월" className="min-h-12 rounded-xl bg-zinc-900 px-3" disabled={saving} value={month} onChange={e=>{setMonth(Number(e.target.value)); setDay(0); setMessage("");}}>
          <option value={0}>월</option>
          {Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}월</option>)}
        </select>
        <select aria-label="생일 일" className="min-h-12 rounded-xl bg-zinc-900 px-3" disabled={!month || saving} value={day} onChange={e=>{setDay(Number(e.target.value));setMessage("");}}>
          <option value={0}>일</option>
          {Array.from({length:new Date(2000,month,0).getDate()},(_,i)=><option key={i} value={i+1}>{i+1}일</option>)}
        </select>
        <button type="button" disabled={!month || !day || saving} onClick={() => confirmation.current?.showModal()} className="min-h-12 rounded-xl bg-amber-400 px-4 font-bold text-black disabled:opacity-50">{saving ? "저장 중…" : "생일 저장"}</button>
        <dialog ref={confirmation} aria-labelledby="birthday-title" aria-describedby="birthday-warning" className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-zinc-700 bg-zinc-950 p-6 text-center text-white backdrop:bg-black/75">
          <h3 id="birthday-title" className="text-lg font-bold">본인 생일이 맞나요?</h3>
          <p id="birthday-warning" className="mt-4 text-sm leading-6 text-zinc-300">
            <strong className="mb-3 block text-3xl text-amber-300">{month}월 {day}일</strong>
            한 번 저장하면 생일을 변경할 수 없어요.<br />월과 일을 다시 확인해 주세요.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2 font-bold">
            <button type="button" onClick={() => confirmation.current?.close()} className="min-h-12 rounded-xl border border-zinc-600">다시 선택</button>
            <button type="button" onClick={save} disabled={saving} className="min-h-12 rounded-xl bg-amber-400 text-black">맞아요, 저장</button>
          </div>
        </dialog>
      </div>}
      {status.used ? <p className="mt-3 text-sm text-amber-300">올해 생일 혜택을 사용했어요.</p> : !status.experienced && <p className="mt-3 text-sm text-amber-300">첫 모임에 출석하고 모임이 끝나면 혜택을 쓸 수 있어요.</p>}
    </>}
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
  </section>;
}
