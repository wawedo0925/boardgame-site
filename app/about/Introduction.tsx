import Image from "next/image";
import Link from "next/link";
import OpenChatLink from "./OpenChatLink";

export const introductionMetadata = {
  title: "우리 모임 소개",
  description: "신사역에서 걸어서 3분, 보드라운지 전용 공간에서 즐기는 보드게임, 머더미스터리, 시계탑에 흐른피와 첫 참가 방법을 소개해요.",
};

export const themes = [
  {
    slug: "boardgame", name: "보드게임", color: "#81ebbc", x: 221,
    listHref: "/boardgames",
    title: "첫 정기모임, 3시간 동안 뭘 하나요?",
    intro: "혼자 오셔도 함께할 사람을 미리 찾을 필요 없어요. 게임을 한 번도 안 해봤다면 가벼운 한 판부터 같이 시작해요.",
    steps: [
      ["도착하면 가볍게 인사해요", "운영진에게 첫 방문이라고 알려 주세요. 처음 온 분들끼리 모여 서로 이름을 익히고, 좋아하는 게임이나 취향을 이야기하며 어색함을 풀어요."],
      ["파티 게임으로 첫 판을 열어요", "힌트를 듣고 단어를 맞히거나 서로의 생각을 읽는 파티 게임, 규칙이 쉬운 라이트 게임부터 즐겨요. 규칙은 현장에서 설명하니 미리 공부할 필요 없어요."],
      ["마지막 한 시간은 다 같이", "여럿이 모여 대화 속에서 마피아를 찾아보거나, 테이블별로 다른 게임을 한 판 더 즐겨요. 당일 인원과 분위기에 따라 진행 순서는 달라질 수 있어요."],
    ],
    note: "첫 방문이라면 제목에 ‘정기’가 들어간 보드게임 모임을 골라 주세요. ‘팟 데이’는 미리 함께할 팀을 정한 분들만 참가할 수 있어요.",
  },
  {
    slug: "mystery", name: "머더미스터리", color: "#ffa3ad", x: 603,
    listHref: "/murder-mystery",
    title: "사건 당일, 당신은 어디에 있었나요?",
    intro: "한 편의 추리극 속 인물이 되어 사건을 풀어요. 같은 밤을 겪었지만 각자 알고 있는 사실과 감추고 싶은 비밀이 달라요.",
    steps: [
      ["배역 읽기", "진행자(GM)의 안내에 따라 내 인물의 배경과 목표를 읽어요. 대사를 외울 필요 없이 내 말로 대화하면 돼요."],
      ["단서 맞춰 보기", "단서를 조사하고 다른 인물에게 질문해요. “그때 누구와 있었어요?”처럼 서로의 이야기가 엇갈리는 지점을 찾아보세요."],
      ["결말 확인하기", "작품에 따라 범인을 지목하거나 각자의 선택을 내려요. 마지막에 사건의 전말과 서로의 비밀을 확인해요."],
    ],
    note: "처음 접하는 작품을 골라 주세요. 늦참은 어렵고, 모임이 끝난 뒤에도 줄거리와 반전은 다음 참가자를 위해 비밀로 지켜 주세요.",
  },
  {
    slug: "clocktower", name: "시계탑에 흐른피", color: "#a7c7ff", x: 981,
    title: "우리 마을에 악마가 숨어 있어요.",
    intro: "‘시계탑에 흐른피’는 각자 다른 능력을 가진 선한 팀과 악한 팀이 맞붙는 마피아 게임이에요. 죽은 뒤에도 대화와 추리에 참여할 수 있어요.",
    steps: [
      ["비밀 역할 받기", "이야기꾼이 게임을 진행해요. 나만 아는 캐릭터와 능력을 확인하고, 궁금한 점은 이야기꾼에게 물어보세요."],
      ["밤과 낮 보내기", "밤에는 이야기꾼의 신호에 따라 능력을 사용하거나 정보를 얻어요. 낮에는 둘씩 또는 다 같이 이야기하며 누구를 믿을지 판단해요."],
      ["후보를 지명하고 투표하기", "의심되는 사람을 지명하고 이야기를 들은 뒤 투표해요. 선한 팀은 악마를 찾아내고, 악한 팀은 악마를 끝까지 숨기는 게 목표예요."],
    ],
    note: "처음이라면 시작 30분 전까지 도착해 규칙 설명을 들어 주세요. 일정에 별도 설명 시간이 있다면 그 시각에 맞춰 주세요. 늦참은 어려워요.",
  },
];

