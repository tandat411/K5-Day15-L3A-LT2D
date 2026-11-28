"""Nối model — chỗ DUY NHẤT trong bản chạy thử gọi model AI.

Hợp đồng (giữ nguyên để khung đo được token):
    call_model(system: str, user: str) -> dict với 4 khoá
        "text":       str   chữ model trả về
        "model":      str   tên model đã gọi (để tra giá ở bảng giá model)
        "tokens_in":  int   số token vào, lấy từ trường usage trong phản hồi API — KHÔNG ước lượng
        "tokens_out": int   số token ra, gồm cả token suy luận nếu API tính riêng
    @model_call (từ tracing.py) tự ghi mỗi lần gọi vào trace.
    Lỗi gọi model (hết lượt, sai key, mất mạng): để exception bay ra — khung ghi lỗi vào cột error.

Chế độ giả (MODEL_PROVIDER trống hoặc fake): trả câu giả, model "fake", token 0.
Nhà cung cấp đang dùng: openrouter (API theo định dạng OpenAI). Key đọc từ .env (không commit).
"""
import json
import os
import urllib.error
import urllib.request

from tracing import model_call

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

URL_OPENROUTER = "https://openrouter.ai/api/v1/chat/completions"
SHOW_RAW = False   # True: in nguyên phản hồi API để tìm tên trường khi gặp KeyError


def load_env(path=os.path.join(ROOT, ".env")):
    """Đọc file .env (KEY=VALUE mỗi dòng) vào biến môi trường, không ghi đè biến đã có."""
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


def post_json(url, headers, body, timeout=90):
    """Gửi POST JSON, trả về JSON phản hồi. Chỉ dùng thư viện chuẩn (urllib)."""
    req = urllib.request.Request(
        url, data=json.dumps(body).encode("utf-8"), method="POST",
        headers=dict({"Content-Type": "application/json"}, **headers))
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError("HTTP %d: %s" % (e.code, e.read().decode("utf-8", "replace")[:300]))
    if SHOW_RAW:
        print(json.dumps(data, ensure_ascii=False, indent=2)[:3000])
    return data


def call_openrouter(system, user):
    """OpenRouter dùng định dạng chat/completions của OpenAI. Trả {"text", "tokens_in", "tokens_out"}."""
    messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": user}]
    data = post_json(
        URL_OPENROUTER,
        {"Authorization": "Bearer " + API_KEY, "X-Title": "LT2D lich hoc"},
        {"model": MODEL_NAME, "messages": messages, "temperature": 0, "max_tokens": 4000})
    if "error" in data and "choices" not in data:
        raise RuntimeError("OpenRouter: %s" % json.dumps(data["error"], ensure_ascii=False)[:300])
    text = data["choices"][0]["message"].get("content") or ""
    u = data["usage"]
    return {"text": text, "tokens_in": u["prompt_tokens"], "tokens_out": u["completion_tokens"]}


@model_call
def call_model(system: str, user: str) -> dict:
    if MODEL_PROVIDER == "fake":
        last = (user.strip().splitlines() or [""])[-1]
        return {"text": "[câu trả lời giả — chưa nối model] " + last[:60], "model": "fake", "tokens_in": 0, "tokens_out": 0}
    if MODEL_PROVIDER == "openrouter":
        r = call_openrouter(system, user)
        return {"text": r["text"], "model": MODEL_NAME,
                "tokens_in": int(r["tokens_in"]), "tokens_out": int(r["tokens_out"])}
    raise NotImplementedError(
        "chưa viết phần gọi model cho MODEL_PROVIDER=%s trong codebase/ai.py — xem docs/connect-model.md"
        % MODEL_PROVIDER)
