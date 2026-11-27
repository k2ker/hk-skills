---
description: 외부 스킬을 plugins/vendor/에 넣는다 — skills add로 받아 폴더를 옮기고 sync. 인자로 소스 (예 shadcn-ui/ui shadcn).
---

# /vendor:add — 외부 스킬 넣기

`skills add`로 받은 폴더를 `plugins/vendor/skills/`로 옮기면 끝. 그러면 hk-skills(플러그인)가 그 스킬을 나눠준다.

**인자:** `<owner>/<repo>` + 스킬 이름.

1. **받기** — repo 밖 빈 임시 폴더에서 `DISABLE_TELEMETRY=1 npx -y skills add <owner>/<repo> --skill <이름> --copy -a claude-code -y` → 그 폴더의 `.claude/skills/<이름>/`에 생김. repo 안에서 받으면 이 repo의 `.claude/skills/`와 섞인다. 스킬이 여럿이면 하나씩 따로 실행(쉼표 묶음은 실패).
2. **옮기기** — 그 폴더를 `plugins/vendor/skills/<이름>/`로 옮기고 `VENDORED-SKILLS.md` 「현재 배치」 표에 출처 한 줄을 넣는다(없으면 나중에 갱신 좌표를 잃는다). (vendor 번들이 처음이면 `plugins/vendor/.claude-plugin/plugin.json`도 만든다: `{"name":"vendor","version":"0.1.0","description":"외부 벤더 스킬","author":{"name":"hk"}}`)
3. **sync** — `node scripts/sync-marketplace.mjs --fix` 통과하면 커밋(승인 후).

참고:
- frontmatter `name`은 폴더명과 같아야 한다(다르면 sync가 막음).
- `orca-cli`·`orchestration`·`computer-use`는 Orca가 직접 제공하니 넣지 않는다.
- Claude Code 기본 스킬(anthropic-skills)과 같은 것은 넣지 않는다 — 목록에 중복으로 뜬다(2026-11-27 `frontend-design`·`skill-creator`·`find-skills` 제거).
