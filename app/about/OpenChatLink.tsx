export default function OpenChatLink() {
  return (
    <a
      href="https://open.kakao.com/o/po9dGM0h"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#fee500] px-4 py-4 font-bold text-[#191600] transition hover:bg-[#ffed54] sm:w-auto sm:px-6"
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C5.9 2 1 5.9 1 10.7c0 3.1 2.1 5.8 5.3 7.4L5 22l5-2.8 2 .2c6.1 0 11-3.9 11-8.7S18.1 2 12 2Z" />
      </svg>
      카카오톡 오픈채팅 입장
      <span aria-hidden="true">↗</span>
      <span className="sr-only">(새 창)</span>
    </a>
  );
}
