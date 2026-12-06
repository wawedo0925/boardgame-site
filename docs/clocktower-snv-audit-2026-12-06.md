# 화단에 꽃피운 이단 이야기꾼 운영 점검

기준: 2026-12-06. 사용자 제공 한국어 캐릭터 해설서·밤 순서표와 구현을 대조했다. 원본 자료는 비공개 로컬 참고 자료이며 이 문서에 복제하지 않았다.

## 이번 수정

- 꽃팔이 소녀·포고꾼: 다음 밤의 빈 투표 목록이 전날 기록을 지우지 않도록 보존한다. 지목·투표 당시 캐릭터도 함께 보존하여 이후 역할 변경이 과거 판정을 바꾸지 않는다. 취소된 지목은 제외한다.
- 상태 수정: 취함·중독·보호 변경을 사망보다 먼저 적용한다. 보호와 사망을 동시에 지정한 모순된 입력은 거절한다. 마지막 악마 사망, 쌍둥이 승리 제한 해제 등은 즉시 승리 조건을 확인한다.
- 밤중 집착 처형: 현재 차례를 마치고 자동 진행을 일시정지한 뒤 전용 버튼을 사용할 수 있다. 밤 처형은 낮 처형 횟수에 포함하지 않는다. 같은 참가자의 같은 밤 중복 처형과 같은 낮 두 번째 처형을 차단한다.
- 새로운 쌍둥이: 짝 지정 전 성급하게 선한 팀 승리를 확정하지 않는다. 상태 수정으로 생긴 쌍둥이도 짝 지정·양쪽 비공개 안내를 진행한다.
- 현자: 정상 제안은 생존 악마를 우선하고 거짓 제안은 모든 악마를 제외한다.
- 반복 정보: 취함·중독·보르톡스에서 이야기꾼이 실제 확정한 수정 답을 저장해 같은 정보 조건에서 재사용한다.
- 밤 완료 뒤 상태 수정으로 새 차례가 생기면 밤 진행을 다시 열고 이야기꾼이 재개하도록 한다.
- 쌍둥이 처형으로 종료되더라도 사망 기록의 밤/낮 구분을 보존한다.

## 25개 역할 점검 범위

| 역할 | 확인한 분기 |
| --- | --- |
| 시계공 | 최초 정보, 한 번 사용, 변경 후 새 능력, 취함·중독·보르톡스 |
| 꿈꾸는 자 | 대상 실제 역할과 선/악 역할 한 쌍, 거짓 정보, 대상별 반복 정보 |
| 뱀 조련사 | 생존 악마 선택, 역할·소속 교환, 새 뱀 조련사 중독, 무효 상태 |
| 수학자 | 이야기꾼 정상 수치 입력, 수정 가능한 전달 수치, 비공개 결과 |
| 꽃팔이 소녀 | 전날 악마 투표, 전날 기록 유지, 역할 변경 전 기록 |
| 포고꾼 | 전날 하수인 지목, 투표와 지목 구분, 역할 변경 전 기록 |
| 예언자 | 사망한 악한 플레이어 수, 정보 왜곡, 반복 답변 |
| 백치천재 | 비공개 질문·답변, 정상/취함/중독/보르톡스 안내 |
| 재봉사 | 두 대상 소속 비교, 패스, 한 번 사용, 무효 상태에서도 소모 |
| 철학자 | 선한 능력 획득, 실제 역할 유지, 중복 캐릭터 취함, 사용 기록 |
| 화가 | 낮 질문, 한 번 사용, 비공개 답변, 블러핑 선언 확인 |
| 곡예사 | 최초 낮, 누적 최대 5개, 선언 당시 정답 수, 다음 밤 정보 |
| 현자 | 악마 사망 원인, 무효 상태에서도 정보 차례, 여러 악마의 제안 |
| 변종 | 낮/밤 집착 처형, 무효 상태 차단, 쌍둥이와 승리 상호작용 |
| 이발사 | 죽은/산 참가자 교환, 소속·생사 유지, 다른 악마 제외, 새 능력 |
| 사랑꾼 | 즉시 사망 효과, 무효 상태의 사망, 사망 이후 취함 지속 |
| 얼뜨기 | 사망 후 생존자 선택, 소속별 패배, 취함 해제 후 중복 판정 방지 |
| 마녀 | 지목 시 사망, 사망과 처형 구분, 3명 이하, 능력 출처 무효화 |
| 세레노버스 | 선한 캐릭터 선택, 죽은 대상, 낮/밤 처형, 출처 무효화 |
| 마귀할멈 | 기존 캐릭터 선택 무효, 소속 유지, 밤 순서, 악마 생성 사망 조정 |
| 사악한 쌍둥이 | 반대 소속 짝, 서로의 역할 안내, 승리 제한, 선한 쪽 처형 |
| 팡 구 | 게임 전체 한 번 외지인 승계, 새 악한 악마, 자살·보호·무효 상태 |
| 비고르모르티스 | 직접 죽인 하수인의 능력 유지, 인접 주민 중독, 출처 소멸 |
| 노 다시 | 사망 주민을 포함한 가장 가까운 주민, 역할 변경 시 재계산 |
| 보르톡스 | 취함·중독 중에도 거짓 정보, 사망과 처형 구분, 처형 없는 낮 |

## 검증 방법과 한계

