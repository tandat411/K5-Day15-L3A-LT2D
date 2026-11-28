// One model call for the schedule assistant. Same providers / env idea as codebase/ai.py.
// Token counts come from the API's usage block, never estimated. Keys stay on the server.
import "server-only";
import { env } from "@/lib/env";

export type ModelReply = { text: string; model: string; tokensIn: number; tokensOut: number };
// `model` overrides MODEL_NAME (admin setting, /admin/ai); `image` is sent with the text (đọc ảnh lịch).
export type ModelOptions = { model?: string | null; image?: { mime: string; base64: string } };

// Provider + key come from .env only. A model name may come from .env or the admin setting.
export function modelConfigured(model?: string | null): boolean {
  const e = env();
  return e.MODEL_PROVIDER !== "fake" && !!e.MODEL_API_KEY && !!(model || e.MODEL_NAME);
}

async function postJson(url: string, headers: Record<string, string>, body: unknown, timeoutMs = 30_000) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Model API ${res.status}: ${JSON.stringify(data)?.slice(0, 300)}`);
  return data;
}

// Returns null when AI is not set up (MODEL_PROVIDER=fake, or no key / model name): the caller uses the
// code-built answer.
export async function callModel(system: string, user: string, opts: ModelOptions = {}): Promise<ModelReply | null> {
  if (!modelConfigured(opts.model)) return null;
  const { MODEL_PROVIDER: provider, MODEL_API_KEY: key } = env();
  const model = opts.model || env().MODEL_NAME;
  const image = opts.image;
  const timeout = image ? 90_000 : 30_000;

  if (provider === "gemini") {
    const data = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model!)}:generateContent`,
      { "x-goog-api-key": key! },
      {
        system_instruction: { parts: [{ text: system }] },
        contents: [
          {
            role: "user",
            parts: [...(image ? [{ inline_data: { mime_type: image.mime, data: image.base64 } }] : []), { text: user }],
          },
        ],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      },
      timeout,
    );
    type Part = { text?: string; thought?: boolean };
    const parts: Part[] = data?.candidates?.[0]?.content?.parts ?? [];
    const u = data?.usageMetadata ?? {};
    return {
      text: parts
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join(""),
      model: model!,
      tokensIn: u.promptTokenCount ?? 0,
      tokensOut: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
    };
  }

  if (provider === "openai") {
    const data = await postJson(
      "https://api.openai.com/v1/chat/completions",
      { Authorization: `Bearer ${key}` },
      {
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: image
              ? [
                  { type: "text", text: user },
                  { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.base64}` } },
                ]
              : user,
          },
        ],
      },
      timeout,
    );
    return {
      text: data?.choices?.[0]?.message?.content ?? "",
      model: model!,
      tokensIn: data?.usage?.prompt_tokens ?? 0,
      tokensOut: data?.usage?.completion_tokens ?? 0,
    };
  }

  // anthropic
  const data = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": key!, "anthropic-version": "2023-06-01" },
    {
      model,
      max_tokens: image ? 8000 : 1500,
      system,
      messages: [
        {
          role: "user",
          content: image
            ? [
                { type: "image", source: { type: "base64", media_type: image.mime, data: image.base64 } },
                { type: "text", text: user },
              ]
            : user,
        },
      ],
    },
    timeout,
  );
  type Block = { type: string; text?: string };
  return {
    text: ((data?.content ?? []) as Block[])
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join(""),
    model: model!,
    tokensIn: data?.usage?.input_tokens ?? 0,
    tokensOut: data?.usage?.output_tokens ?? 0,
  };
}

// Live model list from the provider (Gemini only for now): models that can answer generateContent.
// Used by /admin/ai so the admin picks from what the key can really use today.
export async function listProviderModels(): Promise<{ id: string; label: string }[] | null> {
  const { MODEL_PROVIDER: provider, MODEL_API_KEY: key } = env();
  if (provider !== "gemini" || !key) return null;
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
    headers: { "x-goog-api-key": key },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Model API ${res.status}`);
  type M = { name?: string; displayName?: string; supportedGenerationMethods?: string[] };
  const data = (await res.json()) as { models?: M[] };
  return (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => ({ id: (m.name ?? "").replace(/^models\//, ""), label: m.displayName ?? "" }))
    .filter((m) => /^gemini-/.test(m.id) && !/(tts|image|embedding|live|audio|transcribe)/.test(m.id))
    .sort((a, b) => b.id.localeCompare(a.id));
}
