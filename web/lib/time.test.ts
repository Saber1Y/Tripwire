import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ago, dayKey, dayLabel, fullDateTime, shortDateTime, timeOfDay } from "./time.ts";

const utc = { timeZone: "UTC" };
// 2026-12-03 14:05:09 UTC
const NOW = Date.UTC(2026, 11, 3, 14, 5, 9) / 1000;

describe("time labels", () => {
  it("keys and labels calendar days", () => {
    assert.equal(dayKey(NOW, utc), "2026-12-03");
    assert.equal(dayLabel(NOW - 3_600, NOW, utc), "Today");
    assert.equal(dayLabel(NOW - 86_400, NOW, utc), "Yesterday");
    assert.equal(dayLabel(NOW - 2 * 86_400, NOW, utc), "Tue, Dec 1");
    assert.equal(dayLabel(Date.UTC(2025, 11, 31, 12) / 1000, NOW, utc), "Wed, Dec 31, 2025");
  });

  it("uses the viewer's timezone for the day boundary", () => {
    // 23:30 UTC on Dec 2 is already Dec 3 in Lagos (UTC+1).
    const late = Date.UTC(2026, 11, 2, 23, 30) / 1000;
    assert.equal(dayLabel(late, NOW, utc), "Yesterday");
    assert.equal(dayLabel(late, NOW, { timeZone: "Africa/Lagos" }), "Today");
  });

  it("formats times in 24-hour form", () => {
    assert.equal(timeOfDay(NOW, utc), "14:05");
    assert.equal(timeOfDay(NOW, { ...utc, seconds: true }), "14:05:09");
    assert.equal(shortDateTime(NOW - 60, NOW, utc), "Today 14:04");
    assert.equal(fullDateTime(NOW, utc), "Dec 3, 2026, 14:05:09");
  });

  it("describes relative ages", () => {
    assert.equal(ago(30), "just now");
    assert.equal(ago(4 * 60), "4 min ago");
    assert.equal(ago(3 * 3_600), "3 h ago");
    assert.equal(ago(3 * 86_400), "3 days ago");
  });
});
