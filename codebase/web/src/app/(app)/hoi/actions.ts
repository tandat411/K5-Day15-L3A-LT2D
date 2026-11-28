"use server";
// "Hỏi lịch": one question → one answer. Identity and permissions come from the session, never the client.
import { z } from "zod";
import { askAssistant, type AskResult } from "@/lib/assistant/run";
import { requireUser } from "@/lib/session";

const input = z.object({
  question: z.string().trim().min(2, "Câu hỏi quá ngắn").max(300, "Câu hỏi tối đa 300 ký tự"),
  forWhom: z.string().trim().max(120).optional(),
});

export async function askSchedule(question: string, forWhom?: string): Promise<AskResult> {
  const user = await requireUser();
  const parsed = input.safeParse({ question, forWhom: forWhom || undefined });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Câu hỏi không hợp lệ" };
  try {
    return await askAssistant(user, parsed.data.question, parsed.data.forWhom);
  } catch (error) {
    console.error("[hoi] ask failed", error);
    return { ok: false, message: "Có lỗi khi tra lịch, thử lại sau ít phút." };
  }
}
