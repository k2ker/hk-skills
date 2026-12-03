#!/bin/bash
# 폴백 — fake-mic.js 주입이 안 먹힐 때(getUserMedia 호출이 안 잡힘 등) 시스템 입력을 BlackHole로 바꿔 TTS를 넣는다.
# Linux(PipeWire)에서 검증된 방식을 macOS로 옮긴 것. Mac 실측 전이다. 시스템 기본 입력 장치를 바꾸므로 사용자 확인 후에만 쓴다.
# 사용: blackhole.sh check | setup | say "<대사>" | play <wav> | restore   (끝나면 restore 필수)
set -euo pipefail
DEV="BlackHole 2ch"
STATE="${TMPDIR:-/tmp}/rolefit_prev_input.txt"
need() { command -v "$1" >/dev/null || {
  echo "없음: $1 — 설치 명령(사용자 승인 후): brew install blackhole-2ch switchaudio-osx sox" >&2; exit 1; }; }

case "${1:-}" in
  check)
    need SwitchAudioSource; need sox
    if SwitchAudioSource -a -t input | grep -qx "$DEV"; then echo "ok: $DEV 입력 장치 있음"
    else echo "$DEV 장치 없음 — 설치 직후면 재로그인 또는 'sudo killall coreaudiod'(사용자가 직접)" >&2; exit 1; fi ;;
  setup)
    need SwitchAudioSource
    SwitchAudioSource -t input -c > "$STATE"
    SwitchAudioSource -t input -s "$DEV" >/dev/null
    echo "입력: $(SwitchAudioSource -t input -c) / 원래: $(cat "$STATE") — 출력 장치는 건드리지 않는다(아바타 음성이 섞임)" ;;
  say)
    need sox; shift
    d=$(mktemp -d); say -v Yuna -r 190 -o "$d/x.aiff" "$*"; sox -q "$d/x.aiff" -t coreaudio "$DEV"; rm -rf "$d" ;;
  play)
    need sox; sox -q "$2" -t coreaudio "$DEV" ;;
  restore)
    need SwitchAudioSource
    [ -s "$STATE" ] && SwitchAudioSource -t input -s "$(cat "$STATE")" >/dev/null
    echo "입력: $(SwitchAudioSource -t input -c)" ;;
  *) sed -n '2,4p' "$0"; exit 2 ;;
esac
