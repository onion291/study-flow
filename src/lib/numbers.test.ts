import { describe, expect, it } from "vitest";
import { parseScore, parseWhole, sanitizeNumberInput, scoreGap } from "./numbers";

describe("score input", () => {
  it("accepts integers and decimals between 0 and 100", () => {
    expect(parseScore("0")).toBe(0);
    expect(parseScore("100")).toBe(100);
    expect(parseScore("87.5")).toBe(87.5);
  });
  it("rejects empty, out of range and mixed text", () => {
    expect(parseScore("")).toBeNull();
    expect(parseScore("100.1")).toBeNull();
    expect(parseScore("-1")).toBeNull();
    expect(parseScore("8a")).toBeNull();
  });
  it("computes gap to target", () => {
    expect(scoreGap(72.5, 90)).toBe(17.5);
    expect(scoreGap(null, 90)).toBeNull();
  });
});

describe("typing filter", () => {
  it("strips Korean/English letters and extra dots", () => {
    expect(sanitizeNumberInput("1가2b3")).toBe("123");
    expect(sanitizeNumberInput("8.5.2", true)).toBe("8.52");
    expect(sanitizeNumberInput("8.5", false)).toBe("85");
    expect(sanitizeNumberInput("１２")).toBe("12");
  });
  it("whole numbers need digits only and a minimum", () => {
    expect(parseWhole("12")).toBe(12);
    expect(parseWhole("0", 1)).toBeNull();
    expect(parseWhole("1.5")).toBeNull();
  });
});
