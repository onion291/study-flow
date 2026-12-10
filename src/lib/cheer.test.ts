import { describe, expect, it } from "vitest";
import { cheerMessages } from "./cheer";

const base = { todayTotal: 3, todayDone: 0, overdue: 0, overallPct: 10, goalsMet: 0, goalsTotal: 0 };
describe("cheer messages", () => {
  it("shows a completion message when all of today is done", () => {
    expect(cheerMessages({ ...base, todayDone: 3 }, 0)[0]).toContain("마쳤어요");
  });
  it("wording changes with the seed", () => {
    expect(cheerMessages(base, 0)[0]).not.toBe(cheerMessages(base, 1)[0]);
  });
  it("reports goal achievement", () => {
    expect(cheerMessages({ ...base, goalsMet: 1, goalsTotal: 2 }, 0).join()).toContain("1/2");
  });
});
