export type HalfNightPart = "BOTH" | "FIRST" | "SECOND";
export const HALF_NIGHT_DESCRIPTION = `💳 1부·2부 모두 참여: 20,000원
1부만 참여: 10,000원 / 2부만 참여: 10,000원
참여할 부의 금액을 입금한 뒤 참가 버튼에서 선택해 주세요.
국민은행 94849203451 · 예금주 이우영`;

export function halfNightTitle(date: string, volume?: number) {
  const day = new Date(`${date}T12:00:00+09:00`).getUTCDay();
  const name = day === 5 ? "불금" : day === 6 ? "불토" : "보드게임";
  return `[반나잇] ${name}${volume ? ` Vol.${volume}` : ""}`;
}

export function halfNightPartLabel(part?: HalfNightPart | null) {
  return part === "FIRST" ? "1부" : part === "SECOND" ? "2부" : "";
}

export type SplitTimes = { start: string; second: string; end: string };
export const defaultTimes: SplitTimes = { start: "19:20", second: "22:20", end: "01:20" };

export function seoulInput(iso: string) {
  return new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(0, 16);
}

export function splitTimes(date: string, times: SplitTimes) {
  const { start, second, end } = times;
  if (!date || !start || !second || !end) return null;
  const at = (time: string) => Date.parse(date + "T" + time + ":00+09:00") + (time < start ? 86400000 : 0);
  if (!(at(start) < at(second) && at(second) < at(end))) return null;
  return { started_at: new Date(at(start)).toISOString(), second_started_at: new Date(at(second)).toISOString(), ended_at: new Date(at(end)).toISOString() };
}

export function halfNightSchedule(startedAt: string, secondAt?: string | null, endedAt?: string | null) {
  const start = seoulInput(startedAt);
  const label = (iso: string) => {
    const value = seoulInput(iso);
    return (start.slice(0, 10) === value.slice(0, 10) ? "" : "다음 날 ") + value.slice(11);
  };
  const second = label(secondAt ?? new Date(Date.parse(startedAt) + 10800000).toISOString());
  const end = label(endedAt ?? new Date(Date.parse(startedAt) + 21600000).toISOString());
  return { first: start.slice(11) + " ~ " + second, second: second + " ~ " + end };
}

export function scheduleText(event: { started_at: string; second_started_at: string | null; ended_at: string | null }) {
  const times = halfNightSchedule(event.started_at, event.second_started_at, event.ended_at);
  return "1부  " + times.first + "\n2부  " + times.second;
}

export function halfNightNotes(description: string | null) {
  return description?.replace(/^🌙 반나잇은 총 6시간[^\n]*\r?\n1부는 시작부터 3시간[^\n]*\r?\n예: 19:20 시작[^\n]*\s*/, "") || HALF_NIGHT_DESCRIPTION;
}
