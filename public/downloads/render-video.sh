#!/usr/bin/env bash
# render-video.sh — Render video dọc 9:16 từ ảnh + audio + phụ đề bằng FFmpeg.
# Đi kèm bài: /guides/tao-video-ngan-ai-ffmpeg/
#
# Cách dùng:
#   ./render-video.sh <thu_muc_video> [anh_nen]
#
# Ví dụ:
#   ./render-video.sh ./videos/001 ./assets/backgrounds/bg-01.jpg
#
# Yêu cầu: ffmpeg, ffprobe, bc, font Inter (có glyph tiếng Việt).
# Kiểm tra font: fc-list | grep -i inter

set -euo pipefail

DIR="${1:?Thiếu thư mục video. Dùng: ./render-video.sh <thu_muc> [anh_nen]}"
BG="${2:-./assets/backgrounds/bg-01.jpg}"
OUT="$DIR/final.mp4"
MAX_DURATION=62

log() { printf '\033[1;36m[render]\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m[lỗi]\033[0m %s\n' "$*" >&2; exit 1; }

# ---------- 1. Kiểm tra đầu vào ----------
[[ -d "$DIR" ]] || die "Không tìm thấy thư mục: $DIR"
for f in script.json voice.mp3 subs.srt; do
  [[ -s "$DIR/$f" ]] || die "Thiếu hoặc rỗng: $DIR/$f"
done
[[ -f "$BG" ]] || die "Không tìm thấy ảnh nền: $BG"

command -v ffmpeg >/dev/null || die "Chưa cài ffmpeg"
command -v ffprobe >/dev/null || die "Chưa cài ffprobe"

# ---------- 2. Kiểm tra độ dài audio ----------
duration=$(ffprobe -v error -show_entries format=duration \
  -of default=nw=1:nk=1 "$DIR/voice.mp3")

if (( $(echo "$duration > $MAX_DURATION" | bc -l) )); then
  die "Audio dài ${duration}s, vượt giới hạn ${MAX_DURATION}s. Rút ngắn kịch bản."
fi
log "Audio: ${duration}s"

# ---------- 3. Kiểm tra độ phân giải ảnh nền ----------
read -r w h < <(ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height -of csv=p=0 "$BG" | tr ',' ' ')
if (( w < 1080 || h < 1920 )); then
  log "Cảnh báo: ảnh nền ${w}x${h} nhỏ hơn 1080x1920 — video có thể bị mờ."
fi

# ---------- 4. Render ----------
log "Render: $DIR/voice.mp3 + $BG → $OUT"

ffmpeg -y -hide_banner -loglevel warning \
  -loop 1 -framerate 25 -i "$BG" \
  -i "$DIR/voice.mp3" \
  -vf "scale=1080:1920:force_original_aspect_ratio=increase,\
crop=1080:1920,\
subtitles=$DIR/subs.srt:force_style='FontName=Inter,FontSize=17,Bold=1,\
PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,\
Outline=2,Shadow=0,MarginV=180,Alignment=2',\
format=yuv420p" \
  -c:v libx264 -preset medium -crf 20 \
  -c:a aac -b:a 128k -ar 44100 \
  -shortest -movflags +faststart \
  "$OUT"

# ---------- 5. Báo cáo ----------
size=$(du -h "$OUT" | cut -f1)
final_dur=$(ffprobe -v error -show_entries format=duration \
  -of default=nw=1:nk=1 "$OUT")

log "Xong: $OUT (${size}, ${final_dur}s)"

# Mở thư mục chứa file (tùy chọn)
# xdg-open "$(dirname "$OUT")" 2>/dev/null || true
