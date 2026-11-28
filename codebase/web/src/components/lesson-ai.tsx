// AI key points + YouTube searches for one pre-class lesson. Always labelled as AI (published without
// review, by the team's choice) with a "báo sai" button. YouTube links are search links built in code.
import { CirclePlay, Loader2, Sparkles } from "lucide-react";
import { formatVnDateTime } from "@/lib/datetime";
import { youtubeSearchUrl } from "@/lib/lesson-rules";
import { ReportAiButton } from "./lesson-ai-report";

type Lesson = {
  id: string;
  aiStatus: "pending" | "done" | "failed" | "off";
  aiHidden: boolean;
  aiSummary: string | null;
  aiKeywords: string[] | null;
  aiSearches: { query: string; why: string }[] | null;
  aiAt: Date | null;
};

export function LessonAiBlock({ lesson, compact = false }: { lesson: Lesson; compact?: boolean }) {
  if (lesson.aiHidden || lesson.aiStatus === "off" || lesson.aiStatus === "failed") return null;
  if (lesson.aiStatus === "pending")
    return (
      <p className="text-muted-foreground flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden /> AI đang tóm tắt ý chính của bài…
      </p>
    );
  const keywords = lesson.aiKeywords ?? [];
  const searches = lesson.aiSearches ?? [];
  return (
    <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-800 dark:text-violet-300">
          <Sparkles className="size-4" aria-hidden /> AI gợi ý — chưa có người kiểm duyệt
        </p>
        {lesson.aiAt && <span className="text-muted-foreground text-xs">{formatVnDateTime(lesson.aiAt)}</span>}
      </div>
      {lesson.aiSummary && <p className="text-sm">{lesson.aiSummary}</p>}
      <div>
        <p className="mb-1 text-xs font-semibold tracking-wide uppercase">Ý chính cần nắm</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {(compact ? keywords.slice(0, 5) : keywords).map((k, i) => (
            <li key={i}>{k}</li>
          ))}
        </ul>
      </div>
      {searches.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold tracking-wide uppercase">Xem thêm trên YouTube</p>
          <ul className="flex flex-wrap gap-1.5">
            {searches.map((s) => (
              <li key={s.query}>
                <a
                  href={youtubeSearchUrl(s.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.why || undefined}
                  className="bg-card hover:border-primary/50 flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                >
                  <CirclePlay className="size-3.5 text-red-600" aria-hidden /> {s.query}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex justify-end">
        <ReportAiButton id={lesson.id} />
      </div>
    </div>
  );
}
