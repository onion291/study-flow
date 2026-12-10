import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { UnitType, WeekdaySetting } from "./planner";

export type Subject = Tables<"subjects">;
export type Textbook = Omit<Tables<"textbooks">, "unit_type" | "day_ranges"> & {
  unit_type: UnitType;
  day_ranges: Record<string, string>;
};
export type PlanItem = Tables<"plan_items">;

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export const keys = {
  subjects: ["subjects"] as const,
  weekdays: ["weekdays"] as const,
  textbooks: ["textbooks"] as const,
  items: ["plan_items"] as const,
  excludedDates: ["excluded_study_dates"] as const,
  manualDates: ["manual_plan_dates"] as const,
};

export function useExcludedDates() {
  return useQuery({
    queryKey: keys.excludedDates,
    queryFn: async () => {
      const dates: string[] = [];
      for (let from = 0; ; from += 1000) {
        const rows = check(
          await supabase
            .from("excluded_study_dates")
            .select("date")
            .order("date")
            .range(from, from + 999),
        );
        dates.push(...rows.map((row) => row.date));
        if (rows.length < 1000) break;
      }
      return dates;
    },
  });
}

export function useSetExcludedDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, excluded }: { date: string; excluded: boolean }) => {
      if (excluded)
        check(await supabase.from("excluded_study_dates").upsert({ date }).select("date"));
      else
        check(await supabase.from("excluded_study_dates").delete().eq("date", date).select("date"));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.excludedDates }),
  });
}

export function useManualPlanDates() {
  return useQuery({
    queryKey: keys.manualDates,
    queryFn: async () => {
      const rows = check(await supabase.from("manual_plan_dates").select("date").order("date"));
      return rows.map((row) => row.date);
    },
  });
}

export function useSetManualPlanDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, protected: isProtected }: { date: string; protected: boolean }) => {
      if (isProtected)
        check(await supabase.from("manual_plan_dates").upsert({ date }).select("date"));
      else check(await supabase.from("manual_plan_dates").delete().eq("date", date).select("date"));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.manualDates }),
  });
}

export function useSubjects() {
  return useQuery({
    queryKey: keys.subjects,
    queryFn: async () =>
      check(await supabase.from("subjects").select("*").order("created_at")) as Subject[],
  });
}

export function useWeekdays() {
  return useQuery({
    queryKey: keys.weekdays,
    queryFn: async () => {
      const rows = check(await supabase.from("weekday_settings").select("*")) as WeekdaySetting[];
      return [0, 1, 2, 3, 4, 5, 6].map(
        (w) => rows.find((r) => r.weekday === w) ?? { weekday: w, is_rest: false, subject_ids: [] },
      );
    },
  });
}

export function useTextbooks() {
  return useQuery({
    queryKey: keys.textbooks,
    queryFn: async () =>
      check(
        await supabase.from("textbooks").select("*").order("end_date"),
      ) as unknown as Textbook[],
  });
}

export function usePlanItems() {
  return useQuery({
    queryKey: keys.items,
    queryFn: async () => {
      const all: PlanItem[] = [];
      for (let from = 0; ; from += 1000) {
        const page = check(
          await supabase
            .from("plan_items")
            .select("*")
            .order("date")
            .order("unit_start")
            .range(from, from + 999),
        ) as PlanItem[];
        all.push(...page);
        if (page.length < 1000) break;
      }
      return all;
    },
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useSetCompleted() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: number }) => {
      check(
        await supabase
          .from("plan_items")
          .update({ completed_amount: completed })
          .eq("id", id)
          .select(),
      );
    },
    onMutate: async ({ id, completed }) => {
      await qc.cancelQueries({ queryKey: keys.items });
      const prev = qc.getQueryData<PlanItem[]>(keys.items);
      qc.setQueryData<PlanItem[]>(keys.items, (old) =>
        old?.map((i) => (i.id === id ? { ...i, completed_amount: completed } : i)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.items, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.items }),
  });
}

/** Persist a (re)computed plan: delete unworked items, renumber kept ones, insert new slots. */
export async function persistPlan(
  textbookId: string,
  keep: { id: string; unit_start: number; unit_end: number }[],
  remove: string[],
  slots: { date: string; unit_start: number; unit_end: number }[],
) {
  if (remove.length)
    check(await supabase.from("plan_items").delete().in("id", remove).select("id"));
  for (const k of keep)
    check(
      await supabase
        .from("plan_items")
        .update({ unit_start: k.unit_start, unit_end: k.unit_end })
        .eq("id", k.id)
        .select("id"),
    );
  if (slots.length)
    check(
      await supabase
        .from("plan_items")
        .insert(slots.map((s) => ({ ...s, textbook_id: textbookId })))
        .select("id"),
    );
}
