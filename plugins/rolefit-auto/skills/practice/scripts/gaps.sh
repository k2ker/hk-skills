#!/bin/bash
# 클립 안의 무음 구간(시작 시각·길이)을 잰다 — 끊김 실험에서 실제로 들어간 쉼을 확인하는 용도. ffmpeg 필요.
# 사용: gaps.sh [-n 임계dB(기본 -35)] [-d 최소초(기본 0.1)] <wav>...
# 출력: "<파일>: @시작초 길이초 ..." — 끝에 붙은 무음은 빼고, 앞쪽·중간 무음만 보인다.
set -euo pipefail
N=-35; D=0.1
while getopts "n:d:" o; do
  case $o in n) N=$OPTARG ;; d) D=$OPTARG ;; *) exit 2 ;; esac
done
shift $((OPTIND - 1))
command -v ffmpeg >/dev/null || { echo "ffmpeg 필요 — brew install ffmpeg" >&2; exit 1; }
[ $# -ge 1 ] || { sed -n '2,4p' "$0"; exit 2; }

for f in "$@"; do
  printf '%s: ' "$(basename "$f")"
  ffmpeg -hide_banner -nostats -i "$f" -af "silencedetect=noise=${N}dB:d=${D}" -f null - 2>&1 \
    | awk '/silence_start/ { for (i = 1; i <= NF; i++) if ($i == "silence_start:") s = $(i + 1) }
           /silence_duration/ { for (i = 1; i <= NF; i++) if ($i == "silence_duration:") { printf "@%.2fs %.2fs  ", s, $(i + 1); n++ } }
           END { if (!n) printf "(내부 무음 없음)"; print "" }'
done
