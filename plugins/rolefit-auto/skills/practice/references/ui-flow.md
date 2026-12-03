# 화면 동선과 상태 판정

롤핏스튜디오 한국어 UI 기준(2026-12-03 확인). 문구가 바뀌면 `scripts/fake-mic.js`의 정규식(`state`·`pttBtn`·`mode`·`score`)도 같이 고친다.

## 동선

| 위치 | 문구 / 동작 |
|---|---|
| 랜딩 | 쿠키 배너 → "동의하지 않을게요". 우상단 "내 공간으로" → `/app` |
| 좌측 메뉴 | 홈 · 대화 연습(`/simulations`) · 템플릿(`/templates`) · 응대 노하우 · 멤버 교육 · 대화 기록(`/sessions`) · 지식 자료 · 평가표 |
| 템플릿 카드 | 우측 서랍: 상황·내 역할·연습 목표·성공 조건, "평가 기준", "이 템플릿으로 만들기" |
| 이 템플릿으로 만들기 | "대화 만들기" 팝업(이름·역할·연습 목표) → "만들고 열기" → `/simulations/<id>/build`(초안, 게시 전) |
| 편집 화면 | 좌측 단계 1 상황 · 2 대화 상대 · 3 참고 자료 · 4 평가 · 5 대화 방식. 상단 "직접 해 보기" · "게시". 우측 미리보기에 응답 방식(빠른 응답 / 신중한 응답) |
| 직접 해 보기 팝업 | "테스트를 시작하면 마이크가 켜집니다" · "최대 5분 잡아 두고, 끝나면 실제로 쓴 시간만 차감. 지금 남은 시간은 N분" · 언어 한국어 / English / 日本語 |
| 테스트 중 패널 | 상단 타이머 `mm:ss` · 영상 위 상태 · 대화 기록 · 마이크 모드 "자동 전송 / 눌러서 전송" · "마이크 끄기/켜기" 또는 "눌러서 말하기" · "종료" |
| 끝 | "바로 채점해 보기" · "다시 해 보기"(시작 팝업이 다시 뜨지만 남은 시간은 안 나오고, 문구가 "마이크를 눌러 켜고 말한 뒤, 다시 눌러 보냅니다"로 다르다) |
| 채점 | "채점하는 중" → "평가가 준비되었습니다" · 총점(100점 만점) · 총평 · 기준별(가중치·점수·확인함/일부/아직, "자세히") · 금지 항목(지킴/어김 + 발생 시각) · "잘한 점, 개선이 필요한 점" · "이 테스트 결과 보기" |
| 대화 기록 | 내 테스트와 공개 링크 대화만. 멤버 교육 대화는 멤버 교육 메뉴에서 |
| 플랜 및 사용량 | `/workspace/billing`. 남은 훈련 시간 확인 |

## 상태 판정 (`__fm.state()`)

| 상태 | 근거 문구 |
|---|---|
| `AVATAR` | "아바타가 말하고 있어요" |
| `MYTURN` | "말씀해 주세요", 또는 활성화된 "눌러서 말하기" 버튼 |
| `WAIT` | 그 밖(자리에 앉는 중, 받아쓰기 마무리, 답변 생성 중) |
| `ENDED` | "바로 채점해 보기" 보임 |
| `SCORING` / `SCORED` | "채점하는 중" / "평가가 준비" |

`waitTurn`은 `MYTURN`이 약 1.2초 이어져야 내 차례로 본다. 아바타 문장 사이의 짧은 공백에 속지 않기 위해서다.

대화 기록은 `<아바타 이름><대사>`, `나<대사>`가 빈 줄로 구분돼 패널 텍스트에 붙어 나온다. 상대가 화가 나서 끝내면 마지막에 "상대가 크게 화가 나 테스트 대화에서 자리를 떠났습니다."가 붙는다.

## 마이크 모드

- 기본은 자동 전송. 모드 버튼은 **아바타가 말하는 동안 disabled**라 내 차례에 바꿔야 한다.
- 눌러서 전송으로 바꾸면 "마이크 끄기" 자리에 "눌러서 말하기"가 생긴다. 누르면 문구가 "눌러서 전송"으로 바뀌고, 한 번 더 누르면 보낸다.
- 눌러서 전송 중에도 받아쓰기는 실시간이라, 누르고 약 1초 뒤 `나…` 줄이 먼저 생기고 내용이 채워진다(끊김 아님).
- 시작 시 getUserMedia는 top 프레임에서 1회, `{"audio":{"echoCancellation":true,"noiseSuppression":true,"autoGainControl":true}}`. 영상·음성은 Agora 기반 클레온 SDK(`klleon.k1.klleon.io/<버전>/klleon-sdk.umd.js`).

## live API

| 요청 | 시점 | 응답 키 |
|---|---|---|
| `POST /api/public/live/opening` | 시작 | `message, speech` |
| `POST /api/public/live/ready` | 시작 | `sessionId, limitSeconds, activatedAt, maxEndsAt, replay` |
| `POST /api/public/live/turn` | 내 발화마다 | `reply, speech, provokedRun, warned` |
| `POST /api/public/live/heartbeat` | 15초마다 | `sessionId, leaseExpiresAt, maxEndsAt` |
| `POST /api/public/live/end` | 끝 | `sessionId, status` |

`turn` 요청 본문은 `sessionToken, text, atMs, timing, delivery`. 받아쓴 문장(`text`)이 브라우저에서 올라간다. `timing`·`delivery`는 앱 자체 계측값이다(`qa-measurement.md`). `warned`·`provokedRun`은 상대 퇴장 기능과 관련된 것으로 보인다.

## 도구 쪽 함정

- 사용자가 직접 연 탭은 Claude in Chrome 그룹 밖이라 못 만진다. 새 탭을 열면 로그인은 공유된다.
- `javascript_tool` 반환에 `ctx=running` 같은 `키=값` 문자열이 있으면 출력 전체가 `[BLOCKED: Cookie/query string data]`로 가려진다(코드는 실행됨).
- `file_upload`는 세션이 공유받은 경로만 받는다. 세션 스크래치패드는 통과한다.
- 편집 화면은 Resource Timing 버퍼(250)가 이미 차 있어 `performance.getEntriesByType('resource')`에 live 요청이 안 잡힌다. `__fm.netOn()`으로 재거나 `performance.setResourceTimingBufferSize()`로 늘린다.
- "종료" 버튼은 브라우저 확인창 없이 바로 끝난다(`__fm.end()`).
- `get_page_text`는 입력란(input·textarea) 값을 주지 않는다 → `__fm.config()`. 좌측 단계(1 상황 · 4 평가)는 버튼을 눌러야 그 단계 입력란이 보인다.
- `javascript_tool` 출력은 약 1,000~1,500자에서 `[TRUNCATED]`로 잘린다 → `__fm.page(결과, i)`.
- `read_network_requests` 목록에 `opening`이 빠질 때가 있다. live API는 `__fm.netOn()` 기준으로 본다.
- 채점 결과의 "잘한 점, 개선이 필요한 점"은 접힌 영역이라 패널 텍스트에 제목만 나온다.
