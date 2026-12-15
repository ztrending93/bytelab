#!/usr/bin/env python3
"""
telegram-ai-bot.py — Bot Telegram trả lời bằng AI, có lọc chat_id,
giới hạn tần suất và ghi log lỗi ra file.

Đi kèm bài: /guides/telegram-bot-ai-thong-bao-tu-dong/

Cài đặt:
  pip install "python-telegram-bot[rate-limiter]>=21" httpx python-dotenv

Biến môi trường:
  TELEGRAM_BOT_TOKEN  token lấy từ @BotFather
  AI_API_KEY          API key của nhà cung cấp AI (OpenAI-compatible)
  AI_BASE_URL         mặc định https://api.openai.com/v1
  AI_MODEL            mặc định gpt-4o-mini
  ALLOWED_CHAT_IDS    danh sách ID chat được phép, cách nhau bằng dấu phẩy

Chạy:
  python telegram-ai-bot.py
"""

from __future__ import annotations

import logging
import os
import time
from collections import defaultdict
from pathlib import Path

import httpx
from dotenv import load_dotenv
from telegram import Update
from telegram.constants import ChatAction
from telegram.ext import (
    AIORateLimiter,
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s — %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(Path(__file__).with_name("telegram-bot.log"), encoding="utf-8"),
    ],
)
log = logging.getLogger("bytelab.bot")

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
AI_KEY = os.getenv("AI_API_KEY", "")
AI_BASE = os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
AI_MODEL = os.getenv("AI_MODEL", "gpt-4o-mini")
ALLOWED = {int(x) for x in os.getenv("ALLOWED_CHAT_IDS", "").split(",") if x.strip().lstrip("-").isdigit()}

MAX_INPUT_CHARS = 1500
MAX_OUTPUT_TOKENS = 300
COOLDOWN_SECONDS = 3.0
SYSTEM_PROMPT = (
    "Bạn là trợ lý kỹ thuật của ByteLab. Trả lời bằng tiếng Việt, ngắn gọn, "
    "ưu tiên các bước đánh số và mã lệnh cụ thể. Nếu không biết, nói rõ là không biết."
)

_last_call: dict[int, float] = defaultdict(float)


def is_allowed(chat_id: int) -> bool:
    return not ALLOWED or chat_id in ALLOWED


def too_fast(user_id: int) -> bool:
    now = time.monotonic()
    if now - _last_call[user_id] < COOLDOWN_SECONDS:
        return True
    _last_call[user_id] = now
    return False


async def ask_ai(message: str) -> str:
    """Gọi API AI theo chuẩn OpenAI-compatible. Không gửi kèm thông tin định danh."""
    payload = {
        "model": AI_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": message[:MAX_INPUT_CHARS]},
        ],
        "temperature": 0.3,
        "max_tokens": MAX_OUTPUT_TOKENS,
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{AI_BASE}/chat/completions",
            headers={"Authorization": f"Bearer {AI_KEY}", "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code >= 400:
            log.error("AI API lỗi %s: %s", resp.status_code, resp.text[:300])
            return "⚠️ Máy chủ AI đang lỗi. Vui lòng thử lại sau ít phút."
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    chat_id = update.effective_chat.id
    if not is_allowed(chat_id):
        await update.message.reply_text("Chat này không được phép dùng bot.")
        return
    await update.message.reply_text(
        "Xin chào 👋\nGửi câu hỏi kỹ thuật, mình sẽ trả lời bằng AI.\n"
        "Dùng /id để xem chat ID hiện tại."
    )


async def cmd_id(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    chat = update.effective_chat
    await update.message.reply_text(f"chat_id: `{chat.id}`\ntype: {chat.type}", parse_mode="Markdown")


async def on_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.message
    if msg is None or not msg.text:
        return

    chat_id = update.effective_chat.id
    if not is_allowed(chat_id):
        log.warning("Chặn chat không được phép: %s", chat_id)
        return

    user_id = msg.from_user.id if msg.from_user else chat_id
    if too_fast(user_id):
        await msg.reply_text("⏳ Chậm một chút — đợi vài giây giữa các câu hỏi.")
        return

    if len(msg.text) > MAX_INPUT_CHARS:
        await msg.reply_text(
            f"Tin nhắn quá dài ({len(msg.text)} ký tự). Giới hạn là {MAX_INPUT_CHARS} ký tự."
        )
        return

    await context.bot.send_chat_action(chat_id=chat_id, action=ChatAction.TYPING)
    started = time.perf_counter()
    try:
        reply = await ask_ai(msg.text)
    except Exception as exc:  # noqa: BLE001
        log.exception("Lỗi xử lý tin nhắn: %s", exc)
        await msg.reply_text("⚠️ Có lỗi khi xử lý. Vui lòng thử lại.")
        return

    elapsed = time.perf_counter() - started
    log.info("chat=%s latency=%.2fs chars_out=%d", chat_id, elapsed, len(reply))

    # Telegram giới hạn 4.096 ký tự mỗi tin nhắn
    for i in range(0, len(reply), 4000):
        await msg.reply_text(reply[i : i + 4000])


def main() -> None:
    if not TOKEN:
        raise SystemExit("Thiếu TELEGRAM_BOT_TOKEN trong .env")
    if not AI_KEY:
        raise SystemExit("Thiếu AI_API_KEY trong .env")

    app = (
        Application.builder()
        .token(TOKEN)
        .rate_limiter(AIORateLimiter())
        .build()
    )
    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("id", cmd_id))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_message))

    log.info("Bot chạy ở chế độ polling. Chat được phép: %s", ALLOWED or "TẤT CẢ (nguy hiểm)")
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
