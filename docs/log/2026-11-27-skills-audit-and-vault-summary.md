---
date: 2026-11-27
type: decision
refs: [2026-10-22-orca-workers-slim-into-hk]
---

# 스킬·훅 전수검사(vendor 제외) 1차 수정 + record에 vault 요약(opt-in) 추가

## orca-workers 재축소 (Orca 1.4.274 대조)

정본이 또 바뀌었다: `worker-retain` 삭제(→ `worker-keep-open`, 끝난 워커는 자동 종료, `send`가 닫힌 워커를 다시 엶), "폴링 금지 — 턴을 끝내면 Orca가 깨운다", 새 `deny`. 스킬에서 명령 서술을 전부 빼고 hk 규칙 4개(워크트리 준비 후 투입 · 브리프 파일 · 교차 리뷰 · 랜딩 승인/잔여물 0)만 남김. `approval-dialog-detection.md` 삭제. 마커 방법은 `record` 스킬 정본을 가리키는 한 줄로(중복 제거).

## 전수검사 1차 수정 (서브에이전트 2개 감사 → 리드가 HIGH 실측 대조)

- hook: `git-sync-guard`가 `git push origin 다른브랜치`를 현재 브랜치 기준으로 막던 오탐 수정(목적지가 현재 브랜치·HEAD일 때만 검사). 테스트에 git 신원 export + 케이스 추가, 12/12. `record-gate` 판정 모델 고정 ID → `haiku` 별칭(실호출 YES 확인 — 고정 ID가 은퇴하면 게이트가 조용히 무력화됨). legacy 차단 메시지가 tech-notes를 무조건 지시하던 것 수정.
- dev: Next 16 `params`/`searchParams` 예시를 `await`로. middleware 문구를 "작동 안 함" → "deprecated, 동작함, edge 필요 시 유지"로(context7 v16.4.5 공식 문서 근거 — 사용자 반론 있었으나 문서로 재확인). context7 도구명 3곳, 깨진 `v3.md` 링크, description의 출처 메모 정리.

## record: vault 요약 (opt-in)

second-brain(Baalda) 도입에 맞춰, MEMORY 「참조」에 `- vault 요약 → <경로>` 줄이 있는 프로젝트만 일단락 때 vault 요약 노트에 상태·결정 한 줄을 반영. 없으면 아무것도 안 함(vault 안 쓰는 사람 고려). 정본은 여전히 repo, 게이트는 vault를 안 봄. 근거: vault `Projects/`의 ptk-cms가 이미 "정본은 저장소, vault는 요약" 구조.

## 남은 것

2차 `pre-clear` save/resume 축소, 3차 dev 대형 reference 축소·web-almigo 잔재·middleware 3중 설명 통합. Tailwind/TanStack/React 19 내용은 최신 문서 대조 전.
