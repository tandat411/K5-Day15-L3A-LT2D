"""Nối model — chỗ DUY NHẤT trong bản chạy thử gọi model AI. NHÓM VIẾT phần gọi model thật.

Hợp đồng (giữ nguyên để khung đo được token):
    call_model(system: str, user: str) -> dict với 4 khoá
        "text":       str   chữ model trả về
        "model":      str   tên model đã gọi (để tra giá ở bảng giá model)
        "tokens_in":  int   số token vào, lấy từ trường usage trong phản hồi API — KHÔNG ước lượng
        "tokens_out": int   số token ra, gồm cả token suy luận / suy nghĩ nếu API tính riêng
    @model_call (từ tracing.py) tự ghi mỗi lần gọi vào trace; agent.py gọi call_model bao nhiêu lần
    cũng được, khung tự cộng token.
    Lỗi gọi model (hết lượt, sai key, mất mạng): cứ để exception bay ra — khung ghi lỗi vào cột error.

Chế độ giả (mặc định khi .env chưa có MODEL_PROVIDER, hoặc MODEL_PROVIDER=fake):
    trả một câu giả cố định, model "fake", token 0 — để luồng chạy hết từ trước CP2 (guide bước 3.2).
    Lượt `run.py eval` / `run.py simulate` chạy bằng model giả KHÔNG được tính.

Nối model thật: điền .env (chép từ .env.example), rồi viết nhánh gọi API ở dưới theo docs/connect-model.md
(có ví dụ OpenAI, Claude, model chạy trên máy, và cách nối nhà cung cấp khác). Không dán API key vào file này.
"""
import json
import os
import urllib.error
import urllib.request

from tracing import model_call

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_env(path=os.path.join(ROOT, ".env")):
    """Đọc file .env (KEY=VALUE mỗi dòng) vào biến môi trường, không ghi đè biến đã có. Khung — không cần sửa."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()
MODEL_PROVIDER = (os.environ.get("MODEL_PROVIDER") or "fake").strip().lower()
MODEL_NAME = (os.environ.get("MODEL_NAME") or "").strip()
API_KEY = (os.environ.get("API_KEY") or "").strip()
GROQ_API_KEY = (os.environ.get("GROQ_API_KEY") or "").strip()
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


def call_openrouter(system: str, user: str) -> dict:
    """Gọi OpenRouter theo API tương thích OpenAI, trả text và token thực từ usage."""
    if not API_KEY:
        raise RuntimeError("Thiếu API_KEY trong .env để gọi OpenRouter")
    if not MODEL_NAME:
        raise RuntimeError("Thiếu MODEL_NAME trong .env (ví dụ google/gemma-4-31b-it:free)")

    messages = ([{"role": "system", "content": system}] if system else [])
    messages.append({"role": "user", "content": user})
    body = json.dumps({"model": MODEL_NAME, "messages": messages}).encode("utf-8")
    request = urllib.request.Request(
        OPENROUTER_URL,
        data=body,
        method="POST",
        headers={
            "Authorization": "Bearer " + API_KEY,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/tandat411/K5-Day15-L3A-LT2D",
            "X-Title": "LT2D schedule assistant",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:500]
        raise RuntimeError("OpenRouter HTTP %d: %s" % (error.code, detail)) from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError("Không kết nối được OpenRouter: %s" % error) from error

    try:
        text = data["choices"][0]["message"]["content"]
        usage = data["usage"]
        tokens_in = int(usage["prompt_tokens"])
        tokens_out = int(usage["completion_tokens"])
    except (KeyError, IndexError, TypeError, ValueError) as error:
        raise RuntimeError("OpenRouter trả phản hồi thiếu text hoặc usage token") from error
    if not isinstance(text, str):
        raise RuntimeError("OpenRouter trả nội dung không phải văn bản")
    return {"text": text, "tokens_in": tokens_in, "tokens_out": tokens_out}


def call_groq(system: str, user: str) -> dict:
    """Gọi Groq bằng chat completions API tương thích OpenAI."""
    if not GROQ_API_KEY:
        raise RuntimeError("Thiếu GROQ_API_KEY trong .env để gọi Groq")
    if not MODEL_NAME:
        raise RuntimeError("Thiếu MODEL_NAME trong .env (ví dụ openai/gpt-oss-120b)")

    messages = ([{"role": "system", "content": system}] if system else [])
    messages.append({"role": "user", "content": user})
    body = json.dumps({"model": MODEL_NAME, "messages": messages}).encode("utf-8")
    request = urllib.request.Request(
        GROQ_URL,
        data=body,
        method="POST",
        headers={
            "Authorization": "Bearer " + GROQ_API_KEY,
            "Content-Type": "application/json",
            # Cloudflare có thể chặn User-Agent mặc định Python-urllib (HTTP 403 / 1010).
            # Dùng nhận diện ứng dụng minh bạch, không giả lập trình duyệt.
            "User-Agent": "LT2D-schedule-assistant/1.0",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:500]
        raise RuntimeError("Groq HTTP %d: %s" % (error.code, detail)) from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError("Không kết nối được Groq: %s" % error) from error

    try:
        text = data["choices"][0]["message"]["content"]
        usage = data["usage"]
        tokens_in = int(usage["prompt_tokens"])
        tokens_out = int(usage["completion_tokens"])
    except (KeyError, IndexError, TypeError, ValueError) as error:
        raise RuntimeError("Groq trả phản hồi thiếu text hoặc usage token") from error
    if not isinstance(text, str):
        raise RuntimeError("Groq trả nội dung không phải văn bản")
    return {"text": text, "tokens_in": tokens_in, "tokens_out": tokens_out}


@model_call
def call_model(system: str, user: str) -> dict:
    if MODEL_PROVIDER == "fake":
        last = (user.strip().splitlines() or [""])[-1]
        return {"text": "[câu trả lời giả — chưa nối model] " + last[:60], "model": "fake", "tokens_in": 0, "tokens_out": 0}

    if MODEL_PROVIDER == "openrouter":
        result = call_openrouter(system, user)
        return {"text": result["text"], "model": MODEL_NAME,
                "tokens_in": result["tokens_in"], "tokens_out": result["tokens_out"]}

    if MODEL_PROVIDER == "groq":
        result = call_groq(system, user)
        return {"text": result["text"], "model": MODEL_NAME,
                "tokens_in": result["tokens_in"], "tokens_out": result["tokens_out"]}

    raise NotImplementedError(
        "chưa hỗ trợ MODEL_PROVIDER=%s trong codebase/ai.py — xem docs/connect-model.md"
        % MODEL_PROVIDER)
