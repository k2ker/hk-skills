---
description: 벤더 스킬을 새로 받아 덮어쓴다 (plugins/는 skills update가 안 닿음). 인자로 스킬 이름, 또는 "전체".
---

# /vendor:update — 벤더 스킬 갱신

`plugins/`에 있는 건 `skills update`가 못 닿는다 → 원본에서 다시 받아 덮어쓴다. 좌표(원본 repo)는 `VENDORED-SKILLS.md` 「현재 배치」 표에 있다.

1. **받기** — repo 밖 빈 임시 폴더(세션 scratch)에서 받는다. repo 안에서 받으면 이 repo의 `.claude/skills/`(`find-skills`·`skill-creator`)와 섞인다.
   ```bash
   cd <scratch>/vendor-harvest && DISABLE_TELEMETRY=1 npx -y skills add <owner>/<repo> --skill <이름> --copy -a claude-code -y </dev/null
   ```
   - **스킬마다 따로 실행한다.** `--skill a,b` 쉼표 묶음은 실패한다.
   - 반복문 안에서는 `</dev/null`을 붙인다. 안 붙이면 npx가 stdin을 먹어 반복이 첫 줄에서 끝난다.
   - 업스트림이 사라진 스킬(`vercel-cli-with-tokens`)은 건너뛴다.
2. **대조** — `diff -rq`로 바뀐 스킬만 고른다. ⚠️ 커뮤니티 출처는 추가된 줄에서 원격 실행·지시 무시·유출 패턴을 grep하고, 새 스크립트는 무엇을 하는지 열어 본다.
3. **덮어쓰기** — 바뀐 것만 `rsync -a --delete <받은 폴더>/ plugins/vendor/skills/<이름>/`. 업스트림에서 지워진 파일도 같이 지워진다.
4. **기록·sync** — `VENDORED-SKILLS.md`에 날짜·변경 스킬·특이사항을 적고, vendor `plugin.json` 버전을 올린 뒤 `node scripts/sync-marketplace.mjs --fix`. 커밋은 승인 후.
