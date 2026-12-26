"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getEventGroups, saveGroups, clearGroups, clearEventPlayRecords, removeEmptyGroup, getArchivedGroupNames } from "@/lib/services/groups";
import { createRound } from "@/lib/services/rounds";
import { getEventGames } from "@/lib/services/events";
import { halfNightPartLabel } from "@/lib/events/half-night";
import { withDefaultGroups } from "@/lib/events/default-groups";
import { arrivalTimeLabel } from "@/lib/event-arrival";
import type { GroupDraft, GroupParticipant } from "@/types/group";
import type { BoardgamePreference, EventGame } from "@/types/event";
import AddGroupRoundDialog from "./AddGroupRoundDialog";
import GroupRoundHistory from "./GroupRoundHistory";
import GameAvoidanceDialog from "./GameAvoidanceDialog";
const defaultGroupName = (index: number) => `${index + 1}조`;
const groupSignature = (group: GroupDraft) => JSON.stringify([group.name, [...group.userIds].sort(), group.ruleMasterUserId]);

type Props = { eventId: string; participants: GroupParticipant[]; currentUserId?: string | null; canManage?: boolean; isClosed?: boolean };
const participantLabel = (participant: GroupParticipant) => participant.profile?.activity_name || "회원";
const unassignedPriority = ["우영", "아라", "병준", "채현", "용택", "연서", "성원"];
const compareUnassigned = (a: GroupParticipant, b: GroupParticipant) => {
  const aName = participantLabel(a).split("/")[0].trim();
  const bName = participantLabel(b).split("/")[0].trim();
  const aIndex = unassignedPriority.indexOf(aName);
  const bIndex = unassignedPriority.indexOf(bName);
  return (aIndex < 0 ? unassignedPriority.length : aIndex)
    - (bIndex < 0 ? unassignedPriority.length : bIndex)
    || aName.localeCompare(bName, "ko")
    || a.user_id.localeCompare(b.user_id);
};
const participantBirthLabel = (participant?: GroupParticipant) => {
  const value = participant?.profile?.birth_year?.trim();
  if (!value) return "";
  const numeric = Number(value.replace(/[^0-9]/g, ""));
  if (!Number.isFinite(numeric)) return value.replace(/년생/g, "").trim();
  const shortYear = numeric >= 1900 ? numeric % 100 : numeric;
  return String(shortYear).padStart(2, "0");
};
const ParticipantName = ({ participant }: { participant: GroupParticipant }) => {
  const name = <span className="inline-flex items-start gap-1.5"><span className={participant.birthday_label ? "text-pink-300" : participant.is_first_attendance ? "text-sky-400" : undefined} title={participant.birthday_label ? "생일자 참여" : participant.is_first_attendance ? "첫 참가일" : undefined}>{participantLabel(participant)}</span>{participantBirthLabel(participant) && <small className="mt-0.5 text-[10px] font-medium leading-none text-white">{participantBirthLabel(participant)}</small>}</span>;
  if (participant.birthday_label) return <span className="inline-flex flex-col items-center align-middle">
    {name}
    <small className="text-[10px] leading-3 text-pink-300">{participant.birthday_label}</small>
    {participant.arrival_at && <small className="text-[10px] leading-3 text-sky-300">{arrivalTimeLabel(participant.arrival_at)}</small>}
  </span>;
  const partLabel = halfNightPartLabel(participant.half_night_part);
  if (partLabel) return <span className="inline-flex flex-col items-center">{name}<small className="mt-1 text-[10px] leading-3 text-indigo-300">{partLabel}</small></span>;
  if (!participant.arrival_at) return name;
  return <span className="relative inline-flex h-6 items-center align-middle">
    <span className="invisible" aria-hidden="true">{name}</span>
    <span className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-xs leading-3">{name}</span><small className="mt-0.5 text-[10px] leading-none text-sky-300" title="도착 예정 시간">{arrivalTimeLabel(participant.arrival_at)}</small></span>
  </span>;
};
const PREFERENCE_META: Record<BoardgamePreference, { label: string; className: string }> = {
  PARTY: { label: "파티", className: "border-amber-400 bg-amber-400/10" },
  NON_PARTY: { label: "파티 X", className: "border-red-400 bg-red-400/10" },
  ANY: { label: "아무거나", className: "border-white/70 bg-white/10" },
  PREMADE_PARTY: { label: "팟 참가 중", className: "border-emerald-400 bg-emerald-400/10" },
};
const preferenceClass = (participant?: GroupParticipant) =>
  participant?.game_preference
    ? PREFERENCE_META[participant.game_preference].className
    : "border-transparent bg-white/10";
