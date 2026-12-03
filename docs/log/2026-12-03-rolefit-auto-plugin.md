---
date: 2026-12-03
type: decision
refs: [free-space:docs/log/2026-12-03-rolefit-d1-tts-mic, free-space:docs/log/2026-12-03-rolefit-ab-test, free-space:docs/log/2026-12-03-rolefit-skill-polish]
---

# rolefit-auto 단독 플러그인 신설 — 스킬 practice (rolefit-auto 0.1.0)

## 무엇

free-space 프로젝트 로컬 스킬 `rolefit-auto-practice`(롤핏스튜디오 음성 연습을 마이크 없이 진행)를 `plugins/rolefit-auto/skills/practice/`로 옮겼다. 원본은 Orca drop으로 받았다. 본문 정리·서브에이전트 E2E(8/8)는 free-space 조각(refs)에 있다.

## 결정

- **단독 번들** — 사용자 지시 "이거 하나만 설치 가능하도록". macOS·Chrome·특정 제품 전용이라 `hk`에 넣으면 hk를 켠 모든 프로젝트에 description이 실린다.
- **이름 `rolefit-auto` / `practice`** — 사용자 제안. 처음엔 둘 다 `rolefit-auto-practice`라 호출이 `/rolefit-auto-practice:rolefit-auto-practice`로 겹쳤다. 대가: 전역 유일 규칙상 `practice`라는 범용 스킬명을 이 번들이 차지한다.
- **공개 repo용 일반화** — 이 repo는 PUBLIC. 사용자 지시로 대화 API 경로·요청/응답 키·앱 계측 필드명과 범위·SDK 주소·내부 계정 표현·제품 관찰 이력(구체 결함 기록)을 빼고 일반 서술로 바꿨다. 남긴 것: 제품명·공개 도메인, 화면 문구·페이지 경로(코드가 의존하고 사용자 화면에 보임), 끊김 실험·턴 전환처럼 겉에서 잰 값, 공개 템플릿 내용.
- **`fake-mic.js` 계측 일반화(v3)** — 경로·키를 하드코딩하던 `netOn`을 "JSON 본문이 있는 GET 아닌 요청(도메인 무관) + 본문 숫자 값 자동 추출"로 바꿨다. 처음엔 같은 출처만 잡게 했으나 원본 기록에 API 도메인이 없어 확인할 수 없었으므로 넓혔다. `netOn('<경로 일부>')`로 필터, `netSummary(name)`·`netRaw(i, name)`, 네트워크 오류(status 0)도 FAIL. node 스텁 단위 테스트 통과, **실세션 재검증 전**.
- **사내 상세는 비공개 노트로** — 일반화로 해석력(필드 뜻·기준값·결함 이력)이 줄어드는 것을 막으려고, 스킬은 프로젝트에 `.claude/rolefit-notes.md`가 있으면 같이 읽는다. 원본에서 뺀 부분만 원문 그대로 모은 초안을 만들었다. free-space에 넣는 건 그쪽 세션 몫.
- **frontmatter** — `compatibility`·`metadata.verified` 유지. Agent Skills 공개 스펙 필드이고 sync 파서는 `name`·`description`만 읽으며 `claude plugin validate`도 통과. 이 repo에서 `compatibility`를 쓴 첫 스킬.

## 함정

- Orca drop으로 받으면 실행 권한이 빠진다. `scripts/*.sh`는 `chmod +x` 후 커밋(git이 실행 비트를 추적).
- `claude plugin validate`의 LICENSE·icon 경고는 Anthropic 공식 디렉터리 제출용이라 이 마켓플레이스와 무관.
- 빼낸 API 상세(경로·키·계측 필드 범위)는 free-space 원본 스킬에만 있다(free-space 조각엔 없음). 원본을 지우기 전에 `rolefit-notes.md`를 free-space에 넣어야 상세가 남는다.
