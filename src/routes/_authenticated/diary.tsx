import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, BookOpenCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePlanItems, useSubjects, useTextbooks } from "@/lib/data";
import {
  addDays,
  formatDate,
  formatRange,
  slotAmount,
  todayKST,
  weekdayOf,
  WEEKDAY_LABELS,
} from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/diary")({
  head: () => ({
    meta: [
      { title: "학습 다이어리 · StudyFlow" },
      { name: "description", content: "기간별 학습 계획과 실제 완료 기록을 정리합니다." },
    ],
  }),
  component: DiaryPage,
});

function initialRange() {
  const today = todayKST();
  if (today.slice(8) === "01") {
    const previous = addDays(today, -1);
    return { from: previous.slice(0, 7) + "-01", to: previous };
  }
  return { from: today.slice(0, 7) + "-01", to: today };
}

function DiaryPage() {
  const initial = initialRange();
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const { data: items = [], isPending: itemsLoading } = usePlanItems();
  const { data: textbooks = [] } = useTextbooks();
  const { data: subjects = [] } = useSubjects();
  const textbookById = useMemo(() => new Map(textbooks.map((t) => [t.id, t])), [textbooks]);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);

  const rows = useMemo(
    () =>
      items
        .filter(
          (item) => item.date >= from && item.date <= to && textbookById.has(item.textbook_id),
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.unit_start - b.unit_start),
    [items, from, to, textbookById],
  );
  const days = useMemo(() => {
    const grouped = new Map<string, typeof rows>();
    for (const row of rows) grouped.set(row.date, [...(grouped.get(row.date) ?? []), row]);
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [rows]);
  const planned = rows.length;
  const completed = rows.filter((item) => item.completed_amount >= slotAmount(item)).length;
  const percent = planned ? Math.round((completed / planned) * 100) : 0;
  const validRange = Boolean(from && to && from <= to);

  return (
    <div className="space-y-5">
      <style>
        {
          "@media print { body { background: white !important; } header, nav, .no-print { display: none !important; } main { max-width: none !important; padding: 0 !important; } .diary-paper { border: 0 !important; box-shadow: none !important; } }"
        }
      </style>
      <section className="card-soft space-y-4 p-5 no-print">
        <div>
          <h1 className="text-2xl font-bold">학습 다이어리</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            선택한 기간의 학습 계획과 실제 완료한 분량을 한눈에 정리해요.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="space-y-1 text-sm">
            <span>시작 날짜</span>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>종료 날짜</span>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <Button onClick={() => window.print()} disabled={!validRange || itemsLoading}>
            <Download className="mr-1 h-4 w-4" /> PDF로 저장 / 인쇄
          </Button>
        </div>
        {!validRange && (
          <p className="text-sm text-destructive">시작 날짜는 종료 날짜보다 늦을 수 없습니다.</p>
        )}
      </section>
      <section className="diary-paper card-soft space-y-5 p-5 sm:p-7">
        <div className="border-b pb-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            STUDYFLOW · MONTHLY REVIEW
          </p>
          <h2 className="mt-2 text-2xl font-bold">학습 기록</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {validRange ? formatDate(from) + " – " + formatDate(to) : "기간을 확인해 주세요."}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-secondary/60 p-3">
            <p className="text-xs text-muted-foreground">계획 일정</p>
            <p className="mt-1 text-xl font-bold">{planned}</p>
          </div>
          <div className="rounded-xl bg-secondary/60 p-3">
            <p className="text-xs text-muted-foreground">완료 일정</p>
            <p className="mt-1 text-xl font-bold">{completed}</p>
          </div>
          <div className="rounded-xl bg-secondary/60 p-3">
            <p className="text-xs text-muted-foreground">달성률</p>
            <p className="mt-1 text-xl font-bold">{percent}%</p>
          </div>
        </div>
        {days.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <BookOpenCheck className="mx-auto mb-2 h-8 w-8 opacity-50" />
            선택한 기간에 등록된 학습 기록이 없습니다.
          </div>
        ) : (
          <div className="space-y-4">
            {days.map(([date, dayItems]) => {
              const dayPlanned = dayItems.length;
              const dayDone = dayItems.filter(
                (item) => item.completed_amount >= slotAmount(item),
              ).length;
              const ratio = dayPlanned ? Math.round((dayDone / dayPlanned) * 100) : 0;
              return (
                <article key={date} className="break-inside-avoid rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <h3 className="font-semibold">
                      {formatDate(date)}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        ({WEEKDAY_LABELS[weekdayOf(date)]}요일)
                      </span>
                    </h3>
                    <span className="text-sm font-semibold">
                      완료 {dayDone}/{dayPlanned} · {ratio}%
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {dayItems.map((item) => {
                      const textbook = textbookById.get(item.textbook_id);
                      if (!textbook) return null;
                      const amount = slotAmount(item);
                      const done = Math.min(amount, item.completed_amount);
                      const subject = textbook.subject_id
                        ? subjectById.get(textbook.subject_id)
                        : null;
                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <span className="min-w-0">
                            <span className="font-medium">
                              {subject ? subject + " · " : ""}
                              {textbook.name}
                            </span>
                            <span className="ml-2 text-muted-foreground">
                              {formatRange(textbook.unit_type, item.unit_start, item.unit_end)}
                            </span>
                          </span>
                          <span
                            className={
                              done >= amount ? "font-medium text-success" : "text-muted-foreground"
                            }
                          >
                            {done}/{amount} 완료
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
        <p className="border-t pt-3 text-xs text-muted-foreground">
          StudyFlow 학습 다이어리 · 완료 분량은 달력에서 기록한 실제 완료량을 기준으로 계산됩니다.
        </p>
      </section>
    </div>
  );
}
