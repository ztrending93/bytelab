#!/usr/bin/env python3
"""
batch-rename-ai.py — Đổi tên hàng loạt file theo nội dung / metadata bằng AI.

Đi kèm bài: /guides/python-doi-ten-file-hang-loat/

Đặc điểm thiết kế:
  * --dry-run là mặc định an toàn: chỉ in ra kế hoạch đổi tên.
  * Không ghi đè file: nếu tên đích tồn tại, tự thêm hậu tố _1, _2...
  * Ghi log CSV để có thể hoàn tác (undo) bằng --undo-file.
  * Không gửi dữ liệu ra ngoài trừ khi bạn bật --provider.

Cách dùng:
  python batch-rename-ai.py ./inbox --dry-run
  python batch-rename-ai.py ./inbox --apply
  python batch-rename-ai.py ./inbox --apply --provider openai
  python batch-rename-ai.py --undo-file rename-log-20261210.csv

Yêu cầu: Python 3.11+ (stdlib). openai là tùy chọn.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import unicodedata
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path

SUPPORTED = {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".md", ".docx", ".xlsx", ".csv"}
SAFE_NAME = re.compile(r"[^a-z0-9-_ ]+")
MAX_BASE_LEN = 90


@dataclass
class RenamePlan:
    source: str
    target: str
    method: str
    confidence: float
    reason: str


def slugify(text: str) -> str:
    """Chuẩn hóa tiếng Việt có dấu thành tên file ASCII an toàn."""
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = text.replace("đ", "d").replace("Đ", "D")
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text[:MAX_BASE_LEN].strip("-")


def file_digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:12]


def read_text_preview(path: Path, limit: int = 1200) -> str:
    """Đọc phần đầu của file text/CSV/MD. Không parse PDF/DOCX (cần thư viện ngoài)."""
    try:
        with path.open("r", encoding="utf-8", errors="replace") as fh:
            return fh.read(limit).strip()
    except OSError:
        return ""


def heuristic_name(path: Path) -> tuple[str, str, float]:
    """
    Đường cơ sở không cần AI: lấy dòng đầu của file text làm tên.
    Trả về (base_name, method, confidence).
    """
    if path.suffix.lower() in {".txt", ".md", ".csv"}:
        preview = read_text_preview(path, 200)
        if preview:
            first = preview.splitlines()[0]
            if 8 <= len(first) <= 120:
                return slugify(first), "heuristic:first-line", 0.55
    stamp = datetime.fromtimestamp(path.stat().st_mtime).strftime("%Y%m%d")
    return f"{slugify(path.stem) or 'file'}-{stamp}", "heuristic:fallback", 0.2


def ai_name(path: Path) -> tuple[str, str, float]:
    """
    Gọi AI để đặt tên. Chỉ chạy khi người dùng bật --provider.
    Gửi metadata + preview, KHÔNG gửi toàn bộ nội dung.
    """
    try:
        from openai import OpenAI  # type: ignore
    except ImportError:
        raise SystemExit("Thiếu thư viện openai. Chạy: pip install openai")

    client = OpenAI()
    preview = read_text_preview(path, 800)
    prompt = (
        "Đặt tên file ngắn gọn bằng tiếng Việt không dấu, dạng kebab-case, "
        "tối đa 8 từ, mô tả đúng nội dung. Chỉ trả về tên, không giải thích.\n\n"
        f"Tên gốc: {path.name}\nLoại: {path.suffix}\nNội dung đầu:\n{preview}"
    )
    resp = client.chat.completions.create(
        model=os.getenv("BYTELAB_RENAME_MODEL", "gpt-4o-mini"),
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=40,
    )
    raw = (resp.choices[0].message.content or "").strip()
    return slugify(raw) or slugify(path.stem), "ai", 0.8


def unique_target(directory: Path, base: str, suffix: str, taken: set[str]) -> Path:
    """Không ghi đè: nếu trùng tên, thêm _1, _2..."""
    candidate = directory / f"{base}{suffix}"
    counter = 1
    while candidate.exists() or str(candidate).lower() in taken:
        candidate = directory / f"{base}_{counter}{suffix}"
        counter += 1
    taken.add(str(candidate).lower())
    return candidate


def build_plans(directory: Path, provider: str) -> list[RenamePlan]:
    plans: list[RenamePlan] = []
    taken: set[str] = set()
    files = sorted(p for p in directory.iterdir() if p.is_file() and p.suffix.lower() in SUPPORTED)
    for path in files:
        try:
            if provider and provider != "none":
                base, method, conf = ai_name(path)
            else:
                base, method, conf = heuristic_name(path)
        except Exception as exc:  # noqa: BLE001
            base, method, conf = heuristic_name(path)
            method = f"{method} (ai-failed: {type(exc).__name__})"

        base = f"{base}-{file_digest(path)[:4]}" if conf < 0.3 else base
        target = unique_target(directory, base or "file", path.suffix.lower(), taken)
        plans.append(
            RenamePlan(
                source=str(path),
                target=str(target),
                method=method,
                confidence=round(conf, 2),
                reason=path.name,
            )
        )
    return plans


def write_log(plans: list[RenamePlan], directory: Path) -> Path:
    log_path = directory / f"rename-log-{datetime.now():%Y%m%d-%H%M%S}.csv"
    with log_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["source", "target", "method", "confidence", "reason"])
        writer.writeheader()
        writer.writerows(asdict(p) for p in plans)
    return log_path


def apply_plans(plans: list[RenamePlan], directory: Path) -> None:
    log_path = write_log(plans, directory)
    done = 0
    for plan in plans:
        src, dst = Path(plan.source), Path(plan.target)
        if not src.exists() or src == dst:
            continue
        src.rename(dst)
        done += 1
    print(f"\nĐã đổi tên {done}/{len(plans)} file.")
    print(f"Log hoàn tác: {log_path}")
    print(f"Hoàn tác bằng: python {Path(__file__).name} --undo-file {log_path.name}")


def undo(log_path: Path) -> None:
    rows: list[dict[str, str]] = []
    with log_path.open("r", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    restored = 0
    for row in reversed(rows):
        src, dst = Path(row["target"]), Path(row["source"])
        if src.exists() and not dst.exists():
            src.rename(dst)
            restored += 1
    print(f"Đã hoàn tác {restored}/{len(rows)} file về tên cũ.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Đổi tên file hàng loạt (an toàn, có log hoàn tác).")
    parser.add_argument("directory", nargs="?", help="Thư mục chứa file cần đổi tên")
    parser.add_argument("--apply", action="store_true", help="Thực hiện đổi tên thật (mặc định chỉ dry-run)")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ in kế hoạch (mặc định)")
    parser.add_argument("--provider", default="none", choices=["none", "openai"], help="Dùng AI hay không")
    parser.add_argument("--undo-file", help="File log CSV để hoàn tác")
    parser.add_argument("--json", action="store_true", help="In kế hoạch dạng JSON")
    args = parser.parse_args()

    if args.undo_file:
        undo(Path(args.undo_file))
        return 0

    if not args.directory:
        parser.error("Cần chỉ định thư mục, hoặc dùng --undo-file")

    directory = Path(args.directory).expanduser().resolve()
    if not directory.is_dir():
        print(f"Không phải thư mục: {directory}", file=sys.stderr)
        return 2

    plans = build_plans(directory, args.provider)

    if args.json:
        print(json.dumps([asdict(p) for p in plans], ensure_ascii=False, indent=2))
    else:
        print(f"{'NGUỒN':<40} → {'ĐÍCH':<40} {'TIN CẬY':>8}  PHƯƠNG PHÁP")
        print("-" * 110)
        for p in plans:
            print(f"{Path(p.source).name:<40} → {Path(p.target).name:<40} {p.confidence:>8.2f}  {p.method}")

    if args.apply and not args.dry_run:
        apply_plans(plans, directory)
    else:
        print(f"\nDRY-RUN: {len(plans)} file sẽ được đổi tên. Thêm --apply để thực hiện.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
