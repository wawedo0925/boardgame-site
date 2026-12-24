import Link from "next/link";
import PartySteps from "./PartySteps";

export const metadata = {
  title: "팟 참여와 모집 방법",
  description: "보드라운지 오픈채팅에서 게임 팟을 찾거나 직접 만들고, 홈페이지에서 참가를 확정하는 방법을 알려드려요.",
};

export default function PartyGuide() {
  return (
    <main className="mx-auto max-w-3xl break-keep px-5 pb-20 pt-8 leading-7 tracking-tight sm:px-10 sm:pt-14">
      <Link href="/about/boardgame" className="text-sm font-bold text-amber-300 hover:underline">← 보드게임 정기모임 소개</Link>
      <h1 className="mt-6 text-3xl font-black sm:text-4xl">팟 참여와 모집 방법</h1>
      <p className="mt-3 text-zinc-200">‘팟’은 한 게임을 함께할 팀이에요.</p>
      <dl className="my-6 divide-y divide-white/10 rounded-2xl bg-zinc-900 px-4 sm:px-6">
        {[
          ["정기모임", "선택", "첫 방문은 팟 없이 오세요. 두 번째부터는 미리 팟을 정해도, 현장에서 골라도 돼요."],
          ["수요일 팟 데이", "필수", "미리 팟을 만들거나 팟에 들어간 분만 입장할 수 있어요."],
        ].map(([name, rule, detail]) => (
          <div key={name} className="py-4">
            <dt className="flex items-center gap-3 font-bold">{name}<span className={rule === "필수" ? "text-amber-300" : "text-emerald-300"}>팟 {rule}</span></dt>
            <dd className="mt-1 text-[15px] leading-6 text-zinc-300">{detail}</dd>
          </div>
        ))}
      </dl>
      <PartySteps />
      <aside className="mt-8 border-t border-white/15 pt-5">
        <h2 className="font-bold text-amber-300">수요일 팟 데이 참가비</h2>
        <p className="mt-2 text-zinc-200">1인 10,000원이에요. 운영진을 제외한 일반 멤버가 만든 팟이 성사되면 개설자는 무료로 참가해요.</p>
        <Link href="/boardgames" prefetch={false} className="mt-4 inline-block font-bold underline underline-offset-4">보유 보드게임 목록 보기 →</Link>
      </aside>
    </main>
  );
}
