// Pure plan-generation logic. Dates are "YYYY-MM-DD" strings in Korea time (KST).

export type UnitType = "page" | "problem" | "day";

export interface WeekdaySetting {
  weekday: number; // 0 = Sunday
  is_rest: boolean;
  subject_ids: string[];
}

export interface PlanSlot {
  date: string;
  unit_start: number;
  unit_end: number;
}

export type PlanResult =
  | { ok: true; items: PlanSlot[]; availableDays: number }
  | {
      ok: false;
      reason: "no_days" | "too_short";
      availableDays: number;
      neededDays: number;
      neededPerDay: number;
    };

export const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
export const UNIT_LABEL: Record<UnitType, string> = { page: "페이지", problem: "문제", day: "DAY" };

export function todayKST(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function toUTC(d: string): number {
  const [y = 0, m = 1, day = 1] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}

export function addDays(d: string, n: number): string {
  return new Date(toUTC(d) + n * 86400000).toISOString().slice(0, 10);
}

/** Same day next calendar month, clamped to the last day of that month. */
export function addMonth(d: string): string {
  const date = new Date(toUTC(d));
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function defaultStudyPeriod(now: Date = new Date()) {
  const start_date = todayKST(now);
  return { start_date, end_date: addMonth(start_date) };
}

export function weekdayOf(d: string): number {
  return new Date(toUTC(d)).getUTCDay();
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

export function formatDate(d: string): string {
  return d.replaceAll("-", ".");
}

export function formatRange(type: UnitType, start: number, end: number): string {
  if (type === "day") return start === end ? `DAY ${start}` : `DAY ${start}~${end}`;
  const label = type === "page" ? "페이지" : "번";
  return start === end ? `${start}${label}` : `${start}~${end}${label}`;
}

/** Dates in [start, end] whose weekday is a study day that includes the subject. */
export interface WeightedStudyDate {
  date: string;
  weight: number;
}

/** Fewer subjects on a date means a larger share of this subject's workload. */
export function studyDateWeights(
  start: string,
  end: string,
  subjectId: string | null,
  settings: WeekdaySetting[],
  excludedDates: readonly string[] = [],
  protectedDates: readonly string[] = [],
): WeightedStudyDate[] {
  const out: WeightedStudyDate[] = [];
  if (!subjectId || start > end) return out;
  const map = new Map(settings.map((s) => [s.weekday, s]));
  const excluded = new Set([...excludedDates, ...protectedDates]);
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const setting = map.get(weekdayOf(d));
    if (setting && !setting.is_rest && setting.subject_ids.includes(subjectId) && !excluded.has(d))
      out.push({ date: d, weight: 1 / Math.max(1, setting.subject_ids.length) });
  }
  return out;
}

export function studyDates(
  start: string,
  end: string,
  subjectId: string | null,
  settings: WeekdaySetting[],
  excludedDates: readonly string[] = [],
): string[] {
  return studyDateWeights(start, end, subjectId, settings, excludedDates).map((item) => item.date);
}

function distributeWeighted(total: number, weights: number[]): number[] {
  if (!weights.length || total <= 0) return weights.map(() => 0);
  const safe = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sum = safe.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map((_, i) => (i < total ? 1 : 0));
  const exact = safe.map((w) => (total * w) / sum);
  const result = exact.map(Math.floor);
  const left = total - result.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, fraction: v - Math.floor(v) }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i);
  for (let i = 0; i < left; i++) result[order[i % order.length]!.i]++;
  return result;
}

function distributeWeightedCapped(total: number, weights: number[], cap: number): number[] {
  const result = weights.map(() => 0);
  let left = total;
  let active = weights.map((_, index) => index);
  while (left > 0 && active.length) {
    const shares = distributeWeighted(
      left,
      active.map((index) => weights[index] ?? 1),
    );
    let assigned = 0;
    for (let i = 0; i < active.length; i++) {
      const index = active[i]!;
      const amount = Math.min(shares[i] ?? 0, cap - result[index]!);
      result[index] = result[index]! + amount;
      assigned += amount;
    }
    if (assigned === 0) break;
    left -= assigned;
    active = active.filter((index) => result[index]! < cap);
  }
  return result;
}

/** Recommend a weekly schedule using score gaps; unscored subjects keep baseline priority. */
export function recommendWeek<
  T extends {
    id: string;
    current_score: number | null;
    target_score: number | null;
  },
