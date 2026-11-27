---
name: orca-workers
description: "Use whenever this session supervises Orca worker agents (parallel sub-worktrees, Claude ↔ Codex cross review, landing). Trigger on: Orca orchestration, worker, sub-worktree, worker_done, 병렬 워커, 교차 리뷰, 디스패치. Orca's own orchestration/orca-cli skills own every command; this skill only adds hk house rules on top."
version: 0.6.0
author: hk
license: MIT
---

# Orca 워커 — hk 규칙

**명령은 전부 Orca 정본을 따른다.** 시작 전에 `orca skills get orchestration`과 `orca skills get orca-cli`를 읽는다. 명령을 기억으로 추측하지 않는다(버전마다 바뀐다). 이 파일에는 정본이 모르는 우리 규칙 4개만 있다.

## 1. 워크트리를 먼저 준비하고 투입

- 워커 1명에 워크트리 1개. 한 워크트리를 두 워커가 같이 쓰면 git 인덱스와 dev 서버가 얽힌다.
- 순서: `orca worktree create` → 리드가 deps 설치와 베이스라인 검증(typecheck/test)을 끝냄 → `worker-start --worktree <selector>`로 투입.
  정본 기본값인 `new-child`(만들기와 투입을 한 번에)를 일부러 쓰지 않는다. 워커가 첫 명령을 치기 전에 베이스라인과 아래 마커가 있어야 하기 때문이다.
- 워커 워크트리에 `hk-worker` 마커를 붙인다. 이게 없으면 워커가 끝날 때 hk의 Stop 기록 게이트에 막힌다. 방법은 `record` 스킬의 "워커 마커"를 따른다.
- 파일을 만들지 않는 읽기 전용 워커(정찰·리뷰)는 `--worktree current`도 된다.

## 2. 브리프는 파일로

워크트리 **밖**(세션 scratch)에 파일로 쓰고, 그 경로를 spec으로 넘긴다. 브리프에 넣을 것:

| 항목 | 내용 |
| --- | --- |
| 역할·범위 | "너는 X만", 해도 되는 것 / 하면 안 되는 것 |
| 규약 | 프로젝트 컨벤션. 두 워커가 공유하는 계약(DTO)은 양쪽에 같은 shape로 |
| 완료 증거 | 돌릴 검증 명령 |
| 금지 | **커밋 금지** |

## 3. 교차 리뷰 — 작성자 ≠ 리뷰어

- 기본: Claude가 구현하고 Codex가 리뷰한다. 역할을 바꾸는 건 사용자가 정한다.
- **Codex를 쓸 수 있는지는 실제 호출로 확인한다**: `codex exec --skip-git-repo-check -s read-only 'reply with exactly: ok'`
  `codex login status`는 토큰이 죽어도 "Logged in"을 보여 준다. 401이 나오면 사용자에게 `codex login`을 요청하고, 그래도 안 되면 새 Claude 워커가 리뷰한다.
- 리뷰는 **작성자 워크트리 안에서** 한다. 커밋 전 diff는 다른 워크트리에서 보이지 않는다.
  ```
  orca terminal create --worktree <작성자 wt> --title codex-review --command "codex exec --skip-git-repo-check -s read-only -C <wt> --add-dir <브리프 dir> -o <리뷰 파일> '<브리프> 읽고 수행'; exit"
  ```
  끝의 `; exit`는 꼭 붙인다. 없으면 `terminal wait --for exit`가 타임아웃될 때까지 기다린다. 결과는 `file:line` findings와 `verdict CLEAN|NEEDS_FIX`.
- 리드는 findings를 실측과 대조해 오탐을 거른다. 확정된 것은 **같은 워커에게 `send`로 다시 맡긴다**(닫힌 워커도 다시 열린다). 리드가 직접 고치지 않는다.

## 4. 랜딩 승인과 잔여물 0

- 커밋·푸시·배포는 **사용자 승인 후**. 순서: 브랜치별 커밋 → base에 `merge --no-ff` → 전체 검증 → 실제 동작 확인 → push. 코드가 GREEN이라고 눌러 본 것은 아니다. 어디까지 확인했는지 그대로 보고한다.
- 정리까지 해야 사이클이 끝난다. 브리프와 리뷰 파일을 지우고 `worktree rm`을 한 뒤, `worker-list`와 `worktree ps`로 남은 것이 없는지 확인한다. 남긴 것이 있으면 무엇을 왜 남겼는지 보고한다. 중단된 사이클도 같다.

## 미검증

- Codex가 **구현** 워커일 때 `network_access=true`가 필요한지(2026-08 기록. 샌드박스가 `worker_done`을 막았음). 1.4.274에서 다시 확인하기 전.
