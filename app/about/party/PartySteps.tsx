"use client";

import Link from "next/link";
import { useState } from "react";
import OpenChatLink from "../OpenChatLink";

const guides = [
  {
    label: "팟에 참가하기",
    steps: [
      ["카카오톡에서 팟 찾기", "팟은 보드라운지 오픈채팅방의 ‘일정’에서만 볼 수 있어요. 원하는 날짜에 GM이 올린 팟을 찾아보세요."],
      ["정보 확인 후 ‘참가’ 누르기", "일정 댓글에서 게임 이름, 모집 인원, 웨이트(난이도)를 확인하고 카카오톡 일정에서 ‘참가’를 눌러요."],
      ["홈페이지에서 참석 확정하기", "같은 날짜의 정기모임이나 수요일 팟 데이를 선택해요. 유료 참가자는 먼저 입금한 뒤 ‘참가’를 눌러 주세요."],
    ],
    example: "목요일 아줄 팟을 골랐다면 홈페이지에서도 같은 목요일의 보드게임 정기모임에 신청해 주세요.",
  },
  {
    label: "직접 만들기",
    steps: [
      ["직접 설명할 수 있는 게임 고르기", "내가 갖고 있거나 보드라운지에 있는 게임이어야 해요. GM이 참가자에게 게임 규칙을 직접 설명해요."],
      ["카카오톡 일정에 팟 올리기", "보드라운지 오픈채팅방의 ‘일정’에 모집 양식에 맞춰 등록해요. 일정 댓글에 게임 이름, 모집 인원, 웨이트(난이도)를 적어 주세요."],
      ["정원이 차면 GM 혜택으로 신청하기", "홈페이지에서 같은 날짜의 정기모임이나 수요일 팟 데이를 열어 주세요."],
    ],
    example: "게임명 [게임 이름] · GM 포함 4명(3명 모집) · 웨이트 [난이도 점수] · 시작 전에 규칙을 설명해 드릴게요.",
  },
];

export default function PartySteps() {
  const [index, setIndex] = useState(0);
  const guide = guides[index];
  return (
    <section aria-label="팟 신청 절차">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900 p-1">
        {guides.map(({ label }, i) => (
          <button key={label} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}
            className={index === i ? "rounded-lg bg-emerald-300! py-3 font-bold text-zinc-950" : "rounded-lg py-3 font-bold text-zinc-300"}>{label}</button>
        ))}
      </div>
      <ol className="mt-6 space-y-6">
        {guide.steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-300/10 text-sm font-bold text-emerald-300">{i + 1}</span>
            <div>
              <h2 className="text-lg font-bold">{title}</h2>
              <p className="mt-1 text-zinc-300">{body}</p>
              {i === index && <div className="mt-3"><OpenChatLink /></div>}
              {index === 1 && i === 2 && <p className="mt-2 font-bold text-emerald-300">참가 → 팟 GM혜택 정참</p>}
              {i === 1 && <details className="mt-2 text-[15px]">
                <summary className="cursor-pointer font-bold text-emerald-300">{index ? "일정 댓글 예시" : "참가 예시"} 보기</summary>
                <p className="mt-2 rounded-xl bg-zinc-900 p-4">{guide.example}</p>
              </details>}
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-7 grid gap-3">

        <Link href="/events" className="rounded-xl border border-amber-300/60 px-4 py-4 text-center font-bold text-amber-300 hover:bg-amber-300/10">홈페이지 모임 일정 보기 →</Link>
      </div>
    </section>
  );
}