const preferenceLabel = (participant?: GroupParticipant) =>
  participant?.game_preference
    ? PREFERENCE_META[participant.game_preference].label
    : "게임 취향 미선택";
const draftId = () => `draft-${Date.now()}-${Math.random()}`;

export default function GroupPlaySection({ eventId, participants, currentUserId, canManage, isClosed = false }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [drafts, setDrafts] = useState<GroupDraft[]>([]);
  const [games, setGames] = useState<EventGame[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [memberPickerGroupId, setMemberPickerGroupId] = useState<string | null>(null);
  const [pickerSelected, setPickerSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState<GroupDraft | null>(null);
  const [recommending, setRecommending] = useState<GroupDraft | null>(null);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const collapsedStorageKey = `group-play-collapsed:${eventId}:${currentUserId || "guest"}`;
  const [savedGroups, setSavedGroups] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState(false);
  const repeatLock = useRef(false);
  const saveLock = useRef(false);
  const [saveStatus, setSaveStatus] = useState("");
  const groupRefs = useRef(new Map<string, HTMLElement>());
  const [arrangementPermission, setArrangementPermission] = useState<string | null>(null);
  const permissionKey = `${eventId}:${currentUserId ?? "guest"}`;
  const editable = Boolean((canManage || arrangementPermission === permissionKey) && !isClosed);
  const playEditable = Boolean(canManage && !isClosed);

  useEffect(() => {
    let active = true;
    setArrangementPermission(null);
    if (currentUserId) {
      void supabase.rpc("can_arrange_boardgame_groups", { p_event_id: eventId })
        .then(({ data, error }) => {
          if (active && !error && data === true) setArrangementPermission(permissionKey);
        });
    }
    return () => { active = false; };
  }, [currentUserId, eventId, participants, permissionKey, supabase]);

  const load = useCallback(async () => {
    const [groups, eventGames, removedNames] = await Promise.all([getEventGroups(supabase, eventId), getEventGames(supabase, eventId), getArchivedGroupNames(supabase, eventId)]);
    const absent = new Set(participants.filter(p => p.attendance_status === "ABSENT").map(p => p.user_id));
    const storedDrafts = groups.map(group => ({
      id: group.id, name: group.name, sessionId: null,
      ruleMasterUserId: group.rule_master_user_id && absent.has(group.rule_master_user_id) ? null : group.rule_master_user_id,
      userIds: group.members.map(member => member.user_id).filter(id => !absent.has(id)),
    }));
    setDrafts(editable ? withDefaultGroups(storedDrafts, participants, draftId, removedNames) : storedDrafts);
    setSavedGroups(Object.fromEntries(groups.map(group => [group.id, groupSignature({id:group.id,name:group.name,sessionId:null,ruleMasterUserId:group.rule_master_user_id,userIds:group.members.map(member=>member.user_id)})])));
    setGames(eventGames);
  }, [editable, eventId, participants, supabase]);

  useEffect(() => { if (!saveLock.current) void load(); }, [load]);
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(collapsedStorageKey) || "[]");
      if (Array.isArray(stored)) setCollapsed(stored.filter(value => typeof value === "string"));
    } catch {}
  }, [collapsedStorageKey]);

  function toggleCollapsed(groupId: string) {
    setCollapsed(current => {
      const next = current.includes(groupId) ? current.filter(id => id !== groupId) : [...current, groupId];
      localStorage.setItem(collapsedStorageKey, JSON.stringify(next));
      return next;
    });
  }

  const eligibleParticipants = useMemo(
    () => participants.filter(participant => participant.attendance_status === "PRESENT"),
    [participants],
  );
  const eligibleIds = useMemo(
    () => new Set(eligibleParticipants.map(participant => participant.user_id)),
    [eligibleParticipants],
  );

  useEffect(() => {
    if (!editable) return;
    setDrafts(current => current.map(group => ({
      ...group,
      userIds: group.userIds.filter(userId => eligibleIds.has(userId)),
      ruleMasterUserId: group.ruleMasterUserId && eligibleIds.has(group.ruleMasterUserId) ? group.ruleMasterUserId : null,
    })));
  }, [editable, eligibleIds]);

  const assigned = new Set(drafts.flatMap(group => group.userIds));
  const unassigned = eligibleParticipants.filter(participant => !assigned.has(participant.user_id)).sort(compareUnassigned);

  function toggleSelected(userId: string) {
    if (!editable || busy || saveLock.current) return;
    setSelected(current => current.includes(userId) ? current.filter(id => id !== userId) : [...current, userId]);
  }

  function move(userIds: string[], groupId: string) {
    if (!editable || busy || saveLock.current || !drafts.some(group => group.id === groupId)) return;
    const next = drafts
      .map(group => ({
        ...group,
        userIds: group.userIds.filter(id => !userIds.includes(id)),
        ruleMasterUserId: group.ruleMasterUserId && userIds.includes(group.ruleMasterUserId) ? null : group.ruleMasterUserId,
      }))
      .map(group => group.id === groupId ? { ...group, userIds: [...group.userIds, ...userIds.filter(id => !group.userIds.includes(id))] } : group);
    void save(next);
    setSelected([]);
  }

  function unassign(userId: string) {
    if (!editable || busy || saveLock.current) return;
    const next = drafts.map(group => ({ ...group,
      userIds: group.userIds.filter(id => id !== userId),
      ruleMasterUserId: group.ruleMasterUserId === userId ? null : group.ruleMasterUserId,
    }));
    setMemberPickerGroupId(null);
    void save(next);
    setSelected(current => current.filter(id => id !== userId));
    setPickerSelected(current => current.filter(id => id !== userId));
  }

  async function repeatGame(group: GroupDraft, game: EventGame) {
    if (repeatLock.current || isClosed || !(playEditable || group.ruleMasterUserId === currentUserId)) return;
    if (savedGroups[group.id] !== groupSignature(group)) { alert("먼저 조 정보를 저장해 주세요."); return; }
    repeatLock.current = true; setBusy(true);
    try {
      const confirmed = (await getEventGroups(supabase, eventId)).find(item => item.id === group.id);
      if (!confirmed) throw new Error("조를 찾을 수 없습니다. 새로고침해 주세요.");
      await createRound(supabase, game.id, confirmed.members.map(member => member.user_id), group.id);
      const latestGames = await getEventGames(supabase, eventId);
      setGames(latestGames);
    } catch (error) { alert(error && typeof error === "object" && "message" in error ? String(error.message) : "게임을 추가하지 못했습니다."); }
    finally { repeatLock.current = false; setBusy(false); }
  }

  function addGroup() {
    if (busy || saveLock.current) return;
    const id = draftId();
    setDrafts(current => [...current, { id, name: defaultGroupName(current.length), sessionId: null, ruleMasterUserId: null, userIds: [] }]);
    window.setTimeout(() => groupRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function openMemberPicker(groupId: string) {
    if (busy || saveLock.current) return;
    setPickerSelected([]);
    setMemberPickerGroupId(groupId);
  }

  function applyMemberPicker() {
    if (!memberPickerGroupId || !pickerSelected.length) return;
    move(pickerSelected, memberPickerGroupId);
    setMemberPickerGroupId(null);
    setPickerSelected([]);
  }

  function balance() {
    if (busy || saveLock.current) return;
    if (eligibleParticipants.length === 0) {
      alert("먼저 참가자의 출석 상태를 확인해 주세요.");
      return;
    }
    const count = Math.max(1, drafts.length || Math.ceil(eligibleParticipants.length / 4));
    const next = Array.from({ length: count }, (_, index) => ({
      id: drafts[index]?.id || draftId(), name: drafts[index]?.name || defaultGroupName(index), sessionId: null, ruleMasterUserId: null as string|null, userIds: [] as string[],
    }));
    eligibleParticipants.forEach((participant, index) => next[index % count].userIds.push(participant.user_id));
    void save(next);
  }

  async function save(next = drafts) {
    if (!currentUserId || !editable || busy || saveLock.current) return;
    saveLock.current = true;
    setSaveStatus("저장 중…");
    try {
      setBusy(true);
      await saveGroups(
        supabase,
        eventId,
        currentUserId,
        next.map(group => ({
          ...group,
          userIds: group.userIds.filter(userId => eligibleIds.has(userId)),
        })),
      );
      await load();
      setSaveStatus("조 편성이 저장되었습니다.");
    } catch (error) {
      setSaveStatus("저장하지 못했습니다. 현재 편성을 확인한 뒤 다시 시도해 주세요.");
      try { await load(); } catch {}
      alert(error && typeof error === "object" && "message" in error ? String(error.message) : "저장에 실패했습니다.");
    } finally { saveLock.current = false; setBusy(false); }
  }

  async function removeGroup(group: GroupDraft) {
    if (!editable || busy) return;
    if (group.userIds.length) { alert("조원을 먼저 미배정이나 다른 조로 옮겨 주세요."); return; }
    setBusy(true);
    try {
      if (!group.id.startsWith("draft-")) await removeEmptyGroup(supabase, eventId, group.id);
      else {
        const { error } = await supabase.from("event_groups").insert({event_id:eventId,name:group.name,position:0,created_by:currentUserId,archived:true});
        if (error) throw error;
      }
      setDrafts(current => current.filter(item => item.id !== group.id));
      setSavedGroups(current => { const next = {...current}; delete next[group.id]; return next; });
    } catch (error) { alert(error && typeof error === "object" && "message" in error ? String(error.message) : "조를 삭제하지 못했습니다."); }
    finally { setBusy(false); }
  }

  async function reset() {
    if (!editable || !confirm("조 편성을 초기화할까요?\n\n현재 조와 조원 배정이 초기화됩니다. 필요한 조는 조 추가로 만들 수 있습니다. 입력한 게임과 점수 기록은 유지됩니다.")) return;
    try {
      setBusy(true);
      await clearGroups(supabase, eventId);
      await load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "조 편성을 초기화하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPlayRecords() {
    if (!playEditable || !confirm("플레이 기록을 정말 전체 초기화할까요?\n\n입력한 모든 게임, 판, 점수, 이벤트 통계와 해당 판의 평가가 삭제됩니다. 이 작업은 되돌릴 수 없습니다.")) return;
    try {
      setBusy(true);
      await clearEventPlayRecords(supabase, eventId);
      window.location.reload();
    } catch (error) {
      alert(error instanceof Error ? error.message : "플레이 기록을 초기화하지 못했습니다.");
      setBusy(false);
    }
  }

  const activeGroupIds = new Set(drafts.map(group => group.id));
  const previousGames = games.map(game => ({...game, rounds: game.rounds.filter(round => !round.group_id || !activeGroupIds.has(round.group_id))})).filter(game => game.rounds.length);

  return <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-white sm:p-7">
    <fieldset disabled={busy} className="min-w-0 border-0 p-0">
    <div className="flex flex-wrap justify-between gap-3">
      <div><p className="text-sm text-amber-300">GROUP PLAY</p><h2 className="text-2xl font-bold">조 편성 및 플레이</h2></div>
      {editable && <div className="flex gap-2"><button onClick={balance} className="rounded-xl bg-white/10 px-4">자동 균등 배정</button><button onClick={addGroup} className="rounded-xl bg-amber-400 px-4 font-bold text-zinc-950">+ 조 추가</button></div>}
    </div>
    {editable && <p role="status" aria-live="polite" className="mt-3 text-sm text-sky-300">{saveStatus || "인원 추가·이동·제외는 즉시 저장됩니다. 조 이름과 룰마스터 변경은 조 정보 저장을 눌러 주세요."}</p>}
    {isClosed && <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-sm text-emerald-200">이벤트가 마감되어 기록을 볼 수만 있습니다.</p>}
    <div className="mt-4 flex flex-wrap gap-2 text-xs text-zinc-300">{(Object.keys(PREFERENCE_META) as BoardgamePreference[]).map(value => <span key={value} className={`rounded-full border px-2.5 py-1 ${PREFERENCE_META[value].className}`}>{PREFERENCE_META[value].label}</span>)}</div>
    <div className="mt-5 rounded-xl border border-dashed border-white/10 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">미배정 {unassigned.length}명</p>{editable && selected.length > 0 && <p className="text-xs font-semibold text-amber-300">{selected.length}명 선택 · 이동할 조를 눌러주세요</p>}</div><div className="mt-2 flex flex-wrap gap-2">{unassigned.map(participant => {const active=selected.includes(participant.user_id);return <button disabled={!editable} key={participant.user_id} title={preferenceLabel(participant)} onClick={() => toggleSelected(participant.user_id)} className={`rounded-xl border px-3 py-2 transition disabled:cursor-default ${active?`${preferenceClass(participant)} outline-2 outline-sky-300`:preferenceClass(participant)}`}><ParticipantName participant={participant}/></button>})}</div></div>
    <div className="mt-5 space-y-5">{drafts.map(group => {
      const groupGames = games.map(game => ({ ...game, rounds: game.rounds.filter(round => round.group_id === group.id) })).filter(game => game.rounds.length);
      const groupEditable=Boolean(!isClosed&&(playEditable||group.ruleMasterUserId===currentUserId));
      return <article key={group.id} ref={node => {if(node)groupRefs.current.set(group.id,node);else groupRefs.current.delete(group.id)}} onClick={() => selected.length && move(selected, group.id)} className={`rounded-2xl border-2 p-4 transition ${selected.length && editable ? "cursor-pointer border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.2)]" : "border-white"}`}>
        <div className="flex flex-wrap items-center gap-2" onClick={event => event.stopPropagation()}>
          <input aria-label="조 이름" disabled={!editable} value={group.name} onChange={event => setDrafts(current => current.map(item => item.id === group.id ? { ...item, name: event.target.value } : item))} className="h-11 min-w-24 flex-1 rounded-xl bg-white/10 px-3 font-bold disabled:opacity-80 sm:max-w-48"/>
          <button aria-expanded={!collapsed.includes(group.id)} onClick={() => toggleCollapsed(group.id)} className="min-h-11 shrink-0 px-2 text-sm text-amber-300">{collapsed.includes(group.id) ? "더보기" : "접기"}</button>
        </div>
        {!collapsed.includes(group.id)&&<>
        {editable&&<div className="mt-3 flex flex-wrap items-center gap-2" onClick={event => event.stopPropagation()}>
          <button onClick={() => openMemberPicker(group.id)} className="min-h-11 rounded-xl bg-sky-400/15 px-3 text-sm font-bold text-sky-300">인원 추가</button>
          <button disabled={busy} onClick={() => void save()} className="min-h-11 rounded-xl border border-amber-400 px-3 text-sm font-bold text-amber-300 disabled:opacity-50">{busy ? "처리 중…" : "조 정보 저장"}</button>
          <button disabled={busy || group.userIds.length > 0} title={group.userIds.length ? "조원을 먼저 다른 조로 옮겨 주세요." : "빈 조 삭제 · 즉시 저장"} onClick={() => void removeGroup(group)} className="min-h-11 px-2 text-sm text-red-300 disabled:opacity-40">삭제</button>
        </div>}
        <div className="mt-3 flex flex-wrap gap-2">{group.userIds.map(userId => { const participant = participants.find(item => item.user_id === userId); const active=selected.includes(userId); return <button disabled={!editable} key={userId} title={preferenceLabel(participant)} onClick={event => { event.stopPropagation(); toggleSelected(userId); }} className={`rounded-xl border px-3 py-2 transition disabled:cursor-default ${active?`${preferenceClass(participant)} outline-2 outline-sky-300`:preferenceClass(participant)}`}>{participant ? <ParticipantName participant={participant}/> : "회원"}</button>; })}</div>
        {editable&&<label className="mt-3 block text-sm text-zinc-400">조 룰마스터<select value={group.ruleMasterUserId??""} onChange={event=>setDrafts(current=>current.map(item=>item.id===group.id?{...item,ruleMasterUserId:event.target.value||null}:item))} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-white"><option value="">룰마스터 미지정</option>{group.userIds.map(userId=>{const participant=participants.find(item=>item.user_id===userId);return <option key={userId} value={userId}>{participant?`${participantLabel(participant)} · ${participantBirthLabel(participant)}`.replace(/ · $/,""):"회원"}</option>})}</select></label>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <h3 className="font-bold">플레이 기록</h3>
          {groupEditable && <div className="flex flex-wrap gap-2" onClick={event => event.stopPropagation()}>
            <button disabled={busy} onClick={() => group.id.startsWith("draft-") ? alert("먼저 조 편성을 저장해 주세요.") : setAdding(group)} className="min-h-11 rounded-xl bg-amber-400 px-3 text-sm font-bold text-zinc-950">게임 추가</button>
            <button disabled={busy || savedGroups[group.id] !== groupSignature(group)} title="조 정보 저장 후 확인할 수 있습니다." onClick={() => setRecommending(group)} className="min-h-11 rounded-xl bg-emerald-400/15 px-4 py-2 font-bold text-emerald-300 disabled:opacity-40">게임 비추천</button>
          </div>}
        </div>
        <GroupRoundHistory games={groupGames} canManage={groupEditable} onChanged={load} onRepeat={game => repeatGame(group, game)} repeatDisabled={busy || savedGroups[group.id] !== groupSignature(group)} collapseKey={`${eventId}:${currentUserId || "guest"}:${group.id}`} /></>}
      </article>;
    })}</div>
    {previousGames.length > 0 && <div className="mt-6 rounded-2xl border border-white/10 p-4"><h3 className="font-bold">이전 조 플레이 기록</h3><p className="mt-1 text-sm text-zinc-400">정리된 조의 게임과 점수 기록입니다.</p><GroupRoundHistory games={previousGames} canManage={playEditable} onChanged={load} collapseKey={`${eventId}:previous-groups`}/></div>}
    {editable && <div className="mt-5 grid gap-3 sm:grid-cols-3"><button disabled={busy} onClick={reset} className="h-12 rounded-xl border border-white/15 text-zinc-300 disabled:opacity-50">조 편성 초기화</button>{playEditable && <button disabled={busy} onClick={resetPlayRecords} className="h-12 rounded-xl border border-red-400/40 text-red-300 disabled:opacity-50">플레이 기록 전체 초기화</button>}<button disabled={busy} onClick={() => void save()} className="h-12 rounded-xl bg-amber-400 font-bold text-zinc-950 disabled:opacity-50">조 정보 저장</button></div>}
    {adding && <AddGroupRoundDialog eventId={eventId} groupId={adding.id} userIds={adding.userIds} onClose={() => setAdding(null)} onSaved={load}/>}
    {recommending && <GameAvoidanceDialog group={recommending} participants={participants} onClose={() => setRecommending(null)}/>}
    {memberPickerGroupId && <div className="fixed inset-0 z-[130] flex items-end bg-black/75 sm:items-center sm:justify-center" onClick={() => setMemberPickerGroupId(null)}><section className="flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-white/10 bg-zinc-950 p-5 sm:max-w-xl sm:rounded-3xl sm:p-6" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold text-sky-300">MEMBER MOVE</p><h3 className="mt-1 text-xl font-bold">{drafts.find(group=>group.id===memberPickerGroupId)?.name}에 인원 추가</h3><p className="mt-1 text-sm text-zinc-400">여러 명을 선택하면 기존 조에서 이 조로 이동합니다.</p></div><button onClick={() => setMemberPickerGroupId(null)} className="h-11 w-11 shrink-0 rounded-full bg-white/10 text-xl">×</button></div><div className="mt-5 overflow-y-auto pr-1">{[{label:"미배정",ids:unassigned.map(item=>item.user_id)},...drafts.filter(group=>group.id!==memberPickerGroupId).map(group=>({label:group.name,ids:group.userIds}))].map(source=><div key={source.label} className="mb-5"><p className="mb-2 text-sm font-bold text-zinc-300">{source.label} {source.ids.length}명</p>{source.ids.length?<div className="flex flex-wrap gap-2">{source.ids.map(userId=>{const participant=participants.find(item=>item.user_id===userId);const active=pickerSelected.includes(userId);return <button key={userId} title={preferenceLabel(participant)} onClick={()=>setPickerSelected(current=>current.includes(userId)?current.filter(id=>id!==userId):[...current,userId])} className={`rounded-xl border px-3 py-2 transition ${active?`${preferenceClass(participant)} outline-2 outline-sky-300`:preferenceClass(participant)}`}>{participant?<ParticipantName participant={participant}/>:"회원"}</button>})}</div>:<p className="text-sm text-zinc-600">선택할 멤버가 없습니다.</p>}</div>)}<div className="mb-4 border-t border-white/15 pt-4"><p className="font-bold">현재 조원 · 누르면 조에서 제외</p><p className="mt-1 text-xs text-zinc-400">제외한 멤버는 미배정으로 이동합니다. 즉시 저장됩니다. 기존 플레이 기록은 유지됩니다.</p><div className="mt-3 flex flex-wrap gap-2">{drafts.find(group => group.id === memberPickerGroupId)?.userIds.map(userId => { const participant = participants.find(item => item.user_id === userId); return <button key={userId} onClick={() => unassign(userId)} className={`min-h-11 rounded-xl border px-3 py-2 ${preferenceClass(participant)}`} title="눌러서 미배정으로 이동">{participant ? <ParticipantName participant={participant}/> : "회원"}<span className="ml-2 text-red-300" aria-hidden="true">×</span></button>; })}</div></div></div><button disabled={!pickerSelected.length} onClick={applyMemberPicker} className="mt-2 min-h-12 rounded-xl bg-amber-400 font-bold text-zinc-950 disabled:opacity-40">선택한 {pickerSelected.length}명 추가</button></section></div>}
  </fieldset>
  </section>;
}
