#!/bin/bash
# 롤핏용 대사 음성 파일 생성 — macOS say → 48kHz mono 16bit WAV. 외부 의존성 없음.
# 사용:
#   tts.sh -o <dir> <id> "<대사>"      한 줄
#   tts.sh -o <dir> -f lines.txt        "id|대사" 줄 단위 일괄 (#·빈 줄 무시)
# 옵션: -v 음성(기본 Yuna) -r 속도 wpm(기본 190). 대사 안에 [[slnc 700]]을 넣으면 0.7초 무음이 들어간다(끊김 실험용).
# 출력: 줄마다 "<경로> <초>s" — 파일명(확장자 뺀 id)이 fake-mic.js의 클립 id가 된다.
set -euo pipefail
OUT="${RF_CLIPS:-${TMPDIR:-/tmp}/rolefit-clips}"; VOICE=Yuna; RATE=190; FILE=""
while getopts "o:v:r:f:" o; do
  case $o in o) OUT=$OPTARG ;; v) VOICE=$OPTARG ;; r) RATE=$OPTARG ;; f) FILE=$OPTARG ;; *) exit 2 ;; esac
done
shift $((OPTIND - 1))

say -v '?' | grep -q "^$VOICE " || {
  echo "음성 '$VOICE' 없음 — 시스템 설정 > 손쉬운 사용 > 읽기 및 말하기 > 시스템 음성에서 한국어(유나) 추가" >&2; exit 1; }
mkdir -p "$OUT"

gen() {
  local f="$OUT/$1.wav"
  say -v "$VOICE" -r "$RATE" --file-format=WAVE --data-format=LEI16@48000 -o "$f" "$2"
  printf '%s %ss\n' "$f" "$(afinfo "$f" | awk '/estimated duration/{printf "%.1f", $3}')"
}

if [ -n "$FILE" ]; then
  while IFS='|' read -r id txt; do
    { [ -z "${id// /}" ] || [[ $id == \#* ]]; } && continue
    gen "$id" "$txt"
  done < "$FILE"
else
  [ $# -ge 2 ] || { sed -n '2,7p' "$0"; exit 2; }
  id=$1; shift; gen "$id" "$*"
fi
