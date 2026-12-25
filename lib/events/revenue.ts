export const REVENUE_OWNER_ID = "330488c9-cce1-4758-a70a-3ff63b676ea8";
export type RevenueParticipant = {
  birthday_free?: boolean;
  challengers_free?: boolean;
  user_id: string; name: string; attendance_status: string | null;
  participation_role: string | null; gm_pending: boolean | null;
  half_night_part: string | null; site_role: string; party_gm: boolean; murder_gm: boolean;
};
export type RevenueEvent = {
  id: string; title: string; started_at: string; ended_at: string | null;
  event_status: string | null; event_kind: string; participation_fee: number | null;
  is_half_night: boolean | null; participants: RevenueParticipant[];
};
export type RevenueReport = { generated_at: string; events: RevenueEvent[] };
export const REVENUE_CATEGORIES = ["정기 보드게임", "보드게임", "팟 데이", "반나잇", "머더미스터리", "시계탑", "홀덤", "일반 이벤트"];
export function revenueCategory(event: RevenueEvent): string {
  if (event.is_half_night || (event.event_kind === "BOARDGAME" && /반나잇/.test(event.title))) return "반나잇";
  if (event.event_kind === "BOARDGAME") {
    if (/\[팟\s*데이\]/.test(event.title)) return "팟 데이";
    return /정기/.test(event.title) && !/비정기/.test(event.title) ? "정기 보드게임" : "보드게임";
  }
  return ({ MURDER_MYSTERY: "머더미스터리", CLOCKTOWER: "시계탑", HOLDEM: "홀덤" } as Record<string,string>)[event.event_kind] ?? "일반 이벤트";
}
export function revenueMonth(startedAt: string) {
  return new Date(new Date(startedAt).getTime() + 9 * 3600000).toISOString().slice(0,7);
}
export function participantRevenue(event: RevenueEvent, member: RevenueParticipant): { amount: number; reason: string; pending: boolean } {
  const excluded = (reason: string) => ({ amount: 0, reason, pending: false });
  if (event.event_status === "CANCELLED") return excluded("취소 일정");
  if (member.attendance_status === "ABSENT") return excluded("불참");
  if (member.birthday_free) return excluded("생일자 무료참여");
  if (member.challengers_free) return excluded("오토배틀 챌린저스 무료참여");
  if (["MAIN_ADMIN", "ADMIN", "RULE_MASTER"].includes(member.site_role)) return excluded("운영진");
  if (member.gm_pending) return excluded("GM 지정 대기");
  if (member.party_gm) return excluded("팟 GM 혜택");
  if (member.participation_role === "GM" || member.murder_gm) return excluded("GM 참여");
  if (member.attendance_status !== "PRESENT") return { ...excluded("출석 미확인"), pending: true };
  if (event.participation_fee === null || !Number.isFinite(event.participation_fee) || event.participation_fee < 0) return { ...excluded("참가비 미확인"), pending: true };
  if (event.participation_fee === 0) return excluded("무료 일정");
  if (event.is_half_night) {
    if (member.half_night_part === "FIRST") return { amount: 10000, reason: "반나잇 1부", pending: false };
    if (member.half_night_part === "SECOND") return { amount: 10000, reason: "반나잇 2부", pending: false };
    if (member.half_night_part !== "BOTH") return { ...excluded("참여 부 미확인"), pending: true };
    return { amount: 20000, reason: "반나잇 모두 참여", pending: false };
  }
  return { amount: event.participation_fee, reason: "일반 참가", pending: false };
}
export function calculateRevenue(event: RevenueEvent) {
  const members = event.participants.map(member => ({ ...member, ...participantRevenue(event,member) }));
  return { ...event, category: revenueCategory(event), month: revenueMonth(event.started_at), members,
    amount: members.reduce((sum,member) => sum + member.amount,0),
    paid: members.filter(member => member.amount > 0).length,
    excluded: members.filter(member => member.amount === 0 && !member.pending).length,
    pending: members.filter(member => member.pending).length };
}