export function Introduction({ theme }: { theme: typeof themes[number] }) {
  return (
    <main className="mx-auto w-full max-w-5xl break-keep px-5 pb-20 pt-8 sm:px-10 sm:pt-14">
      <p className="text-xs font-bold tracking-[.24em] text-amber-400">BOARD LOUNGE</p>
      <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">우리 모임 소개</h1>
      <p className="mt-4 max-w-2xl text-pretty leading-7 text-zinc-300">
        보드라운지는 <strong className="text-amber-300">신사역에서 도보 3분</strong> 거리에{" "}
        <br className="sm:hidden" />보드게임 전용 공간을 보유한 모임이에요.
        <br />혼자 오셔도, 커플이나 부부가 함께 오셔도 좋아요!
        <br />첫 만남은 보드게임 정기모임에서 시작해요.
      </p>
      <nav aria-label="모임 종류" className="mt-8 grid grid-cols-3 gap-2 sm:gap-5">
        {themes.map((item, i) => {
          const active = item.slug === theme.slug;
          return (
            <Link key={item.slug} href={"/about/" + item.slug} scroll={false}
              aria-current={active ? "page" : undefined}
              style={{ borderColor: active ? item.color : undefined }}
              className="group overflow-hidden rounded-xl border border-white/15 bg-zinc-900 transition hover:border-amber-300 sm:rounded-2xl">
              <div className="relative aspect-[1/1] overflow-hidden sm:aspect-[1.45]">
                <Image src="/about/cards.png" alt="" width={1586} height={992} preload
                  className="absolute top-1/2 h-auto w-[510%] max-w-none -translate-y-[50%] transition-transform duration-500 motion-safe:group-hover:scale-105"
                  style={{ left: (50 - item.x / 1586 * 510) + "%" }} />
              </div>
              <div className="flex flex-col items-center gap-1 py-3 lg:flex-row lg:justify-between lg:px-5 sm:py-4" style={{ color: active ? item.color : undefined }}>
                <span className="text-center break-keep text-[clamp(12px,3.5vw,16px)] font-bold sm:text-lg">{item.name}</span>
                <span aria-hidden="true" className="font-mono text-[11px] tracking-wider">{active ? "◆ " : ""}No.00{i + 1}</span>
              </div>
            </Link>
          );
        })}
      </nav>
      <article className="mt-9 sm:mt-12">
        <p className="text-sm font-bold" style={{ color: theme.color }}>{theme.name} 진행 방식</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{theme.title}</h2>
        <p className="mt-3 max-w-2xl leading-7 text-zinc-300">{theme.intro}</p>
        <ol className="mt-6 grid gap-5 sm:grid-cols-3 sm:gap-8">
          {theme.steps.map(([title, body], i) => (
            <li key={title} className="border-t border-white/15 pt-4">
              <h3 className="font-bold"><span className="mr-3 font-mono" style={{ color: theme.color }}>0{i + 1}</span>{title}</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-300">{body}</p>
            </li>
          ))}
        </ol>
        {theme.slug === "boardgame" && (
          <section className="mt-8 border-t border-white/15 pt-6">
            <h3 className="text-xl font-bold">두 번째 방문부터는?</h3>
            <p className="mt-2 max-w-2xl leading-7 text-zinc-300">
              해 보고 싶은 게임이 생겼다면 카카오톡 오픈채팅에서 함께할 팀인 ‘팟’을 찾아보세요.
              이미 모집 중인 팟에 들어가거나 직접 사람을 모아도 돼요. 정기모임에서는 팟 없이 현장에서 게임을 골라도 좋아요.
            </p>
          </section>
        )}
        {theme.listHref && (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            {theme.slug === "boardgame" && (
              <Link href="/about/party" className="flex items-center justify-between gap-6 rounded-xl bg-emerald-300 px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-200">
                팟이란 무엇인가요? <span aria-hidden="true" className="text-lg">→</span>
              </Link>
            )}
            <Link href={theme.listHref} prefetch={false}
              className="flex items-center justify-between gap-6 rounded-xl border px-5 py-3 text-sm font-bold transition hover:bg-white/10"
              style={{ color: theme.color, borderColor: theme.color + "80" }}>
              {theme.slug === "boardgame" ? "보유 보드게임" : theme.name} 목록 보기 <span aria-hidden="true" className="text-lg">→</span>
            </Link>
          </div>
        )}
        <aside className="mt-6 rounded-xl bg-white/5 p-5 text-sm leading-6 text-zinc-200">
          <strong className="mb-1 block" style={{ color: theme.color }}>참가 전에 꼭 확인해 주세요</strong>{theme.note}
        </aside>
      </article>
      {theme.slug === "boardgame" && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">정기모임 안내</h2>
          <dl className="mt-3 divide-y divide-white/10 text-sm sm:text-base">
            {[["화요일 · 목요일", "19:20 – 22:20"], ["일요일", "15:00 – 18:00"], ["기본 참가비", "1인 10,000원"]].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-2 py-3">
                <dt className="text-zinc-300">{label}</dt>
                <dd className="font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm leading-6 text-zinc-400">날짜별 변경 사항은 모임 상세페이지에서 확인해 주세요.</p>
        </section>
      )}
      <section className="mt-10 border-t border-amber-300/30 pt-7">
        <h2 className="text-xl font-bold">처음 참가하려면</h2>
        <ol className="mt-3 max-w-2xl list-decimal space-y-2 pl-5 leading-7 text-zinc-300 marker:text-amber-300">
          <li>로그인 후 <Link className="text-white underline underline-offset-4" href="/mypage">마이페이지</Link>에서 활동 정보를 입력해 주세요.</li>
          <li>모임 일정에서 보드게임 정기모임을 고르고 시간과 장소, 참가비를 확인해 주세요.</li>
          <li>안내에 따라 입금한 뒤 <strong className="text-white">홈페이지에서 참가 버튼</strong>을 눌러 주세요. 카카오톡 일정에서만 참석을 누르면 신청이 완료되지 않아요.</li>
        </ol>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <OpenChatLink />
          <Link className="inline-flex justify-center rounded-xl border border-amber-400/60 px-7 py-4 font-bold text-amber-300 hover:bg-amber-400/10" href="/events">모임 일정 보기　→</Link>
        </div>
      </section>
    </main>
  );
}
