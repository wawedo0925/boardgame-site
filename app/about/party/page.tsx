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
      "보드라운지 카카오톡 오픈채팅에서 원하는 날짜와 게임 이름으로 모집글을 찾아요.",
      "빈자리가 있는지, 처음 해 보는 사람도 함께할 수 있는지 물어보세요.",
      "모집한 분에게 합류 확인을 받으면 모임 날짜와 시작 시간을 다시 맞춰 봐요.",
    ],
    example: "목요일 아줄 팟에 한 자리 남았나요? 처음 해 보는데 규칙 설명을 듣고 같이 하고 싶어요!",
  },
  {
    title: "직접 팟을 만들려면",
    steps: [
      "홈페이지에서 모임 날짜와 시간을 고르고, 하고 싶은 게임의 인원과 소요 시간을 확인해요.",
      "오픈채팅에 날짜, 시작 시간, 게임 이름, 모집 인원과 규칙 설명 가능 여부를 적어요.",
      "인원이 모이면 참가자들에게 확정된 명단과 시간을 알리고 홈페이지 신청도 안내해 주세요.",
    ],
    example: "이번 목요일 정기모임 저녁 7시 20분에 아줄 하실 분! 저 포함 4명으로 3명 더 구해요. 제가 규칙 설명해 드릴게요.",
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
        <p className="text-sm leading-6 text-zinc-300">오픈채팅에서 팟을 정한 뒤 홈페이지에서도 참가 신청해 주세요.</p>
      </div>
      <div className="mt-9 grid gap-9 sm:grid-cols-2">
        {guides.map(({ title, steps, example }) => (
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
              <figcaption className="text-xs font-bold text-amber-300">오픈채팅 예시</figcaption>
              <blockquote className="mt-2 text-sm leading-6">{example}</blockquote>
            </figure>
          </section>
        ))}
      </div>
      <section className="mt-10 border-t border-amber-300/30 pt-7">
        <h2 className="text-xl font-bold">마지막은 홈페이지에서 참가 확정</h2>
        <p className="mt-3 max-w-2xl leading-7 text-zinc-300">팟이 정해지면 각자 홈페이지에서 같은 날짜의 모임을 열어 주세요. 무료 대상자를 제외하고 참가비를 먼저 입금한 뒤 모두 <strong className="text-white">참가</strong> 버튼을 눌러야 해요.</p>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-300"><strong className="text-emerald-300">팟 데이 혜택</strong> · 운영진을 제외한 일반 멤버가 만든 팟이 성사되면 개설자는 무료예요. 그 외 참가자는 1인 10,000원이에요.</p>
        <div className="mt-6 flex flex-col gap-3 text-center font-bold sm:flex-row">
          <Link href="/events" className="rounded-xl bg-amber-400 px-6 py-4 text-zinc-950 hover:bg-amber-300">모임 일정 보기 →</Link>
          <Link href="/boardgames" prefetch={false} className="rounded-xl border border-white/20 px-6 py-4 hover:bg-white/10">보드게임 목록 보기</Link>
        </div>
      </section>
    </main>
  );
}
