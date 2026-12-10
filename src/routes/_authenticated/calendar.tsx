import { NumberInput } from "@/components/NumberInput";
import { parseWhole } from "@/lib/numbers";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, AlertTriangle, CalendarX, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ReplanDialog } from "@/components/ReplanDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlanItemRow } from "@/components/PlanItemRow";
import { cn } from "@/lib/utils";
import {
  keys,
  usePlanItems,
  useSubjects,
  useWeekdays,
  persistPlan,
  useTextbooks,
  useExcludedDates,
  useSetExcludedDate,
  useManualPlanDates,
  useSetManualPlanDate,
  type PlanItem,
} from "@/lib/data";
import {
  addDays,
  formatDate,
  slotAmount,
  todayKST,
  WEEKDAY_LABELS,
  weekdayOf,
} from "@/lib/planner";
import { overloadedDates } from "@/lib/overload";
import { computeReplan } from "@/lib/replan";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "학습 달력 · StudyFlow" },
      { name: "description", content: "월간 학습 일정과 날짜별 목록" },
      { property: "og:title", content: "학습 달력 · StudyFlow" },
      { property: "og:description", content: "월간 학습 일정" },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const today = todayKST();
  const qc = useQueryClient();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const { data: items = [] } = usePlanItems();
  const { data: textbooks = [] } = useTextbooks();
  const { data: subjects = [] } = useSubjects();
  const { data: weekdays = [] } = useWeekdays();
  const {
    data: excludedDates = [],
    isPending: exclusionsLoading,
    isError: exclusionsError,
  } = useExcludedDates();
  const setExcluded = useSetExcludedDate();
  const { data: manualDates = [], isPending: manualDatesLoading } = useManualPlanDates();
  const setManualDate = useSetManualPlanDate();
  const excluded = new Set(excludedDates);
  const protectedSet = new Set(manualDates);
  const byId = new Map(textbooks.map((t) => [t.id, t]));
  const visible = items.filter((i) => byId.get(i.textbook_id)?.status === "active");
  const overloads = overloadedDates(visible, (id) => byId.get(id)?.unit_type);

  const first = `${month}-01`;
  const gridStart = addDays(first, -weekdayOf(first));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const shift = (n: number) => {
    const [y = 0, m = 1] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(d.toISOString().slice(0, 7));
  };
  const dayItems = visible.filter((i) => i.date === selected);
  const affected = textbooks.filter(
    (t) =>
      t.status === "active" &&
      items.some(
        (i) => i.textbook_id === t.id && excluded.has(i.date) && i.completed_amount < slotAmount(i),
      ),
  );

  async function recalculateRemaining(nextExcluded: string[], nextProtected: string[]) {
    let blocked = 0;
    for (const book of textbooks.filter((entry) => entry.status === "active")) {
      const bookItems = items.filter((entry) => entry.textbook_id === book.id);
      const result = computeReplan(book, bookItems, weekdays, today, nextExcluded, nextProtected);
      if (!result.result.ok) {
        blocked++;
        continue;
      }
      await persistPlan(book.id, result.keep, result.remove, result.result.items);
    }
    await qc.invalidateQueries();
    return blocked;
  }

  async function toggleExcluded(value: boolean) {
    try {
      if (value && protectedSet.has(selected)) {
        toast.error("먼저 자동 계획 보호를 해제해 주세요.");
        return;
      }
      await setExcluded.mutateAsync({ date: selected, excluded: value });
      const nextExcluded = value
        ? [...excludedDates, selected]
        : excludedDates.filter((day) => day !== selected);
      const blocked = await recalculateRemaining(nextExcluded, manualDates);
      toast.success(
        value
          ? "날짜를 제외하고 나머지 분량을 다시 배분했어요."
          : "날짜 제외를 해제하고 일정을 다시 배분했어요.",
      );
      if (blocked) toast.warning(`${blocked}개 교재는 남은 기간이 부족해 기존 계획을 유지했어요.`);
    } catch {
      toast.error("날짜 설정을 저장하지 못했습니다.");
    }
  }

  async function toggleManualProtection(value: boolean) {
    try {
      await setManualDate.mutateAsync({ date: selected, protected: value });
      const nextProtected = value
        ? [...manualDates, selected]
        : manualDates.filter((day) => day !== selected);
      const blocked = await recalculateRemaining(excludedDates, nextProtected);
      toast.success(
        value
          ? "이 날짜를 보호하고 나머지 일정을 다시 배분했어요."
          : "이 날짜를 자동 계획에 포함하고 일정을 다시 배분했어요.",
      );
      if (blocked) toast.warning(`${blocked}개 교재는 남은 기간이 부족해 기존 계획을 유지했어요.`);
    } catch {
      toast.error("날짜 설정을 저장하지 못했습니다.");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section className="card-soft p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => shift(-1)} aria-label="이전 달">
            <ChevronLeft />
          </Button>
          <h1 className="text-lg font-bold">{month.replace("-", ".")}</h1>
          <Button variant="ghost" size="icon" onClick={() => shift(1)} aria-label="다음 달">
            <ChevronRight />
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-7 text-center text-xs text-muted-foreground">
          {WEEKDAY_LABELS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const list = visible.filter((i) => i.date === d);
            const doneN = list.filter((i) => i.completed_amount >= slotAmount(i)).length;
            const allDone = list.length > 0 && doneN === list.length;
            const missed = list.length > 0 && !allDone && d < today;
            return (
              <Button
                key={d}
                variant="ghost"
                onClick={() => setSelected(d)}
                aria-label={`${d}${excluded.has(d) ? " · 계획 제외" : ""}`}
                aria-pressed={d === selected}
                className={cn(
                  "h-20 min-w-0 flex-col items-start justify-start gap-0 rounded-lg border p-1.5 text-left text-xs sm:h-24",
                  !d.startsWith(month) && "opacity-40",
                  d === selected
                    ? "border-accent bg-secondary"
                    : "border-transparent hover:bg-muted",
                  excluded.has(d) && "bg-muted text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "font-medium",
                    d === today && "rounded-full bg-primary px-1.5 text-primary-foreground",
                  )}
                >
                  {Number(d.slice(8))}
                </span>
                {excluded.has(d) && <CalendarX className="mt-1 h-3 w-3 text-muted-foreground" />}
                {protectedSet.has(d) && <LockKeyhole className="mt-1 h-3 w-3 text-accent" />}
                {list.length > 0 && (
                  <span
                    className={cn(
                      "mt-auto rounded px-1 py-0.5 text-[10px]",
                      allDone
                        ? "bg-success/15 text-success"
                        : missed
                          ? "bg-destructive/10 text-destructive"
                          : "bg-accent/10 text-accent",
                    )}
                  >
                    {doneN}/{list.length}
                  </span>
                )}
                {overloads.has(d) && <AlertTriangle className="mt-0.5 h-3 w-3 text-warning" />}
              </Button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span>
            <span className="text-success">■</span> 모두 완료
          </span>
          <span>
            <span className="text-accent">■</span> 예정
          </span>
          <span>
            <span className="text-destructive">■</span> 미완료
          </span>
          <span>
            <AlertTriangle className="inline h-3 w-3 text-warning" /> 학습량 많음
          </span>
          <span>
            <CalendarX className="inline h-3 w-3" /> 계획 제외
          </span>
          <span>
            <LockKeyhole className="inline h-3 w-3" /> 수동 계획 보호
          </span>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">
          {formatDate(selected)} ({WEEKDAY_LABELS[weekdayOf(selected)]})
        </h2>
        <div className="flex items-center justify-between gap-3 border-b pb-3">
          <Label htmlFor="exclude-date" className="flex items-center gap-2">
            <CalendarX className="h-4 w-4" /> 이 날짜 계획에서 제외
          </Label>
          <Switch
            id="exclude-date"
            checked={excluded.has(selected)}
            onCheckedChange={toggleExcluded}
            disabled={exclusionsLoading || exclusionsError || setExcluded.isPending}
          />
        </div>
        <div className="flex items-center justify-between gap-3 border-b pb-3">
          <Label htmlFor="protect-date" className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4" /> 자동 계획에서 제외
          </Label>
          <Switch
            id="protect-date"
            checked={protectedSet.has(selected)}
            onCheckedChange={toggleManualProtection}
            disabled={manualDatesLoading || setManualDate.isPending || excluded.has(selected)}
          />
        </div>
        {protectedSet.has(selected) && (
          <p className="text-xs text-muted-foreground">
            이 날짜의 일정은 자동 재분배 시 유지됩니다.
          </p>
        )}
        {exclusionsError && (
          <p className="text-sm text-destructive">
            제외 날짜를 불러오지 못했습니다. 다시 시도해 주세요.
          </p>
        )}
        {affected.length > 0 && (
          <div className="space-y-3 border-b pb-3">
            <h3 className="text-sm font-medium">제외 날짜에 남은 일정 · 재분배 대기</h3>
            {affected.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words text-sm">{t.name}</span>
                <ReplanDialog textbook={t} items={items.filter((i) => i.textbook_id === t.id)} />
              </div>
            ))}
          </div>
        )}
        {overloads.get(selected) && (
          <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning-foreground">
            이 날 학습량이 많아요 ({overloads.get(selected)}). 연필 버튼으로 일부를 다른 날로 옮길
            수 있어요.
          </p>
        )}
        {dayItems.length === 0 && (
          <p className="card-soft p-5 text-sm text-muted-foreground">
            이 날짜에는 학습 일정이 없습니다.
          </p>
        )}
        {dayItems.map((i) => {
          const t = byId.get(i.textbook_id);
          if (!t) return null;
          return (
            <PlanItemRow
              key={i.id}
              item={i}
              textbook={t}
              subject={subjects.find((s) => s.id === t.subject_id)?.name}
              onEdit={() => setEditing(i)}
            />
          );
        })}
      </section>
      {editing && <EditItemDialog item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EditItemDialog({ item, onClose }: { item: PlanItem; onClose: () => void }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(item.date);
  const [start, setStart] = useState(String(item.unit_start));
  const [end, setEnd] = useState(String(item.unit_end));
  const {
    data: excludedDates = [],
    isPending: exclusionsLoading,
    isError: exclusionsError,
  } = useExcludedDates();

  async function save() {
    const s = parseWhole(start),
      e = parseWhole(end);
    if (!date || s === null || e === null || e < s) {
      toast.error("날짜와 범위를 확인해 주세요.");
      return;
    }
    if (date !== item.date && excludedDates.includes(date)) {
      toast.error("계획에서 제외한 날짜입니다. 날짜 제외를 먼저 해제해 주세요.");
      return;
    }
    const completed = Math.min(item.completed_amount, e - s + 1);
    const { error } = await supabase
      .from("plan_items")
      .update({ date, unit_start: s, unit_end: e, completed_amount: completed })
      .eq("id", item.id);
    if (error) {
      toast.error("저장하지 못했습니다.");
      return;
    }
    const protectedDates = [...new Set([...manualDates, item.date, date])];
    const lockResult = await supabase
      .from("manual_plan_dates")
      .upsert(
        [item.date, date]
          .filter((day, index, all) => all.indexOf(day) === index)
          .map((day) => ({ date: day })),
      );
    if (lockResult.error) {
      toast.error("일정은 수정했지만 자동 계획 보호 설정을 저장하지 못했습니다.");
      qc.invalidateQueries({ queryKey: keys.items });
      onClose();
      return;
    }

    const changedItems = items.map((row) =>
      row.id === item.id
        ? { ...row, date, unit_start: s, unit_end: e, completed_amount: completed }
        : row,
    );
    const plans = textbooks
      .filter((book) => book.status === "active")
      .map((book) => {
        const bookItems = changedItems.filter((row) => row.textbook_id === book.id);
        const result = computeReplan(
          book,
          bookItems,
          weekdays,
          todayKST(),
          excludedDates,
          protectedDates,
        );
        return { book, bookItems, result };
      });
    for (const plan of plans) {
      if (plan.result.result.ok) {
        await persistPlan(
          plan.book.id,
          plan.result.keep,
          plan.result.remove,
          plan.result.result.items,
        );
      }
    }
    qc.invalidateQueries();
    toast.success("수정한 날짜를 보호하고 나머지 일정을 다시 배분했어요.");
    onClose();
  }

  async function remove() {
    const { error } = await supabase.from("plan_items").delete().eq("id", item.id);
    if (error) {
      toast.error("삭제하지 못했습니다.");
      return;
    }
    await supabase.from("manual_plan_dates").upsert({ date: item.date });
    qc.invalidateQueries({ queryKey: keys.items });
    qc.invalidateQueries({ queryKey: keys.manualDates });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>일정 수정</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>날짜</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>시작</Label>
              <NumberInput value={start} onValueChange={setStart} />
            </div>
            <div className="space-y-1.5">
              <Label>끝</Label>
              <NumberInput value={end} onValueChange={setEnd} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            범위를 줄였다면 교재 화면의 '남은 분량 재분배'로 빠진 분량을 다시 배분하세요.
          </p>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={remove}>
              이 일정 삭제
            </Button>
            <Button
              onClick={save}
              disabled={
                exclusionsLoading ||
                exclusionsError ||
                manualDatesLoading ||
                manualDatesError ||
                itemsLoading ||
                textbooksLoading ||
                weekdaysLoading
              }
            >
              저장
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
