---
date: 2026-11-27
type: decision
refs: [2026-11-27-skills-audit-and-vault-summary, 2026-11-27-planning-quick-retired]
---

# dev 6개 재작성 + MCP·vendor 중복 제거 + 커맨드 축소 (hk 0.22.0 / dev 0.3.0 / vendor 0.3.1)

## dev 재작성 (9,359줄 → 1,071줄)

서브에이전트 3개로 내용 감사(context7 대조) → 4개로 재작성 → 리드가 미검증 항목 대조·충돌 정리. 팀 규칙만 남기고 일반 API 설명은 vendor 스킬·공식 문서에 맡겼다. 원본은 `git show 86fff2e:plugins/dev/skills/...`.

- **보안 오류**: `next.config` `env`에 `DATABASE_URL`·`JWT_SECRET`을 넣으라는 예시가 있었다. `env`는 빌드 때 번들에 인라인되므로 유출 경로. 서버 코드는 런타임 `process.env`를 직접 읽는다.
- **버그**: use-context-selector selector 안 `useMemo`(훅 규칙 위반), v4 class 다크모드에 `@custom-variant` 누락, next-intl 옛 API(`createSharedPathnamesNavigation`, `getRequestConfig({locale})`).
- **스킬 간 충돌**: Next 스킬 "`fetchQuery`+try/catch" vs TanStack 스킬 "기본 `prefetchQuery`". 후자는 리드가 감사 결과를 그대로 재작성 브리프에 넣어 생긴 것 — 원래 팀 규칙(`fetchQuery`+try/catch)으로 통일. 교훈: 재작성 브리프에 감사 권고를 넣을 때 그게 팀 규칙을 뒤집는지 먼저 본다.
- 유용성 평가(리드 판단, A/B 테스트는 안 함): api-only·tanstack·nextjs 높음, context·tailwind·component 낮음. 사용자 결정으로 6개 모두 유지.

## 제거

- hk `.mcp.json`(context7·figma-desktop) — figma는 앱이 꺼져 있으면 매 세션 연결 실패. dev 스킬의 context7 도구명은 "있으면 조회, 없으면 공식 문서"로.
- vendor `frontend-design`·`skill-creator`·`find-skills` — Claude Code 기본 스킬과 중복. 22개 재수확(6개 변경). `npx skills add`는 쉼표 묶음 불가·반복문에선 `</dev/null` 필요 → `/vendor:update`·`add`에 반영.

## 커맨드

`pre-clear` save 160→73줄, resume 118→42줄. 동작 유지. 처음 축소 때 「Suggested Skills」 섹션과 `## 세션 목표` 검증을 말없이 뺐다가 사용자 지적으로 복원 — 축소할 때 동작이 바뀌는 삭제는 먼저 말한다.

## 유지 결정

스킬 확인 훅(UserPromptSubmit), `amplify-monitor` — 사용자 결정.
