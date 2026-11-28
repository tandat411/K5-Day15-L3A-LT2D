// Model choices shown in /admin/ai. Gemini list checked against Google AI Studio's model + pricing pages
// on 28/11/2026 (aistudio.google.com/docs/models, /docs/pricing). Google changes this list often, so
// the page can also load the live list from the API ("Tải danh sách từ Google") — that one wins.
// Safe to import from client code.

export type ModelChoice = { id: string; label: string; note: string };

export const PROVIDER_LABEL: Record<string, string> = {
  gemini: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
  fake: "Chưa chọn",
};

export const MODEL_CHOICES: Record<string, ModelChoice[]> = {
  gemini: [
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini 3.5 Flash-Lite",
      note: "Nhanh, rẻ nhất · hợp cho Hỏi lịch · có gói miễn phí",
    },
    { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", note: "Cân bằng · đọc ảnh tốt hơn · có gói miễn phí" },
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", note: "Mới nhất, mạnh nhất nhóm Flash · có gói miễn phí" },
    { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite", note: "Bản Lite đời trước · có gói miễn phí" },
  ],
  openai: [],
  anthropic: [],
};

// Retired / being redirected by the provider: warn the admin to switch.
export const DEPRECATED_MODELS: Record<string, string> = {
  "gemini-2.5-flash": "Google ngừng từ 01/12/2026 (tự chuyển sang gemini-3.5-flash-lite)",
  "gemini-2.5-pro": "Google ngừng từ 01/12/2026 (tự chuyển sang gemini-3.8-flash)",
  "gemini-2.0-flash": "Google đã tắt model này",
  "gemini-2.0-flash-lite": "Google đã tắt model này",
};
