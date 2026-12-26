import { halfNightTitle, scheduleText, splitTimes, type SplitTimes } from "@/lib/events/half-night";

type Props = {
  date: string; onDate: (date: string) => void; min?: string;
  times: SplitTimes; onTimes: (times: SplitTimes) => void;
  custom: string | null; onCustom: (title: string | null) => void;
  volume?: number | null;
};

export default function SplitEventFields({ date, onDate, min, times, onTimes, custom, onCustom, volume }: Props) {
  const automatic = halfNightTitle(date);
  const schedule = splitTimes(date || "2027-01-01", times);
  const input = "min-w-0 w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-3 text-white focus:border-indigo-300";
  return <section className="grid min-w-0 gap-4 rounded-2xl border border-indigo-400/30 bg-indigo-400/5 p-4 text-sm">
    <label className="grid min-w-0 gap-2 font-semibold">이벤트 제목 *
      <input className={input} required maxLength={80} value={custom ?? automatic}
        onChange={e => onCustom(e.target.value.trim() === automatic ? null : e.target.value)} />
    </label>
    <div className="flex flex-wrap items-center justify-between gap-2 text-indigo-200">
      {custom === null ? <span>{volume ? "Vol." + volume + " 유지" : "반나잇 Vol. 자동 부여"} · 제목을 바꾸면 회차에서 제외돼요.</span>
        : <><span>별도 이벤트 · 반나잇 회차 제외</span><button type="button" className="underline underline-offset-4" onClick={() => onCustom(null)}>기본 제목 복원</button></>}
    </div>
    <label className="grid min-w-0 gap-2">날짜 *
      <input className={input} required type="date" min={min} value={date} onChange={e => onDate(e.target.value)} />
    </label>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {([["start","1부 시작"],["second","2부 시작"],["end","2부 종료"]] as const).map(([key,label]) =>
        <label key={key} className="grid min-w-0 gap-2">{label} *
          <input className={input} required type="time" value={times[key]} onChange={e => onTimes({ ...times, [key]: e.target.value })} />
        </label>)}
    </div>
    <div aria-live="polite" className="rounded-xl bg-indigo-400/10 p-4 leading-7">
      <p className="font-bold text-indigo-200">상세 설명 미리보기 · 한국 시간</p>
      {schedule ? <p className="whitespace-pre-line tabular-nums">{scheduleText(schedule)}</p>
        : <p className="text-rose-300">1부 시작부터 24시간 안에 2부 시작과 종료를 순서대로 선택해 주세요.</p>}
      <p className="text-xs text-zinc-400">1부 시작보다 이른 시각은 다음 날로 표시돼요.</p>
    </div>
  </section>;
}
