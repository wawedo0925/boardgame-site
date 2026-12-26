"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { createClient } from "@/lib/supabase/client";

type Props = {
  eventId: string;
  eventTitle: string;
  isCancelled: boolean;
  canEdit: boolean;
  preserveRecords: boolean;
  isEnded: boolean;
  canCancel: boolean;
  canDelete: boolean;
  onChanged: () => void;
};

export default function EventCancellationCard({
  eventId,
  eventTitle,
  isCancelled,
  canEdit,
  preserveRecords,
  isEnded,
  canCancel,
  canDelete,
  onChanged,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  if (!canCancel && !canDelete) return null;

  async function cancelEvent() {
    if (isCancelled) return;
    const message = preserveRecords
      ? `“${eventTitle}” 일정을 취소할까요? 참가·조 편성·플레이 기록은 유지됩니다. ${isEnded ? "종료된 일정이라 알림은 보내지 않습니다." : "참가자와 대기자에게 알림을 보냅니다."} 취소 후 다시 열 수 없습니다.`
      : "이 이벤트를 취소할까요? 참가자와 대기자에게 알림을 보낸 뒤 참가·대기·조 편성·플레이 기록을 삭제합니다. 이 작업은 되돌릴 수 없습니다.";
    if (!window.confirm(message)) return;

    setBusy(true);
    const { error } = await supabase.rpc("set_event_cancelled", {
      p_event_id: eventId,
      p_cancelled: true,
    });
    setBusy(false);

    if (error) {
      alert(`처리에 실패했습니다: ${error.message}`);
      return;
    }

    onChanged();
    setOpen(false);
  }

  async function hardDelete() {
    const typed = window.prompt(
      `이벤트와 연결된 참가자, 조, 판, 결과 기록이 모두 영구 삭제됩니다.\n계속하려면 이벤트 제목을 정확히 입력하세요.\n\n${eventTitle}`,
    );
    if (typed !== eventTitle) {
      if (typed !== null) alert("이벤트 제목이 일치하지 않아 삭제하지 않았습니다.");
      return;
    }
    if (!window.confirm("정말 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.")) return;

    setBusy(true);
    const { error } = await supabase.rpc("hard_delete_event", { p_event_id: eventId });
    setBusy(false);
    if (error) {
      alert(`영구 삭제에 실패했습니다: ${error.message}`);
      return;
    }

    alert("이벤트가 영구 삭제되었습니다.");
    router.replace("/events");
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="inline-flex items-center rounded-2xl border border-red-400/30 bg-red-400/5 px-5 py-3 text-sm font-semibold text-red-300 transition hover:bg-red-400/10"
      >
        이벤트 관리
      </button>

      {open && (
        <div className="fixed left-1/2 top-1/2 z-[100] max-h-[85dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-red-400/25 bg-zinc-950 p-4 shadow-2xl shadow-black/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-red-300">EVENT MANAGEMENT</p>
              <p className="mt-2 text-sm font-semibold text-white">
                {isCancelled ? "취소된 이벤트 관리" : "이벤트 취소·삭제"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-zinc-500 hover:bg-white/5 hover:text-white"
              aria-label="이벤트 관리 메뉴 닫기"
            >
              ×
            </button>
          </div>

          <p className="mt-2 text-xs leading-5 text-zinc-400">
            {isCancelled ? "이미 취소된 일정입니다." : preserveRecords
              ? "취소하면 참가·조 편성·플레이 기록은 유지됩니다."
              : "취소하면 참가·대기·조 편성·플레이 기록이 삭제됩니다."}
            {!isCancelled && " 반복 일정은 이후 회차 번호가 당겨집니다."}
            {canDelete && " 영구 삭제하면 연결된 기록도 함께 삭제됩니다."}
          </p>

          <div className="mt-4 grid gap-2">
            {canEdit && (
              <Link
                href={`/events/${eventId}/edit`}
                onClick={() => setOpen(false)}
                className="rounded-xl border border-sky-400/35 bg-sky-400/5 px-4 py-2.5 text-center text-sm font-semibold text-sky-300 transition hover:bg-sky-400/10"
              >
                이벤트 정보 수정
              </Link>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={cancelEvent}
                disabled={busy}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                  "border border-red-400/40 text-red-300 hover:bg-red-400/10"
                }`}
              >
                {busy ? "처리 중..." : "이벤트 취소"}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={hardDelete}
                disabled={busy}
                className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
              >
                영구 삭제
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
