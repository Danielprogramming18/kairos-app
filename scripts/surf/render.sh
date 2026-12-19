#!/usr/bin/env bash
# Optional asset build only. App builds use the two pre-rendered silent loops.
# Run with bash scripts/surf/render.sh on Linux with g++ and FFmpeg (libx264).
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
g++ -std=c++17 -Ofast -march=native -fopenmp scripts/surf/render.cpp -o "$work/render"
for theme in day night; do
  plate=src/assets/ocean.webp
  night=0
  if [[ "$theme" == night ]]; then
    plate=src/assets/ocean-night.webp
    night=1
  fi
  ffmpeg -loglevel error -i "$plate" -pix_fmt rgb24 -f rawvideo - |
    "$work/render" "$night" |
    ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1200x675 -r 24 -i - \
      -vf 'scale=960:540:flags=lanczos:out_color_matrix=bt709,format=yuv420p' \
      -an -vcodec libx264 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
      -preset slow -threads 3 -crf 21 -movflags +faststart "$work/master.mp4"
  ffmpeg -y -loglevel error -i "$work/master.mp4" \
    -vf 'scale=768:432:flags=lanczos,hqdn3d=2:2:4:4,format=yuv420p' \
    -vcodec libx264 -threads 3 -crf 26 -preset slow -an -movflags +faststart "$work/$theme.mp4"
  mv "$work/$theme.mp4" "src/assets/surf-$theme.mp4"
done
