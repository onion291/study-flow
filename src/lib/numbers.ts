/** Keep only digits (and one decimal point when allowed) while the user types. */
export function sanitizeNumberInput(raw: string, allowDecimal = false): string {
  const half = raw.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  let out = "";
  let dot = false;
  for (const ch of half) {
    if (ch >= "0" && ch <= "9") out += ch;
    else if (allowDecimal && ch === "." && !dot) { dot = true; out += out === "" ? "0." : "."; }
  }
  return out;
}

/** Parse a score 0~100 (integer or decimal). Returns null when empty/invalid. */
export function parseScore(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

export function scoreError(raw: string): string | null {
  if (raw.trim() === "") return "점수를 입력해 주세요.";
  return parseScore(raw) === null ? "0~100 사이 숫자로 입력해 주세요." : null;
}

/** Parse a whole number >= min. Returns null when empty/invalid. */
export function parseWhole(raw: string, min = 0): number | null {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= min ? n : null;
}

export function scoreGap(current: number | null, target: number | null): number | null {
  if (current === null || target === null) return null;
  return Math.round((target - current) * 100) / 100;
}
