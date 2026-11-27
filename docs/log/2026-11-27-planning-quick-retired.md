---
date: 2026-11-27
type: decision
refs: [2026-11-27-skills-audit-and-vault-summary, 2026-08-19-external-skills-deferred]
---

# `/hk:planning-quick` 폐기 (hk 0.21.0)

## 왜

이 PC 세션 기록에서 실행 1건, plan 루트(`.plan/` 등)를 쓰는 프로젝트 0개. 준비물(plan 폴더·대시보드·정책 파일)이 무거워 안 쓰였다. 커밋·`--no-verify`·docs 확인 규칙은 CLAUDE.md·훅과 겹치고, 자체 결정 로그가 `record` 기록과 따로 놀았다.

## 살린 것

알맹이인 "결정 중대/사소 구분" 규칙만 `MEMORY.md` 「사용자 · 작업 방식」으로 옮겼다(이 repo 한정). 단계 경계(design은 계약까지, build 전 docs 재확인)는 버렸다. 원문은 `git show 86fff2e:plugins/hk/commands/planning-quick.md`.

`2026-08-19-external-skills-deferred`의 "grilling → planning-quick spec phase" 흡수 후보는 대상이 없어졌다.
