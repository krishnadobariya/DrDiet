import { describe, expect, it } from "vitest";
import {
  formatIstDate,
  getDispatchCutoffAt,
  isBeforeDispatchCutoff,
  parseIstDateTime,
} from "@/lib/time";

describe("Asia/Kolkata time & 6-hour dispatch cutoff helpers", () => {
  it("parses and formats IST dates accurately across UTC boundary", () => {
    // 2026-12-15 00:30 IST is 2026-12-14 19:00 UTC
    const date = parseIstDateTime("2026-12-15", "00:30");
    expect(formatIstDate(date)).toBe("2026-12-15");
  });

  it("computes 6-hour cutoff before dispatch time (PRD 12.1, AC-06)", () => {
    const dispatch12Pm = parseIstDateTime("2026-12-15", "12:00");
    const cutoff = getDispatchCutoffAt(dispatch12Pm);
    const expectedCutoff = parseIstDateTime("2026-12-15", "06:00");
    expect(cutoff.getTime()).toBe(expectedCutoff.getTime());
  });

  it("allows edits strictly before cutoff and blocks at or after cutoff", () => {
    const dispatch12Pm = parseIstDateTime("2026-12-15", "12:00");

    expect(isBeforeDispatchCutoff(dispatch12Pm, parseIstDateTime("2026-12-15", "05:59"))).toBe(true);
    expect(isBeforeDispatchCutoff(dispatch12Pm, parseIstDateTime("2026-12-15", "06:00"))).toBe(false);
    expect(isBeforeDispatchCutoff(dispatch12Pm, parseIstDateTime("2026-12-15", "06:01"))).toBe(false);
  });
});
