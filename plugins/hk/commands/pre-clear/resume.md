---
description: 새 세션 시작 시 .hk/pre-clear/handoff.md 읽고 이전 진행 상태·작업 메모리(워크플로우·역할) 복원·적용, 복원 후 파일 소비(삭제 + gittracked면 커밋)
---

# /hk:pre-clear:resume

`/hk:pre-clear:save`가 남긴 `.hk/pre-clear/handoff.md`를 읽어 이어받고, 다 읽으면 파일을 소비한다(삭제, git 추적 중이면 삭제 커밋). 다른 PC가 같은 핸드오프를 또 이어받는 일을 막기 위해서다.

## 절차

1. **확인**
   ```bash
   F=.hk/pre-clear/handoff.md; test -s $F && grep -q '^# Session Handoff' $F && echo OK || echo MISSING_OR_CORRUPT
   ```
   `MISSING_OR_CORRUPT`면 "핸드오프가 없거나 손상됐다"고 알리고 끝낸다. 남은 파일은 단서일 수 있으니 지우지 않는다.

2. **읽고 오래됐는지 대조** — 파일 전체를 읽는다. 메타에 HEAD가 있으면:
   ```bash
   git log <handoff-sha>..HEAD --oneline
   ```
   그 사이 커밋이 쌓였으면 "오래된 핸드오프(이후 N개 커밋)"라고 표시하고, 이미 처리된 할 일은 ✅와 근거 커밋을 붙인다.

3. **보고** — save의 섹션 순서대로 요약한다(Suggested Skills / Commands 포함). **결정·미해결 질문·주의 사항은 하나도 빼지 않는다**(잃으면 가장 비싸다). 파일 전체를 그대로 붙여넣지 않는다. 민감정보가 적혀 있으면 가리고 정리를 권한다.

4. **작업 메모리 적용** — 역할·도구 분담 같은 운영 방식은 보고에 그치지 말고 이어서 따른다. 단 지금 세션과 모순되면(예: 핸드오프는 "코드=Codex"인데 지금은 Claude 단독) 그대로 따르지 말고 사용자에게 확인한다.

5. **소비** — 보고 직후, 묻지 않고 처리한다(사용자 합의 정책).
   ```bash
   F=.hk/pre-clear/handoff.md
   if git ls-files --error-unmatch "$F" >/dev/null 2>&1; then
     git rm -f --quiet "$F" && git commit --quiet -m "chore: consume pre-clear handoff" -- "$F" && echo COMMITTED || echo COMMIT_FAILED
   else
     rm -f "$F"; test ! -f "$F" && echo DELETED || echo FAIL_STILL_EXISTS
   fi
   ```
   - 이 파일만 콕 집어 커밋한다. 다른 변경은 건드리지 않는다.
   - **push는 하지 않는다.** 다른 작업 커밋까지 밀려가기 때문이다. 다른 PC로 곧 넘어갈 예정이면 "지금 push하면 그 PC가 옛 핸드오프를 피한다"고만 안내한다.
   - `COMMIT_FAILED`·`FAIL_STILL_EXISTS`면 수동 처리를 안내하고 작업은 계속한다.

6. **다음 안내** — "우선순위대로 진행할까요, 다른 작업으로 시작할까요?"

참조 파일은 미리 열지 않는다. 사용자가 작업을 지시하면 그때 읽는다.
