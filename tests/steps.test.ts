import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import { saveMetric, saveSteps } from "@/features/daily";
import { readSteps } from "@/features/steps/read";
const T = "2026-12-30", read = (s: string) => readSteps(s, T)?.map((d) => `${d.date} ${d.steps}`) ?? null;
describe("reading pasted steps", () => {
  it("reads the ways an iPhone writes dates", () => {
    for (const s of ["Dec 29, 2026 at 12:00 AM 8,412\nDec 30, 2026 at 12:00\u202fAM 3021", "29 Dec 2026 at 00:00 8412\n30 December 2026, 00:00 3021.4", "2026-12-29T00:00:00-08:00 8412 count\n2026-12-30 3021 steps", "Dec 29, 2026\nDec 30, 2026\n8412\n3021", "12/29/2026, 12:00 a.m. 8412\n12/30/26 3021", "2026/12/29 8412\n2026/12/30 3021"]) expect(read(s), s).toEqual(["2026-12-30 3021", "2026-12-29 8412"]);
  });
  it("takes one bare number as today", () => { expect(read("8,412")).toEqual(["2026-12-30 8412"]); expect(read("8412.0 count")).toEqual(["2026-12-30 8412"]); });
  it("leaves out the half-counted first day and empty days", () => { expect(read("2026-12-23 900\n2026-12-24 7000\n2026-12-25 0")).toEqual(["2026-12-24 7000"]); });
  it("refuses instead of guessing", () => { for (const s of ["hello", "8412 3021", "2026-12-29 8412 3021", "05/06/2026 100", "2027-01-02 500", "2026-12-29 1\n2026-12-29 2", "2026-13-40 5", "999999999"]) expect(read(s), s).toBeNull(); });
});
describe("saving steps", () => {
  beforeEach(async () => { await db.metrics.clear(); });
  it("replaces per day and can be undone", async () => {
    await saveMetric("steps", 100, T); await saveMetric("weight", 60, T);
    const undo = await saveSteps([{ date: T, steps: 5000 }, { date: "2026-12-29", steps: 9 }]);
    expect((await db.metrics.get(`steps:${T}`))!.value).toBe(5000); expect(await db.metrics.count()).toBe(3);
    await undo(); expect((await db.metrics.get(`steps:${T}`))!.value).toBe(100); expect(await db.metrics.count()).toBe(2);
  });
});
