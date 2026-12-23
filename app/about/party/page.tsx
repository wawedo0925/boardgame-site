import Link from "next/link";
import OpenChatLink from "../OpenChatLink";

export const metadata = {
  title: "팟 참여와 모집 방법",
  description: "보드라운지 오픈채팅에서 게임 팟을 찾거나 직접 만들고, 홈페이지에서 참가를 확정하는 방법을 알려드려요.",
};

const guides = [
  {
    title: "모집 중인 팟에 들어가려면",
    steps: [
      "보드라운지 카카오톡 오픈채팅방에서 ‘일정’을 열고 원하는 날짜에 GM이 올린 팟을 찾아요.",
      "일정 댓글에서 게임 이름, 모집 인원, 웨이트(게임 난이도) 등을 확인하고 원하는 팟의 ‘참가’를 눌러요.",
      "보드라운지 홈페이지에서 같은 날짜의 정기모임이나 수요일 팟 데이에 참가 신청하면 돼요.",
    ],
    caption: "참가 예시",
    example: "목요일 아줄 팟에 참가했다면 홈페이지에서도 같은 목요일의 보드게임 정기모임에 신청해 주세요.",
  },
  {
    title: "직접 팟을 만들려면",
    steps: [
      "내가 갖고 있거나 보드라운지에 있는 게임 중에서 참가자에게 직접 룰을 설명할 수 있는 게임을 골라요.",
      "카카오톡 오픈채팅방의 ‘일정’에 모집 양식에 맞춰 팟을 올려요. 일정 댓글에 게임 이름, 모집 인원, 웨이트 등 기본 정보를 적어 주세요.",
      "정원이 다 차면 홈페이지에서 같은 날짜의 정기모임이나 수요일 팟 데이를 열고 ‘참가’를 누른 뒤 ‘팟 GM혜택 정참’을 선택해요.",
    ],
    caption: "카카오톡 일정 댓글 예시",
    example: "게임명 [게임 이름] · GM 포함 4명(3명 모집) · 웨이트 [난이도 점수] · 게임 시작 전에 룰을 설명해 드릴게요.",
  },
];

export default function PartyGuide() {
  return (
    <main className="mx-auto max-w-5xl break-keep px-5 pb-20 pt-8 sm:px-10 sm:pt-14">
      <Link href="/about/boardgame" className="text-sm font-bold text-amber-300 hover:underline">← 보드게임 정기모임 소개</Link>
      <h1 className="mt-7 text-3xl font-black tracking-tight sm:text-5xl">팟이란 무엇인가요?</h1>
      <p className="mt-4 max-w-2xl leading-7 text-zinc-300">
        <strong className="text-emerald-300">팟은 특정 게임을 함께하려고 미리 모인 팀</strong>이에요.
        예를 들어 목요일에 ‘아줄’을 하고 싶은 네 명이 오픈채팅에서 약속하면 한 팟이 돼요.
      </p>
      <section className="mt-8 rounded-2xl border border-emerald-300/25 bg-emerald-300/5 p-5 sm:p-7">
        <h2 className="text-xl font-bold">팟이 꼭 필요한가요?</h2>
        <dl className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-8">
          <div>
            <dt className="font-bold text-emerald-300">정기모임 · 선택</dt>
            <dd className="mt-1 text-sm leading-6 text-zinc-300">첫 방문에는 팟 없이 정기모임으로 오세요. 두 번째 방문부터는 미리 팟을 정해도 되고, 현장에서 게임을 골라도 돼요.</dd>
          </div>
          <div>
            <dt className="font-bold text-emerald-300">팟 데이 · 필수</dt>
            <dd className="mt-1 text-sm leading-6 text-zinc-300">오픈채팅에서 미리 팟을 만들거나 팟에 합류한 분들만 입장할 수 있어요. 홈페이지에만 신청하면 참여가 어려워요.</dd>
          </div>
        </dl>
      </section>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <OpenChatLink />
        <p className="text-sm leading-6 text-zinc-300">모집 중인 팟은 보드라운지 카카오톡 오픈채팅방의 ‘일정’에서만 확인할 수 있어요.</p>
      </div>
      <div className="mt-9 grid gap-9 sm:grid-cols-2">
        {guides.map(({ title, steps, caption, example }) => (
          <section key={title}>
            <h2 className="text-xl font-bold">{title}</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-6 text-zinc-300">
                  <span aria-hidden="true" className="font-mono font-bold text-emerald-300">0{index + 1}</span>{step}
                </li>
              ))}
            </ol>
            <figure className="mt-5 rounded-2xl rounded-tl-sm bg-zinc-900 p-5">
              <figcaption className="text-xs font-bold text-amber-300">{caption}</figcaption>
              <blockquote className="mt-2 text-sm leading-6">{example}</blockquote>
            </figure>
          </section>
        ))}
      </div>
      <section className="mt-10 border-t border-amber-300/30 pt-7">
        <h2 className="text-xl font-bold">마지막은 홈페이지에서 참가 확정</h2>
        <p className="mt-3 max-w-2xl leading-7 text-zinc-300">카카오톡에서 팟에 참가한 뒤에는 홈페이지에서도 모임에 신청해야 참석이 확정돼요. 유료 참가자는 참가비를 먼저 입금해 주세요.</p>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-300"><strong className="text-emerald-300">팟 데이 혜택</strong> · 운영진을 제외한 일반 멤버가 만든 팟이 성사되면 개설자는 무료예요. 그 외 참가자는 1인 10,000원이에요.</p>
        <div className="mt-6 flex flex-col gap-3 text-center font-bold sm:flex-row">
          <Link href="/events" className="rounded-xl bg-amber-400 px-6 py-4 text-zinc-950 hover:bg-amber-300">모임 일정 보기 →</Link>
          <Link href="/boardgames" prefetch={false} className="rounded-xl border border-white/20 px-6 py-4 hover:bg-white/10">보드게임 목록 보기</Link>
        </div>
      </section>
    </main>
  );
}
