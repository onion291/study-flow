import {
  addDays,
  generatePlan,
  studyDateWeights,
  type PlanResult,
  type UnitType,
  type WeekdaySetting,
} from "./planner";

export interface TextbookLike {
  id: string;
  subject_id: string | null;
  unit_type: UnitType;
  start_unit: number;
  end_unit: number;
  initial_completed: number;
  start_date: string;
  end_date: string;
  units_per_day: number;
  max_per_day: number | null;
}

export interface ItemLike {
  id: string;
  date: string;
  unit_start: number;
  unit_end: number;
  completed_amount: number;
}

export const totalUnits = (t: Pick<TextbookLike, "start_unit" | "end_unit">) =>
  Math.max(0, t.end_unit - t.start_unit + 1);

export function completedUnits(t: TextbookLike, items: ItemLike[]) {
  return Math.min(
    totalUnits(t),
    t.initial_completed + items.reduce((s, i) => s + i.completed_amount, 0),
  );
}

/**
 * Recompute the remaining schedule.
 * - Items with completed work are kept (trimmed to the completed amount and renumbered in order).
 * - Items without completed work are removed and the remaining amount is spread from `fromDate`.
 * Completed records are never changed in amount.
 */
export function computeReplan(
  t: TextbookLike,
  items: ItemLike[],
  settings: WeekdaySetting[],
  fromDate: string,
  excludedDates: readonly string[] = [],
  protectedDates: readonly string[] = [],
): {
  keep: ItemLike[];
  remove: string[];
  remaining: number;
  result: PlanResult;
} {
  const protectedSet = new Set(protectedDates);
  const preserved = [...items]
    .filter((item) => item.completed_amount > 0 || protectedSet.has(item.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.unit_start - b.unit_start);
  const keep: ItemLike[] = [];
  let cursor = t.start_unit + t.initial_completed;
  for (const item of preserved) {
    const amount = protectedSet.has(item.date)
      ? Math.max(0, item.unit_end - item.unit_start + 1)
      : item.completed_amount;
    if (amount <= 0) continue;
    keep.push({ ...item, unit_start: cursor, unit_end: cursor + amount - 1 });
    cursor += amount;
  }
  const keptIds = new Set(keep.map((item) => item.id));
  const remove = items.filter((item) => !keptIds.has(item.id)).map((item) => item.id);
  const remaining = Math.max(0, t.end_unit - cursor + 1);
  const start = fromDate > t.start_date ? fromDate : t.start_date;
  const used = new Set(keep.map((item) => item.date));
  const weightedDates = studyDateWeights(
    start,
    t.end_date,
    t.subject_id,
    settings,
    excludedDates,
    protectedDates,
  ).filter((item) => !used.has(item.date));
  const dates = weightedDates.map((item) => item.date);
  const dateWeights = weightedDates.map((item) => item.weight);
  const result = generatePlan({
    nextUnit: cursor,
    remaining,
    dates,
    dateWeights,
    unitType: t.unit_type,
    unitsPerDay: t.units_per_day,
    maxPerDay: t.max_per_day,
  });
  return { keep, remove, remaining, result };
}

/** Earliest end date (within ~2 years) at which the remaining amount fits, or null. */
export function suggestEndDate(
  t: TextbookLike,
  items: ItemLike[],
  settings: WeekdaySetting[],
  fromDate: string,
  excludedDates: readonly string[] = [],
  protectedDates: readonly string[] = [],
): string | null {
  let end = t.end_date;
  for (let i = 0; i < 730; i++) {
    end = addDays(end, 1);
    if (
      computeReplan(
        { ...t, end_date: end },
        items,
        settings,
        fromDate,
        excludedDates,
        protectedDates,
      ).result.ok
    )
      return end;
  }
  return null;
}