- `clocktower-snv-storyteller.cjs`: 신규 58개 운영 경계 사례. 실제 게임 엔진을 호출하고 저장/복구 형태로 직렬화해 검사한다.
- 기존 SNV 테스트: 무작위 초기 배정 1,100개, 첫 밤 100회, 여러 밤 게임 100회, 별도 상호작용 36개.
- 실제 컴포넌트 이벤트 테스트: 밤중 집착 버튼·팝업 저장, 자동 진행 중 비활성화, 투표 이력 저장, 오래된 배정 초안 차단.
- DB 통합 테스트: 운영 마이그레이션을 적용한 격리 PostgreSQL에서 실제 요청·확정·참가자 스냅샷·게임 결과 저장을 검증한다. 밤 사망 비공개, 마지막 악마 사망의 참가자 종료 화면 데이터, 중복 저장 거절을 포함한다.
- 세 시나리오 정보 비교, 다른 시나리오 상호작용 및 공통 종료 권한 테스트도 함께 실행한다.

유한한 자동 테스트로 가능한 모든 인간 대화·모든 상태 조합을 증명한 것은 아니다. 이번 신규 사례를 운영 사이트의 여러 실제 계정으로 모두 직접 클릭한 검증과도 구분한다. 기존 진행 방은 이전에 소실된 과거 투표 기록을 복원할 수 없으므로 업데이트 이후 기록부터 보존된다.

## 이야기꾼이 직접 결정하는 부분

- 집착 위반 여부: 대화 내용을 프로그램이 자동 판단하지 않는다. 이야기꾼이 사유를 기록하고 처형을 선택한다.
- 수학자: 실제로 다른 능력 때문에 비정상 작동한 인원 수를 이야기꾼이 입력한다. 단순 취함·중독 인원 수와 다르다.
- 백치천재·화가: 자유로운 문장의 참거짓은 이야기꾼이 판단한다.
- 마귀할멈 악마 생성: 사망 대상과 인원은 이야기꾼이 결정한다.
- 드문 복합 정보 상황: 제안 답을 반드시 검토한다. 취함·중독 당시 정보 획득, 복수 악마 등에서 제안만으로 판정을 대체하지 않는다.
- 자동 밤 진행은 이야기꾼 화면이 열려 있어야 이어진다. 저장된 상태를 다시 열어 재개할 수 있다.

이 항목들은 자동 판정 완료를 주장하지 않는 명시적인 운영 경계다.

## 2026-12-06 production UI follow-up

Actual Chrome clicks on boardlounge.kr, using five isolated QA rooms and five disposable participants; the signed-in member was switched between storyteller and participant by changing only each QA room's storyteller assignment. This was sequential role-view verification, not separate-device simultaneous testing.

Verified host popup approval and participant delivery for:
- Night Mutant madness execution: death stays separate from the next day's execution count; dawn seat state is dead.
- Flowergirl and Town Crier use the previous day's vote/nominator; Flowergirl participant receives only the approved yes answer.
- Drunk Oracle: normal reference 0, edited approved answer 3; next night retains 3 and participant receives only 3 both times.
- Sage: true pair contains the living Demon despite an earlier dead Demon; poisoned false pair excludes both Demons and participant sees only the approved false pair.
- Last Demon changed to Evil Twin: pairing review occurs without premature good victory; designated good player receives the opposite player's character. Manually poisoning the Twin then ends the game immediately, with good victory visible to host and participant.

Two production UI findings fixed:
1. SNV review copy incorrectly said manually edited answers applied only once. c33d2d4 ties persistence copy to automatic information memory keys, preserving TB/BMR behavior.
2. SNV public phase outcomes did not read SNV deaths, so dawn said nothing happened despite a dead seat. 161b1f0 adds the authenticated masked snapshot wrapper migration and avoids labeling a non-execution SNV daytime death as an execution. Applied in production; host and participant dawn popups both visibly named the dead player afterward. Helper execution remains unavailable to authenticated clients.

Validation: information suite (46 role/status cases), SNV PGlite integration including participant dawn regression, phase announcement tests, TypeScript, targeted lint, production builds. Vercel reports success for 161b1f0226972d6cb4275161ab0b3579e5dccc1b.

Cleanup committed and independently checked: five QA rooms and five fake profiles/auth users removed; associated sessions, result round, members, requests and notifications absent. Real member profile preserved. Test namespace d6c20268-1206-4000-a000; no production member/profile deletion.

## Concurrent production verification and native-dialog replacement

- Replaced Clocktower native confirmation dialogs with the shared internal popup in all three scripts: mission/result offline acknowledgments, vote completion/cancellation, scenario/reset confirmation, BMR skip/Tinker, seating and room leave/close. BMR correction errors now remain in the editor instead of using a browser alert.
- Confirmation tests cover explicit approval, cancellation/close, duplicate requests and unmount cancellation. Captured scenario selection before awaiting confirmation. SNV/BMR UI, assignment, phase announcements, TypeScript, lint and production build passed.
- Production UI: Chrome storyteller and Edge disposable authenticated participant remained connected to the same QA room. Internal mission confirmation Cancel left the mission incomplete; Confirm completed it. All four remaining virtual-member missions completed through these UI buttons.
- Before dawn, Edge still listed the night-dead Mutant as alive. After Chrome confirmed dawn, passive Edge observation (no refresh/focus/click) showed the named death announcement within the next 8-second observation; Chrome showed the same announcement.
- Chrome's actual state editor marked the last Demon dead. Passive Edge observation showed good victory at the next 6-second observation; Chrome showed the identical victory reason. These are observation bounds, not precise network latency measurements.
- Database independently confirmed ENDED/GOOD, one session and one result round, the Oracle answer 3 acknowledged, night Mutant death and daytime Demon death.
- Cleanup transaction removed the exact QA room, all five disposable profiles/auth users, related requests/missions/result sessions/rounds and notifications. A separate query confirmed all counts zero and the real storyteller profile preserved. Namespace d6c20269-1206-4000-a000; authenticated fixture a4477925-1c84-48e2-ab3a-d1e5ae9df202. The temporary password sign-in route is removed after verification.