>(subjects: T[], settings: WeekdaySetting[]): WeekdaySetting[] {
  const result = settings.map((day) => ({ ...day, subject_ids: [...day.subject_ids] }));
  const days = result
    .filter((day) => !day.is_rest)
    .sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7));
  if (!days.length || !subjects.length) return result;
  const priority = subjects.map((subject) => {
    const gap =
      subject.current_score != null && subject.target_score != null
        ? Math.max(0, subject.target_score - subject.current_score)
        : 0;
    return { id: subject.id, weight: 1 + Math.min(2, gap / 25), count: 1 };
  });
  const totalSlots = Math.min(
    days.length * 3,
    Math.max(priority.length, Math.ceil(days.length * 1.5)),
  );
  for (let slot = priority.length; slot < totalSlots; slot++) {
    const candidate = priority
      .filter((p) => p.count < days.length)
      .sort((a, b) => a.count / a.weight - b.count / b.weight || b.weight - a.weight)[0];
    if (!candidate) break;
    candidate.count++;
  }
  // Place each subject on the least-loaded available days, so all study days remain usable.
  for (const subject of [...priority].sort((a, b) => b.count - a.count || b.weight - a.weight)) {
    let left = subject.count;
    while (left > 0) {
      const day = days
        .filter((d) => !d.subject_ids.includes(subject.id) && d.subject_ids.length < 3)
        .sort((a, b) => a.subject_ids.length - b.subject_ids.length || a.weekday - b.weekday)[0];
      if (!day) break;
      day.subject_ids.push(subject.id);
      left--;
    }
  }
  return result;
}

/**
 * Distribute `remaining` units starting at `nextUnit` over `dates`.
 * page/problem: as even as possible; the first (remaining % days) days get one extra unit.
 * day: `unitsPerDay` DAYs per study day, in order.
 */
export function generatePlan(opts: {
  nextUnit: number;
  remaining: number;
  dates: string[];
  unitType: UnitType;
  unitsPerDay?: number;
  maxPerDay?: number | null;
  dateWeights?: number[];
}): PlanResult {
  const { nextUnit, remaining, dates, unitType } = opts;
  const n = dates.length;
  if (remaining <= 0) return { ok: true, items: [], availableDays: n };
  if (n === 0)
    return {
      ok: false,
      reason: "no_days",
      availableDays: 0,
      neededDays: 1,
      neededPerDay: remaining,
    };

  const items: PlanSlot[] = [];
  let cursor = nextUnit;

  if (unitType === "day") {
    const per = Math.max(1, opts.unitsPerDay ?? 1);
    const needed = Math.ceil(remaining / per);
    if (needed > n)
      return {
        ok: false,
        reason: "too_short",
        availableDays: n,
        neededDays: needed,
        neededPerDay: Math.ceil(remaining / n),
      };
    const weights = opts.dateWeights?.length === n ? opts.dateWeights : dates.map(() => 1);
    const amounts = distributeWeightedCapped(remaining, weights, per);
    for (let i = 0; i < n; i++) {
      const amt = amounts[i] ?? 0;
      const date = dates[i];
      if (!date || amt <= 0) continue;
      items.push({ date, unit_start: cursor, unit_end: cursor + amt - 1 });
      cursor += amt;
    }
    return { ok: true, items, availableDays: n };
  }

  const amounts = distributeWeighted(
    remaining,
    opts.dateWeights?.length === n ? opts.dateWeights : dates.map(() => 1),
  );
  const maxAssigned = Math.max(...amounts);
  if (opts.maxPerDay && opts.maxPerDay > 0 && maxAssigned > opts.maxPerDay)
    return {
      ok: false,
      reason: "too_short",
      availableDays: n,
      neededDays: Math.ceil(remaining / opts.maxPerDay),
      neededPerDay: maxAssigned,
    };

  for (let i = 0; i < n; i++) {
    const amt = amounts[i] ?? 0;
    if (amt <= 0) continue;
    const date = dates[i];
    if (!date) continue;
    items.push({ date, unit_start: cursor, unit_end: cursor + amt - 1 });
    cursor += amt;
  }
  return { ok: true, items, availableDays: n };
}

export const slotAmount = (s: { unit_start: number; unit_end: number }) =>
  s.unit_end - s.unit_start + 1;

/** Daily load above which a date is flagged as overloaded. */
export const OVERLOAD_LIMIT: Record<UnitType, number> = { page: 40, problem: 60, day: 3 };
