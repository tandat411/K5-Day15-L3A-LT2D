import { Construction } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Clear placeholder for screens planned in a later milestone (see docs/05-milestones.md).
export function FutureWork({ title, milestone, items }: { title: string; milestone: string; items: string[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-primary flex items-center gap-2">
          <Construction className="size-5" aria-hidden /> {title}
        </CardTitle>
        <CardDescription>Future work — làm ở {milestone}. Màn hình này chưa có dữ liệu thật.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
