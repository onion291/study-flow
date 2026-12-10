import { describe, it, expect } from "vitest";
import { computeReplan, suggestEndDate, type TextbookLike } from "./replan";
import type { WeekdaySetting } from "./planner";

const settings: WeekdaySetting[] = [0, 1, 2, 3, 4, 5, 6].map((w) => ({
  weekday: w,
  is_rest: false,
  subject_ids: ["s"],
}));
const tb: TextbookLike = {
  id: "t",
  subject_id: "s",
  unit_type: "page",
  start_unit: 1,
  end_unit: 40,
  initial_completed: 0,
  start_date: "2026-10-20",
  end_date: "2026-10-27",
  units_per_day: 1,
  max_per_day: null,
};

describe("redistribution", () => {
  it("preserves completed work on an excluded date and redistributes all remaining units", () => {
    const r = computeReplan(
      tb,
      [
        { id: "done", date: "2026-10-23", unit_start: 1, unit_end: 5, completed_amount: 5 },
        { id: "pending", date: "2026-10-24", unit_start: 6, unit_end: 10, completed_amount: 0 },
      ],
      settings,
      "2026-10-23",
      ["2026-10-23", "2026-10-24"],
    );
    expect(r.keep.map((i) => [i.date, i.completed_amount])).toEqual([["2026-10-23", 5]]);
    expect(r.remove).toEqual(["pending"]);
    if (!r.result.ok) throw new Error("Expected feasible plan");
    expect(r.result.items.map((i) => i.date)).toEqual(["2026-10-25", "2026-10-26", "2026-10-27"]);
    expect(r.result.items.reduce((sum, i) => sum + i.unit_end - i.unit_start + 1, 0)).toBe(35);
  });

  it("preserves a manually protected date and redistributes the remaining units", () => {
    const items = [
      { id: "manual", date: "2026-10-24", unit_start: 6, unit_end: 10, completed_amount: 0 },
      { id: "pending", date: "2026-10-25", unit_start: 11, unit_end: 15, completed_amount: 0 },
    ];
    const r = computeReplan(tb, items, settings, "2026-10-23", [], ["2026-10-24"]);
    expect(r.keep.map((item) => item.id)).toEqual(["manual"]);
    expect(r.remove).toEqual(["pending"]);
    expect(r.remaining).toBe(35);
    if (!r.result.ok) throw new Error("Expected a feasible plan");
    expect(r.result.items.reduce((sum, item) => sum + item.unit_end - item.unit_start + 1, 0)).toBe(
      35,
    );
    expect(r.result.items.some((item) => item.date === "2026-10-24")).toBe(false);
  });

  it("reports no days when every available date is excluded", () => {
    const r = computeReplan({ ...tb, start_date: "2026-10-27" }, [], settings, "2026-10-27", [
      "2026-10-27",
    ]);
    expect(r.result).toMatchObject({ ok: false, reason: "no_days" });
  });

  it("respects excluded dates when suggesting a later deadline", () => {
    expect(
      suggestEndDate(
        { ...tb, start_date: "2026-10-27", unit_type: "day", end_unit: 2 },
        [],
        settings,
        "2026-10-27",
        ["2026-10-28"],
      ),
    ).toBe("2026-10-29");
  });
  it("keeps completed work and spreads only what is left", () => {
    const items = [
      { id: "a", date: "2026-10-20", unit_start: 1, unit_end: 5, completed_amount: 5 },
      { id: "b", date: "2026-10-21", unit_start: 6, unit_end: 10, completed_amount: 2 },
      { id: "c", date: "2026-10-22", unit_start: 11, unit_end: 15, completed_amount: 0 },
    ];
    const r = computeReplan(tb, items, settings, "2026-10-23");
    expect(r.remove).toEqual(["c"]);
    expect(r.keep.map((k) => [k.unit_start, k.unit_end])).toEqual([
      [1, 5],
      [6, 7],
    ]);
    expect(r.remaining).toBe(33);
    if (!r.result.ok) throw new Error();
    expect(r.result.items[0]!.unit_start).toBe(8);
    expect(r.result.items.at(-1)!.unit_end).toBe(40);
    expect(r.result.items[0]!.date).toBe("2026-10-23");
  });
});
